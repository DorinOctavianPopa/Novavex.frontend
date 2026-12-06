import { useCallback, useState } from 'react'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { useTranslation } from 'react-i18next'

import { Grid } from '@/components'
import type { GridColumn } from '@/components'
import { ConfirmActionDialog } from '@/components/ConfirmActionDialog'
import { useAppContext } from '@/context'
import { fetchAssetsForPrint, fetchInventoryOrganizations } from '@/features/inventory/api/assetsApi'
import { deleteDocument, fetchDocuments, fetchDocumentTypes, saveDocument, uploadDocumentPdf } from '@/features/inventory/api/documentsApi'
import type { ProcessedPdf } from '@/features/inventory/api/documentsApi'
import { documentFields } from '@/features/inventory/types/documentFields'
import type { DocumentFields, DocumentForm, InventoryDocument } from '@/features/inventory/types/documentFields'
import { useApiQuery } from '@/hooks'
import { inventoryWritePolicy, isAuthorized } from '@/services'

function toForm(fields?: DocumentFields): DocumentForm {
  return Object.fromEntries(documentFields.map(({ key }) => [key, fields?.[key] == null ? '' : String(fields[key])])) as DocumentForm
}

function toFields(form: DocumentForm): DocumentFields {
  return Object.fromEntries(documentFields.map(({ key, kind }) => {
    const value = form[key]
    return [key, value === '' ? null : kind === 'integer' || kind === 'type' ? Number(value)
      : kind === 'boolean' ? value === 'true' : value]
  })) as DocumentFields
}

