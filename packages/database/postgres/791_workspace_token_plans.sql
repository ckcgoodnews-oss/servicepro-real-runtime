-- Trial system tables
-- Supports self-service trial registration, onboarding tracking, and conversion

CREATE TABLE IF NOT EXISTS trials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  country TEXT DEFAULT '',
  timezone TEXT DEFAULT '',
  industry TEXT DEFAULT '',
  team_size TEXT DEFAULT '',
  plan TEXT DEFAULT 'professional',
  status TEXT DEFAULT 'pending_verification',
  verification_token_hash TEXT DEFAULT '',
  email_verified_at TIMESTAMPTZ,
  provisioned_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  converted_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  suspended_at TIMESTAMPTZ,
  source TEXT DEFAULT '',
  campaign TEXT DEFAULT '',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trials_email ON trials (email);
CREATE INDEX IF NOT EXISTS idx_trials_tenant_id ON trials (tenant_id);
CREATE INDEX IF NOT EXISTS idx_trials_status ON trials (status);

CREATE TABLE IF NOT EXISTS trial_onboarding_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  user_id TEXT DEFAULT '',
  step_key TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  sequence INT DEFAULT 0,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (tenant_id, step_key)
);

CREATE INDEX IF NOT EXISTS idx_trial_onboarding_tenant ON trial_onboarding_steps (tenant_id);

-- One transaction. Existing rows receive legacy, future inserts receive v2.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='tenants' AND column_name='servicepro_rate_card') THEN
    ALTER TABLE public.tenants ADD COLUMN servicepro_rate_card text NOT NULL DEFAULT 'legacy'
      CHECK (servicepro_rate_card IN ('legacy','v2'));
    ALTER TABLE public.tenants ALTER COLUMN servicepro_rate_card SET DEFAULT 'v2';
  END IF;
END $$;

ALTER TABLE public.runtime_owner_access_entitlements
 ADD COLUMN IF NOT EXISTS plan_code text CHECK(plan_code IN ('starter','professional','enterprise')),
 ADD COLUMN IF NOT EXISTS extra_seats integer NOT NULL DEFAULT 0 CHECK (extra_seats BETWEEN 0 AND 10000),
 ADD COLUMN IF NOT EXISTS ai_enabled boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public.workspace_tools (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id text NOT NULL REFERENCES public.tenants(tenant_key),
 kind text NOT NULL, payload jsonb NOT NULL, actor text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS workspace_tools_scope ON public.workspace_tools(tenant_id,kind,created_at DESC);
ALTER TABLE public.workspace_tools ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_tools FROM PUBLIC;
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_tools' AND policyname='workspace_tool_scope') THEN
   CREATE POLICY workspace_tool_scope ON public.workspace_tools FOR ALL USING (tenant_id=nullif(current_setting('app.current_tenant', true),'')) WITH CHECK (tenant_id=nullif(current_setting('app.current_tenant', true),''));
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.sp_workspace_limits() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE t tenants%ROWTYPE; cap int; used int; tier text; seats int; key text;
BEGIN
 key:=NEW.tenant_id::text;
 SELECT * INTO t FROM tenants WHERE tenant_key=key OR id::text=key ORDER BY (tenant_key=key) DESC LIMIT 1;
 IF t.servicepro_rate_card IS DISTINCT FROM 'v2' THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='jobs' THEN
   IF lower(NEW.status) IN ('cancelled','canceled','closed','completed','complete','done') THEN RETURN NEW; END IF;
   IF TG_OP='UPDATE' AND OLD.tenant_id=NEW.tenant_id AND lower(OLD.status) NOT IN ('cancelled','canceled','closed','completed','complete','done') THEN RETURN NEW; END IF;
 ELSE
   IF NEW.status<>'active' THEN RETURN NEW; END IF;
   IF TG_OP='UPDATE' AND OLD.tenant_id=NEW.tenant_id AND OLD.status='active' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(t.tenant_key||TG_TABLE_NAME,0));
 SELECT e.plan_code,e.extra_seats INTO tier,seats FROM runtime_owner_access_entitlements e
 JOIN runtime_users u ON u.id=e.user_id AND u.tenant_id=e.tenant_id AND u.status='active' AND u.roles ? 'owner'
 WHERE e.tenant_id=t.tenant_key AND e.plan_code IS NOT NULL AND e.activated_at IS NOT NULL AND e.status='active' AND e.expires_at>now() ORDER BY e.created_at DESC,e.id DESC LIMIT 1;
 IF tier='enterprise' THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='jobs' THEN
   cap:=CASE tier WHEN 'professional' THEN 500 WHEN 'starter' THEN 100 ELSE 25 END;
   SELECT count(*) INTO used FROM jobs WHERE tenant_id=t.id AND lower(status) NOT IN ('cancelled','canceled','closed','completed','complete','done');
 ELSE
   cap:=(CASE tier WHEN 'professional' THEN 12 ELSE 3 END)+coalesce(seats,0);
   SELECT count(*) INTO used FROM runtime_users WHERE tenant_id IN (t.tenant_key,t.id::text) AND status='active';
 END IF;
 IF used>=cap THEN RAISE EXCEPTION 'Workspace plan limit reached' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER sp_job_capacity BEFORE INSERT OR UPDATE OF status,tenant_id ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.sp_workspace_limits();
CREATE OR REPLACE TRIGGER sp_seat_capacity BEFORE INSERT OR UPDATE OF status,tenant_id ON public.runtime_users FOR EACH ROW EXECUTE FUNCTION public.sp_workspace_limits();
CREATE OR REPLACE FUNCTION public.sp_activate_paid_trial() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.plan_code IS NOT NULL AND NEW.status='active' AND NEW.activated_at IS NOT NULL AND OLD.status='pending' THEN
   UPDATE trials SET plan=NEW.plan_code,status='converted',converted_at=now(),updated_at=now()
     WHERE tenant_id=NEW.tenant_id AND email_verified_at IS NOT NULL AND provisioned_at IS NOT NULL AND status NOT IN ('cancelled','suspended');
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER sp_activate_paid AFTER UPDATE OF status ON public.runtime_owner_access_entitlements FOR EACH ROW EXECUTE FUNCTION public.sp_activate_paid_trial();
CREATE UNIQUE INDEX IF NOT EXISTS workspace_followup_job ON public.workspace_tools(tenant_id,(payload->>'job')) WHERE kind='followup';
CREATE OR REPLACE FUNCTION public.sp_job_followup() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE k text;
BEGIN
 IF NEW.status IN ('completed','done') AND OLD.status NOT IN ('completed','done') THEN
   SELECT tenant_key INTO k FROM tenants WHERE id=NEW.tenant_id AND servicepro_rate_card='v2';
   IF k IS NOT NULL AND EXISTS(SELECT 1 FROM runtime_owner_access_entitlements WHERE tenant_id=k AND activated_at IS NOT NULL AND status='active' AND expires_at>now() AND plan_code IN ('professional','enterprise')) THEN
     INSERT INTO workspace_tools(tenant_id,kind,payload,actor)
     VALUES(k,'followup',jsonb_build_object('title','Follow up on '||NEW.title,'job',NEW.id,'detail','Completed job · review customer satisfaction'),'system') ON CONFLICT DO NOTHING;
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER sp_followup AFTER UPDATE OF status ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.sp_job_followup();
