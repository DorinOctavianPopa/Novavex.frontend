# Authentication database schema

## Inventory asset registry

Run `auth_schema.sql`, `user_management_schema.sql`, then
`inventory_schema.sql` and `personnel_schema.sql` against PostgreSQL 14 or newer for a fresh inventory
schema. Assets use generated bigint IDs. Existing UUID-based inventory
schemas are rejected; this script does not migrate them or their audit links.
Existing `assets.unit_code` values are discarded when the column is dropped;
the existing `organization_id` is retained. The script recreates the
`asset_registry` view if it exposes `unit_code`, so dependencies on that view
must be removed explicitly first, and its grants must be restored afterward.
The script seeds `asset_classifications` from the 599 rows of the `Clasificare`
worksheet. `assets.classification_id` references its workbook ID; it is
unrelated to the legacy `assets.classification` enum. Other lookup IDs remain
external codes. Classification IDs are generated integers; seed rows retain
their workbook IDs and are not overwritten on reruns. The identity sequence is
advanced past seeded and existing IDs without moving it backwards.

Existing text classification IDs are migrated to integers only when every ID
is a canonical decimal integer within the 32-bit range. Reconcile non-numeric,
out-of-range, or non-canonical IDs (such as `001`) and their references before
running the script. Numeric unmatched asset references remain in place. The
migration recreates `asset_registry` when it contains `classification_id`;
remove dependent objects first and restore view grants afterward. Other
dependencies on the changed columns must be handled explicitly. The script
runs in a transaction and rolls back if migration fails.

The same migration converts `assets.unit_of_measure_id` to an integer foreign
key referencing `inventory_units.id`. Matching canonical IDs are retained;
non-numeric, non-canonical, out-of-range, and unmatched values are cleared.
When the existing `asset_registry` view exposes the old text column, it is
recreated; remove dependent objects first and restore view grants afterward.

The foreign key is installed `NOT VALID` to preserve existing unmatched IDs;
new and changed classification IDs must exist. Find existing mismatches with:

```sql
SELECT a.id, a.classification_id FROM assets a
LEFT JOIN asset_classifications c ON c.id = a.classification_id
WHERE a.classification_id IS NOT NULL AND c.id IS NULL;
```

After resolving mismatches, enforce it for all rows with
`ALTER TABLE assets VALIDATE CONSTRAINT fk_assets_classification_id;`.
Date-valued workbook codes and family values are preserved as ISO text, not
reconstructed. Literal `NULL` text in the workbook remains text.

Units of measure are a global lookup in `inventory_units`. The directed
`inventory_unit_conversions` table stores a positive decimal multiplier:
target quantity = source quantity × factor. Reverse conversions are separate
entries; the application does not automatically calculate conversions.
`assets.unit_of_measure_id` is an integer foreign key to `inventory_units.id`.
The migration converts matching legacy numeric IDs and clears unmatched,
non-canonical, or out-of-range values. The asset API and unit selector exchange
integer IDs; deleting a unit referenced by any asset or conversion is prohibited.
The frontend derives the units endpoint from `VITE_ASSETS_API_BASE_URL` when it
ends in `/assets`; set `VITE_UNITS_API_BASE_URL` explicitly for other layouts.

`personnel_schema.sql` creates the organization-specific `inventory_personnel`
catalog and the composite foreign key for `assets.custodian_id`. The asset field
remains text; the foreign key is `NOT VALID` to preserve unmatched legacy IDs
while requiring new and changed values to belong to the asset's organization.
Generated IDs start above existing numeric custodian IDs to avoid accidental
matches. If a legacy ID is `2147483647`, reconcile it before creating personnel.
Assigned personnel cannot be deleted. Reconcile unmatched rows before running
`ALTER TABLE assets VALIDATE CONSTRAINT fk_assets_custodian_id`.
The frontend derives the personnel endpoint from `VITE_ASSETS_API_BASE_URL`
when it ends in `/assets`; set `VITE_PERSONNEL_API_BASE_URL` for other layouts.

