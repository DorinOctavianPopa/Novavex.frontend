import { useCallback, useMemo, useState } from 'react'
import AddBusinessIcon from '@mui/icons-material/AddBusiness'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Pagination from '@mui/material/Pagination'
import TextField from '@mui/material/TextField'
import { useTranslation } from 'react-i18next'

import { Grid } from '@/components'
import type { GridColumn } from '@/components'
import { useAppContext } from '@/context'
import { fetchInventoryOrganizations } from '@/features/inventory/api/assetsApi'
import { useApiQuery } from '@/hooks'
import { useAssetMutations } from '@/features/inventory/hooks/useAssetMutations'
import { useAssetsQuery } from '@/features/inventory/hooks/useAssetsQuery'
import { assetClassifications, assetStatuses } from '@/features/inventory/types'
import type {
  AssetClassification,
  AssetInput,
  AssetStatus,
  AssetSummary,
} from '@/features/inventory/types'
import { inventoryWritePolicy, isAuthorized } from '@/services'

import './AssetRegistryPage.css'

const listPageSize = 10

// Rows added through the Grid toolbar exist only client-side until their first
// save; the prefix tells handleSaveRow to POST (create) instead of PUT (update).
const localIdPrefix = 'local-'

function isLocalRow(asset: AssetSummary) {
  return asset.id.startsWith(localIdPrefix)
}

/**
 * Asset registry (step 1 of the fixed-assets module): a CRUD list of fixed
 * assets (mijloace fixe) and inventory objects (obiecte de inventar) built on
 * the shared Grid's inline add/edit/delete, backed by /api/inventory/assets.
 */
