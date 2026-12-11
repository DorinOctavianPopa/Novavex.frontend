import { useMemo } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import { useTranslation } from 'react-i18next'

import type { InventoryUnit } from '@/features/inventory/types'

interface UnitOfMeasureSelectProps {
  readonly value: number | null
  readonly options: readonly InventoryUnit[]
  readonly disabled: boolean
  readonly loading: boolean
  readonly onChange: (value: number | null) => void
}

export function UnitOfMeasureSelect({ value, options, disabled, loading, onChange }: UnitOfMeasureSelectProps) {
  const { t } = useTranslation()
  const choices = useMemo(() => options.map((unit) => ({ id: String(unit.id), name: unit.name })), [options])
  const selected = useMemo(() => value === null ? null : choices.find((unit) => unit.id === String(value))
    ?? { id: String(value), name: String(value) }, [choices, value])
  const allChoices = useMemo(() => selected && !choices.some((unit) => unit.id === selected.id)
    ? [selected, ...choices] : choices, [choices, selected])

  return <Autocomplete size="small" disabled={disabled} loading={loading}
    options={allChoices} value={selected}
    isOptionEqualToValue={(option, current) => option.id === current.id}
    getOptionDisabled={(option) => option === selected && !choices.some((unit) => unit.id === option.id)}
    getOptionLabel={(option) => option.name}
    onChange={(_event, option) => { onChange(option ? Number(option.id) : null) }}
    loadingText={t('inventoryPage.units.loading')}
    noOptionsText={t('inventoryPage.units.emptyUnits')}
    clearText={t('inventoryPage.units.clear')}
    openText={t('inventoryPage.units.open')}
    closeText={t('inventoryPage.units.close')}
    renderInput={(params) => <TextField {...params} label={t('inventoryPage.registry.fields.unitOfMeasureId')} />} />
}
