-- Run after inventory_schema.sql, accounting_schema.sql and warehouse_schema.sql. Documents record snapshots; they do not
-- change the referenced asset's accounting state.
BEGIN;

CREATE TABLE IF NOT EXISTS inventory_document_types (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_attribute
             WHERE attrelid = 'inventory_document_types'::regclass
               AND attname = 'legacy_type_id' AND NOT attisdropped) THEN
    RAISE EXCEPTION 'Existing document types require manual migration and ID reconciliation before applying this schema.';
  END IF;
END $$;

INSERT INTO inventory_document_types (id, name) OVERRIDING SYSTEM VALUE VALUES
  (10, 'Intrare prin cumparare'), 
  (11, 'Intrare prin transfer'), 
  (12, 'Intrare prin alt mod'),
  (13, 'Intrare prin inventariere'),
  (20, 'Iesire prin Casare'), 
  (21, 'Iesire prin Vanzare'), 
  (22, 'Iesire prin Transfer'), 
  (23, 'Iesire prin Alt Mod'), 
  (24, 'Iesire prin Inventariere'),
  (30, 'Punere in Folosinta'),
  (31, 'Punere in folosinta(OI)'),
  (40, 'Transfer intern'),
  (41, 'Transfer extern'),
  (50, 'Conservare'),
  (60, 'Reactivare'),
  (70, 'Modificare mijloc fix'),
  (80, 'Modernizare'),
  (90, 'Reevaluare'),
  (100, 'Alte documente')

ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('inventory_document_types', 'id'),
  GREATEST((SELECT max(id) FROM inventory_document_types),
           COALESCE(pg_sequence_last_value(pg_get_serial_sequence('inventory_document_types', 'id')::regclass), 0)), true);

CREATE UNIQUE INDEX IF NOT EXISTS uq_assets_organization_id_id ON assets (organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_warehouses_organization_id_id
  ON inventory_warehouses (organization_id, id);

CREATE TABLE IF NOT EXISTS inventory_documents (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  asset_id bigint,
  warehouse_id integer,
  document_type_id integer REFERENCES inventory_document_types (id) ON DELETE RESTRICT,
  inventory_number text,
  classification_id integer REFERENCES classifications (id) ON DELETE RESTRICT,
  department_id text,
  depreciation_account bigint,
  inventory_value numeric,
  depreciation_duration integer,
  depreciation_method text NOT NULL DEFAULT 'Straight-Line',
  document_date date,
  document_number text,
  extension_duration integer,
  unit_code text,
  expense_account bigint,
  fixed_asset_account bigint,
  month integer,
  year integer,
  monthly_depreciation numeric,
  annual_depreciation numeric,
  depreciated_value numeric,
  transfer_account bigint,
  legacy_asset_id text,
  commissioning_date date,
  composed boolean,
  first_year_depreciation numeric,
  custodian_id text,
  additional_value numeric,
  depreciated_months integer,
  legacy_bk_id text,
  in_use boolean,
  category text,
  inventory_object_quantity numeric,
  name text,
  receiving_commission text,
  unit_of_measure_id text,
  superior_transfer_account bigint,
  funding_source_id text,
  additional_depreciated numeric,
  additional_remaining numeric,
  deleted boolean,
  new_inventory_number text,
  scanned_pdf bytea,
  scanned_pdf_file_name text,
  FOREIGN KEY (organization_id, asset_id) REFERENCES assets (organization_id, id) ON DELETE RESTRICT
);

LOCK TABLE inventory_documents IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM inventory_documents WHERE depreciation_method IS NOT NULL
      AND depreciation_method NOT IN ('Straight-Line', 'Declining Balance', 'Accelerated', 'Units of Production')
  ) THEN
    RAISE EXCEPTION 'Reconcile invalid inventory_documents.depreciation_method values before applying this schema.';
  END IF;
