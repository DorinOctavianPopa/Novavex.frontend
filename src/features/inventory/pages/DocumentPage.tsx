import { useCallback, useState } from "react";
import AccountBalanceOutlinedIcon from "@mui/icons-material/AccountBalanceOutlined";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import EditIcon from "@mui/icons-material/Edit";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import { useTranslation } from "react-i18next";

import { Grid, RecordFormCard } from "@/components";
import type { GridColumn, RecordFormField } from "@/components";
import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { useAppContext } from "@/context";
import {
  fetchAssetClassifications,
  fetchAssetsForPrint,
  fetchInventoryOrganizations,
} from "@/features/inventory/api/assetsApi";
import {
  deleteDocument,
  downloadDocumentScan,
  fetchDocumentAccounts,
  fetchDocuments,
  fetchDocumentTypes,
  saveDocument,
  saveDocumentScan,
  removeDocumentScan,
  uploadDocumentPdf,
} from "@/features/inventory/api/documentsApi";
import type { ProcessedPdf } from "@/features/inventory/api/documentsApi";
import { fetchWarehouses } from "@/features/inventory/api/warehousesApi";
import { defaultDepreciationMethod, depreciationMethods, isDepreciationMethod } from "@/features/inventory/types/depreciationMethods";
import { documentFields, isDocumentFieldVisibleForType } from "@/features/inventory/types/documentFields";
import type {
  DocumentFields,
  DocumentForm,
  InventoryDocument,
} from "@/features/inventory/types/documentFields";
import type { AssetClassification } from "@/features/inventory/types";
import { useApiQuery } from "@/hooks";
import { inventoryWritePolicy, isAuthorized } from "@/services";

const documentTabLayout: Partial<
  Record<
    keyof DocumentFields,
    Pick<RecordFormField, "order" | "columnSpan" | "width">
  >
> = {
  documentTypeId: { order: 0, columnSpan: { sm: 2, lg: 3 }, width: 300 },
  documentNumber: { order: 1 },
  documentDate: { order: 2, columnSpan: { sm: 1, lg: 2 }, width: 200 },
  commissioningDate: { order: 3 },
  receivingCommission: { order: 4, columnSpan: { sm: 2, lg: 3 } },
  warehouseId: { order: 5, width: 300 },
};

const accountsTabFields = new Set<keyof DocumentFields>([
  "depreciationAccount",
  "fixedAssetAccount",
  "expenseAccount",
  "superiorTransferAccount",
  "transferAccount",
]);

const generalCardFields = new Set<keyof DocumentFields>([
  "classificationId",
  "inventoryValue",
  "depreciationMethod",
  "monthlyDepreciation",
  "annualDepreciation",
  "name",
]);

const hiddenDocumentFieldKeys = new Set<keyof DocumentFields>([
  "unitCode",
  "legacyBkId",
  "legacyAssetId",
  "deleted",
]);

const accountFieldKeys = new Set<string>(
  documentFields
    .filter((field) => field.kind === "account")
    .map((field) => field.key),
);

function toForm(fields?: DocumentFields): DocumentForm {
  const now = new Date();
  const currentDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return Object.fromEntries(
    documentFields.map(({ key, kind }) => {
      const value = fields?.[key];
      const defaultValue = !fields && kind === "date"
        ? currentDate
        : !fields && key === "depreciationMethod"
          ? defaultDepreciationMethod
          : "";
      return [key, value == null ? defaultValue : String(value)];
    }),
  ) as DocumentForm;
}

function toFields(form: DocumentForm): DocumentFields {
  return Object.fromEntries(
    documentFields.map(({ key, kind }) => {
      const value = form[key];
      return [
        key,
        value === ""
          ? null
          : kind === "integer" ||
              kind === "type" ||
              kind === "classification" ||
              kind === "warehouse"
            ? Number(value)
            : kind === "boolean"
              ? value === "true"
              : value,
      ];
    }),
  ) as DocumentFields;
}

