-- Run after auth_schema.sql and user_management_schema.sql.
BEGIN;

CREATE TABLE IF NOT EXISTS accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  type varchar(1) NOT NULL,
  balance_sheet_category text,
  currency text NOT NULL,
  opening_debit_balance numeric,
  opening_credit_balance numeric,
  previous_debit_balance numeric,
  previous_credit_balance numeric,
  debit_turnover numeric,
  credit_turnover numeric,
  closing_balance numeric,
  parent_id bigint,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_accounts_organization_id_id UNIQUE (organization_id, id),
  CONSTRAINT ck_accounts_code
    CHECK (code ~ '^[A-Za-z0-9]+(\.[A-Za-z0-9]+)*$'),
  CONSTRAINT ck_accounts_name
    CHECK (btrim(name) <> ''),
  CONSTRAINT ck_accounts_type
    CHECK (type IN ('A', 'P', 'B')),
  CONSTRAINT ck_accounts_balance_sheet_category
    CHECK (balance_sheet_category IN ('balance_sheet', 'off_balance_sheet')),
  CONSTRAINT ck_accounts_currency
    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT ck_accounts_parent_shape
    CHECK (
      (parent_id IS NULL AND strpos(code, '.') = 0)
      OR (parent_id IS NOT NULL AND strpos(code, '.') > 0)
    ),
  CONSTRAINT fk_accounts_parent
    FOREIGN KEY (organization_id, parent_id)
    REFERENCES accounts (organization_id, id)
    ON DELETE RESTRICT
);

-- Migrate rows created by the earlier code-based parent relationship.
ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS id bigint GENERATED ALWAYS AS IDENTITY,
  ADD COLUMN IF NOT EXISTS parent_id bigint,
  ADD COLUMN IF NOT EXISTS balance_sheet_category text,
  ADD COLUMN IF NOT EXISTS opening_debit_balance numeric,
  ADD COLUMN IF NOT EXISTS opening_credit_balance numeric,
  ADD COLUMN IF NOT EXISTS previous_debit_balance numeric,
  ADD COLUMN IF NOT EXISTS previous_credit_balance numeric,
  ADD COLUMN IF NOT EXISTS debit_turnover numeric,
  ADD COLUMN IF NOT EXISTS credit_turnover numeric,
  ADD COLUMN IF NOT EXISTS closing_balance numeric;

DO $$
DECLARE
  v_parent_key text;
  v_id_attnum smallint;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'accounts'::regclass
      AND conname = 'ck_accounts_balance_sheet_category'
  ) THEN
    ALTER TABLE accounts
      ADD CONSTRAINT ck_accounts_balance_sheet_category
      CHECK (balance_sheet_category IN ('balance_sheet', 'off_balance_sheet'));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'accounts'::regclass
      AND attname = 'parent_code'
      AND NOT attisdropped
  ) THEN
    UPDATE accounts child
    SET parent_id = parent.id
    FROM accounts parent
    WHERE child.organization_id = parent.organization_id
      AND child.parent_code = parent.code
      AND child.parent_id IS DISTINCT FROM parent.id;

    ALTER TABLE accounts DROP CONSTRAINT IF EXISTS fk_accounts_parent;
    ALTER TABLE accounts DROP CONSTRAINT IF EXISTS ck_accounts_parent_hierarchy;
    ALTER TABLE accounts DROP COLUMN parent_code;
  END IF;

  SELECT attnum INTO v_id_attnum
  FROM pg_attribute
  WHERE attrelid = 'accounts'::regclass
    AND attname = 'id'
    AND NOT attisdropped;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'accounts'::regclass
      AND contype = 'p'
      AND array_length(conkey, 1) = 1
      AND v_id_attnum = ANY (conkey)
  ) THEN
    SELECT conname INTO v_parent_key
    FROM pg_constraint
    WHERE conrelid = 'accounts'::regclass
      AND contype = 'p';

    IF v_parent_key IS NOT NULL THEN
      EXECUTE format('ALTER TABLE accounts DROP CONSTRAINT %I', v_parent_key);
    END IF;

    ALTER TABLE accounts ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'accounts'::regclass
      AND conname = 'uq_accounts_organization_id_id'
  ) THEN
    ALTER TABLE accounts
      ADD CONSTRAINT uq_accounts_organization_id_id UNIQUE (organization_id, id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'accounts'::regclass
      AND conname = 'ck_accounts_parent_shape'
  ) THEN
    ALTER TABLE accounts
      ADD CONSTRAINT ck_accounts_parent_shape
      CHECK (
        (parent_id IS NULL AND strpos(code, '.') = 0)
        OR (parent_id IS NOT NULL AND strpos(code, '.') > 0)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'accounts'::regclass
      AND conname = 'fk_accounts_parent'
  ) THEN
    ALTER TABLE accounts
      ADD CONSTRAINT fk_accounts_parent
      FOREIGN KEY (organization_id, parent_id)
      REFERENCES accounts (organization_id, id)
      ON DELETE RESTRICT;
  END IF;
END
$$;

ALTER TABLE accounts DROP CONSTRAINT IF EXISTS ck_accounts_type;
UPDATE accounts
SET type = CASE type WHEN 'L' THEN 'P' WHEN 'A/L' THEN 'B' END
WHERE type IN ('L', 'A/L');
ALTER TABLE accounts
  ALTER COLUMN type TYPE varchar(1),
  ADD CONSTRAINT ck_accounts_type CHECK (type IN ('A', 'P', 'B'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_organization_code_ci
  ON accounts (organization_id, lower(code));

CREATE INDEX IF NOT EXISTS ix_accounts_parent
  ON accounts (organization_id, parent_id)
  WHERE parent_id IS NOT NULL;

CREATE OR REPLACE FUNCTION fn_accounts_validate_parent()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_parent_code text;
BEGIN
  IF TG_OP = 'UPDATE'
    AND NEW.code IS DISTINCT FROM OLD.code
    AND EXISTS (SELECT 1 FROM accounts WHERE parent_id = OLD.id) THEN
    RAISE EXCEPTION 'Cannot change an account code while it has sub-accounts';
  END IF;

  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT code INTO v_parent_code
  FROM accounts
  WHERE organization_id = NEW.organization_id
    AND id = NEW.parent_id;

  IF v_parent_code IS NULL
    OR NEW.code NOT LIKE v_parent_code || '.%'
    OR length(NEW.code) - length(replace(NEW.code, '.', '')) <>
      length(v_parent_code) - length(replace(v_parent_code, '.', '')) + 1 THEN
    RAISE EXCEPTION 'An account parent must be the immediate parent in the same organization';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_accounts_validate_parent ON accounts;
CREATE TRIGGER trg_accounts_validate_parent
  BEFORE INSERT OR UPDATE ON accounts
  FOR EACH ROW
  EXECUTE FUNCTION fn_accounts_validate_parent();

DROP TRIGGER IF EXISTS trg_accounts_updated_at ON accounts;
CREATE TRIGGER trg_accounts_updated_at
  BEFORE UPDATE ON accounts
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

COMMIT;