export function DocumentPage() {
  const { t } = useTranslation()
  const { session } = useAppContext()
  const token = session?.accessToken ?? ''
  const canWrite = isAuthorized(session, inventoryWritePolicy)
  const [organizationId, setOrganizationId] = useState('')
  const organizationsFetcher = useCallback((signal: AbortSignal) => fetchInventoryOrganizations(token, signal), [token])
  const organizations = useApiQuery(token ? organizationsFetcher : null)
  const typesFetcher = useCallback((signal: AbortSignal) => fetchDocumentTypes(token, signal), [token])
  const types = useApiQuery(token ? typesFetcher : null)
  const assetsFetcher = useCallback((signal: AbortSignal) => fetchAssetsForPrint(token, { organizationId }, signal), [token, organizationId])
  const assets = useApiQuery(token && organizationId ? assetsFetcher : null)
  const documentsFetcher = useCallback((signal: AbortSignal) => fetchDocuments(token, organizationId, signal), [token, organizationId])
  const documents = useApiQuery(token && organizationId ? documentsFetcher : null)
  const [form, setForm] = useState<DocumentForm>(() => toForm())
  const [editing, setEditing] = useState<InventoryDocument | null>(null)
  const [open, setOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<InventoryDocument | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [processedPdf, setProcessedPdf] = useState<ProcessedPdf | null>(null)

  async function processPdf() {
    if (!pdfFile) {
      setError(t('inventoryPage.documents.pdfChoose'))
      return
    }
    setIsBusy(true)
    setError(null)
    setProcessedPdf(null)
    try {
      setProcessedPdf(await uploadDocumentPdf(token, organizationId, pdfFile))
      setPdfFile(null)
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setIsBusy(false)
    }
  }

  async function run(operation: () => Promise<void>, onSuccess: () => void) {
    setIsBusy(true)
    setError(null)
    try {
      await operation()
      onSuccess()
      documents.refetch()
    } catch (cause: unknown) {
      setPendingDelete(null)
      setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setIsBusy(false)
    }
  }

  function display(document: InventoryDocument, key: keyof DocumentFields) {
    const value = document.fields[key]
    if (value === null) return '—'
    if (key === 'documentTypeId') {
      const type = types.data?.find((item) => item.id === value)
      return type ? `${type.name} (${type.legacyTypeId})` : String(value)
    }
    if (key === 'assetId') {
      const asset = assets.data?.find((item) => item.id === value)
      return asset ? `${asset.inventoryNumber} - ${asset.name}` : String(value)
    }
    if (typeof value === 'boolean') return t(value ? 'inventoryPage.registry.yes' : 'inventoryPage.registry.no')
    return String(value)
  }

  const columns: GridColumn<InventoryDocument>[] = [
    { key: 'id', header: t('inventoryPage.documents.id'), accessor: 'id' },
    ...documentFields.map(({ key }) => ({
      key, header: t(`inventoryPage.documents.fields.${key}`), width: '12rem',
      render: (document: InventoryDocument) => display(document, key),
    })),
  ]

  return <section className="asset-registry" aria-label={t('inventoryPage.documents.title')}>
    <div><h2 className="asset-registry__title">{t('inventoryPage.documents.title')}</h2>
      <p className="asset-registry__description">{t('inventoryPage.documents.description')}</p></div>
    {organizations.error ? <Alert severity="error" action={<Button color="inherit" onClick={organizations.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.registry.organizationsLoadFailed')} {organizations.error}</Alert> : null}
    {types.error ? <Alert severity="error" action={<Button color="inherit" onClick={types.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.documents.typesLoadFailed')} {types.error}</Alert> : null}
    {assets.error ? <Alert severity="error" action={<Button color="inherit" onClick={assets.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.documents.assetsLoadFailed')} {assets.error}</Alert> : null}
    {documents.error ? <Alert severity="error" action={<Button color="inherit" onClick={documents.refetch}>{t('common.retry')}</Button>}>{t('inventoryPage.documents.loadFailed')} {documents.error}</Alert> : null}
    {error ? <Alert severity="error" onClose={() => { setError(null) }}>{error}</Alert> : null}
    <TextField select size="small" sx={{ minWidth: 200, maxWidth: 350 }} label={t('inventoryPage.registry.organization')}
      value={organizationId} disabled={organizations.isLoading || isBusy || open || pdfOpen}
      onChange={(event) => { setOrganizationId(event.target.value); setError(null) }}>
      <MenuItem value="">{t('inventoryPage.registry.selectOrganization')}</MenuItem>
      {organizations.data?.map((organization) => <MenuItem key={organization.id} value={organization.id}>{organization.name}</MenuItem>)}
    </TextField>
    {canWrite && organizationId ? <Box sx={{ display: 'flex', gap: 1 }}><Button variant="contained"
      disabled={isBusy || assets.isLoading || types.isLoading || !!assets.error || !!types.error}
      onClick={() => { setEditing(null); setForm(toForm()); setError(null); setOpen(true) }}>{t('inventoryPage.documents.add')}</Button>
      <Button variant="outlined" startIcon={<UploadFileIcon />} disabled={isBusy}
        onClick={() => { setPdfFile(null); setProcessedPdf(null); setError(null); setPdfOpen(true) }}>{t('inventoryPage.documents.pdfUpload')}</Button></Box> : null}
    {organizationId ? <Grid<InventoryDocument> key={`documents-${organizationId}-${documents.version}`}
      columns={columns} defaultData={documents.data ?? []} getRowKey={(document) => document.id}
      isLoading={documents.isLoading} loadingMessage={t('common.loading')} emptyMessage={t('inventoryPage.documents.empty')}
      actionsHeader={t('inventoryPage.units.actions')}
      renderCustomRowActions={canWrite ? (document) => <>
        <Tooltip title={t('inventoryPage.units.edit')}><span><IconButton size="small" aria-label={t('inventoryPage.units.edit')}
          disabled={isBusy || assets.isLoading || types.isLoading || !!assets.error || !!types.error}
          onClick={() => { setEditing(document); setForm(toForm(document.fields)); setError(null); setOpen(true) }}><EditIcon fontSize="small" /></IconButton></span></Tooltip>
        <Tooltip title={t('inventoryPage.units.delete')}><span><IconButton size="small" color="error" disabled={isBusy}
          aria-label={t('inventoryPage.units.delete')} onClick={() => { setPendingDelete(document) }}><DeleteIcon fontSize="small" /></IconButton></span></Tooltip>
      </> : undefined} /> : null}
    <Dialog open={open} onClose={() => { if (!isBusy) setOpen(false) }} maxWidth="lg" fullWidth>
      <Box component="form" onSubmit={(event) => {
        event.preventDefault()
        void run(() => saveDocument(token, organizationId, toFields(form), editing?.id), () => { setOpen(false); setEditing(null) })
      }}>
        <DialogTitle>{t(editing ? 'inventoryPage.documents.edit' : 'inventoryPage.documents.add')}</DialogTitle>
        <DialogContent>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, pt: 1 }}>
            {documentFields.map(({ key, kind }) => {
              const label = t(`inventoryPage.documents.fields.${key}`)
              const value = form[key]
              const change = (newValue: string) => {
                setForm((current) => ({ ...current, [key]: newValue,
                  ...(kind === 'type' && newValue ? { legacyModeId: newValue, legacyTypeId: String(types.data?.find((item) => String(item.id) === newValue)?.legacyTypeId ?? current.legacyTypeId) } : {}),
                }))
              }
              if (kind === 'asset' || kind === 'type' || kind === 'boolean') return <TextField select key={key} size="small"
                sx={{ minWidth: 220 }} label={label} value={value} disabled={isBusy} onChange={(event) => { change(event.target.value) }}>
                <MenuItem value="">—</MenuItem>
                {kind === 'asset' && value && !assets.data?.some((asset) => asset.id === value) ? <MenuItem value={value}>{value}</MenuItem> : null}
                {kind === 'asset' ? assets.data?.map((asset) => <MenuItem key={asset.id} value={asset.id}>{asset.inventoryNumber} - {asset.name}</MenuItem>) : null}
                {kind === 'type' ? types.data?.map((item) => <MenuItem key={item.id} value={String(item.id)}>{item.name} ({item.legacyTypeId})</MenuItem>) : null}
                {kind === 'boolean' ? [<MenuItem key="true" value="true">{t('inventoryPage.registry.yes')}</MenuItem>, <MenuItem key="false" value="false">{t('inventoryPage.registry.no')}</MenuItem>] : null}
              </TextField>
              return <TextField key={key} size="small" label={label} value={value} disabled={isBusy}
                type={kind === 'date' ? 'date' : kind === 'integer' ? 'number' : 'text'}
                slotProps={{ inputLabel: { shrink: kind === 'date' || undefined }, htmlInput: kind === 'integer'
                  ? { step: 1, min: -2147483648, max: 2147483647 } : kind === 'decimal'
                    ? { pattern: '-?[0-9]+(\\.[0-9]+)?', inputMode: 'decimal' } : undefined }}
                onChange={(event) => { change(event.target.value) }} />
            })}
          </Box>
        </DialogContent>
        <DialogActions><Button disabled={isBusy} onClick={() => { setOpen(false) }}>{t('common.cancel')}</Button>
          <Button type="submit" variant="contained" disabled={isBusy}>{t('common.save')}</Button></DialogActions>
      </Box>
    </Dialog>
    <Dialog open={pdfOpen} onClose={() => { if (!isBusy) setPdfOpen(false) }} maxWidth="md" fullWidth>
      <DialogTitle>{t('inventoryPage.documents.pdfUpload')}</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>{t('inventoryPage.documents.pdfNotice')}</Alert>
        {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
        {!processedPdf ? <input type="file" accept=".pdf,application/pdf" disabled={isBusy}
          aria-label={t('inventoryPage.documents.pdfChoose')} onChange={(event) => {
            const file = event.target.files?.[0] ?? null
            setPdfFile(null)
            setError(null)
            if (file && (!/\.pdf$/i.test(file.name) || file.size === 0 || file.size > 10 * 1024 * 1024)) {
              setError(t('inventoryPage.documents.pdfInvalid'))
              event.target.value = ''
              return
            }
            setPdfFile(file)
          }} /> : <>
          <Alert severity="success">{t('inventoryPage.documents.pdfSaved', { id: processedPdf.id, fileName: processedPdf.fileName })}</Alert>
          <Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 400, overflow: 'auto' }}>
            {JSON.stringify(processedPdf.result, null, 2)}
          </Box>
        </>}
      </DialogContent>
      <DialogActions>
        <Button disabled={isBusy} onClick={() => { setPdfOpen(false); setError(null) }}>{t('common.close')}</Button>
        {!processedPdf ? <Button variant="contained" disabled={isBusy || !pdfFile}
          onClick={() => { void processPdf() }}>{t(isBusy ? 'inventoryPage.documents.pdfProcessing' : 'inventoryPage.documents.pdfProcess')}</Button> : null}
      </DialogActions>
    </Dialog>
    <ConfirmActionDialog open={pendingDelete !== null} title={t('inventoryPage.units.deleteTitle')}
      message={t('inventoryPage.documents.deleteConfirm')} confirmLabel={t('inventoryPage.units.delete')}
      cancelLabel={t('common.cancel')} destructive isBusy={isBusy} onCancel={() => { setPendingDelete(null) }}
      onConfirm={() => {
        if (!pendingDelete) return
        void run(() => deleteDocument(token, organizationId, pendingDelete.id), () => { setPendingDelete(null) })
      }} />
  </section>
}
