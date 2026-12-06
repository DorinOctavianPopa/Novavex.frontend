-- Run after inventory_schema.sql. Documents record snapshots; they do not
-- change the referenced asset's accounting state.
BEGIN;

CREATE TABLE IF NOT EXISTS inventory_document_types (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  legacy_type_id integer NOT NULL
);

INSERT INTO inventory_document_types (id, name, legacy_type_id) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Cumparare', 2), (2, 'Transfer', 2), (3, 'Alt Mod', 2),
  (4, 'Casare', 3), (5, 'Vanzare', 3), (6, 'Transfer', 3),
  (7, 'Alt Mod', 3), (8, 'Punere in Folosinta', 3),
  (10, 'Punere in folosinta(OI)', 2)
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
  legacy_mode_id integer,
  legacy_type_id integer,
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
