import { apiRequest } from '@/lib'
import { documentFields } from '@/features/inventory/types/documentFields'
import type { DocumentFields, InventoryDocument, InventoryDocumentType } from '@/features/inventory/types/documentFields'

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
    if (!isRecord(item) || !Number.isInteger(item.id) || !isRecord(item.fields)) return false
    const fields = item.fields
    return documentFields.every(({ key, kind }) => {
      const value = fields[key]
      if (value === null) return true
      if (kind === 'integer' || kind === 'type') return typeof value === 'number' && Number.isInteger(value)
      if (kind === 'boolean') return typeof value === 'boolean'
      return typeof value === 'string'
    })
  })) throw new Error('Documents response was invalid.')
  return result as InventoryDocument[]
}

export async function fetchDocumentTypes(token: string, signal?: AbortSignal): Promise<InventoryDocumentType[]> {
  const result = await apiRequest<unknown>(`${endpoint()}/types`, { accessToken: token, signal })
  if (!Array.isArray(result) || !result.every((item) => isRecord(item) &&
    typeof item.id === 'number' && Number.isInteger(item.id) && typeof item.name === 'string' &&
    typeof item.legacyTypeId === 'number' && Number.isInteger(item.legacyTypeId))) {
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
