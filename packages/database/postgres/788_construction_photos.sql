CREATE TABLE IF NOT EXISTS construction_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id text NOT NULL REFERENCES tenants(tenant_key),
  label text NOT NULL,
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 512000),
  UNIQUE(tenant_id,label)
);
ALTER TABLE construction_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON construction_photos FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON construction_photos FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON construction_photos FROM authenticated;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='construction_photos' AND policyname='company_photos_read') THEN
    CREATE POLICY company_photos_read ON construction_photos FOR SELECT
      USING (tenant_id = current_setting('app.current_tenant', true));
  END IF;
END $$;