export function AssetRegistryPage() {
  const { t, i18n } = useTranslation()
  const { session } = useAppContext()
  const canWrite = isAuthorized(session, inventoryWritePolicy)
  const accessToken = session?.accessToken ?? ''
  const organizationsFetcher = useCallback((signal: AbortSignal) => fetchInventoryOrganizations(accessToken, signal), [accessToken])
  const organizations = useApiQuery(accessToken ? organizationsFetcher : null)
  const [organizationId, setOrganizationId] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [classificationFilter, setClassificationFilter] = useState<'' | AssetClassification>('')
  const [statusFilter, setStatusFilter] = useState<'' | AssetStatus>('')
  const [page, setPage] = useState(1)
  const [validationNotice, setValidationNotice] = useState<string | null>(null)

  const { data, isLoading, error, refetch, version: listVersion } = useAssetsQuery({
    organizationId,
    search: appliedSearch || undefined,
    classification: classificationFilter || undefined,
    status: statusFilter || undefined,
    page,
    pageSize: listPageSize,
  })

  const mutations = useAssetMutations()

  const valueFormatter = useMemo(
    () =>
      new Intl.NumberFormat(i18n.language, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [i18n.language],
  )

  const columns = useMemo<ReadonlyArray<GridColumn<AssetSummary>>>(
    () => [
      {
        key: 'inventoryNumber',
        header: t('inventoryPage.registry.grid.columns.inventoryNumber'),
        accessor: 'inventoryNumber',
        editable: true,
        width: '9rem',
      },
      {
        key: 'name',
        header: t('inventoryPage.registry.grid.columns.name'),
        accessor: 'name',
        editable: true,
      },
      {
        key: 'classification',
        header: t('inventoryPage.registry.grid.columns.classification'),
        width: '11rem',
        render: (asset) => (
          <Chip
            size="small"
            color={asset.classification === 'fixed_asset' ? 'primary' : 'default'}
            variant="outlined"
            label={t(`inventoryPage.registry.classification.${asset.classification}`)}
          />
        ),
        renderEditor: (asset, onChange) => (
          <select
            className="grid__edit-input"
            value={asset.classification}
            onChange={(event) => {
              onChange({ classification: event.target.value as AssetClassification })
            }}
          >
            {assetClassifications.map((classification) => (
              <option key={classification} value={classification}>
                {t(`inventoryPage.registry.classification.${classification}`)}
              </option>
            ))}
          </select>
        ),
      },
      {
        key: 'status',
        header: t('inventoryPage.registry.grid.columns.status'),
        width: '9rem',
        render: (asset) => t(`inventoryPage.registry.status.${asset.status}`),
        renderEditor: (asset, onChange) => (
          <select
            className="grid__edit-input"
            value={asset.status}
            onChange={(event) => {
              onChange({ status: event.target.value as AssetStatus })
            }}
          >
            {assetStatuses.map((status) => (
              <option key={status} value={status}>
                {t(`inventoryPage.registry.status.${status}`)}
              </option>
            ))}
          </select>
        ),
      },
      {
        key: 'acquisitionDate',
        header: t('inventoryPage.registry.grid.columns.acquisitionDate'),
        width: '10rem',
        render: (asset) =>
          asset.acquisitionDate
            ? new Date(asset.acquisitionDate).toLocaleDateString(i18n.language)
            : '—',
        renderEditor: (asset, onChange) => (
          <input
            type="date"
            className="grid__edit-input"
            value={asset.acquisitionDate ?? ''}
            onChange={(event) => {
              onChange({ acquisitionDate: event.target.value || null })
            }}
          />
        ),
      },
      {
        key: 'acquisitionValue',
        header: t('inventoryPage.registry.grid.columns.acquisitionValue'),
        align: 'right',
        width: '9rem',
        render: (asset) => valueFormatter.format(asset.acquisitionValue),
        renderEditor: (asset, onChange) => (
          <input
            type="number"
            min="0"
            step="0.01"
            className="grid__edit-input"
            value={Number.isFinite(asset.acquisitionValue) ? asset.acquisitionValue : 0}
            onChange={(event) => {
              onChange({ acquisitionValue: Number(event.target.value) })
            }}
          />
        ),
      },
    ],
    [t, i18n.language, valueFormatter],
  )

  const pageCount = data ? Math.ceil(data.totalCount / data.pageSize) : 0

  function applySearch(event: React.FormEvent) {
    event.preventDefault()
    setAppliedSearch(searchInput.trim())
    setPage(1)
  }

  function createDraftAsset(existingRows: ReadonlyArray<AssetSummary>): AssetSummary {
    return {
      id: `${localIdPrefix}${Date.now()}-${existingRows.length}`,
      inventoryNumber: '',
      name: '',
      classification: 'inventory_object',
      status: 'in_stock',
      acquisitionDate: new Date().toISOString().slice(0, 10),
      acquisitionValue: 0,
      createdAt: new Date().toISOString(),
    }
  }

  async function handleSaveRow(updatedRow: AssetSummary) {
    const input: AssetInput = {
      organizationId,
      inventoryNumber: updatedRow.inventoryNumber.trim(),
      name: updatedRow.name.trim(),
      classification: updatedRow.classification,
      status: updatedRow.status,
      acquisitionDate: updatedRow.acquisitionDate || null,
      acquisitionValue: Number.isFinite(updatedRow.acquisitionValue)
        ? updatedRow.acquisitionValue
        : 0,
    }

    // Keep the invalid draft on screen so the user can re-edit it; it is only
    // persisted (and the grid resynced with the server) once valid.
    if (!input.inventoryNumber || !input.name) {
      setValidationNotice(t('inventoryPage.registry.errors.validation'))
      return
    }

    setValidationNotice(null)

    const succeeded = isLocalRow(updatedRow)
      ? await mutations.create(input)
      : await mutations.update(updatedRow.id, input)

    // Refetch on success so local rows get their server identity (otherwise a
    // re-save of the same row would create a duplicate). On failure the grid
    // keeps the draft and mutations.error explains what happened.
    if (succeeded) {
      refetch()
    }
  }

  async function handleDeleteRow(row: AssetSummary) {
    if (isLocalRow(row)) {
      return // never persisted, the Grid already dropped it locally
    }

    // Refetch on success to fix paging counts, and on failure to restore the
    // row the Grid removed optimistically.
    await mutations.remove(row.id, organizationId)
    refetch()
  }

  return (
    <section
      className="asset-registry"
      aria-label={t('inventoryPage.registry.ariaLabel')}
    >
      <div>
        <h2 className="asset-registry__title">
          {t('inventoryPage.registry.title')}
        </h2>
        <p className="asset-registry__description">
          {t('inventoryPage.registry.description')}
        </p>
      </div>

      {organizations.error ? <Alert severity="error" action={<Button color="inherit" onClick={organizations.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.registry.organizationsLoadFailed')}</Alert> : null}
      {organizations.data?.length === 0 ? <Alert severity="info">{t('inventoryPage.registry.noOrganizations')}</Alert> : null}
      {mutations.error ? (
        <Alert severity="error" onClose={mutations.clearError}>
          {mutations.error}
        </Alert>
      ) : null}
      {validationNotice ? (
        <Alert
          severity="warning"
          onClose={() => {
            setValidationNotice(null)
          }}
        >
          {validationNotice}
        </Alert>
      ) : null}
      {error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={refetch}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('inventoryPage.registry.errors.loadFailed')}
        </Alert>
      ) : null}

      <Box
        component="form"
        onSubmit={applySearch}
        sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}
      >
        <TextField select size="small" sx={{ minWidth: 200 }} label={t('inventoryPage.registry.organization')}
          value={organizationId} disabled={organizations.isLoading || mutations.isBusy}
          onChange={(event) => { setOrganizationId(event.target.value); setPage(1); setValidationNotice(null); mutations.clearError() }}>
          <MenuItem value="">{t('inventoryPage.registry.selectOrganization')}</MenuItem>
          {organizations.data?.map((organization) => <MenuItem key={organization.id} value={organization.id}>{organization.name}</MenuItem>)}
        </TextField>
        <TextField
          size="small"
          label={t('inventoryPage.registry.filters.search')}
          placeholder={t('inventoryPage.registry.filters.searchPlaceholder')}
          value={searchInput}
          onChange={(event) => {
            setSearchInput(event.target.value)
          }}
        />
        <TextField
          select
          size="small"
          sx={{ minWidth: 190 }}
          label={t('inventoryPage.registry.filters.classification')}
          value={classificationFilter}
          onChange={(event) => {
            setClassificationFilter(event.target.value as '' | AssetClassification)
            setPage(1)
          }}
        >
          <MenuItem value="">
            {t('inventoryPage.registry.filters.classificationAll')}
          </MenuItem>
          {assetClassifications.map((classification) => (
            <MenuItem key={classification} value={classification}>
              {t(`inventoryPage.registry.classification.${classification}`)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          sx={{ minWidth: 160 }}
          label={t('inventoryPage.registry.filters.status')}
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value as '' | AssetStatus)
            setPage(1)
          }}
        >
          <MenuItem value="">
            {t('inventoryPage.registry.filters.statusAll')}
          </MenuItem>
          {assetStatuses.map((status) => (
            <MenuItem key={status} value={status}>
              {t(`inventoryPage.registry.status.${status}`)}
            </MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="outlined" size="small">
          {t('inventoryPage.registry.filters.apply')}
        </Button>
        {canWrite ? (
          <Box
            sx={{
              ml: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              color: 'var(--text-muted)',
              fontSize: '0.8rem',
            }}
          >
            <AddBusinessIcon fontSize="small" />
            {t('inventoryPage.registry.addHint')}
          </Box>
        ) : null}
      </Box>

      <Grid<AssetSummary>
        key={`assets-${organizationId}-${listVersion}`}
        columns={columns}
        defaultData={data?.items ?? []}
        getRowKey={(asset) => asset.id}
        isLoading={isLoading}
        loadingMessage={t('inventoryPage.registry.grid.loading')}
        emptyMessage={t('inventoryPage.registry.grid.empty')}
        createRow={canWrite && !!organizationId ? createDraftAsset : undefined}
        addRowLabel={t('inventoryPage.registry.grid.add')}
        enableEditing={canWrite && !!organizationId}
        editRowLabel={t('inventoryPage.registry.grid.edit')}
        saveRowLabel={t('inventoryPage.registry.grid.save')}
        cancelEditLabel={t('inventoryPage.registry.grid.cancel')}
        onSaveRow={(updatedRow) => {
          void handleSaveRow(updatedRow)
        }}
        enableDeleting={canWrite && !!organizationId}
        deleteRowLabel={t('inventoryPage.registry.grid.delete')}
        confirmDeleteLabel={t('inventoryPage.registry.grid.confirmDelete')}
        cancelDeleteLabel={t('inventoryPage.registry.grid.cancel')}
        actionsHeader={t('inventoryPage.registry.grid.actions')}
        getDeleteConfirmMessage={(asset) =>
          isLocalRow(asset)
            ? null
            : t('inventoryPage.registry.grid.deleteConfirm', { name: asset.name })
        }
        onDeleteRow={(row) => {
          void handleDeleteRow(row)
        }}
      />

      {pageCount > 1 ? (
        <Pagination
          count={pageCount}
          page={page}
          onChange={(_event, nextPage) => {
            setPage(nextPage)
          }}
        />
      ) : null}
    </section>
  )
}
