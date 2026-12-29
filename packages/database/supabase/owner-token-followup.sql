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
CREATE TRIGGER sp_followup AFTER UPDATE OF status ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.sp_job_followup();