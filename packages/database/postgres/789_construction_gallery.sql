CREATE TABLE IF NOT EXISTS construction_gallery (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id text NOT NULL REFERENCES tenants(tenant_key),
 service_id uuid NOT NULL REFERENCES service_catalog(id),
 position integer NOT NULL CHECK(position >= 0),
 content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 512000),
 thumbnail bytea NOT NULL CHECK(octet_length(thumbnail) BETWEEN 1 AND 160000),
 published boolean NOT NULL DEFAULT false,
 UNIQUE(tenant_id,service_id,position)
);
ALTER TABLE construction_gallery ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON construction_gallery FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON construction_gallery FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON construction_gallery FROM authenticated;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='construction_gallery' AND policyname='company_gallery_read') THEN
    CREATE POLICY company_gallery_read ON construction_gallery FOR SELECT
      USING (tenant_id = current_setting('app.current_tenant', true));
  END IF;
END $$;