`asset_locations_schema.sql` creates the global `asset_locations` catalog.
The inventory Locations page expects `GET`, `POST`, `PUT /<id>` and
`DELETE /<id>` operations at `/api/inventory/locations`; set
`VITE_LOCATIONS_API_BASE_URL` when the endpoint differs.

### Warehouses

Run `warehouse_schema.sql` after authentication, user management, inventory and
personnel schemas. The matching script is also included in the ASP.NET backend.
It creates organization-scoped `inventory_warehouses` with a generated integer
primary key, required text `name` (100 characters) and `code` (50 characters),
`active` (default true), and a required integer `custodian_id` referencing
personnel in the same organization. Codes are unique within the organization,
case-insensitively and ignoring surrounding spaces. Assigned personnel cannot
be deleted until the warehouse is reassigned or deleted; inactive personnel
remain selectable and are labeled.

The Inventory **Warehouses** page at `/inventory/warehouses` uses the shared Grid
and RecordFormCard for CRUD. Select an organization, create personnel first if
necessary, then add a warehouse. The API uses GET/POST at
`/api/inventory/warehouses?organizationId=<uuid>` and PUT/DELETE at
`/api/inventory/warehouses/<id>?organizationId=<uuid>`. Writes require inventory
write permission; all operations require active organization membership.
The backend maintains `created_at`, `updated_at`, `created_by`, and `updated_by`;
audit fields are displayed read-only and cannot be supplied by clients.
Deletion is permanent. Apply the schema before deploying the backend and UI.

The frontend derives the warehouses endpoint from `VITE_ASSETS_API_BASE_URL`
when it ends in `/assets`; otherwise set `VITE_WAREHOUSES_API_BASE_URL`.

Run `document_schema.sql` after `inventory_schema.sql`, `accounting_schema.sql`,
and `warehouse_schema.sql` to create organization-
scoped document snapshots and a global document-type lookup. Existing document
types and their references require manual reconciliation before applying the
new seed, because old and new IDs can overlap with different meanings. The
script does not migrate document-type IDs. The separate asset reference must belong to the same
organization; `legacy_asset_id` preserves the workbook's `IDMijlocFix`.
The script seeds the document types without overwriting existing IDs and
does not import document rows. Saving or deleting a document does not modify
an asset; asset updates will be implemented separately.
The frontend derives the documents endpoint from `VITE_ASSETS_API_BASE_URL`
when it ends in `/assets`; set `VITE_DOCUMENTS_API_BASE_URL` for other layouts.

Both assets and document snapshots require `depreciation_method`. The database
default is `Straight-Line`; the other accepted values are `Declining Balance`,
`Accelerated`, and `Units of Production`. Their forms use the same options.
Apply the updated `inventory_schema.sql` and `document_schema.sql` before the UI.
Existing NULL values are set to `Straight-Line`. Other existing values must be
reconciled manually before applying the respective script; invalid non-NULL
values cause the transaction to fail rather than being overwritten.

Documents have an optional integer `warehouse_id` referencing a warehouse in
the same organization. Applying the updated document schema adds this column
to existing tables, leaving existing documents unassigned. The API exchanges
`warehouseId` as an integer or null; POST/PUT accept it and GET includes it in
`fields`. Choose or clear the warehouse in the document form's **Document** tab.
The grid displays its code and name; inactive warehouses remain selectable and
are labeled. This reference does not update warehouse or asset data.
Deleting a referenced warehouse returns 409 until the documents are reassigned,
cleared, or deleted. Apply the schemas before deploying the matching API and UI.

The five document account fields (`depreciation_account`, `expense_account`,
`fixed_asset_account`, `transfer_account`, and `superior_transfer_account`) are
nullable bigint references to accounts in the same organization. **Back up
documents before migration:** legacy text values are matched to account codes
case-insensitively after trimming; unmatched values, including blanks, are
cleared. The script reports the number cleared for each field. Account IDs are
sent as decimal strings; archived accounts remain available and are labeled.
Inventory users can see the code, name, ID, and archived status of accounts
for their organizations without a finance role.

### Accounting accounts

