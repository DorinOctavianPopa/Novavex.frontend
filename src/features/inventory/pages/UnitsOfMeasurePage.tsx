import { useCallback, useState } from 'react'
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

import { Grid } from '@/components'
import type { GridColumn } from '@/components'
import { ConfirmActionDialog } from '@/components/ConfirmActionDialog'
import { useAppContext } from '@/context'
import { deleteUnit, deleteUnitConversion, fetchUnitConversions, fetchUnits, saveUnit, saveUnitConversion } from '@/features/inventory/api/unitsApi'
import type { InventoryUnit, UnitConversion } from '@/features/inventory/types'
import { useApiQuery } from '@/hooks'
import { inventoryWritePolicy, isAuthorized } from '@/services'

type PendingDelete = { kind: 'unit', unit: InventoryUnit } | { kind: 'conversion', conversion: UnitConversion }

export function UnitsOfMeasurePage() {
  const { t } = useTranslation()
  const { session } = useAppContext()
  const token = session?.accessToken ?? ''
  const canWrite = isAuthorized(session, inventoryWritePolicy)
  const unitsFetcher = useCallback((signal: AbortSignal) => fetchUnits(token, signal), [token])
  const conversionsFetcher = useCallback((signal: AbortSignal) => fetchUnitConversions(token, signal), [token])
  const units = useApiQuery(token ? unitsFetcher : null)
  const conversions = useApiQuery(token ? conversionsFetcher : null)
  const [name, setName] = useState('')
  const [editingUnit, setEditingUnit] = useState<InventoryUnit | null>(null)
  const [source, setSource] = useState('')
  const [target, setTarget] = useState('')
  const [factor, setFactor] = useState('')
  const [editingConversion, setEditingConversion] = useState<UnitConversion | null>(null)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  async function run(operation: () => Promise<void>, onSuccess: () => void) {
    setIsBusy(true)
    setError(null)
    try {
      await operation()
      onSuccess()
      units.refetch()
      conversions.refetch()
    } catch (cause: unknown) {
      setPendingDelete(null)
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setIsBusy(false)
    }
  }

  function resetUnit() {
    setEditingUnit(null)
    setName('')
  }

  function resetConversion() {
    setEditingConversion(null)
    setSource('')
    setTarget('')
    setFactor('')
  }

  const validFactor = /^\d{1,16}(\.\d{1,12})?$/.test(factor.trim()) && /[1-9]/.test(factor)
  const unitName = (id: number) => units.data?.find((unit) => unit.id === id)?.name ?? String(id)
  const unitColumns: GridColumn<InventoryUnit>[] = [
    { key: 'id', header: t('inventoryPage.units.id'), accessor: 'id' },
    { key: 'name', header: t('inventoryPage.units.name'), accessor: 'name' },
  ]
  const conversionColumns: GridColumn<UnitConversion>[] = [
    { key: 'source', header: t('inventoryPage.units.source'), render: (conversion) => unitName(conversion.sourceUnitId) },
    { key: 'target', header: t('inventoryPage.units.target'), render: (conversion) => unitName(conversion.targetUnitId) },
    { key: 'factor', header: t('inventoryPage.units.factor'), accessor: 'factor' },
  ]

  function rowActions(onEdit: () => void, onDelete: () => void) {
    return <>
      <Tooltip title={t('inventoryPage.units.edit')}>
        <span><IconButton size="small" disabled={isBusy} aria-label={t('inventoryPage.units.edit')} onClick={onEdit}><EditIcon fontSize="small" /></IconButton></span>
      </Tooltip>
      <Tooltip title={t('inventoryPage.units.delete')}>
        <span><IconButton size="small" color="error" disabled={isBusy} aria-label={t('inventoryPage.units.delete')} onClick={onDelete}><DeleteIcon fontSize="small" /></IconButton></span>
      </Tooltip>
    </>
  }

  return <section className="asset-registry" aria-label={t('inventoryPage.units.title')}>
    <div>
      <h2 className="asset-registry__title">{t('inventoryPage.units.title')}</h2>
      <p className="asset-registry__description">{t('inventoryPage.units.description')}</p>
    </div>
    {units.error ? <Alert severity="error" action={<Button color="inherit" onClick={units.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.units.unitsLoadFailed')} {units.error}</Alert> : null}
    {conversions.error ? <Alert severity="error" action={<Button color="inherit" onClick={conversions.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.units.conversionsLoadFailed')} {conversions.error}</Alert> : null}
    {units.isLoading || conversions.isLoading ? <Alert severity="info">{t('common.loading')}</Alert> : null}
    {error ? <Alert severity="error" onClose={() => { setError(null) }}>{error}</Alert> : null}

    {canWrite ? <Box component="form" onSubmit={(event) => {
      event.preventDefault()
      if (!name.trim()) return
      void run(() => saveUnit(token, name.trim(), editingUnit?.id), resetUnit)
    }} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
      <TextField size="small" required label={t('inventoryPage.units.name')} value={name}
        disabled={isBusy} slotProps={{ htmlInput: { maxLength: 100 } }}
        onChange={(event) => { setName(event.target.value) }} />
      <Button type="submit" variant="contained" disabled={isBusy || !name.trim()}>
        {t(editingUnit ? 'common.save' : 'inventoryPage.units.addUnit')}
      </Button>
      {editingUnit ? <Button disabled={isBusy} onClick={resetUnit}>{t('common.cancel')}</Button> : null}
    </Box> : null}
    <div role="region" aria-label={t('inventoryPage.units.title')}>
      <Grid<InventoryUnit> key={`units-${units.version}`} columns={unitColumns} defaultData={units.data ?? []}
        getRowKey={(unit) => unit.id} isLoading={units.isLoading} loadingMessage={t('common.loading')}
        emptyMessage={t('inventoryPage.units.emptyUnits')} actionsHeader={t('inventoryPage.units.actions')}
        renderCustomRowActions={canWrite ? (unit) => rowActions(
          () => { setEditingUnit(unit); setName(unit.name) },
          () => { setPendingDelete({ kind: 'unit', unit }) },
        ) : undefined} />
    </div>

    <div>
      <h3>{t('inventoryPage.units.conversions')}</h3>
      <p className="asset-registry__description">{t('inventoryPage.units.conversionDescription')}</p>
    </div>
    {canWrite ? <Box component="form" onSubmit={(event) => {
      event.preventDefault()
      if (!source || !target || source === target || !validFactor) return
      const conversion = { sourceUnitId: Number(source), targetUnitId: Number(target), factor: factor.trim() }
      void run(() => saveUnitConversion(token, conversion, editingConversion !== null), resetConversion)
    }} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
      <TextField select size="small" required label={t('inventoryPage.units.source')} value={source}
        disabled={isBusy || editingConversion !== null || !units.data} sx={{ minWidth: 180 }}
        onChange={(event) => { setSource(event.target.value) }}>
        <MenuItem value="" disabled>{t('inventoryPage.units.selectUnit')}</MenuItem>
        {source && !units.data?.some((unit) => String(unit.id) === source) ? <MenuItem value={source} disabled>{source}</MenuItem> : null}
        {units.data?.map((unit) => <MenuItem key={unit.id} value={String(unit.id)}>{unit.name}</MenuItem>)}
      </TextField>
      <TextField select size="small" required label={t('inventoryPage.units.target')} value={target}
        disabled={isBusy || editingConversion !== null || !units.data} sx={{ minWidth: 180 }}
        onChange={(event) => { setTarget(event.target.value) }}>
        <MenuItem value="" disabled>{t('inventoryPage.units.selectUnit')}</MenuItem>
        {target && !units.data?.some((unit) => String(unit.id) === target) ? <MenuItem value={target} disabled>{target}</MenuItem> : null}
        {units.data?.map((unit) => <MenuItem key={unit.id} value={String(unit.id)} disabled={String(unit.id) === source}>{unit.name}</MenuItem>)}
      </TextField>
      <TextField size="small" required label={t('inventoryPage.units.factor')} value={factor} disabled={isBusy}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }} onChange={(event) => { setFactor(event.target.value) }}
        helperText={factor && !validFactor ? t('inventoryPage.units.invalidFactor') : undefined} />
      <Button type="submit" variant="contained" disabled={isBusy || !source || !target || source === target || !validFactor}>
        {t(editingConversion ? 'common.save' : 'inventoryPage.units.addConversion')}
      </Button>
      {editingConversion ? <Button disabled={isBusy} onClick={resetConversion}>{t('common.cancel')}</Button> : null}
    </Box> : null}
    <div role="region" aria-label={t('inventoryPage.units.conversions')}>
      <Grid<UnitConversion> key={`conversions-${conversions.version}`} columns={conversionColumns}
        defaultData={conversions.data ?? []} getRowKey={(conversion) => `${conversion.sourceUnitId}-${conversion.targetUnitId}`}
        isLoading={conversions.isLoading} loadingMessage={t('common.loading')}
        emptyMessage={t('inventoryPage.units.emptyConversions')} actionsHeader={t('inventoryPage.units.actions')}
        renderCustomRowActions={canWrite ? (conversion) => rowActions(
          () => {
            setEditingConversion(conversion); setSource(String(conversion.sourceUnitId))
            setTarget(String(conversion.targetUnitId)); setFactor(conversion.factor)
          },
          () => { setPendingDelete({ kind: 'conversion', conversion }) },
        ) : undefined} />
    </div>
    <ConfirmActionDialog open={pendingDelete !== null} title={t('inventoryPage.units.deleteTitle')}
      message={t(pendingDelete?.kind === 'unit' ? 'inventoryPage.units.deleteUnitConfirm' : 'inventoryPage.units.deleteConversionConfirm')}
      confirmLabel={t('inventoryPage.units.delete')} cancelLabel={t('common.cancel')} destructive isBusy={isBusy}
      onCancel={() => { setPendingDelete(null) }}
      onConfirm={() => {
        if (!pendingDelete) return
        void run(() => pendingDelete.kind === 'unit' ? deleteUnit(token, pendingDelete.unit.id) : deleteUnitConversion(token, pendingDelete.conversion), () => {
          setPendingDelete(null)
          if (pendingDelete.kind === 'unit' && editingUnit?.id === pendingDelete.unit.id) resetUnit()
          if (pendingDelete.kind === 'conversion' && editingConversion?.sourceUnitId === pendingDelete.conversion.sourceUnitId &&
            editingConversion.targetUnitId === pendingDelete.conversion.targetUnitId) resetConversion()
        })
      }} />
  </section>
}
