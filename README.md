# Novavex Frontend

This project now uses a feature-driven React structure designed for an ERP that must remain modular, scalable, and easy to extend.

## Directory structure

```text
src/
├── assets/          # Global static assets
├── components/      # Shared UI building blocks
├── config/          # Global configuration and architecture metadata
├── context/         # Global React context objects
├── features/        # Isolated ERP modules
│   ├── dashboard/
│   ├── financial/
│   ├── accounting/
│   ├── inventory/
│   └── crm/
├── hooks/           # Reusable hooks
├── lib/             # Shared library integration points
├── providers/       # Application-wide providers
├── routes/          # Route composition entry points
├── services/        # Shared service layer
├── types/           # Global TypeScript types
├── utils/           # Shared utility helpers
├── App.tsx
└── main.tsx
```

## Authentication and authorization architecture

- **Authentication** calls the `NovavexWA` backend's `LoginController` (see
  `src/features/authentication/api/loginApi.ts`):
  - `POST /api/api/login` + `/api/api/login/verify` for sign-in (password check,
    then an emailed 6-digit MFA code).
  - `POST /api/api/login/users` + `/api/api/login/users/verify` for account
    creation (emailed verification code, full name, and password).
  - The backend double-prefixes routes (`UsePathBase("/api")` on top of the
    controller's own `api/[controller]` route), so both `/api` segments are
    required; see `NovavexWA.Tests/LoginServiceTests.cs`.
  - The dev server proxies `/api` to the backend (`vite.config.ts`,
    override with `VITE_BACKEND_URL`) since the backend does not configure CORS.
  - The returned access token is a short-lived (15 minute) JWT; its claims
    (roles, scopes, user attributes) are decoded client-side to populate the
    session shown in the UI. There is currently no refresh-token endpoint.
- **Authorization** is enforced via combined **RBAC + ABAC** policies:
  - RBAC with role checks (`super_admin`, `cto`, etc.)
  - ABAC with attribute checks (`department`, `region`, `tenantId`, `clearanceLevel`)
- Route-level access is handled in `src/routes/AppRoutes.tsx` via `isAuthorized`.
- Cross-feature policy evaluation is centralized in `src/services/authorization.ts`.

## Feature anatomy

The `inventory` feature is intentionally structured as the reference module:

```text
src/features/inventory/
├── api/
├── components/
├── hooks/
├── pages/
├── types/
├── utils/
└── index.ts
```

Only the public contract is exported from each feature barrel. For example, `src/features/inventory/index.ts` exposes the page component and public types while keeping internals private to the module.

For record add/edit dialogs, `RecordFormCard` from `@/components` renders a
responsive grid from `RecordFormField` descriptors. Each descriptor supplies
the field name, label, type, value and change handler, and can configure
visibility, read-only state, column spans, display order, and validation.
Set `order` to a number to control field placement (lower values first).
Omitted orders default to the field's zero-based array index; equal orders
preserve array order. Rendering and keyboard navigation follow this order
without changing the supplied array. Supported types are
text, number, date, email, select, and checkbox. Native validation rules are
applied to the input; `validation.validate` can return a localized error string
to block submission. Hidden, disabled, and read-only fields are not custom
validated. The calling page owns field state and persistence; pass `isBusy` to
prevent closing or resubmitting while saving. The document page shows an
example.

In the document form, document types below 20 hide the asset, department,
extension duration, additional depreciation, custodian, additional remaining,
in-use, and inventory number fields. Hidden values are preserved when saving.
The document form and grid show Composed as a checkbox. An unspecified value
appears unchecked and remains unspecified unless the checkbox is changed.

Pass `tabs={[{ id: 'general', label: 'General' }, { id: 'details', label: 'Details' }]}`
to `RecordFormCard` and set `tabId: 'details'` on a field descriptor to choose
its tab. Tab array order determines display order; labels can be localized
text or React nodes. Fields without `tabId` use the first tab. Tab IDs must be
unique and field tab IDs must match a configured tab. Without tabs, all visible
fields share the original grid. Switching tabs preserves values, and saving
validates all tabs and opens a tab containing an invalid field. Opening
the dialog starts on the first tab.

The asset registry's **Print / Save as PDF** action prints all saved assets
matching the applied filters, not just the current page. All registry columns
are split into sections, with inventory number and name repeated for each
section. The matching backend print endpoint must be deployed with the UI.
Boolean fields use checkboxes: existing unspecified values appear unchecked
and are saved as `false` when the asset is edited.
Selecting a classification copies its `depreciation_min` value exactly into the
editable depreciation duration; clearing the classification clears the duration.
No unit conversion is applied.
Exit date is read-only in the UI; editing another field preserves its existing
value. This UI restriction does not prevent updates through the API.

## Accounting preview

The accounting workspace loads and saves accounts through the backend accounts API.
Apply `db/accounting_schema.sql` and deploy the backend accounts controller before
using it. The default endpoint is `/api/accounting/accounts`; override it with
`VITE_ACCOUNTING_ACCOUNTS_API_BASE_URL` when needed. The selector loads accessible
organization names and primary membership from the accounts API, which verifies
access on each request; it does not depend on organization claims in the login token.

Journal entries, templates, settings, period locks and the session audit log
remain in-memory previews and disappear on reload or navigation away. They are
isolated per selected organization during the session. Journal role checks and
locks are UI safeguards only; journal authorization, immutable audit history,
persistence and period enforcement require a backend. Do not use this preview
for real accounting or statutory filing.

The account form includes balance-sheet classification and manually entered balance fields. These fields are independent of journal-derived balances and reports; they are not updated automatically. Account IDs and balances are transmitted as strings to preserve precision.

Entries must balance in a single currency; foreign exchange conversion is not supported. Reports based on journal activity can be exported as Excel-compatible CSV or printed to PDF. Reports requiring additional source data or fiscal mappings are identified as unavailable rather than presented as statutory reports.

## TypeScript guardrails

- `strict` mode is enabled
- `@/` path aliases are configured for both TypeScript and Vite
- Shared app wiring flows through `providers/` and `routes/`

## Available scripts

- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm run preview`
