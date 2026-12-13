import { apiRequest } from '@/lib'
import { ApiError, logApiDebug } from '@/lib/apiClient'
import { documentFields } from '@/features/inventory/types/documentFields'
import type { DocumentFields, InventoryDocument, InventoryDocumentAccount, InventoryDocumentType } from '@/features/inventory/types/documentFields'

function endpoint() {
  const configured = import.meta.env.VITE_DOCUMENTS_API_BASE_URL
  if (configured) return configured.replace(/\/$/, '')
  const assets = import.meta.env.VITE_ASSETS_API_BASE_URL
  if (!assets) return '/api/inventory/documents'
  if (!/\/assets\/?$/.test(assets)) throw new Error('Set VITE_DOCUMENTS_API_BASE_URL when the assets endpoint does not end in /assets.')
  return assets.replace(/\/assets\/?$/, '/documents')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export async function fetchDocuments(token: string, organizationId: string, signal?: AbortSignal): Promise<InventoryDocument[]> {
  const result = await apiRequest<unknown>(endpoint(), { accessToken: token, query: { organizationId }, signal })
  if (!Array.isArray(result) || !result.every((item) => {
    if (!isRecord(item) || !Number.isInteger(item.id) || !isRecord(item.fields) ||
      !(item.scannedPdfFileName === null || typeof item.scannedPdfFileName === 'string')) return false
    const fields = item.fields
    return documentFields.every(({ key, kind }) => {
      const value = fields[key]
      if (value === null) return true
      if (kind === 'integer' || kind === 'type' || kind === 'classification') return typeof value === 'number' && Number.isInteger(value)
      if (kind === 'warehouse') return typeof value === 'number' && Number.isInteger(value) && value > 0
      if (kind === 'boolean') return typeof value === 'boolean'
      if (kind === 'account') return typeof value === 'string' && /^[1-9]\d*$/.test(value)
      return typeof value === 'string'
    })
  })) throw new Error('Documents response was invalid.')
  return result as InventoryDocument[]
}

export async function fetchDocumentAccounts(token: string, organizationId: string, signal?: AbortSignal): Promise<InventoryDocumentAccount[]> {
  const result = await apiRequest<unknown>(`${endpoint()}/accounts`, { accessToken: token, query: { organizationId }, signal })
  if (!Array.isArray(result) || !result.every((item) => isRecord(item) &&
    typeof item.id === 'string' && /^[1-9]\d*$/.test(item.id) && typeof item.code === 'string' &&
    typeof item.name === 'string' && typeof item.archived === 'boolean')) {
    throw new Error('Document accounts response was invalid.')
  }
  return result as InventoryDocumentAccount[]
}

export async function fetchDocumentTypes(token: string, signal?: AbortSignal): Promise<InventoryDocumentType[]> {
  const result = await apiRequest<unknown>(`${endpoint()}/types`, { accessToken: token, signal })
  if (!Array.isArray(result) || !result.every((item) => isRecord(item) &&
    typeof item.id === 'number' && Number.isInteger(item.id) && typeof item.name === 'string')) {
    throw new Error('Document types response was invalid.')
  }
  return result as InventoryDocumentType[]
}

export async function saveDocument(token: string, organizationId: string, fields: DocumentFields, id?: number): Promise<void> {
  await apiRequest(id === undefined ? endpoint() : `${endpoint()}/${id}`, {
    method: id === undefined ? 'POST' : 'PUT', accessToken: token, query: { organizationId }, body: fields,
  })
}

export async function deleteDocument(token: string, organizationId: string, id: number): Promise<void> {
  await apiRequest(`${endpoint()}/${id}`, { method: 'DELETE', accessToken: token, query: { organizationId } })
}

export async function saveDocumentScan(token: string, organizationId: string, id: number, file: File): Promise<void> {
  const body = new FormData()
  body.append('file', file)
  await apiRequest(`${endpoint()}/${id}/scan`, { method: 'PUT', accessToken: token, query: { organizationId }, body })
}

export async function removeDocumentScan(token: string, organizationId: string, id: number): Promise<void> {
  await apiRequest(`${endpoint()}/${id}/scan`, { method: 'DELETE', accessToken: token, query: { organizationId } })
}

export async function downloadDocumentScan(token: string, organizationId: string, document: InventoryDocument): Promise<void> {
  const response = await fetch(`${endpoint()}/${document.id}/scan?${new URLSearchParams({ organizationId })}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new ApiError(response.status, `PDF download failed (${response.status}).`)
  const blob = await response.blob()
  if (blob.type !== 'application/pdf') throw new Error('The downloaded file was not a PDF.')
  const url = URL.createObjectURL(blob)
  const link = window.document.createElement('a')
  link.href = url
  link.download = document.scannedPdfFileName ?? 'scanned-document.pdf'
  window.document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export interface ProcessedPdf {
  id: string
  fileName: string
  extractedText: string
  result: Record<string, unknown>
}

export async function uploadDocumentPdf(token: string, organizationId: string, file: File): Promise<ProcessedPdf> {
  const startedAt = performance.now()
  logApiDebug('PDF upload started', { fileSizeBytes: file.size, fileType: file.type })
  try {
    const body = new FormData()
    body.append('file', file)
    const result = await apiRequest<unknown>(`${endpoint()}/pdfs`, {
      method: 'POST', accessToken: token, query: { organizationId }, body,
    })
    logApiDebug('PDF response received', { durationMs: Math.round(performance.now() - startedAt) })
    if (!isRecord(result) || typeof result.id !== 'string' || typeof result.fileName !== 'string' ||
      typeof result.extractedText !== 'string' || !isRecord(result.result)) {
      logApiDebug('PDF response validation failed', {
        isObject: isRecord(result),
        hasValidId: isRecord(result) && typeof result.id === 'string',
        hasValidFileName: isRecord(result) && typeof result.fileName === 'string',
        hasValidExtractedText: isRecord(result) && typeof result.extractedText === 'string',
        hasValidResult: isRecord(result) && isRecord(result.result),
      })
      throw new Error('Processed PDF response was invalid.')
    }
    logApiDebug('PDF processing completed', {
      durationMs: Math.round(performance.now() - startedAt),
      extractedTextCharacters: result.extractedText.length,
      resultFieldCount: Object.keys(result.result).length,
      lineItemCount: Array.isArray(result.result.lineItems) ? result.result.lineItems.length : null,
    })
    return { id: result.id, fileName: result.fileName, extractedText: result.extractedText, result: result.result }
  } catch (cause: unknown) {
    logApiDebug('PDF upload failed', {
      durationMs: Math.round(performance.now() - startedAt),
      errorType: cause instanceof Error ? cause.name : typeof cause,
      status: cause instanceof ApiError ? cause.status : undefined,
    })
    throw cause
  }
}
