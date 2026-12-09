import { useId, useState } from 'react'
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import type { DialogProps } from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'

export interface RecordFormTab {
  readonly id: string
  readonly label: ReactNode
}

interface RecordFormFieldBase {
  readonly name: string
  readonly label: ReactNode
  /** Defaults to the first tab when tabs are configured. */
  readonly tabId?: string
  /** Lower values display first; defaults to the field's zero-based array index. */
  readonly order?: number
  readonly visible?: boolean
  readonly readOnly?: boolean
  readonly disabled?: boolean
  readonly required?: boolean
  readonly helperText?: ReactNode
  /** Visual control height; numeric values are pixels. */
  readonly length?: CSSProperties['height']
  /** Visual field width; numeric values are pixels. */
  readonly width?: CSSProperties['width']
  readonly columnSpan?: { readonly sm?: 1 | 2, readonly lg?: 1 | 2 | 3 }
}

export type RecordFormField =
  | (RecordFormFieldBase & {
    readonly type: 'text' | 'number' | 'date' | 'email'
    readonly value: string
    readonly onChange: (value: string) => void
    readonly validation?: {
      readonly min?: number | string
      readonly max?: number | string
      readonly step?: number | 'any'
      readonly minLength?: number
      readonly maxLength?: number
      readonly pattern?: string
      readonly validate?: (value: string) => string | undefined
    }
    readonly inputMode?: HTMLAttributes<HTMLInputElement>['inputMode']
    readonly multiline?: boolean
    readonly rows?: number
  })
  | (RecordFormFieldBase & {
    readonly type: 'select'
    readonly value: string
    readonly onChange: (value: string) => void
    readonly options: ReadonlyArray<{ readonly value: string, readonly label: ReactNode, readonly disabled?: boolean }>
    readonly validation?: { readonly validate?: (value: string) => string | undefined }
  })
  | (RecordFormFieldBase & {
    readonly type: 'checkbox'
    readonly value: boolean
    readonly onChange: (value: boolean) => void
    readonly validation?: { readonly validate?: (value: boolean) => string | undefined }
  })

export interface RecordFormCardProps {
  readonly open: boolean
  readonly title: ReactNode
  readonly fields: ReadonlyArray<RecordFormField>
  readonly tabs?: ReadonlyArray<RecordFormTab>
  readonly cancelLabel: ReactNode
  readonly saveLabel: ReactNode
  readonly error?: ReactNode
  readonly isBusy?: boolean
  readonly isSaveDisabled?: boolean
  readonly maxWidth?: DialogProps['maxWidth']
  readonly onCancel: () => void
  readonly onSave: () => void
}

