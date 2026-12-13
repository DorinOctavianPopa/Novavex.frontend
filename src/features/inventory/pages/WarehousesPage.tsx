import { useCallback, useState } from 'react'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { useTranslation } from 'react-i18next'

import { Grid, RecordFormCard } from '@/components'
import type { GridColumn, RecordFormField } from '@/components'
import { ConfirmActionDialog } from '@/components/ConfirmActionDialog'
import { useAppContext } from '@/context'
import { fetchInventoryOrganizations } from '@/features/inventory/api/assetsApi'
import { fetchPersonnel, personName } from '@/features/inventory/api/personnelApi'
import { deleteWarehouse, fetchWarehouses, saveWarehouse } from '@/features/inventory/api/warehousesApi'
import type { InventoryWarehouse } from '@/features/inventory/types'
import { useApiQuery } from '@/hooks'
import { inventoryWritePolicy, isAuthorized } from '@/services'

interface WarehouseForm {
  name: string
  code: string
  active: boolean
  custodianId: string
}

const emptyForm: WarehouseForm = { name: '', code: '', active: true, custodianId: '' }

export function WarehousesPage() {
  const { t } = useTranslation()
  const { session } = useAppContext()
  const token = session?.accessToken ?? ''
  const canWrite = isAuthorized(session, inventoryWritePolicy)
  const [organizationId, setOrganizationId] = useState('')
  const organizationsFetcher = useCallback((signal: AbortSignal) => fetchInventoryOrganizations(token, signal), [token])
  const organizations = useApiQuery(token ? organizationsFetcher : null)
  const warehousesFetcher = useCallback((signal: AbortSignal) => fetchWarehouses(token, organizationId, signal), [token, organizationId])
  const warehouses = useApiQuery(token && organizationId ? warehousesFetcher : null)
  const personnelFetcher = useCallback((signal: AbortSignal) => fetchPersonnel(token, organizationId, signal), [token, organizationId])
  const personnel = useApiQuery(token && organizationId ? personnelFetcher : null)
  const [form, setForm] = useState<WarehouseForm>(emptyForm)
  const [editing, setEditing] = useState<InventoryWarehouse | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<InventoryWarehouse | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function resetForm() {
    setForm(emptyForm)
    setEditing(null)
    setFormOpen(false)
  }

  async function run(operation: () => Promise<void>, onSuccess: () => void) {
    setIsBusy(true)
    setError(null)
    try {
      await operation()
      onSuccess()
      warehouses.refetch()
    } catch (cause: unknown) {
      setPendingDelete(null)
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setIsBusy(false)
    }
  }

  const columns: GridColumn<InventoryWarehouse>[] = [
    { key: 'id', header: t('inventoryPage.warehouses.id'), accessor: 'id' },
    { key: 'name', header: t('inventoryPage.warehouses.name'), accessor: 'name' },
    { key: 'code', header: t('inventoryPage.warehouses.code'), accessor: 'code' },
    { key: 'active', header: t('inventoryPage.warehouses.active'),
      render: (warehouse) => t(warehouse.active ? 'inventoryPage.registry.yes' : 'inventoryPage.registry.no') },
    { key: 'custodianId', header: t('inventoryPage.warehouses.custodianId'),
      render: (warehouse) => {
        const person = personnel.data?.find((item) => item.id === warehouse.custodianId)
        return person ? personName(person) : String(warehouse.custodianId)
      } },
    ...(['createdAt', 'updatedAt', 'createdBy', 'updatedBy'] as const).map((key) => ({
      key, header: t(`inventoryPage.warehouses.${key}`), accessor: key,
    })),
  ]

  const formFields: RecordFormField[] = [
    ...(['name', 'code'] as const).map((key): RecordFormField => ({
      name: key, label: t(`inventoryPage.warehouses.${key}`), type: 'text', value: form[key], required: true,
      validation: { maxLength: key === 'name' ? 100 : 50 },
      onChange: (value) => { setForm((current) => ({ ...current, [key]: value })) },
    })),
    {
      name: 'custodianId', label: t('inventoryPage.warehouses.custodianId'), type: 'select',
      value: form.custodianId, required: true, disabled: !personnel.data,
      options: [
        { value: '', label: t('inventoryPage.warehouses.selectCustodian') },
        ...(personnel.data ?? []).map((person) => ({
          value: String(person.id),
          label: `${personName(person)}${person.isActive ? '' : ` (${t('inventoryPage.warehouses.inactive')})`}`,
        })),
      ],
      onChange: (custodianId) => { setForm((current) => ({ ...current, custodianId })) },
    },
    {
      name: 'active', label: t('inventoryPage.warehouses.active'), type: 'checkbox', value: form.active,
      onChange: (active) => { setForm((current) => ({ ...current, active })) },
    },
  ]

  const canSave = !!form.name.trim() && !!form.code.trim() &&
    !!personnel.data?.some((person) => String(person.id) === form.custodianId)

  return <section className="asset-registry" aria-label={t('inventoryPage.warehouses.title')}>
    <div>
      <h2 className="asset-registry__title">{t('inventoryPage.warehouses.title')}</h2>
      <p className="asset-registry__description">{t('inventoryPage.warehouses.description')}</p>
    </div>
    {organizations.error ? <Alert severity="error" action={<Button color="inherit" onClick={organizations.refetch}>{t('common.retry')}</Button>}>
      {t('inventoryPage.registry.organizationsLoadFailed')} {organizations.error}
    </Alert> : null}
    {warehouses.error ? <Alert severity="error" action={<Button color="inherit" onClick={warehouses.refetch}>{t('common.retry')}</Button>}>
      {t('inventoryPage.warehouses.loadFailed')} {warehouses.error}
    </Alert> : null}
    {personnel.error ? <Alert severity="error" action={<Button color="inherit" onClick={personnel.refetch}>{t('common.retry')}</Button>}>
      {t('inventoryPage.personnel.loadFailed')} {personnel.error}
    </Alert> : null}
    {organizationId && personnel.data?.length === 0 ? <Alert severity="info">{t('inventoryPage.warehouses.noCustodians')}</Alert> : null}
    {error ? <Alert severity="error" onClose={() => { setError(null) }}>{error}</Alert> : null}
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between' }}>
      <TextField select size="small" sx={{ minWidth: 200, maxWidth: 350 }} label={t('inventoryPage.registry.organization')}
        value={organizationId} disabled={organizations.isLoading || isBusy || formOpen || pendingDelete !== null}
        onChange={(event) => { setOrganizationId(event.target.value); resetForm(); setError(null) }}>
        <MenuItem value="">{t('inventoryPage.registry.selectOrganization')}</MenuItem>
        {organizations.data?.map((organization) => <MenuItem key={organization.id} value={organization.id}>{organization.name}</MenuItem>)}
      </TextField>
      {canWrite && organizationId ? <Button variant="contained" startIcon={<AddIcon />}
        disabled={isBusy || !personnel.data?.length} onClick={() => {
          setForm(emptyForm); setEditing(null); setError(null); setFormOpen(true)
        }}>{t('inventoryPage.warehouses.add')}</Button> : null}
    </Box>
    {organizationId ? <Grid<InventoryWarehouse> key={`warehouses-${organizationId}-${warehouses.version}`}
      columns={columns} defaultData={warehouses.data ?? []} getRowKey={(warehouse) => warehouse.id}
      isLoading={warehouses.isLoading} loadingMessage={t('common.loading')} emptyMessage={t('inventoryPage.warehouses.empty')}
      actionsHeader={t('inventoryPage.units.actions')} renderCustomRowActions={canWrite ? (warehouse) => <>
        <Tooltip title={t('inventoryPage.warehouses.edit')}><span><IconButton size="small" disabled={isBusy || !personnel.data}
          aria-label={t('inventoryPage.warehouses.edit')} onClick={() => {
            setEditing(warehouse)
            setForm({ name: warehouse.name, code: warehouse.code, active: warehouse.active, custodianId: String(warehouse.custodianId) })
            setError(null); setFormOpen(true)
          }}><EditIcon fontSize="small" /></IconButton></span></Tooltip>
        <Tooltip title={t('inventoryPage.units.delete')}><span><IconButton size="small" color="error" disabled={isBusy}
          aria-label={t('inventoryPage.units.delete')} onClick={() => { setPendingDelete(warehouse) }}><DeleteIcon fontSize="small" /></IconButton></span></Tooltip>
      </> : undefined} /> : null}
    <RecordFormCard open={formOpen} title={t(editing ? 'inventoryPage.warehouses.edit' : 'inventoryPage.warehouses.add')}
      fields={formFields} error={error} isBusy={isBusy} isSaveDisabled={!canSave}
      cancelLabel={t('common.cancel')} saveLabel={t('common.save')} onCancel={resetForm}
      onSave={() => {
        void run(() => saveWarehouse(token, organizationId, {
          name: form.name.trim(), code: form.code.trim(), active: form.active, custodianId: Number(form.custodianId),
        }, editing?.id), resetForm)
      }} />
    <ConfirmActionDialog open={pendingDelete !== null} title={t('inventoryPage.units.deleteTitle')}
      message={t('inventoryPage.warehouses.deleteConfirm', { name: pendingDelete?.name })}
      confirmLabel={t('inventoryPage.units.delete')} cancelLabel={t('common.cancel')} destructive isBusy={isBusy}
      onCancel={() => { setPendingDelete(null) }} onConfirm={() => {
        if (!pendingDelete) return
        void run(() => deleteWarehouse(token, organizationId, pendingDelete.id), () => { setPendingDelete(null) })
      }} />
  </section>
}