Run `accounting_schema.sql` after `auth_schema.sql` and
`user_management_schema.sql`. It creates the organization-scoped `accounts`
table used by the accounting module. Each account has an autogenerated numeric
`id` primary key. Account codes are unique per organization without regard to
case; dotted sub-account codes reference their immediate parent through
`parent_id`, which must belong to the same organization. The script migrates
existing `parent_code` links to `parent_id`. Account types are `A` (Active),
`P` (Passive), or `B` (Bifunctional); existing `L` and `A/L` values are
migrated to `P` and `B`, respectively. The nullable `balance_sheet_category`
column accepts `balance_sheet` or `off_balance_sheet`; existing accounts remain
unclassified until assigned.

Accounts also have nullable numeric columns for opening and previous debit and
credit balances, debit and credit turnover, and a closing balance. These values
are stored on the account; the schema does not calculate them or track periods.
Existing accounts retain `NULL` values until populated.

### Scanned inventory document attachments

Apply the updated `document_schema.sql` before deploying the backend and frontend.
It adds nullable `scanned_pdf` (`bytea`) and `scanned_pdf_file_name` columns to
`inventory_documents`, including on existing tables. Each document can store
one PDF up to 10 MiB; existing documents start without an attachment.
Save the document first, then use **Attach / replace PDF** in its grid row.
Click the file name to download it, or open the attachment dialog to remove it.
Replacing a PDF overwrites the previous attachment; deleting the document also
deletes its PDF. Ordinary document edits preserve the attachment.

`PUT /api/inventory/documents/<id>/scan?organizationId=<uuid>` accepts multipart
`file`; `GET` downloads the PDF and `DELETE` removes only the attachment.
All operations require active organization membership; downloads require
inventory read permission and mutations also require inventory write permission.
The list exposes `scannedPdfFileName`, not PDF bytes. Scanned attachments are
stored locally without OCR or external AI calls, independently of invoice processing.
Protect stored scans with database access controls, encrypted backups and retention policies.

### PDF invoice processing

Run `document_pdf_schema.sql` after `auth_schema.sql` and
`user_management_schema.sql`. It creates the separate, organization-scoped
`inventory_document_pdfs` table. The original PDF (`bytea`), extracted text,
Mistral result (`jsonb`), model, uploader, status and failure message are stored
in the same row. The matching script is also included in the ASP.NET backend.

The Documents page's **Upload PDF** action posts multipart form data (`file`)
to `POST /api/inventory/documents/pdfs?organizationId=<uuid>` using the existing
Bearer token. It requires inventory write permission and active membership in
the selected organization. `GET /api/inventory/documents/pdfs/<id>?organizationId=<uuid>`
returns the saved text, JSON, status and error under inventory read permission.
These uploads do not create inventory snapshots or update assets.

Configure `Mistral__ApiKey` and `Mistral__Model` as backend environment variables
(or `Mistral:ApiKey` / `Mistral:Model` through ASP.NET user secrets). Choose a
chat model supporting JSON mode and a context large enough for the document
plus the 16,000-token output budget. Never put the API key in frontend variables.
PdfPig 0.1.16 is a free Apache-2.0 library; Mistral API usage may incur charges.
Only extracted text is sent to Mistral, after the user confirms the upload.
Ensure the document is authorized for external processing and apply appropriate
database access, backup encryption and retention policies.

Limits: 10 MiB, 100 pages, 120,000 extracted characters, a three-minute Mistral
timeout and a 2 MiB response. Oversized input is rejected rather than truncated.
Pages without a text layer (scans) are rendered with PDFium (Docnet.Core) and
read locally by the free Tesseract OCR engine (default languages `ron+eng`); page
images are never sent to Mistral. At most 20 scanned pages are OCRed per upload,
with a two-minute timeout per page. Install Tesseract plus the `ron` and `eng`
language data on the backend host (see the backend `db/INVENTORY_API.md`). OCR
accuracy depends on scan quality. Password-protected or
unreadable PDFs fail explicitly. The PDF is committed before extraction, and
text before calling Mistral, so processing failures preserve existing stages.
The error response includes the saved PDF ID; failed uploads remain queryable.
An interrupted server/database can leave an `uploaded` or `text_extracted` row;
processing is synchronous, with no background recovery or automatic retries.
Re-uploading creates a new row.

