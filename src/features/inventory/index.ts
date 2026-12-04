import type { FeatureModule } from '@/types'

export { InventoryModulePage } from '@/features/inventory/pages/InventoryModulePage'
export { AssetRegistryPage } from '@/features/inventory/pages/AssetRegistryPage'
export type {
  AssetFields,
  AssetInput,
  AssetListParams,
  AssetSummary,
  InventorySummary,
} from '@/features/inventory/types'

export const inventoryModule: FeatureModule = {
  id: 'inventory',
  name: 'Inventory',
  path: 'src/features/inventory',
  description: 'Self-contained stock and warehouse workflows with their own API, hooks, and types.',
  status: 'ready',
  alias: 'INV',
  route: '/inventory',
}
