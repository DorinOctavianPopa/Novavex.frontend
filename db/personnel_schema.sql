--mstrl_Jpz85uE2W1nDQtVhW0UYoc31ttY49Wgi_0rDXol
--
BEGIN;

CREATE TABLE IF NOT EXISTS inventory_personnel (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_text text GENERATED ALWAYS AS (id::text) STORED,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  first_name text NOT NULL CHECK (length(trim(first_name)) BETWEEN 1 AND 100),
  last_name text NOT NULL CHECK (length(trim(last_name)) BETWEEN 1 AND 100),
  employee_number text CHECK (employee_number IS NULL OR length(trim(employee_number)) BETWEEN 1 AND 100),
  job_title text CHECK (job_title IS NULL OR length(trim(job_title)) BETWEEN 1 AND 100),
  department text CHECK (department IS NULL OR length(trim(department)) BETWEEN 1 AND 100),
  email text CHECK (email IS NULL OR length(trim(email)) BETWEEN 1 AND 254),
  phone text CHECK (phone IS NULL OR length(trim(phone)) BETWEEN 1 AND 50),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (organization_id, id_text)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_personnel_employee_number
  ON inventory_personnel (organization_id, lower(employee_number))
  WHERE employee_number IS NOT NULL;

DO $$
DECLARE highest_id bigint;
BEGIN
  LOCK TABLE inventory_personnel, assets IN ACCESS EXCLUSIVE MODE;
  SELECT GREATEST(
    COALESCE((SELECT max(id) FROM inventory_personnel), 0),
    COALESCE((SELECT max(CASE
      WHEN custodian_id ~ '^[1-9][0-9]{0,9}$' THEN
        CASE WHEN custodian_id::bigint <= 2147483647 THEN custodian_id::bigint END
    END) FROM assets), 0),
    COALESCE(pg_sequence_last_value(pg_get_serial_sequence('inventory_personnel', 'id')::regclass), 0)
  ) INTO highest_id;
  IF highest_id > 0 THEN
    PERFORM setval(pg_get_serial_sequence('inventory_personnel', 'id'), highest_id, true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'assets'::regclass AND conname = 'fk_assets_custodian_id'
  ) THEN
    ALTER TABLE assets ADD CONSTRAINT fk_assets_custodian_id
      FOREIGN KEY (organization_id, custodian_id) REFERENCES inventory_personnel (organization_id, id_text)
      ON DELETE RESTRICT NOT VALID;
  END IF;
END;
$$;

COMMIT;