In development, browser console debug logs (`[api] PDF ...`) show upload size,
timing, response validation checks, extracted character/item counts and HTTP
failure status. Enable the console's Debug/Verbose level to view them. These
logs exclude tokens, file names, document text and JSON contents.

JSON includes document type/number/date, issuer, recipient, currency, totals,
all detailed line items and other relevant invoice information. Missing values
are null, amounts are requested as decimal strings, and truncated/invalid
responses are rejected. JSON structure is validated, but AI accuracy and item
completeness still require human review before accounting use.
Environment=Mistral**ApiKey=mstrl_Jpz85uE2W1nDQtVhW0UYoc31ttY49Wgi_0rDXol
Environment=Mistral**Model=mistral-small-latest

Deploy the matching inventory API and frontend together after applying the
script: asset IDs and the previous classification/status API contract changed.

`auth_schema.sql` is a PostgreSQL 14+ script that backs the login/authentication
model documented in the root [README.md](../README.md#authentication-and-authorization-architecture)
and served by the `NovavexWA` backend's `LoginController`/`LoginService`, which
[`AppContextProvider`](../src/context/AppContextProvider.tsx) calls through
[`loginApi`](../src/features/authentication/api/loginApi.ts).

## Applying the script

```sh
psql "$DATABASE_URL" -f db/auth_schema.sql
```

The script is idempotent (guarded `CREATE ... IF NOT EXISTS` / `DO` blocks) and
wrapped in a single transaction, so it can be re-run safely, including as a
baseline migration.

## What it creates

| Concern        | Tables / objects                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core identity  | `users`, `user_attributes` (ABAC: tenant, region, department, clearance level)                                                                      |
| RBAC           | `auth_role` enum, `user_roles`                                                                                                                      |
| Scopes         | `scopes`, `role_scopes`, `user_scopes`, `get_effective_scopes()`                                                                                    |
| Sessions       | `refresh_tokens` (hashed, httpOnly-cookie backed); access tokens are short-lived JWTs and are **not** persisted                                     |
| Sign-up MFA    | `pending_sign_ups` holds submitted sign-up details until the emailed code is verified; `fn_complete_sign_up()` promotes a verified row into `users` |
| Sign-in MFA    | `mfa_challenges` (shared table, `purpose` discriminates `sign_in` vs `sign_up`)                                                                     |
| Password reset | `password_reset_tokens`                                                                                                                             |
| Audit          | `auth_audit_log`                                                                                                                                    |
| Convenience    | `user_session_profile` view (roles + effective scopes per user), `cleanup_expired_auth_artifacts()` for scheduled housekeeping                      |

Seed data pre-populates the `dashboard:read`, `inventory:read`,
`inventory:write`, and `financial:read` scopes with the same role mappings
enforced client-side in `src/routes/AppRoutes.tsx` and
`src/features/dashboard/pages/DashboardPage.tsx`. Extend `scopes`/`role_scopes`
as new feature modules add their own `AccessPolicy` checks.

## Notes for the application layer

- Store only password **hashes** (bcrypt/argon2) in `users.password_hash` and
  `pending_sign_ups.password_hash` — never plaintext.
- Store only a hash (e.g. SHA-256) of refresh tokens and MFA codes, never the
  raw value, mirroring `token_hash` / `code_hash` columns.
- One active MFA challenge is enforced per subject via partial unique indexes,
  matching the single `mfaChallenge` / `signUpMfaChallenge` state kept
  client-side today.
- Run `SELECT cleanup_expired_auth_artifacts();` on a schedule (e.g. `pg_cron`)
  to purge expired pending sign-ups, MFA challenges, refresh tokens, and
  password reset tokens.

if document_type_id<20 then next fields will be hidden: asset_id, department_id,extension_duration,additional_depreciated,custodian_id,additional_remaining,in_use,inventory_number
