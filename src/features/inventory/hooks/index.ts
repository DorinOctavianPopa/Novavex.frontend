import { getInventorySummary } from '@/features/inventory/api'

export { useAssetMutations } from '@/features/inventory/hooks/useAssetMutations'
export { useAssetsQuery } from '@/features/inventory/hooks/useAssetsQuery'

export function useInventorySummary() {
  return getInventorySummary()
}
