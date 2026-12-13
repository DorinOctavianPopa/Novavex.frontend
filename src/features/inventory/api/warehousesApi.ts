import { apiRequest } from '@/lib'
import type { InventoryWarehouse, InventoryWarehouseInput } from '@/features/inventory/types'

function warehousesEndpoint() {
  const configured = import.meta.env.VITE_WAREHOUSES_API_BASE_URL
  if (configured) return configured.replace(/\/$/, '')
  const assets = import.meta.env.VITE_ASSETS_API_BASE_URL
  if (!assets) return '/api/inventory/warehouses'
  if (!/\/assets\/?$/.test(assets)) {
    throw new Error('Set VITE_WAREHOUSES_API_BASE_URL when the assets endpoint does not end in /assets.')
  }
  return assets.replace(/\/assets\/?$/, '/warehouses')
}

function isWarehouse(value: unknown): value is InventoryWarehouse {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const warehouse = value as Record<string, unknown>
  return typeof warehouse.id === 'number' && Number.isInteger(warehouse.id) && warehouse.id > 0 &&
    typeof warehouse.custodianId === 'number' && Number.isInteger(warehouse.custodianId) && warehouse.custodianId > 0 &&
    typeof warehouse.active === 'boolean' &&
    ['name', 'code', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy'].every((key) => typeof warehouse[key] === 'string')
}

export async function fetchWarehouses(accessToken: string, organizationId: string, signal?: AbortSignal): Promise<readonly InventoryWarehouse[]> {
  const result = await apiRequest<unknown>(warehousesEndpoint(), { accessToken, query: { organizationId }, signal })
  if (!Array.isArray(result) || !result.every(isWarehouse)) throw new Error('Warehouses response was invalid.')
  return result
}

export async function saveWarehouse(accessToken: string, organizationId: string, input: InventoryWarehouseInput, id?: number): Promise<void> {
  const endpoint = warehousesEndpoint()
  await apiRequest(id === undefined ? endpoint : `${endpoint}/${id}`, {
    method: id === undefined ? 'POST' : 'PUT', accessToken, query: { organizationId }, body: input,
  })
}

export async function deleteWarehouse(accessToken: string, organizationId: string, id: number): Promise<void> {
  await apiRequest(`${warehousesEndpoint()}/${id}`, { method: 'DELETE', accessToken, query: { organizationId } })
}