END $$;
UPDATE inventory_documents SET depreciation_method = 'Straight-Line' WHERE depreciation_method IS NULL;
ALTER TABLE inventory_documents
  ALTER COLUMN depreciation_method SET DEFAULT 'Straight-Line',
  ALTER COLUMN depreciation_method SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'inventory_documents'::regclass AND conname = 'ck_inventory_documents_depreciation_method') THEN
    ALTER TABLE inventory_documents ADD CONSTRAINT ck_inventory_documents_depreciation_method
      CHECK (depreciation_method IN ('Straight-Line', 'Declining Balance', 'Accelerated', 'Units of Production'));
  END IF;
END $$;

ALTER TABLE inventory_documents ADD COLUMN IF NOT EXISTS warehouse_id integer;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'inventory_documents'::regclass AND conname = 'fk_inventory_documents_warehouse') THEN
    ALTER TABLE inventory_documents ADD CONSTRAINT fk_inventory_documents_warehouse
      FOREIGN KEY (organization_id, warehouse_id)
      REFERENCES inventory_warehouses (organization_id, id) ON DELETE RESTRICT;
  END IF;
END $$;

ALTER TABLE inventory_documents ADD COLUMN IF NOT EXISTS scanned_pdf bytea;
ALTER TABLE inventory_documents ADD COLUMN IF NOT EXISTS scanned_pdf_file_name text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'inventory_documents'::regclass AND conname = 'ck_inventory_documents_scanned_pdf') THEN
    ALTER TABLE inventory_documents ADD CONSTRAINT ck_inventory_documents_scanned_pdf CHECK (
      (scanned_pdf IS NULL AND scanned_pdf_file_name IS NULL) OR
      (scanned_pdf IS NOT NULL AND scanned_pdf_file_name IS NOT NULL
       AND octet_length(scanned_pdf) BETWEEN 5 AND 10485760
       AND length(btrim(scanned_pdf_file_name)) > 0)
    );
  END IF;
END $$;

-- Legacy fields contain account codes. Resolve them within the same organization;
-- unmatched values are cleared, as reported by the notices below.
DO $$
DECLARE
  field_name text;
  field_type regtype;
  unmatched bigint;
  constraint_name text;
BEGIN
  FOREACH field_name IN ARRAY ARRAY[
    'depreciation_account', 'expense_account', 'fixed_asset_account',
    'transfer_account', 'superior_transfer_account'
  ] LOOP
    SELECT atttypid::regtype INTO field_type
    FROM pg_attribute
    WHERE attrelid = 'inventory_documents'::regclass
      AND attname = field_name AND NOT attisdropped;

    IF field_type = 'text'::regtype THEN
      EXECUTE format(
        'SELECT count(*) FROM inventory_documents d WHERE d.%1$I IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.organization_id = d.organization_id
           AND lower(a.code) = lower(btrim(d.%1$I)))', field_name
      ) INTO unmatched;
      RAISE NOTICE 'Clearing % unmatched inventory_documents.% values', unmatched, field_name;
      EXECUTE format(
        'UPDATE inventory_documents d SET %1$I = (SELECT a.id::text FROM accounts a
         WHERE a.organization_id = d.organization_id AND lower(a.code) = lower(btrim(d.%1$I)))
         WHERE d.%1$I IS NOT NULL', field_name
      );
      EXECUTE format('ALTER TABLE inventory_documents ALTER COLUMN %I TYPE bigint USING %I::bigint', field_name, field_name);
    ELSIF field_type IS DISTINCT FROM 'bigint'::regtype THEN
      RAISE EXCEPTION 'Unsupported inventory_documents.% type: %', field_name, field_type;
    END IF;

    constraint_name := 'fk_inventory_documents_' || field_name;
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conrelid = 'inventory_documents'::regclass AND conname = constraint_name
    ) THEN
      EXECUTE format(
        'ALTER TABLE inventory_documents ADD CONSTRAINT %I FOREIGN KEY (organization_id, %I)
         REFERENCES accounts (organization_id, id) ON DELETE RESTRICT',
        constraint_name, field_name
      );
    END IF;
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS ix_inventory_documents_organization ON inventory_documents (organization_id, id);
COMMIT;
