import { apiRequest } from '@/lib'
import type { InventoryPerson, InventoryPersonInput } from '@/features/inventory/types'

function personnelEndpoint() {
  const configured = import.meta.env.VITE_PERSONNEL_API_BASE_URL
  if (configured) return configured.replace(/\/$/, '')
  const assets = import.meta.env.VITE_ASSETS_API_BASE_URL
  if (!assets) return '/api/inventory/personnel'
  if (!/\/assets\/?$/.test(assets)) {
    throw new Error('Set VITE_PERSONNEL_API_BASE_URL when the assets endpoint does not end in /assets.')
  }
  return assets.replace(/\/assets\/?$/, '/personnel')
}

function isPerson(value: unknown): value is InventoryPerson {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const person = value as Record<string, unknown>
  return typeof person.id === 'number' && Number.isInteger(person.id) && person.id > 0 &&
    typeof person.firstName === 'string' && typeof person.lastName === 'string' &&
    ['employeeNumber', 'jobTitle', 'department', 'email', 'phone'].every((key) =>
      person[key] === null || typeof person[key] === 'string') && typeof person.isActive === 'boolean'
}

export async function fetchPersonnel(accessToken: string, organizationId: string, signal?: AbortSignal): Promise<readonly InventoryPerson[]> {
  const result = await apiRequest<unknown>(personnelEndpoint(), { accessToken, query: { organizationId }, signal })
  if (!Array.isArray(result) || !result.every(isPerson)) throw new Error('Personnel response was invalid.')
  return result
}

export async function savePerson(accessToken: string, organizationId: string, input: InventoryPersonInput, id?: number): Promise<void> {
  const endpoint = personnelEndpoint()
  await apiRequest(id === undefined ? endpoint : `${endpoint}/${id}`, {
    method: id === undefined ? 'POST' : 'PUT', accessToken, query: { organizationId }, body: input,
  })
}

export async function deletePerson(accessToken: string, organizationId: string, id: number): Promise<void> {
  await apiRequest(`${personnelEndpoint()}/${id}`, { method: 'DELETE', accessToken, query: { organizationId } })
}

export function personName(person: InventoryPerson) {
  return `${person.firstName} ${person.lastName}${person.employeeNumber ? ` (${person.employeeNumber})` : ''}`
}
