import { useCallback, useState } from 'react'

import { useAppContext } from '@/context'
import {
  createAsset,
  deleteAsset,
  updateAsset,
} from '@/features/inventory/api/assetsApi'
import type { AssetInput } from '@/features/inventory/types'

/**
 * Wraps the asset-registry write endpoints with shared busy/error state.
 * Each mutation resolves `true` on success so callers can refetch afterwards.
 * Mirrors useUserMutations in src/features/userManagement.
 */
export function useAssetMutations() {
  const { session } = useAppContext()
  const accessToken = session?.accessToken ?? ''
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (operation: (token: string) => Promise<unknown>): Promise<boolean> => {
      setIsBusy(true)
      setError(null)

      try {
        await operation(accessToken)
        return true
      } catch (mutationError: unknown) {
        setError(
          mutationError instanceof Error
            ? mutationError.message
            : String(mutationError),
        )
        return false
      } finally {
        setIsBusy(false)
      }
    },
    [accessToken],
  )

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    isBusy,
    error,
    clearError,
    create: useCallback(
      (input: AssetInput) => run((token) => createAsset(token, input)),
      [run],
    ),
    update: useCallback(
      (assetId: string, input: AssetInput) =>
        run((token) => updateAsset(token, assetId, input)),
      [run],
    ),
    remove: useCallback(
      (assetId: string, organizationId: string) => run((token) => deleteAsset(token, assetId, organizationId)),
      [run],
    ),
  }
}