export function DocumentPage() {
  const { t } = useTranslation();
  const { session } = useAppContext();
  const token = session?.accessToken ?? "";
  const canWrite = isAuthorized(session, inventoryWritePolicy);
  const [organizationId, setOrganizationId] = useState("");
  const organizationsFetcher = useCallback(
    (signal: AbortSignal) => fetchInventoryOrganizations(token, signal),
    [token],
  );
  const organizations = useApiQuery(token ? organizationsFetcher : null);
  const typesFetcher = useCallback(
    (signal: AbortSignal) => fetchDocumentTypes(token, signal),
    [token],
  );
  const types = useApiQuery(token ? typesFetcher : null);
  const classificationsFetcher = useCallback(
    (signal: AbortSignal) => fetchAssetClassifications(token, signal),
    [token],
  );
  const classifications = useApiQuery(token ? classificationsFetcher : null);
  const classificationOptions: readonly AssetClassification[] =
    classifications.data ?? [];
  const assetsFetcher = useCallback(
    (signal: AbortSignal) =>
      fetchAssetsForPrint(token, { organizationId }, signal),
    [token, organizationId],
  );
  const assets = useApiQuery(token && organizationId ? assetsFetcher : null);
  const accountsFetcher = useCallback(
    (signal: AbortSignal) =>
      fetchDocumentAccounts(token, organizationId, signal),
    [token, organizationId],
  );
  const accounts = useApiQuery(
    token && organizationId ? accountsFetcher : null,
  );
  const warehousesFetcher = useCallback(
    (signal: AbortSignal) => fetchWarehouses(token, organizationId, signal),
    [token, organizationId],
  );
  const warehouses = useApiQuery(
    token && organizationId ? warehousesFetcher : null,
  );
  const documentsFetcher = useCallback(
    (signal: AbortSignal) => fetchDocuments(token, organizationId, signal),
    [token, organizationId],
  );
  const documents = useApiQuery(
    token && organizationId ? documentsFetcher : null,
  );
  const [form, setForm] = useState<DocumentForm>(() => toForm());
  const [editing, setEditing] = useState<InventoryDocument | null>(null);
  const [open, setOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<InventoryDocument | null>(
    null,
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [processedPdf, setProcessedPdf] = useState<ProcessedPdf | null>(null);
  const [scanDocument, setScanDocument] = useState<InventoryDocument | null>(
    null,
  );
  const [scanFile, setScanFile] = useState<File | null>(null);

  async function processPdf() {
    if (!pdfFile) {
      setError(t("inventoryPage.documents.pdfChoose"));
      return;
    }
    setIsBusy(true);
    setError(null);
    setProcessedPdf(null);
    try {
      setProcessedPdf(await uploadDocumentPdf(token, organizationId, pdfFile));
      setPdfFile(null);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsBusy(false);
    }
  }

  async function run(operation: () => Promise<void>, onSuccess: () => void) {
    setIsBusy(true);
    setError(null);
    try {
      await operation();
      onSuccess();
      documents.refetch();
    } catch (cause: unknown) {
      setPendingDelete(null);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsBusy(false);
    }
  }

  function display(document: InventoryDocument, key: keyof DocumentFields) {
    const value = document.fields[key];
    if (value === null) return "—";
    if (key === "depreciationMethod") {
      const method = depreciationMethods.find((item) => item.value === value);
      return method ? t(`inventoryPage.registry.depreciationMethods.${method.label}`) : String(value);
    }
    if (key === "documentTypeId") {
      const type = types.data?.find((item) => item.id === value);
      return type ? type.name : String(value);
    }
    if (key === "assetId") {
      const asset = assets.data?.find((item) => item.id === value);
      return asset ? `${asset.inventoryNumber} - ${asset.name}` : String(value);
    }
    if (key === "warehouseId") {
      const warehouse = warehouses.data?.find((item) => item.id === value);
      return warehouse
        ? `${warehouse.code} - ${warehouse.name}${warehouse.active ? "" : ` (${t("inventoryPage.warehouses.inactive")})`}`
        : String(value);
    }
    if (key === "classificationId") {
      const classification = classificationOptions.find(
        (item) => String(item.id) === String(value),
      );
      return classification?.name
        ? `${value} - ${classification.name}`
        : String(value);
    }
    if (accountFieldKeys.has(key)) {
      const account = accounts.data?.find((item) => item.id === value);
      return account
        ? `${account.code} - ${account.name}${account.archived ? ` (${t("inventoryPage.documents.accountArchived")})` : ""}`
        : String(value);
    }
    if (typeof value === "boolean")
      return t(
        value ? "inventoryPage.registry.yes" : "inventoryPage.registry.no",
      );
    return String(value);
  }

  const columns: GridColumn<InventoryDocument>[] = [
    { key: "id", header: t("inventoryPage.documents.id"), accessor: "id" },
    {
      key: "scannedPdf",
      header: t("inventoryPage.documents.scanTitle"),
      render: (document) => (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
          }}
        >
          {document.scannedPdfFileName ? (
            <Button
              disabled={isBusy}
              onClick={() => {
                void run(
                  () => downloadDocumentScan(token, organizationId, document),
                  () => {},
                );
              }}
            >
              {document.scannedPdfFileName}
            </Button>
          ) : (
            "—"
          )}
          {canWrite ? (
            <Button
              size="small"
              startIcon={<UploadFileIcon />}
              disabled={isBusy}
              onClick={() => {
                setScanDocument(document);
                setScanFile(null);
                setError(null);
              }}
            >
              {t("inventoryPage.documents.scanManage")}
            </Button>
          ) : null}
        </Box>
      ),
    },
    ...documentFields.map(({ key }) => ({
      key,
      header: t(`inventoryPage.documents.fields.${key}`),
      width: "12rem",
      render: (document: InventoryDocument) => key === "composed" ? (
        <Checkbox
          size="small"
          checked={document.fields.composed === true}
          disabled
          slotProps={{ input: { "aria-label": t("inventoryPage.documents.fields.composed") } }}
        />
      ) : display(document, key),
    })),
  ];

  const visibleDocumentFields = documentFields.filter(
    ({ key }) => !hiddenDocumentFieldKeys.has(key),
  );
  const formFields: RecordFormField[] = documentFields.map(({ key, kind }) => {
    const visible = !hiddenDocumentFieldKeys.has(key) &&
      isDocumentFieldVisibleForType(key, form.documentTypeId);
    const visibleFieldIndex = visibleDocumentFields.findIndex(
      (field) => field.key === key,
    );
    const layout = documentTabLayout[key];
    const tabId = layout
      ? "document"
      : accountsTabFields.has(key)
        ? "accounts"
        : generalCardFields.has(key) || visibleFieldIndex < 30
          ? "general"
          : "workplace";
    const card = tabId === "general"
      ? generalCardFields.has(key)
        ? {
          id: "asset-details",
          title: t("inventoryPage.documents.generalCards.assetDetails"),
          icon: <Inventory2OutlinedIcon fontSize="small" />,
          order: 0,
        }
        : {
          id: "other-fields",
          title: t("inventoryPage.documents.generalCards.otherFields"),
          icon: <ListAltOutlinedIcon fontSize="small" />,
          order: 1,
        }
      : undefined;

    const label = t(`inventoryPage.documents.fields.${key}`);
    const value = form[key];
    const onChange = (newValue: string) => {
      setForm((current) => ({
        ...current,
        [key]: newValue,
      }));
    };
    if (key === "composed") {
      return {
        name: key, label, visible, tabId,
        ...(card ? { card } : {}),
        type: "checkbox",
        value: value === "true",
        onChange: (checked: boolean) => { onChange(String(checked)); },
      };
    }
    if (key === "depreciationMethod") {
      return {
        name: key, label, value, onChange, visible, tabId,
        ...(card ? { card } : {}),
        type: "select", required: true,
        options: [
          ...(!isDepreciationMethod(value) ? [{ value, label: value || "—", disabled: true }] : []),
          ...depreciationMethods.map((method) => ({
            value: method.value,
            label: t(`inventoryPage.registry.depreciationMethods.${method.label}`),
          })),
        ],
        validation: {
          validate: (selected: string) => isDepreciationMethod(selected)
            ? undefined : t("inventoryPage.registry.errors.depreciationMethod"),
        },
      };
    }
    if (
      kind === "asset" ||
      kind === "type" ||
      kind === "classification" ||
      kind === "account" ||
      kind === "warehouse" ||
      kind === "boolean"
    ) {
      const options = [{ value: "", label: "—" }];
      if (kind === "asset") {
        if (value && !assets.data?.some((asset) => asset.id === value))
          options.push({ value, label: value });
        options.push(
          ...(assets.data ?? []).map((asset) => ({
            value: asset.id,
            label: `${asset.inventoryNumber} - ${asset.name}`,
          })),
        );
      } else if (kind === "account") {
        if (value && !accounts.data?.some((item) => item.id === value))
          options.push({ value, label: value });
        options.push(
          ...(accounts.data ?? []).map((item) => ({
            value: item.id,
            label: `${item.code} - ${item.name}${item.archived ? ` (${t("inventoryPage.documents.accountArchived")})` : ""}`,
          })),
        );
      } else if (kind === "warehouse") {
        if (value && !warehouses.data?.some((item) => String(item.id) === value))
          options.push({ value, label: value });
        options.push(
          ...(warehouses.data ?? []).map((item) => ({
            value: String(item.id),
            label: `${item.code} - ${item.name}${item.active ? "" : ` (${t("inventoryPage.warehouses.inactive")})`}`,
          })),
        );
      } else if (kind === "type") {
        options.push(
          ...(types.data ?? []).map((item) => ({
            value: String(item.id),
            label: item.name,
          })),
        );
      } else if (kind === "classification") {
        if (
          value &&
          !classificationOptions.some((item) => String(item.id) === value)
        )
          options.push({ value, label: value });
        options.push(
          ...classificationOptions.map((item) => ({
            value: String(item.id),
            label: item.name ? `${item.id} - ${item.name}` : String(item.id),
          })),
        );
      } else {
        options.push(
          { value: "true", label: t("inventoryPage.registry.yes") },
          { value: "false", label: t("inventoryPage.registry.no") },
        );
      }
      return {
        name: key,
        label,
        value,
        onChange,
        visible,
        disabled:
          (kind === "classification" && !classifications.data) ||
          (kind === "warehouse" && !warehouses.data),
        tabId,
        type: "select",
        options,
        ...layout,
        ...(card ? { card } : {}),
      };
    }
    return {
      name: key,
      label,
      value,
      onChange,
      type: kind === "integer" ? "number" : kind === "date" ? "date" : "text",
      visible,
      tabId,
      required: key === "inventoryValue",
      ...(card ? { card } : {}),
      ...layout,
      ...(key === "receivingCommission" ? { multiline: true, rows: 3 } : {}),
      validation:
        kind === "integer"
          ? { step: 1, min: -2147483648, max: 2147483647 }
          : kind === "decimal"
            ? { pattern: "-?[0-9]+(\\.[0-9]+)?" }
            : undefined,
      inputMode: kind === "decimal" ? "decimal" : undefined,
    };
  });

  return (
    <section
      className="asset-registry"
      aria-label={t("inventoryPage.documents.title")}
    >
      <div>
        <h2 className="asset-registry__title">
          {t("inventoryPage.documents.title")}
        </h2>
        <p className="asset-registry__description">
          {t("inventoryPage.documents.description")}
        </p>
      </div>
      {organizations.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={organizations.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.registry.organizationsLoadFailed")}{" "}
          {organizations.error}
        </Alert>
      ) : null}
      {types.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={types.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.documents.typesLoadFailed")} {types.error}
        </Alert>
      ) : null}
      {classifications.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={classifications.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.registry.classificationsLoadFailed")}{" "}
          {classifications.error}
        </Alert>
      ) : null}
      {assets.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={assets.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.documents.assetsLoadFailed")} {assets.error}
        </Alert>
      ) : null}
      {accounts.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={accounts.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.documents.accountsLoadFailed")} {accounts.error}
        </Alert>
      ) : null}
      {warehouses.error ? (
        <Alert severity="error" action={
          <Button color="inherit" onClick={warehouses.refetch}>{t("common.retry")}</Button>
        }>
          {t("inventoryPage.documents.warehousesLoadFailed")} {warehouses.error}
        </Alert>
      ) : null}
      {documents.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={documents.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.documents.loadFailed")} {documents.error}
        </Alert>
      ) : null}
      {error ? (
        <Alert
          severity="error"
          onClose={() => {
            setError(null);
          }}
        >
          {error}
        </Alert>
      ) : null}
      <TextField
        select
        size="small"
        sx={{ minWidth: 200, maxWidth: 350 }}
        label={t("inventoryPage.registry.organization")}
        value={organizationId}
        disabled={
          organizations.isLoading ||
          isBusy ||
          open ||
          pdfOpen ||
          scanDocument !== null
        }
        onChange={(event) => {
          setOrganizationId(event.target.value);
          setError(null);
        }}
      >
        <MenuItem value="">
          {t("inventoryPage.registry.selectOrganization")}
        </MenuItem>
        {organizations.data?.map((organization) => (
          <MenuItem key={organization.id} value={organization.id}>
            {organization.name}
          </MenuItem>
        ))}
      </TextField>
      {canWrite && organizationId ? (
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="contained"
            disabled={
              isBusy ||
              assets.isLoading ||
              types.isLoading ||
              accounts.isLoading ||
              !!assets.error ||
              !!types.error ||
              !accounts.data
            }
            onClick={() => {
              setEditing(null);
              setForm(toForm());
              setError(null);
              setOpen(true);
            }}
          >
            {t("inventoryPage.documents.add")}
          </Button>
          <Button
            variant="outlined"
            startIcon={<UploadFileIcon />}
            disabled={isBusy}
            onClick={() => {
              setPdfFile(null);
              setProcessedPdf(null);
              setError(null);
              setPdfOpen(true);
            }}
          >
            {t("inventoryPage.documents.pdfUpload")}
          </Button>
        </Box>
      ) : null}
      {organizationId ? (
        <Grid<InventoryDocument>
          key={`documents-${organizationId}-${documents.version}`}
          columns={columns}
          defaultData={documents.data ?? []}
          getRowKey={(document) => document.id}
          isLoading={documents.isLoading}
          loadingMessage={t("common.loading")}
          emptyMessage={t("inventoryPage.documents.empty")}
          actionsHeader={t("inventoryPage.units.actions")}
          renderCustomRowActions={
            canWrite
              ? (document) => (
                  <>
                    <Tooltip title={t("inventoryPage.units.edit")}>
                      <span>
                        <IconButton
                          size="small"
                          aria-label={t("inventoryPage.units.edit")}
                          disabled={
                            isBusy ||
                            assets.isLoading ||
                            types.isLoading ||
                            accounts.isLoading ||
                            !!assets.error ||
                            !!types.error ||
                            !accounts.data
                          }
                          onClick={() => {
                            setEditing(document);
                            setForm(toForm(document.fields));
                            setError(null);
                            setOpen(true);
                          }}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title={t("inventoryPage.units.delete")}>
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={isBusy}
                          aria-label={t("inventoryPage.units.delete")}
                          onClick={() => {
                            setPendingDelete(document);
                          }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </>
                )
              : undefined
          }
        />
      ) : null}
      <RecordFormCard
        open={open}
        title={t(
          editing
            ? "inventoryPage.documents.edit"
            : "inventoryPage.documents.add",
        )}
        fields={formFields}
        tabs={[
          { id: "document", label: t("inventoryPage.documents.tabs.document"), icon: <DescriptionOutlinedIcon fontSize="small" /> },
          { id: "general", label: t("inventoryPage.documents.tabs.general"), icon: <InfoOutlinedIcon fontSize="small" /> },
          { id: "accounts", label: t("inventoryPage.documents.tabs.accounts"), icon: <AccountBalanceOutlinedIcon fontSize="small" /> },
          {
            id: "workplace",
            label: t("inventoryPage.documents.tabs.workplace"),
            icon: <BusinessOutlinedIcon fontSize="small" />,
          },
        ]}
        error={error ?? warehouses.error}
        isBusy={isBusy}
        isSaveDisabled={
          !accounts.data || (form.warehouseId !== "" && !warehouses.data)
        }
        cancelLabel={t("common.cancel")}
        saveLabel={t("common.save")}
        onCancel={() => {
          setOpen(false);
        }}
        onSave={() => {
          void run(
            () =>
              saveDocument(token, organizationId, toFields(form), editing?.id),
            () => {
              setOpen(false);
              setEditing(null);
            },
          );
        }}
      />
      <Dialog
        open={scanDocument !== null}
        onClose={() => {
          if (!isBusy) {
            setScanDocument(null);
            setError(null);
          }
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{t("inventoryPage.documents.scanTitle")}</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            {t("inventoryPage.documents.scanNotice")}
          </Alert>
          {error ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          ) : null}
          {scanDocument?.scannedPdfFileName ? (
            <p>{scanDocument.scannedPdfFileName}</p>
          ) : null}
          <input
            type="file"
            accept=".pdf,application/pdf"
            disabled={isBusy}
            aria-label={t("inventoryPage.documents.pdfChoose")}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setScanFile(null);
              setError(null);
              if (
                file &&
                (!/\.pdf$/i.test(file.name) ||
                  file.size < 5 ||
                  file.size > 10 * 1024 * 1024)
              ) {
                setError(t("inventoryPage.documents.pdfInvalid"));
                event.target.value = "";
                return;
              }
              setScanFile(file);
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button
            disabled={isBusy}
            onClick={() => {
              setScanDocument(null);
              setError(null);
            }}
          >
            {t("common.cancel")}
          </Button>
          {scanDocument?.scannedPdfFileName ? (
            <Button
              color="error"
              disabled={isBusy}
              onClick={() => {
                void run(
                  () =>
                    removeDocumentScan(token, organizationId, scanDocument.id),
                  () => {
                    setScanDocument(null);
                  },
                );
              }}
            >
              {t("inventoryPage.documents.scanRemove")}
            </Button>
          ) : null}
          <Button
            variant="contained"
            disabled={isBusy || !scanFile}
            onClick={() => {
              if (!scanDocument || !scanFile) return;
              void run(
                () =>
                  saveDocumentScan(
                    token,
                    organizationId,
                    scanDocument.id,
                    scanFile,
                  ),
                () => {
                  setScanDocument(null);
                  setScanFile(null);
                },
              );
            }}
          >
            {t("common.save")}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={pdfOpen}
        onClose={() => {
          if (!isBusy) setPdfOpen(false);
        }}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{t("inventoryPage.documents.pdfUpload")}</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            {t("inventoryPage.documents.pdfNotice")}
          </Alert>
          {error ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          ) : null}
          {!processedPdf ? (
            <input
              type="file"
              accept=".pdf,application/pdf"
              disabled={isBusy}
              aria-label={t("inventoryPage.documents.pdfChoose")}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setPdfFile(null);
                setError(null);
                if (
                  file &&
                  (!/\.pdf$/i.test(file.name) ||
                    file.size === 0 ||
                    file.size > 10 * 1024 * 1024)
                ) {
                  setError(t("inventoryPage.documents.pdfInvalid"));
                  event.target.value = "";
                  return;
                }
                setPdfFile(file);
              }}
            />
          ) : (
            <>
              <Alert severity="success">
                {t("inventoryPage.documents.pdfSaved", {
                  id: processedPdf.id,
                  fileName: processedPdf.fileName,
                })}
              </Alert>
              <Box
                component="pre"
                sx={{
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  maxHeight: 400,
                  overflow: "auto",
                }}
              >
                {JSON.stringify(processedPdf.result, null, 2)}
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            disabled={isBusy}
            onClick={() => {
              setPdfOpen(false);
              setError(null);
            }}
          >
            {t("common.close")}
          </Button>
          {!processedPdf ? (
            <Button
              variant="contained"
              disabled={isBusy || !pdfFile}
              onClick={() => {
                void processPdf();
              }}
            >
              {t(
                isBusy
                  ? "inventoryPage.documents.pdfProcessing"
                  : "inventoryPage.documents.pdfProcess",
              )}
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>
      <ConfirmActionDialog
        open={pendingDelete !== null}
        title={t("inventoryPage.units.deleteTitle")}
        message={t("inventoryPage.documents.deleteConfirm")}
        confirmLabel={t("inventoryPage.units.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        isBusy={isBusy}
        onCancel={() => {
          setPendingDelete(null);
        }}
        onConfirm={() => {
          if (!pendingDelete) return;
          void run(
            () => deleteDocument(token, organizationId, pendingDelete.id),
            () => {
              setPendingDelete(null);
            },
          );
        }}
      />
    </section>
  );
}
