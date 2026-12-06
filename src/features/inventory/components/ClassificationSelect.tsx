import { useMemo } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import { useTranslation } from 'react-i18next'

import type { AssetClassification, AssetFields } from '@/features/inventory/types'

interface ClassificationSelectProps {
  readonly value: string | null
  readonly options: readonly AssetClassification[]
  readonly disabled: boolean
  readonly loading: boolean
  readonly onChange: (value: Pick<AssetFields, 'classificationId' | 'depreciationDuration'>) => void
}

export function ClassificationSelect({ value, options, disabled, loading, onChange }: ClassificationSelectProps) {
  const { t } = useTranslation()
  const stringOptions = useMemo(() => options.map((option) => ({ ...option, id: String(option.id) })), [options])
  const selected = useMemo(() => value === null ? null : stringOptions.find((option) => option.id === value)
    ?? { id: value, name: null, depreciationMin: null }, [stringOptions, value])
  const choices = useMemo(() => selected && !stringOptions.some((option) => option.id === selected.id)
    ? [selected, ...stringOptions] : stringOptions, [stringOptions, selected])

  return <Autocomplete
    size="small"
    disabled={disabled}
    loading={loading}
    options={choices}
    value={selected}
    isOptionEqualToValue={(option, current) => option.id === current.id}
    getOptionDisabled={(option) => option === selected && !stringOptions.some((item) => item.id === option.id)}
    getOptionLabel={(option) => option.name ? `${option.id} - ${option.name}` : option.id}
    onChange={(_event, option) => {
      onChange({
        classificationId: option?.id ?? null,
        depreciationDuration: option?.depreciationMin ?? null,
      })
    }}
    loadingText={t('inventoryPage.registry.classificationsLoading')}
    noOptionsText={t('inventoryPage.registry.classificationsEmpty')}
    clearText={t('inventoryPage.registry.clearClassification')}
    openText={t('inventoryPage.registry.openClassifications')}
    closeText={t('inventoryPage.registry.closeClassifications')}
    renderInput={(params) => <TextField {...params} label={t('inventoryPage.registry.fields.classificationId')} />}
  />
}
