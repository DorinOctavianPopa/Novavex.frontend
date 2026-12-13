import { useState } from 'react'
import type { FormEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import { useTranslation } from 'react-i18next'

import { ClassificationSelect } from '@/features/inventory/components/ClassificationSelect'
import { CustodianSelect } from '@/features/inventory/components/CustodianSelect'
import { UnitOfMeasureSelect } from '@/features/inventory/components/UnitOfMeasureSelect'
import type { AssetClassification, AssetFields, AssetInput, InventoryPerson, InventoryUnit } from '@/features/inventory/types'
import { depreciationMethods, isDepreciationMethod } from '@/features/inventory/types/depreciationMethods'
import { emptyAssetFields, registryFields } from '@/features/inventory/types/registryFields'

interface FixedAssetCreateDialogProps {
  readonly organizationId: string
  readonly isBusy: boolean
  readonly error: string | null
  readonly classifications: readonly AssetClassification[]
  readonly classificationsLoading: boolean
  readonly classificationsAvailable: boolean
  readonly classificationsError: string | null
  readonly onRetryClassifications: () => void
  readonly units: readonly InventoryUnit[]
  readonly unitsLoading: boolean
  readonly unitsAvailable: boolean
  readonly unitsError: string | null
  readonly onRetryUnits: () => void
  readonly personnel: readonly InventoryPerson[]
  readonly personnelLoading: boolean
  readonly personnelAvailable: boolean
  readonly personnelError: string | null
  readonly onRetryPersonnel: () => void
  readonly onCreate: (input: AssetInput) => Promise<void>
  readonly onClose: () => void
}

export function FixedAssetCreateDialog({ organizationId, isBusy, error, classifications, classificationsLoading, classificationsAvailable, classificationsError, onRetryClassifications, units, unitsLoading, unitsAvailable, unitsError, onRetryUnits, personnel, personnelLoading, personnelAvailable, personnelError, onRetryPersonnel, onCreate, onClose }: FixedAssetCreateDialogProps) {
  const { t } = useTranslation()
  const [fields, setFields] = useState<AssetFields>(emptyAssetFields)
  const [validationError, setValidationError] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const inventoryNumber = fields.inventoryNumber.trim()
    const name = fields.name.trim()
    if (!inventoryNumber || !name || !isDepreciationMethod(fields.depreciationMethod)) {
      setValidationError(true)
      return
    }
    setValidationError(false)
    await onCreate({ ...fields, organizationId, inventoryNumber, name })
  }

  return (
    <Dialog open onClose={isBusy ? undefined : onClose} maxWidth="md" fullWidth
      aria-labelledby="fixed-asset-create-title" aria-describedby="fixed-asset-create-description">
      <Box component="form" onSubmit={(event) => { void handleSubmit(event) }}>
        <DialogTitle id="fixed-asset-create-title">{t('inventoryPage.registry.createFixedAsset.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText id="fixed-asset-create-description">
            {t('inventoryPage.registry.createFixedAsset.description')}
          </DialogContentText>
          {error ? <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert> : null}
          {classificationsError ? <Alert severity="error" sx={{ mt: 2 }}
            action={<Button color="inherit" onClick={onRetryClassifications}>{t('common.retry')}</Button>}>
            {t('inventoryPage.registry.classificationsLoadFailed')}
          </Alert> : null}
          {unitsError ? <Alert severity="error" sx={{ mt: 2 }}
            action={<Button color="inherit" onClick={onRetryUnits}>{t('common.retry')}</Button>}>
            {t('inventoryPage.units.unitsLoadFailed')} {unitsError}
          </Alert> : null}
          {personnelError ? <Alert severity="error" sx={{ mt: 2 }}
            action={<Button color="inherit" onClick={onRetryPersonnel}>{t('common.retry')}</Button>}>
            {t('inventoryPage.personnel.loadFailed')} {personnelError}
          </Alert> : null}
          {validationError ? <Alert severity="warning" sx={{ mt: 2 }}>{t('inventoryPage.registry.errors.validation')}</Alert> : null}
          <Box className="fixed-asset-create__form" sx={{ mt: 2 }}>
            {registryFields.map(({ key, kind }) => {
              const value = fields[key]
              if (key === 'depreciationMethod') return <TextField key={key} select fullWidth required disabled={isBusy}
                label={t('inventoryPage.registry.fields.depreciationMethod')}
                value={fields.depreciationMethod ?? ''}
                onChange={(event) => { setFields((current) => ({ ...current, depreciationMethod: event.target.value })) }}>
                {depreciationMethods.map((method) => <MenuItem key={method.value} value={method.value}>
                  {t(`inventoryPage.registry.depreciationMethods.${method.label}`)}
                </MenuItem>)}
              </TextField>
              if (key === 'classificationId') return <ClassificationSelect key={key}
                value={fields.classificationId} options={classifications} loading={classificationsLoading}
                disabled={isBusy || !classificationsAvailable}
                onChange={(patch) => { setFields((current) => ({ ...current, ...patch })) }} />
              if (key === 'unitOfMeasureId') return <UnitOfMeasureSelect key={key}
                value={fields.unitOfMeasureId} options={units} loading={unitsLoading}
                disabled={isBusy || !unitsAvailable}
                onChange={(unitOfMeasureId) => { setFields((current) => ({ ...current, unitOfMeasureId })) }} />
              if (key === 'custodianId') return <CustodianSelect key={key}
                value={fields.custodianId} options={personnel} loading={personnelLoading}
                disabled={isBusy || !personnelAvailable}
                onChange={(custodianId) => { setFields((current) => ({ ...current, custodianId })) }} />
              if (kind === 'boolean') return <FormControlLabel key={key}
                label={t(`inventoryPage.registry.fields.${key}`)}
                control={<Checkbox checked={value === true} disabled={isBusy}
                  onChange={(event) => {
                    const checked = event.target.checked
                    setFields((current) => ({ ...current, [key]: checked }))
                  }} />} />
              return (
                <TextField key={key} fullWidth disabled={isBusy || key === 'exitDate'}
                  required={key === 'inventoryNumber' || key === 'name'}
                  label={t(`inventoryPage.registry.fields.${key}`)}
                  helperText={key === 'exitDate' ? t('inventoryPage.registry.exitDateReadOnly') : undefined}
                  type={kind === 'number' || kind === 'integer' ? 'number' : kind === 'date' ? 'date' : 'text'}
                  slotProps={{
                    inputLabel: kind === 'date' ? { shrink: true } : undefined,
                    htmlInput: kind === 'number' || kind === 'integer' ? { step: kind === 'integer' ? 1 : 'any' } : undefined,
                  }}
                  value={value === null ? '' : String(value)}
                  onChange={(event) => {
                    const raw = event.target.value
                    const next = key === 'inventoryNumber' || key === 'name' ? raw
                      : raw === '' ? null
                      : kind === 'integer' ? Number(raw)
                      : raw
                    setFields((current) => ({ ...current, [key]: next }))
                  }}
                />
              )
            })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isBusy} color="inherit">{t('common.cancel')}</Button>
          <Button type="submit" variant="contained" disabled={isBusy}>{t('inventoryPage.registry.createFixedAsset.submit')}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
