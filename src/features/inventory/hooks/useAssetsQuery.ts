import { useCallback } from 'react'

import { useAppContext } from '@/context'
import { fetchAssets } from '@/features/inventory/api/assetsApi'
import type { AssetListParams } from '@/features/inventory/types'
import { useApiQuery } from '@/hooks'

export function useAssetsQuery(params: AssetListParams) {
  const { session } = useAppContext()
  const accessToken = session?.accessToken ?? ''
  const { organizationId, search, classificationId, stateId, page, pageSize } = params

  const fetcher = useCallback(
    (signal: AbortSignal) =>
      fetchAssets(
        accessToken,
        { organizationId, search, classificationId, stateId, page, pageSize },
        signal,
      ),
    [accessToken, organizationId, search, classificationId, stateId, page, pageSize],
  )

  return useApiQuery(accessToken && organizationId ? fetcher : null)
}
