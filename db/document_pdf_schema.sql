-- PostgreSQL 14+. Run after auth_schema.sql and user_management_schema.sql.
BEGIN;

CREATE TABLE IF NOT EXISTS inventory_document_pdfs (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  uploaded_by uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  file_name text NOT NULL,
  content_type text NOT NULL DEFAULT 'application/pdf' CHECK (content_type = 'application/pdf'),
  pdf_data bytea NOT NULL CHECK (octet_length(pdf_data) BETWEEN 1 AND 10485760),
  extracted_text text,
  mistral_result jsonb CHECK (jsonb_typeof(mistral_result) = 'object'),
  mistral_model text,
  processing_status text NOT NULL DEFAULT 'uploaded'
    CHECK (processing_status IN ('uploaded', 'text_extracted', 'completed', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (processing_status <> 'text_extracted' OR extracted_text IS NOT NULL),
  CHECK (processing_status <> 'completed' OR
    (extracted_text IS NOT NULL AND mistral_result IS NOT NULL AND mistral_model IS NOT NULL)),
  CHECK (processing_status <> 'failed' OR error_message IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS ix_inventory_document_pdfs_organization
  ON inventory_document_pdfs (organization_id, created_at DESC);

COMMIT;
