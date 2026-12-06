import { apiRequest } from "@/lib";

import type {
  AssetClassification,
  AssetInput,
  AssetListParams,
  AssetSummary,
  InventoryOrganization,
  PagedResult,
} from "@/features/inventory/types";

// Same env-override pattern as VITE_USERS_API_BASE_URL in usersApi.ts; the dev
// server proxies /api/* to the backend (see vite.config.ts).
const assetsEndpoint =
  import.meta.env.VITE_ASSETS_API_BASE_URL ?? "/api/inventory/assets";

function logClassificationDebug(message: string, details?: unknown) {
  if (import.meta.env.DEV) {
    console.debug(`[inventory] ${message}`, details ?? "");
  }
}

function describeClassificationValue(value: unknown) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && !Number.isInteger(value))
    return "non-integer number";
  return typeof value;
}

function isAssetClassification(value: unknown): value is AssetClassification {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "number" &&
    (item.name === null || typeof item.name === "string") &&
    (item.depreciationMin === null ||
      (typeof item.depreciationMin === "number" &&
        Number.isInteger(item.depreciationMin)))
  );
}

export async function fetchInventoryOrganizations(
  accessToken: string,
  signal?: AbortSignal,
): Promise<readonly InventoryOrganization[]> {
  const result = await apiRequest<readonly InventoryOrganization[]>(
    `${assetsEndpoint}/organizations`,
    { accessToken, signal },
  );
  if (result === null)
    throw new Error("Inventory organization response was empty.");
  return result;
}

export async function fetchAssetClassifications(
  accessToken: string,
  signal?: AbortSignal,
): Promise<readonly AssetClassification[]> {
  const startedAt = performance.now();
  logClassificationDebug("Loading asset classifications.");

  try {
    const result = await apiRequest<unknown>(
      `${assetsEndpoint}/classifications`,
      { accessToken, signal },
    );
    if (!Array.isArray(result)) {
      logClassificationDebug("Invalid classifications response shape.", {
        type: describeClassificationValue(result),
        keys:
          result !== null && typeof result === "object"
            ? Object.keys(result).slice(0, 20)
            : [],
      });
      throw new Error("Asset classifications response was invalid.");
    }

    if (!result.every(isAssetClassification)) {
      const invalidIndex = result.findIndex(
        (item) => !isAssetClassification(item),
      );
      const item: unknown = result[invalidIndex];
      const fields =
        item !== null && typeof item === "object" && !Array.isArray(item)
          ? (item as Record<string, unknown>)
          : null;
      logClassificationDebug("Invalid classification record.", {
        index: invalidIndex,
        type: describeClassificationValue(item),
        keys: fields ? Object.keys(fields).slice(0, 20) : [],
        id: describeClassificationValue(fields?.id),
        name: describeClassificationValue(fields?.name),
        depreciationMin: describeClassificationValue(fields?.depreciationMin),
      });
      throw new Error("Asset classifications response was invalid.");
    }

    logClassificationDebug("Asset classifications loaded.", {
      count: result.length,
      durationMs: Math.round(performance.now() - startedAt),
    });
    return result;
  } catch (error) {
    if (!signal?.aborted) {
      logClassificationDebug("Unable to load asset classifications.", error);
    }
    throw error;
  }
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
  });

  return (
    result ?? {
      items: [],
      page: 1,
      pageSize: params.pageSize ?? 20,
      totalCount: 0,
    }
  );
}

export async function fetchAssetsForPrint(
  accessToken: string,
  params: Pick<
    AssetListParams,
    "organizationId" | "search" | "classificationId" | "stateId"
  >,
  signal?: AbortSignal,
): Promise<AssetSummary[]> {
  const result = await apiRequest<AssetSummary[]>(`${assetsEndpoint}/print`, {
    accessToken,
    query: { ...params },
    signal,
  });
  if (result === null) throw new Error("Asset print response was empty.");
  return result;
}

export async function createAsset(
  accessToken: string,
  input: AssetInput,
): Promise<void> {
  await apiRequest<void>(assetsEndpoint, {
    method: "POST",
    body: input,
    accessToken,
  });
}

export async function updateAsset(
  accessToken: string,
  assetId: string,
  input: AssetInput,
): Promise<void> {
  await apiRequest<void>(`${assetsEndpoint}/${assetId}`, {
    method: "PUT",
    body: input,
    accessToken,
  });
}

export async function deleteAsset(
  accessToken: string,
  assetId: string,
  organizationId: string,
): Promise<void> {
  await apiRequest<void>(`${assetsEndpoint}/${assetId}`, {
    method: "DELETE",
    query: { organizationId },
    accessToken,
  });
}
