import { useMemo } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import { useTranslation } from 'react-i18next'

import { personName } from '@/features/inventory/api/personnelApi'
import type { InventoryPerson } from '@/features/inventory/types'

interface CustodianSelectProps {
  readonly value: string | null
  readonly options: readonly InventoryPerson[]
  readonly disabled: boolean
  readonly loading: boolean
  readonly onChange: (value: string | null) => void
}

export function CustodianSelect({ value, options, disabled, loading, onChange }: CustodianSelectProps) {
  const { t } = useTranslation()
  const choices = useMemo(() => options.map((person) => ({ id: String(person.id), name: personName(person) })), [options])
  const selected = useMemo(() => value === null ? null : choices.find((person) => person.id === value)
    ?? { id: value, name: value }, [choices, value])
  const allChoices = useMemo(() => selected && !choices.some((person) => person.id === selected.id)
    ? [selected, ...choices] : choices, [choices, selected])

  return <Autocomplete size="small" disabled={disabled} loading={loading} options={allChoices} value={selected}
    isOptionEqualToValue={(option, current) => option.id === current.id}
    getOptionDisabled={(option) => option === selected && !choices.some((person) => person.id === option.id)}
    getOptionLabel={(option) => option.name}
    onChange={(_event, option) => { onChange(option?.id ?? null) }}
    loadingText={t('common.loading')} noOptionsText={t('inventoryPage.personnel.empty')}
    clearText={t('inventoryPage.personnel.clear')} openText={t('inventoryPage.personnel.open')} closeText={t('inventoryPage.personnel.close')}
    renderInput={(params) => <TextField {...params} label={t('inventoryPage.registry.fields.custodianId')} />} />
}
