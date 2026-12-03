import type { PagedResult } from '@/features/organization'

export type { PagedResult }

export interface InventoryOrganization {
  readonly id: string
  readonly name: string
}

export interface InventorySummary {
  readonly totalItems: number
  readonly lowStockItems: number
  readonly warehouseCount: number
}

/** Romanian accounting split: mijloc fix vs obiect de inventar. */
export const assetClassifications = ['fixed_asset', 'inventory_object'] as const
export type AssetClassification = (typeof assetClassifications)[number]

export const assetStatuses = ['in_stock', 'in_use', 'under_repair', 'disposed'] as const
export type AssetStatus = (typeof assetStatuses)[number]

/** One asset-registry row, as returned by GET /api/inventory/assets. */
export interface AssetSummary {
  readonly id: string
  readonly inventoryNumber: string
  readonly name: string
  readonly classification: AssetClassification
  readonly status: AssetStatus
  /** ISO date (yyyy-mm-dd) or null when unknown. */
  readonly acquisitionDate: string | null
  readonly acquisitionValue: number
  readonly createdAt: string
}

export interface AssetListParams {
  readonly organizationId: string
  readonly search?: string
  readonly classification?: AssetClassification
  readonly status?: AssetStatus
  readonly page?: number
  readonly pageSize?: number
}

/** Payload shared by POST (create) and PUT (update) /api/inventory/assets. */
export interface AssetInput {
  readonly organizationId: string
  readonly inventoryNumber: string
  readonly name: string
  readonly classification: AssetClassification
  readonly status: AssetStatus
  readonly acquisitionDate: string | null
  readonly acquisitionValue: number
}
