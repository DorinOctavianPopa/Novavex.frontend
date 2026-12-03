import type { InventorySummary } from '@/features/inventory/types'

export {
  createAsset,
  deleteAsset,
  fetchAssets,
  updateAsset,
} from '@/features/inventory/api/assetsApi'

export function getInventorySummary(): InventorySummary {
  return {
    totalItems: 128,
    lowStockItems: 7,
    warehouseCount: 3,
  }
}
