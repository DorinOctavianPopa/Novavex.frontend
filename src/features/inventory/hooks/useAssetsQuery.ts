import { useCallback } from 'react'

import { useAppContext } from '@/context'
import { fetchAssets } from '@/features/inventory/api/assetsApi'
import type { AssetListParams } from '@/features/inventory/types'
import { useApiQuery } from '@/hooks'

export function useAssetsQuery(params: AssetListParams) {
  const { session } = useAppContext()
  const accessToken = session?.accessToken ?? ''
  const { search, classification, status, page, pageSize } = params

  const fetcher = useCallback(
    (signal: AbortSignal) =>
      fetchAssets(
        accessToken,
        { search, classification, status, page, pageSize },
        signal,
      ),
    [accessToken, search, classification, status, page, pageSize],
  )

  return useApiQuery(accessToken ? fetcher : null)
}
