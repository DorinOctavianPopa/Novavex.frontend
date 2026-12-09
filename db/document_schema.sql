-- Run after inventory_schema.sql. Documents record snapshots; they do not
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

CREATE TABLE IF NOT EXISTS inventory_documents (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  asset_id bigint,
  document_type_id integer REFERENCES inventory_document_types (id) ON DELETE RESTRICT,
  inventory_number text,
  classification_id integer,
  department_id text,
  depreciation_account text,
  inventory_value numeric,
  depreciation_duration integer,
  depreciation_method text,
  document_date date,
  document_number text,
  extension_duration integer,
  unit_code text,
  expense_account text,
  fixed_asset_account text,
  month integer,
  year integer,
  monthly_depreciation numeric,
  annual_depreciation numeric,
  depreciated_value numeric,
  transfer_account text,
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
  superior_transfer_account text,
  funding_source_id text,
  additional_depreciated numeric,
  additional_remaining numeric,
  deleted boolean,
  new_inventory_number text,
  FOREIGN KEY (organization_id, asset_id) REFERENCES assets (organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_inventory_documents_organization ON inventory_documents (organization_id, id);
COMMIT;