export function RecordFormCard({
  open, title, fields, tabs = [], cancelLabel, saveLabel, error, isBusy = false,
  isSaveDisabled = false, maxWidth = 'lg', onCancel, onSave,
}: RecordFormCardProps) {
  const titleId = useId()
  const [selectedTabId, setSelectedTabId] = useState<string>()
  const [showValidationErrors, setShowValidationErrors] = useState(false)
  const [previousOpen, setPreviousOpen] = useState(open)
  if (open !== previousOpen) {
    setPreviousOpen(open)
    setShowValidationErrors(false)
    setSelectedTabId(undefined)
  }

  const visibleFields = fields
    .map((field, index) => ({ field, order: field.order ?? index }))
    .filter(({ field }) => field.visible !== false)
    .sort((left, right) => left.order - right.order)
    .map(({ field }) => field)
  const activeTabId = tabs.find((tab) => tab.id === selectedTabId)?.id ?? tabs[0]?.id
  const fieldTabId = (field: RecordFormField) => tabs.length ? field.tabId ?? tabs[0].id : undefined
  const tabIds = new Set(tabs.map((tab) => tab.id))
  if (tabIds.size !== tabs.length) throw new Error('RecordFormCard tab IDs must be unique.')
  for (const field of visibleFields) {
    if (tabs.length && field.tabId !== undefined && !tabIds.has(field.tabId)) {
      throw new Error(`RecordFormCard field "${field.name}" references unknown tab "${field.tabId}".`)
    }
  }
  const validationErrors = new Map<string, string>()
  for (const field of visibleFields) {
    if (field.disabled || field.readOnly || isBusy) continue
    const message = field.type === 'checkbox'
      ? field.validation?.validate?.(field.value)
      : field.validation?.validate?.(field.value)
    if (message) validationErrors.set(field.name, message)
  }

  return <Dialog open={open} onClose={isBusy ? undefined : onCancel} maxWidth={maxWidth} fullWidth aria-labelledby={titleId}>
    <Box component="form" noValidate onSubmit={(event) => {
      event.preventDefault()
      if (isBusy || isSaveDisabled) return
      setShowValidationErrors(true)
      const invalidInput = Array.from(event.currentTarget.elements).find((element) =>
        (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement)
        && element.willValidate && !element.validity.valid)
      if (invalidInput instanceof HTMLInputElement || invalidInput instanceof HTMLTextAreaElement || invalidInput instanceof HTMLSelectElement) {
        const field = visibleFields.find((item) => item.name === invalidInput.name)
        if (field) setSelectedTabId(fieldTabId(field))
        requestAnimationFrame(() => { invalidInput.reportValidity() })
        return
      }
      const invalidField = visibleFields.find((field) => validationErrors.has(field.name))
      if (invalidField) {
        setSelectedTabId(fieldTabId(invalidField))
        return
      }
      onSave()
    }}>
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {tabs.length ? <Tabs value={activeTabId} onChange={(_, value: string) => { setSelectedTabId(value) }}
          variant="scrollable" scrollButtons="auto" aria-labelledby={titleId}>
          {tabs.map((tab, index) => <Tab key={tab.id} value={tab.id} label={tab.label}
            id={`${titleId}-tab-${index}`} aria-controls={`${titleId}-panel-${index}`} />)}
        </Tabs> : null}
        {(tabs.length ? tabs : [undefined]).map((tab, index) => <Box key={tab?.id ?? 'fields'}
          role={tab ? 'tabpanel' : undefined} id={tab ? `${titleId}-panel-${index}` : undefined}
          aria-labelledby={tab ? `${titleId}-tab-${index}` : undefined}
          hidden={!!tab && tab.id !== activeTabId}>
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
          gap: 2,
          pt: 1,
        }}>
          {visibleFields.filter((field) => !tab || fieldTabId(field) === tab.id).map((field) => {
            const fieldError = showValidationErrors ? validationErrors.get(field.name) : undefined
            const disabled = isBusy || field.disabled
            const layout = {
              minWidth: 0,
              gridColumn: { xs: 'span 1', sm: `span ${field.columnSpan?.sm ?? 1}`, lg: `span ${field.columnSpan?.lg ?? field.columnSpan?.sm ?? 1}` },
            }
            if (field.type === 'checkbox') return <FormControl key={field.name} error={!!fieldError} sx={layout} style={{ width: field.width }}>
              <FormControlLabel label={field.label} style={{ height: field.length }} control={<Checkbox name={field.name} checked={field.value}
                required={field.required && !field.readOnly} disabled={disabled}
                slotProps={{ input: { 'aria-readonly': field.readOnly || undefined } }}
                onClick={(event) => { if (field.readOnly) event.preventDefault() }}
                onChange={(event) => { if (!field.readOnly) field.onChange(event.target.checked) }} />} />
              {fieldError || field.helperText ? <FormHelperText>{fieldError || field.helperText}</FormHelperText> : null}
            </FormControl>
            if (field.type === 'select') return <TextField select key={field.name} name={field.name} label={field.label}
              size="small" sx={layout} style={{ width: field.width }} value={field.value} disabled={disabled} required={field.required}
              error={!!fieldError} helperText={fieldError || field.helperText}
              slotProps={{ input: { readOnly: field.readOnly, style: { height: field.length } } }}
              onChange={(event) => { field.onChange(event.target.value) }}>
              {field.options.map((option) => <MenuItem key={option.value} value={option.value} disabled={option.disabled}>{option.label}</MenuItem>)}
            </TextField>
            return <TextField key={field.name} name={field.name} type={field.type} label={field.label}
              size="small" sx={layout} style={{ width: field.width }} value={field.value} disabled={disabled} required={field.required}
              multiline={field.multiline} rows={field.rows} error={!!fieldError} helperText={fieldError || field.helperText}
              slotProps={{
                input: { readOnly: field.readOnly, style: { height: field.length } },
                inputLabel: { shrink: field.type === 'date' || undefined },
                htmlInput: { min: field.validation?.min, max: field.validation?.max, step: field.validation?.step,
                  minLength: field.validation?.minLength, maxLength: field.validation?.maxLength,
                  pattern: field.validation?.pattern, inputMode: field.inputMode },
              }}
              onChange={(event) => { field.onChange(event.target.value) }} />
          })}
        </Box>
        </Box>)}
      </DialogContent>
      <DialogActions>
        <Button disabled={isBusy} onClick={onCancel}>{cancelLabel}</Button>
        <Button type="submit" variant="contained" disabled={isBusy || isSaveDisabled}>{saveLabel}</Button>
      </DialogActions>
    </Box>
  </Dialog>
}
