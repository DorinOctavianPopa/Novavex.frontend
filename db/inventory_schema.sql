-- =============================================================================
-- Novavex ERP — Inventory Asset Registry (PostgreSQL)
-- =============================================================================
-- Extends db/auth_schema.sql and db/user_management_schema.sql (run those
-- first) with the inventory asset-registry module implemented in:
--   src/features/inventory (api/assetsApi.ts, pages/AssetRegistryPage.tsx),
--   src/services/accessPolicies.ts (inventoryReadPolicy / inventoryWritePolicy)
--
-- Model summary (step 1 — asset registry / "registru de active"):
--   - assets: one row per fixed asset ("mijloc fix") or inventory object
--     ("obiect de inventar"), scoped to an organization, with a unique
--     inventory number per organization among active rows.
--   - classification follows the Romanian accounting split (fixed_asset vs
--     inventory_object); the value threshold that decides between the two is
--     an application-layer concern.
--   - Deletion is soft (is_active = false) so audit history and inventory
--     numbers of disposed assets remain traceable; the asset_registry view
--     exposes only active rows in the exact shape of the frontend's
--     AssetSummary type.
--   - All mutations should be audit-logged in asset_audit_log.
--   - Backend endpoints expected by src/features/inventory/api/assetsApi.ts:
--       GET    /api/inventory/assets           (search, classification,
--                                               status, page, pageSize)
--       POST   /api/inventory/assets
--       PUT    /api/inventory/assets/{id}
--       DELETE /api/inventory/assets/{id}
--   - Authorization reuses the inventory:read / inventory:write scopes
--     already seeded by db/auth_schema.sql.
--
-- Target: PostgreSQL 14+. Idempotent: safe to re-run.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Enums
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE TYPE asset_classification AS ENUM ('fixed_asset', 'inventory_object');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

DO $$
BEGIN
  CREATE TYPE asset_status AS ENUM ('in_stock', 'in_use', 'under_repair', 'disposed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Assets (the registry itself)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS assets (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  inventory_number   text NOT NULL,
  name               text NOT NULL,
  description        text,
  classification     asset_classification NOT NULL,
  status             asset_status NOT NULL DEFAULT 'in_stock',
  acquisition_date   date,
  acquisition_value  numeric(14, 2) NOT NULL DEFAULT 0
                       CHECK (acquisition_value >= 0),
  -- Soft delete: DELETE /api/inventory/assets/{id} flips this to false.
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(inventory_number)) > 0),
  CHECK (length(trim(name)) > 0)
);

-- Inventory numbers are unique per organization among active assets, so a
-- disposed asset's number can be audited without blocking reuse policies
-- decided at the application layer.
CREATE UNIQUE INDEX IF NOT EXISTS uq_assets_org_inventory_number
  ON assets (organization_id, lower(inventory_number))
  WHERE is_active;

-- List-endpoint filters (classification/status) and the default ordering.
CREATE INDEX IF NOT EXISTS idx_assets_org_classification
  ON assets (organization_id, classification)
  WHERE is_active;

CREATE INDEX IF NOT EXISTS idx_assets_org_status
  ON assets (organization_id, status)
  WHERE is_active;

DROP TRIGGER IF EXISTS trg_assets_updated_at ON assets;
CREATE TRIGGER trg_assets_updated_at
  BEFORE UPDATE ON assets
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Audit log (mirrors admin_audit_log in user_management_schema.sql)
-- -----------------------------------------------------------------------------
-- Expected actions: asset_created, asset_updated, asset_deleted; metadata
-- holds the request payload / changed fields as jsonb.
CREATE TABLE IF NOT EXISTS asset_audit_log (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id       uuid NOT NULL REFERENCES assets (id) ON DELETE CASCADE,
  actor_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
  action         text NOT NULL,
  metadata       jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_asset_audit_log_asset
  ON asset_audit_log (asset_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. Registry view (GET /api/inventory/assets)
-- -----------------------------------------------------------------------------
-- One row per active asset, matching the frontend AssetSummary contract in
-- src/features/inventory/types/index.ts (camelCase mapping done by the API).
CREATE OR REPLACE VIEW asset_registry AS
SELECT
  a.id,
  a.organization_id,
  a.inventory_number,
  a.name,
  a.classification,
  a.status,
  a.acquisition_date,
  a.acquisition_value,
  a.created_at
FROM assets a
WHERE a.is_active;

COMMIT;
