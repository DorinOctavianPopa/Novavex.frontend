import { apiRequest } from '@/lib'

import type {
  AssetInput,
  AssetListParams,
  AssetSummary,
  InventoryOrganization,
  PagedResult,
} from '@/features/inventory/types'

// Same env-override pattern as VITE_USERS_API_BASE_URL in usersApi.ts; the dev
// server proxies /api/* to the backend (see vite.config.ts).
const assetsEndpoint =
  import.meta.env.VITE_ASSETS_API_BASE_URL ?? '/api/inventory/assets'

export async function fetchInventoryOrganizations(accessToken: string, signal?: AbortSignal): Promise<readonly InventoryOrganization[]> {
  const result = await apiRequest<readonly InventoryOrganization[]>(`${assetsEndpoint}/organizations`, { accessToken, signal })
  if (result === null) throw new Error('Inventory organization response was empty.')
  return result
}

export async function fetchAssets(
  accessToken: string,
  params: AssetListParams,
  signal?: AbortSignal,
): Promise<PagedResult<AssetSummary>> {
  const result = await apiRequest<PagedResult<AssetSummary>>(assetsEndpoint, {
    accessToken,
    query: { ...params },
    signal,
  })

  return (
    result ?? { items: [], page: 1, pageSize: params.pageSize ?? 20, totalCount: 0 }
  )
}

export async function createAsset(
  accessToken: string,
  input: AssetInput,
): Promise<void> {
  await apiRequest<void>(assetsEndpoint, {
    method: 'POST',
    body: input,
    accessToken,
  })
}

export async function updateAsset(
  accessToken: string,
  assetId: string,
  input: AssetInput,
): Promise<void> {
  await apiRequest<void>(`${assetsEndpoint}/${assetId}`, {
    method: 'PUT',
    body: input,
    accessToken,
  })
}

export async function deleteAsset(
  accessToken: string,
  assetId: string,
  organizationId: string,
): Promise<void> {
  await apiRequest<void>(`${assetsEndpoint}/${assetId}`, {
    method: 'DELETE',
    query: { organizationId },
    accessToken,
  })
}
