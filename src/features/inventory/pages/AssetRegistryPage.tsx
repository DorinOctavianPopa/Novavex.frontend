import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import MenuItem from '@mui/material/MenuItem'
import Pagination from '@mui/material/Pagination'
import TextField from '@mui/material/TextField'
import { useTranslation } from 'react-i18next'

import { Grid } from '@/components'
import type { GridColumn } from '@/components'
import { useAppContext } from '@/context'
import { fetchAssetClassifications, fetchAssetsForPrint, fetchInventoryOrganizations } from '@/features/inventory/api/assetsApi'
import { fetchPersonnel, personName } from '@/features/inventory/api/personnelApi'
import { fetchUnits } from '@/features/inventory/api/unitsApi'
import { AssetRegistryPrint } from '@/features/inventory/components/AssetRegistryPrint'
import { ClassificationSelect } from '@/features/inventory/components/ClassificationSelect'
import { CustodianSelect } from '@/features/inventory/components/CustodianSelect'
import { FixedAssetCreateDialog } from '@/features/inventory/components/FixedAssetCreateDialog'
import { UnitOfMeasureSelect } from '@/features/inventory/components/UnitOfMeasureSelect'
import { useAssetMutations } from '@/features/inventory/hooks/useAssetMutations'
import { useAssetsQuery } from '@/features/inventory/hooks/useAssetsQuery'
import type { AssetClassification, AssetFields, AssetInput, AssetSummary, InventoryPerson, InventoryUnit } from '@/features/inventory/types'
import { depreciationMethods, isDepreciationMethod } from '@/features/inventory/types/depreciationMethods'
import { booleanFieldKeys, emptyAssetFields, registryFields } from '@/features/inventory/types/registryFields'
import { useApiQuery } from '@/hooks'
import { inventoryWritePolicy, isAuthorized } from '@/services'

import './AssetRegistryPage.css'

const localIdPrefix = 'local-'
const listPageSize = 10
const noClassifications: readonly AssetClassification[] = []
const noUnits: readonly InventoryUnit[] = []
const noPersonnel: readonly InventoryPerson[] = []

