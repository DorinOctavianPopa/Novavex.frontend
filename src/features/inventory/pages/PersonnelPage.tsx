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
import { deletePerson, fetchPersonnel, savePerson } from '@/features/inventory/api/personnelApi'
import type { InventoryPerson, InventoryPersonInput } from '@/features/inventory/types'
import { useApiQuery } from '@/hooks'
import { inventoryWritePolicy, isAuthorized } from '@/services'

type PersonForm = {
  firstName: string
  lastName: string
  employeeNumber: string
  jobTitle: string
  department: string
  email: string
  phone: string
  isActive: boolean
}

const emptyForm: PersonForm = {
  firstName: '', lastName: '', employeeNumber: '', jobTitle: '', department: '', email: '', phone: '', isActive: true,
}
const textFields = ['firstName', 'lastName', 'employeeNumber', 'jobTitle', 'department', 'email', 'phone'] as const

export function PersonnelPage() {
  const { t } = useTranslation()
  const { session } = useAppContext()
  const token = session?.accessToken ?? ''
  const canWrite = isAuthorized(session, inventoryWritePolicy)
  const [organizationId, setOrganizationId] = useState('')
  const organizationsFetcher = useCallback((signal: AbortSignal) => fetchInventoryOrganizations(token, signal), [token])
  const organizations = useApiQuery(token ? organizationsFetcher : null)
  const personnelFetcher = useCallback((signal: AbortSignal) => fetchPersonnel(token, organizationId, signal), [token, organizationId])
  const personnel = useApiQuery(token && organizationId ? personnelFetcher : null)
  const [form, setForm] = useState<PersonForm>(emptyForm)
  const [editing, setEditing] = useState<InventoryPerson | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<InventoryPerson | null>(null)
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
      personnel.refetch()
    } catch (cause: unknown) {
      setPendingDelete(null)
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setIsBusy(false)
    }
  }

  const columns: GridColumn<InventoryPerson>[] = [
    { key: 'id', header: t('inventoryPage.personnel.id'), accessor: 'id' },
    ...textFields.map((key) => ({ key, header: t(`inventoryPage.personnel.${key}`), accessor: key })),
    { key: 'isActive', header: t('inventoryPage.personnel.isActive'),
      render: (person) => t(person.isActive ? 'inventoryPage.registry.yes' : 'inventoryPage.registry.no') },
  ]

  const formFields: RecordFormField[] = [
    ...textFields.map((key): RecordFormField => ({
      name: key,
      label: t(`inventoryPage.personnel.${key}`),
      type: key === 'email' ? 'email' : 'text',
      value: form[key],
      required: key === 'firstName' || key === 'lastName',
      validation: { maxLength: key === 'email' ? 254 : key === 'phone' ? 50 : 100 },
      onChange: (value: string) => { setForm((current) => ({ ...current, [key]: value })) },
    })),
    {
      name: 'isActive',
      label: t('inventoryPage.personnel.isActive'),
      type: 'checkbox',
      value: form.isActive,
      onChange: (isActive) => { setForm((current) => ({ ...current, isActive })) },
    },
  ]

  return <section className="asset-registry" aria-label={t('inventoryPage.personnel.title')}>
    <div>
      <h2 className="asset-registry__title">{t('inventoryPage.personnel.title')}</h2>
      <p className="asset-registry__description">{t('inventoryPage.personnel.description')}</p>
    </div>
    {organizations.error ? <Alert severity="error" action={<Button color="inherit" onClick={organizations.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.registry.organizationsLoadFailed')}</Alert> : null}
    {personnel.error ? <Alert severity="error" action={<Button color="inherit" onClick={personnel.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.personnel.loadFailed')} {personnel.error}</Alert> : null}
    {error ? <Alert severity="error" onClose={() => { setError(null) }}>{error}</Alert> : null}
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between' }}>
      <TextField select size="small" sx={{ minWidth: 200, maxWidth: 350 }} label={t('inventoryPage.registry.organization')}
        value={organizationId} disabled={organizations.isLoading || isBusy}
        onChange={(event) => { setOrganizationId(event.target.value); resetForm(); setError(null) }}>
        <MenuItem value="">{t('inventoryPage.registry.selectOrganization')}</MenuItem>
        {organizations.data?.map((organization) => <MenuItem key={organization.id} value={organization.id}>{organization.name}</MenuItem>)}
      </TextField>
      {canWrite && organizationId ? <Button variant="contained" startIcon={<AddIcon />} onClick={() => {
        setForm(emptyForm)
        setEditing(null)
        setError(null)
        setFormOpen(true)
      }}>{t('inventoryPage.personnel.add')}</Button> : null}
    </Box>
    {organizationId ? <Grid<InventoryPerson> key={`personnel-${organizationId}-${personnel.version}`}
      columns={columns} defaultData={personnel.data ?? []} getRowKey={(person) => person.id}
      isLoading={personnel.isLoading} loadingMessage={t('common.loading')} emptyMessage={t('inventoryPage.personnel.empty')}
      actionsHeader={t('inventoryPage.units.actions')}
      renderCustomRowActions={canWrite ? (person) => <>
        <Tooltip title={t('inventoryPage.personnel.edit')}><span><IconButton size="small" disabled={isBusy}
          aria-label={t('inventoryPage.personnel.edit')} onClick={() => {
            setEditing(person)
            setForm({
              firstName: person.firstName, lastName: person.lastName, employeeNumber: person.employeeNumber ?? '',
              jobTitle: person.jobTitle ?? '', department: person.department ?? '', email: person.email ?? '',
              phone: person.phone ?? '', isActive: person.isActive,
            })
            setError(null)
            setFormOpen(true)
          }}><EditIcon fontSize="small" /></IconButton></span></Tooltip>
        <Tooltip title={t('inventoryPage.units.delete')}><span><IconButton size="small" color="error" disabled={isBusy}
          aria-label={t('inventoryPage.units.delete')} onClick={() => { setPendingDelete(person) }}><DeleteIcon fontSize="small" /></IconButton></span></Tooltip>
      </> : undefined} /> : null}
    <RecordFormCard
      open={formOpen}
      title={t(editing ? 'inventoryPage.personnel.edit' : 'inventoryPage.personnel.add')}
      fields={formFields}
      error={error}
      isBusy={isBusy}
      isSaveDisabled={!form.firstName.trim() || !form.lastName.trim()}
      cancelLabel={t('common.cancel')}
      saveLabel={t(editing ? 'common.save' : 'inventoryPage.personnel.add')}
      onCancel={resetForm}
      onSave={() => {
        const optional = (value: string) => value.trim() || null
        const input: InventoryPersonInput = {
          firstName: form.firstName.trim(), lastName: form.lastName.trim(),
          employeeNumber: optional(form.employeeNumber), jobTitle: optional(form.jobTitle),
          department: optional(form.department), email: optional(form.email), phone: optional(form.phone),
          isActive: form.isActive,
        }
        void run(() => savePerson(token, organizationId, input, editing?.id), resetForm)
      }}
    />
    <ConfirmActionDialog open={pendingDelete !== null} title={t('inventoryPage.units.deleteTitle')}
      message={t('inventoryPage.personnel.deleteConfirm')} confirmLabel={t('inventoryPage.units.delete')}
      cancelLabel={t('common.cancel')} destructive isBusy={isBusy} onCancel={() => { setPendingDelete(null) }}
      onConfirm={() => {
        if (!pendingDelete) return
        void run(() => deletePerson(token, organizationId, pendingDelete.id), () => {
          if (editing?.id === pendingDelete.id) resetForm()
          setPendingDelete(null)
        })
      }} />
  </section>
}
