CREATE TABLE IF NOT EXISTS construction_estimates (
 job_id uuid PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 property_type text NOT NULL,
 timeline text NOT NULL,
 description text NOT NULL,
 photos jsonb NOT NULL CHECK(jsonb_typeof(photos)='array' AND jsonb_array_length(photos)<=3 AND octet_length(photos::text)<950000)
);
ALTER TABLE construction_estimates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON construction_estimates FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON construction_estimates FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON construction_estimates FROM authenticated;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='construction_estimates' AND policyname='company_estimates') THEN
    CREATE POLICY company_estimates ON construction_estimates FOR ALL
      USING (tenant_id::text = current_setting('app.current_tenant', true));
  END IF;
END $$;
ALTER TABLE construction_estimates ADD COLUMN IF NOT EXISTS lead_id text;
ALTER TABLE construction_estimates ADD COLUMN IF NOT EXISTS submission_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS construction_request_once ON construction_estimates(tenant_id,submission_id);
CREATE UNIQUE INDEX IF NOT EXISTS construction_lead_once ON construction_estimates(tenant_id,lead_id);
