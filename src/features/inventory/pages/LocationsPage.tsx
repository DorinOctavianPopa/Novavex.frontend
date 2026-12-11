import { useCallback, useState } from "react";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useTranslation } from "react-i18next";

import { ConfirmActionDialog } from "@/components/ConfirmActionDialog";
import { Grid, RecordFormCard } from "@/components";
import type { GridColumn, RecordFormField } from "@/components";
import { useAppContext } from "@/context";
import {
  deleteLocation,
  fetchLocations,
  saveLocation,
} from "@/features/inventory/api/locationsApi";
import type {
  AssetLocation,
  AssetLocationInput,
} from "@/features/inventory/types";
import { useApiQuery } from "@/hooks";
import { inventoryWritePolicy, isAuthorized } from "@/services";

interface LocationForm {
  locationName: string;
  buildingName: string;
  floorNumber: string;
  roomNumber: string;
  isActive: boolean;
}

const emptyForm: LocationForm = {
  locationName: "",
  buildingName: "",
  floorNumber: "",
  roomNumber: "",
  isActive: true,
};

export function LocationsPage() {
  const { t } = useTranslation();
  const { session } = useAppContext();
  const token = session?.accessToken ?? "";
  const canWrite = isAuthorized(session, inventoryWritePolicy);
  const locationsFetcher = useCallback(
    (signal: AbortSignal) => fetchLocations(token, signal),
    [token],
  );
  const locations = useApiQuery(token ? locationsFetcher : null);
  const [form, setForm] = useState<LocationForm>(emptyForm);
  const [editing, setEditing] = useState<AssetLocation | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AssetLocation | null>(
    null,
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setForm(emptyForm);
    setEditing(null);
    setFormOpen(false);
  }

  async function run(operation: () => Promise<void>, onSuccess: () => void) {
    setIsBusy(true);
    setError(null);
    try {
      await operation();
      onSuccess();
      locations.refetch();
    } catch (cause: unknown) {
      setPendingDelete(null);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setIsBusy(false);
    }
  }

  const columns: GridColumn<AssetLocation>[] = [
    { key: "id", header: t("inventoryPage.locations.id"), accessor: "id" },
    {
      key: "locationName",
      header: t("inventoryPage.locations.locationName"),
      accessor: "locationName",
    },
    {
      key: "buildingName",
      header: t("inventoryPage.locations.buildingName"),
      accessor: "buildingName",
    },
    {
      key: "floorNumber",
      header: t("inventoryPage.locations.floorNumber"),
      accessor: "floorNumber",
    },
    {
      key: "roomNumber",
      header: t("inventoryPage.locations.roomNumber"),
      accessor: "roomNumber",
    },
    {
      key: "isActive",
      header: t("inventoryPage.locations.isActive"),
      render: (location) =>
        location.isActive === null
          ? "—"
          : t(
              location.isActive
                ? "inventoryPage.registry.yes"
                : "inventoryPage.registry.no",
            ),
    },
    {
      key: "createdAt",
      header: t("inventoryPage.locations.createdAt"),
      render: (location) => location.createdAt ?? "—",
    },
  ];

  const formFields: RecordFormField[] = [
    {
      name: "locationName",
      label: t("inventoryPage.locations.locationName"),
      type: "text",
      value: form.locationName,
      required: true,
      validation: { maxLength: 100 },
      onChange: (locationName) => {
        setForm((current) => ({ ...current, locationName }));
      },
    },
    {
      name: "buildingName",
      label: t("inventoryPage.locations.buildingName"),
      type: "text",
      value: form.buildingName,
      validation: { maxLength: 100 },
      onChange: (buildingName) => {
        setForm((current) => ({ ...current, buildingName }));
      },
    },
    {
      name: "floorNumber",
      label: t("inventoryPage.locations.floorNumber"),
      type: "text",
      value: form.floorNumber,
      validation: { maxLength: 10 },
      onChange: (floorNumber) => {
        setForm((current) => ({ ...current, floorNumber }));
      },
    },
    {
      name: "roomNumber",
      label: t("inventoryPage.locations.roomNumber"),
      type: "text",
      value: form.roomNumber,
      validation: { maxLength: 20 },
      onChange: (roomNumber) => {
        setForm((current) => ({ ...current, roomNumber }));
      },
    },
    {
      name: "isActive",
      label: t("inventoryPage.locations.isActive"),
      type: "checkbox",
      value: form.isActive,
      onChange: (isActive) => {
        setForm((current) => ({ ...current, isActive }));
      },
    },
  ];

  return (
    <section
      className="asset-registry"
      aria-label={t("inventoryPage.locations.title")}
    >
      <div>
        <h2 className="asset-registry__title">
          {t("inventoryPage.locations.title")}
        </h2>
        <p className="asset-registry__description">
          {t("inventoryPage.locations.description")}
        </p>
      </div>
      {locations.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={locations.refetch}>
              {t("common.retry")}
            </Button>
          }
        >
          {t("inventoryPage.locations.loadFailed")} {locations.error}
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
      {canWrite ? (
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
              setForm(emptyForm);
              setEditing(null);
              setError(null);
              setFormOpen(true);
            }}
          >
            {t("inventoryPage.locations.add")}
          </Button>
        </Box>
      ) : null}
      <Grid<AssetLocation>
        key={`locations-${locations.version}`}
        columns={columns}
        defaultData={locations.data ?? []}
        getRowKey={(location) => location.id}
        isLoading={locations.isLoading}
        loadingMessage={t("common.loading")}
        emptyMessage={t("inventoryPage.locations.empty")}
        actionsHeader={t("inventoryPage.units.actions")}
        renderCustomRowActions={
          canWrite
            ? (location) => (
                <>
                  <Tooltip title={t("inventoryPage.units.edit")}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={isBusy}
                        aria-label={t("inventoryPage.units.edit")}
                        onClick={() => {
                          setEditing(location);
                          setForm({
                            locationName: location.locationName,
                            buildingName: location.buildingName ?? "",
                            floorNumber: location.floorNumber ?? "",
                            roomNumber: location.roomNumber ?? "",
                            isActive: location.isActive ?? true,
                          });
                          setError(null);
                          setFormOpen(true);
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
                          setPendingDelete(location);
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
      <RecordFormCard
        open={formOpen}
        title={t(
          editing
            ? "inventoryPage.locations.edit"
            : "inventoryPage.locations.add",
        )}
        fields={formFields}
        error={error}
        isBusy={isBusy}
        isSaveDisabled={!form.locationName.trim()}
        cancelLabel={t("common.cancel")}
        saveLabel={t("common.save")}
        onCancel={resetForm}
        onSave={() => {
          const optional = (value: string) => value.trim() || null;
          const input: AssetLocationInput = {
            locationName: form.locationName.trim(),
            buildingName: optional(form.buildingName),
            floorNumber: optional(form.floorNumber),
            roomNumber: optional(form.roomNumber),
            isActive: form.isActive,
          };
          void run(
            () => saveLocation(token, input, editing?.id),
            resetForm,
          );
        }}
      />
      <ConfirmActionDialog
        open={pendingDelete !== null}
        title={t("inventoryPage.locations.deleteTitle")}
        message={t("inventoryPage.locations.deleteConfirm")}
        confirmLabel={t("inventoryPage.units.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        isBusy={isBusy}
        onCancel={() => {
          setPendingDelete(null);
        }}
        onConfirm={() => {
          if (!pendingDelete) return;
          void run(() => deleteLocation(token, pendingDelete.id), () => {
            setPendingDelete(null);
          });
        }}
      />
    </section>
  );
}