export function AssetRegistryPage() {
  const { t } = useTranslation()
  const { session } = useAppContext()
  const canWrite = isAuthorized(session, inventoryWritePolicy)
  const accessToken = session?.accessToken ?? ''
  const organizationsFetcher = useCallback((signal: AbortSignal) => fetchInventoryOrganizations(accessToken, signal), [accessToken])
  const organizations = useApiQuery(accessToken ? organizationsFetcher : null)
  const classificationsFetcher = useCallback((signal: AbortSignal) => fetchAssetClassifications(accessToken, signal), [accessToken])
  const classifications = useApiQuery(accessToken ? classificationsFetcher : null)
  const classificationOptions = classifications.data ?? noClassifications
  const unitsFetcher = useCallback((signal: AbortSignal) => fetchUnits(accessToken, signal), [accessToken])
  const units = useApiQuery(accessToken ? unitsFetcher : null)
  const unitOptions = units.data ?? noUnits
  const [organizationId, setOrganizationId] = useState('')
  const personnelFetcher = useCallback((signal: AbortSignal) => fetchPersonnel(accessToken, organizationId, signal), [accessToken, organizationId])
  const personnel = useApiQuery(accessToken && organizationId ? personnelFetcher : null)
  const personnelOptions = personnel.data ?? noPersonnel
  const [searchInput, setSearchInput] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [classificationInput, setClassificationInput] = useState('')
  const [stateInput, setStateInput] = useState('')
  const [appliedClassification, setAppliedClassification] = useState('')
  const [appliedState, setAppliedState] = useState('')
  const [page, setPage] = useState(1)
  const [validationNotice, setValidationNotice] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [createdFixedAsset, setCreatedFixedAsset] = useState(false)
  const [printData, setPrintData] = useState<{
    assets: AssetSummary[]
    organization: string
    search: string
    classificationId: string
    stateId: string
  } | null>(null)
  const [isPreparingPrint, setIsPreparingPrint] = useState(false)
  const [printError, setPrintError] = useState(false)
  const printRequest = useRef<AbortController | null>(null)
  const { data, isLoading, error, refetch, version: listVersion } = useAssetsQuery({
    organizationId, search: appliedSearch || undefined, classificationId: appliedClassification || undefined,
    stateId: appliedState || undefined, page, pageSize: listPageSize,
  })
  const mutations = useAssetMutations()

  useEffect(() => {
    function finishPrinting() {
      document.body.classList.remove('printing-asset-registry')
      setPrintData(null)
    }
    window.addEventListener('afterprint', finishPrinting)
    return () => {
      window.removeEventListener('afterprint', finishPrinting)
      printRequest.current?.abort()
      document.body.classList.remove('printing-asset-registry')
    }
  }, [])

  const getClassificationName = useCallback((id: string) =>
    classificationOptions.find((option) => String(option.id) === id)?.name, [classificationOptions])
  const getUnitName = useCallback((id: string | number) =>
    unitOptions.find((option) => String(option.id) === String(id))?.name, [unitOptions])
  const getCustodianName = useCallback((id: string) => {
    const person = personnelOptions.find((option) => String(option.id) === id)
    return person ? personName(person) : undefined
  }, [personnelOptions])

  const formatValue = useCallback((asset: AssetSummary, key: keyof AssetFields) => {
    const value = asset[key]
    if (booleanFieldKeys.has(key)) return t(value === true ? 'inventoryPage.registry.yes' : 'inventoryPage.registry.no')
    if (key === 'depreciationMethod') {
      const method = depreciationMethods.find((item) => item.value === value)
      if (method) return t(`inventoryPage.registry.depreciationMethods.${method.label}`)
    }
    if (key === 'classificationId' && value != null) {
      const name = getClassificationName(String(value))
      return name ? `${value} - ${name}` : String(value)
    }
    if (key === 'unitOfMeasureId' && value != null) return getUnitName(String(value)) || String(value)
    if (key === 'custodianId' && value != null) return getCustodianName(String(value)) || String(value)
    return value == null ? '—' : typeof value === 'boolean'
      ? t(value ? 'inventoryPage.registry.yes' : 'inventoryPage.registry.no')
      : String(value)
  }, [getClassificationName, getCustodianName, getUnitName, t])

  const columns = useMemo<ReadonlyArray<GridColumn<AssetSummary>>>(() => registryFields.map(({ key, kind }) => ({
    key,
    header: t(`inventoryPage.registry.fields.${key}`),
    width: '12rem',
    render: (asset) => kind === 'boolean'
      ? <Checkbox size="small" checked={asset[key] === true} disabled
        slotProps={{ input: { 'aria-label': t(`inventoryPage.registry.fields.${key}`) } }} />
      : key === 'classificationId' && asset.classificationId !== null
        ? getClassificationName(asset.classificationId) || asset.classificationId
        : formatValue(asset, key),
    renderEditor: key === 'exitDate' ? undefined : (asset, onChange) => {
      const value = asset[key]
      if (key === 'depreciationMethod') return <TextField select size="small" required
        aria-label={t('inventoryPage.registry.fields.depreciationMethod')}
        value={asset.depreciationMethod ?? ''}
        onChange={(event) => { onChange({ depreciationMethod: event.target.value }) }}>
        {!isDepreciationMethod(asset.depreciationMethod) ? <MenuItem disabled value={asset.depreciationMethod ?? ''}>{asset.depreciationMethod || '—'}</MenuItem> : null}
        {depreciationMethods.map((method) => <MenuItem key={method.value} value={method.value}>
          {t(`inventoryPage.registry.depreciationMethods.${method.label}`)}
        </MenuItem>)}
      </TextField>
      const update = (raw: string) => {
        const next = key === 'inventoryNumber' || key === 'name' ? raw
          : raw === '' ? null
          : kind === 'integer' ? Number(raw)
          : raw
        onChange({ [key]: next })
      }
      if (key === 'classificationId') return <ClassificationSelect value={asset.classificationId}
        options={classificationOptions} loading={classifications.isLoading} disabled={!classifications.data}
        onChange={onChange} />
      if (key === 'unitOfMeasureId') return <UnitOfMeasureSelect value={asset.unitOfMeasureId}
        options={unitOptions} loading={units.isLoading} disabled={!units.data}
        onChange={(unitOfMeasureId) => { onChange({ unitOfMeasureId }) }} />
      if (key === 'custodianId') return <CustodianSelect value={asset.custodianId}
        options={personnelOptions} loading={personnel.isLoading} disabled={!personnel.data}
        onChange={(custodianId) => { onChange({ custodianId }) }} />
      return kind === 'boolean'
        ? <Checkbox size="small" checked={value === true}
          slotProps={{ input: { 'aria-label': t(`inventoryPage.registry.fields.${key}`) } }}
          onChange={(event) => { onChange({ [key]: event.target.checked }) }} />
        : <input className="grid__edit-input" type={kind === 'integer' || kind === 'number' ? 'number' : kind}
          step={kind === 'integer' ? 1 : kind === 'number' ? 'any' : undefined}
          value={value == null ? '' : String(value)} onChange={(event) => { update(event.target.value) }} />
    },
  })), [t, formatValue, getClassificationName, classificationOptions, classifications.data, classifications.isLoading, unitOptions, units.data, units.isLoading, personnelOptions, personnel.data, personnel.isLoading])

  async function handlePrint() {
    if (!organizationId || isPreparingPrint) return
    const controller = new AbortController()
    printRequest.current = controller
    setIsPreparingPrint(true)
    setPrintError(false)
    const snapshot = {
      organization: organizations.data?.find((organization) => organization.id === organizationId)?.name ?? organizationId,
      search: appliedSearch,
      classificationId: appliedClassification,
      stateId: appliedState,
    }
    try {
      const assets = await fetchAssetsForPrint(accessToken, {
        organizationId,
        search: snapshot.search || undefined,
        classificationId: snapshot.classificationId || undefined,
        stateId: snapshot.stateId || undefined,
      }, controller.signal)
      if (controller.signal.aborted) return
      flushSync(() => { setPrintData({ ...snapshot, assets }) })
      document.body.classList.add('printing-asset-registry')
      window.print()
    } catch (error) {
      if (!controller.signal.aborted) {
        document.body.classList.remove('printing-asset-registry')
        setPrintData(null)
        setPrintError(true)
        console.error('Unable to print the asset registry', error)
      }
    } finally {
      if (!controller.signal.aborted) {
        printRequest.current = null
        setIsPreparingPrint(false)
      }
    }
  }

  async function handleSaveRow(row: AssetSummary) {
    const { id, createdAt: _createdAt, ...fields } = row
    const input: AssetInput = {
      ...fields, organizationId, inventoryNumber: fields.inventoryNumber.trim(), name: fields.name.trim(),
      composed: fields.composed ?? false, blocked: fields.blocked ?? false, inUse: fields.inUse ?? false,
    }
    if (!input.inventoryNumber || !input.name || !isDepreciationMethod(input.depreciationMethod)) {
      setValidationNotice(true)
      return
    }
    setValidationNotice(false)
    const succeeded = id.startsWith(localIdPrefix) ? await mutations.create(input) : await mutations.update(id, input)
    if (succeeded) refetch()
  }

  async function handleDeleteRow(row: AssetSummary) {
    if (row.id.startsWith(localIdPrefix)) return
    await mutations.remove(row.id, organizationId)
    refetch()
  }

  const pageCount = data ? Math.ceil(data.totalCount / data.pageSize) : 0
  return (
    <section className="asset-registry" aria-label={t('inventoryPage.registry.ariaLabel')}>
      <div>
        <h2 className="asset-registry__title">{t('inventoryPage.registry.title')}</h2>
        <p className="asset-registry__description">{t('inventoryPage.registry.description')}</p>
      </div>
      {organizations.error ? <Alert severity="error" action={<Button color="inherit" onClick={organizations.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.registry.organizationsLoadFailed')}</Alert> : null}
      {classifications.error ? <Alert severity="error" action={<Button color="inherit" onClick={classifications.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.registry.classificationsLoadFailed')}</Alert> : null}
      {units.error ? <Alert severity="error" action={<Button color="inherit" onClick={units.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.units.unitsLoadFailed')} {units.error}</Alert> : null}
      {personnel.error ? <Alert severity="error" action={<Button color="inherit" onClick={personnel.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.personnel.loadFailed')} {personnel.error}</Alert> : null}
      {organizations.data?.length === 0 ? <Alert severity="info">{t('inventoryPage.registry.noOrganizations')}</Alert> : null}
      {mutations.error && !isCreateDialogOpen ? <Alert severity="error" onClose={mutations.clearError}>{mutations.error}</Alert> : null}
      {createdFixedAsset ? <Alert severity="success" onClose={() => { setCreatedFixedAsset(false) }}>{t('inventoryPage.registry.createFixedAsset.success')}</Alert> : null}
      {validationNotice ? <Alert severity="warning" onClose={() => { setValidationNotice(false) }}>{t('inventoryPage.registry.errors.validation')}</Alert> : null}
      {error ? <Alert severity="error" action={<Button color="inherit" size="small" onClick={refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.registry.errors.loadFailed')}</Alert> : null}
      {printError ? <Alert severity="error" onClose={() => { setPrintError(false) }}>{t('inventoryPage.registry.print.failed')}</Alert> : null}
      <Box component="form" onSubmit={(event) => {
        event.preventDefault()
        setAppliedSearch(searchInput.trim())
        setAppliedClassification(classificationInput.trim())
        setAppliedState(stateInput.trim())
        setPage(1)
      }}
        sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField select size="small" sx={{ minWidth: 200 }} label={t('inventoryPage.registry.organization')}
          value={organizationId} disabled={organizations.isLoading || mutations.isBusy}
          onChange={(event) => { setOrganizationId(event.target.value); setPage(1); setValidationNotice(false); setCreatedFixedAsset(false); mutations.clearError() }}>
          <MenuItem value="">{t('inventoryPage.registry.selectOrganization')}</MenuItem>
          {organizations.data?.map((organization) => <MenuItem key={organization.id} value={organization.id}>{organization.name}</MenuItem>)}
        </TextField>
        <TextField size="small" label={t('inventoryPage.registry.filters.search')} placeholder={t('inventoryPage.registry.filters.searchPlaceholder')}
          value={searchInput} onChange={(event) => { setSearchInput(event.target.value) }} />
        <TextField size="small" label={t('inventoryPage.registry.fields.classificationId')}
          value={classificationInput} onChange={(event) => { setClassificationInput(event.target.value) }} />
        <TextField size="small" label={t('inventoryPage.registry.fields.stateId')}
          value={stateInput} onChange={(event) => { setStateInput(event.target.value) }} />
        <Button type="submit" variant="outlined" size="small">{t('inventoryPage.registry.filters.apply')}</Button>
      </Box>
      <div>
        <Button variant="outlined" disabled={!organizationId || isPreparingPrint}
          onClick={() => { void handlePrint() }}>
          {t(isPreparingPrint ? 'inventoryPage.registry.print.preparing' : 'inventoryPage.registry.print.action')}
        </Button>
      </div>
      {canWrite ? <div>
        <Button variant="contained" disabled={!organizationId || mutations.isBusy}
          onClick={() => { setCreatedFixedAsset(false); mutations.clearError(); setIsCreateDialogOpen(true) }}>
          {t('inventoryPage.registry.createFixedAsset.title')}
        </Button>
        {!organizationId ? <p className="asset-registry__description">{t('inventoryPage.registry.createFixedAsset.selectOrganization')}</p> : null}
      </div> : null}
      {canWrite && isCreateDialogOpen ? <FixedAssetCreateDialog organizationId={organizationId} isBusy={mutations.isBusy} error={mutations.error}
        classifications={classificationOptions} classificationsLoading={classifications.isLoading}
        classificationsAvailable={classifications.data !== null} classificationsError={classifications.error}
        onRetryClassifications={classifications.refetch}
        units={unitOptions} unitsLoading={units.isLoading} unitsAvailable={units.data !== null}
        unitsError={units.error} onRetryUnits={units.refetch}
        personnel={personnelOptions} personnelLoading={personnel.isLoading} personnelAvailable={personnel.data !== null}
        personnelError={personnel.error} onRetryPersonnel={personnel.refetch}
        onClose={() => { setIsCreateDialogOpen(false); mutations.clearError() }}
        onCreate={async (input) => {
          if (await mutations.create(input)) { refetch(); setIsCreateDialogOpen(false); setCreatedFixedAsset(true) }
        }} /> : null}
      <Grid<AssetSummary> key={`assets-${organizationId}-${listVersion}`} columns={columns} defaultData={data?.items ?? []}
        getRowKey={(asset) => asset.id} isLoading={isLoading} loadingMessage={t('inventoryPage.registry.grid.loading')}
        emptyMessage={t('inventoryPage.registry.grid.empty')}
        createRow={canWrite && !!organizationId ? (rows) => ({ ...emptyAssetFields, id: `${localIdPrefix}${Date.now()}-${rows.length}`, createdAt: new Date().toISOString() }) : undefined}
        addRowLabel={t('inventoryPage.registry.grid.add')} enableEditing={canWrite && !!organizationId}
        editRowLabel={t('inventoryPage.registry.grid.edit')} saveRowLabel={t('inventoryPage.registry.grid.save')}
        cancelEditLabel={t('inventoryPage.registry.grid.cancel')} onSaveRow={(row) => { void handleSaveRow(row) }}
        enableDeleting={canWrite && !!organizationId} deleteRowLabel={t('inventoryPage.registry.grid.delete')}
        confirmDeleteLabel={t('inventoryPage.registry.grid.confirmDelete')} cancelDeleteLabel={t('inventoryPage.registry.grid.cancel')}
        actionsHeader={t('inventoryPage.registry.grid.actions')}
        getDeleteConfirmMessage={(asset) => asset.id.startsWith(localIdPrefix) ? null : t('inventoryPage.registry.grid.deleteConfirm', { name: asset.name })}
        onDeleteRow={(row) => { void handleDeleteRow(row) }} />
      {pageCount > 1 ? <Pagination count={pageCount} page={page} onChange={(_event, nextPage) => { setPage(nextPage) }} /> : null}
      {printData ? createPortal(<AssetRegistryPrint {...printData} formatValue={formatValue} />, document.body) : null}
    </section>
  )
}
