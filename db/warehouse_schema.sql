-- PostgreSQL 14+. Run after auth, user management, inventory and personnel schemas.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_personnel_organization_id_id
  ON inventory_personnel (organization_id, id);

CREATE TABLE IF NOT EXISTS inventory_warehouses (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 50),
  active boolean NOT NULL DEFAULT true,
  custodian_id integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  updated_by uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_warehouses_custodian
    FOREIGN KEY (organization_id, custodian_id)
    REFERENCES inventory_personnel (organization_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_warehouses_code
  ON inventory_warehouses (organization_id, lower(btrim(code)));

COMMIT;
