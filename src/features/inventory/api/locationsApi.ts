import { apiRequest } from "@/lib";
import type {
  AssetLocation,
  AssetLocationInput,
} from "@/features/inventory/types";

function locationsEndpoint() {
  const configured = import.meta.env.VITE_LOCATIONS_API_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const assets = import.meta.env.VITE_ASSETS_API_BASE_URL;
  if (!assets) return "/api/inventory/locations";
  if (!/\/assets\/?$/.test(assets)) {
    throw new Error(
      "Set VITE_LOCATIONS_API_BASE_URL when the assets endpoint does not end in /assets.",
    );
  }
  return assets.replace(/\/assets\/?$/, "/locations");
}

function isLocation(value: unknown): value is AssetLocation {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return false;
  const location = value as Record<string, unknown>;
  return (
    typeof location.id === "number" &&
    Number.isInteger(location.id) &&
    location.id > 0 &&
    typeof location.locationName === "string" &&
    ["buildingName", "floorNumber", "roomNumber"].every(
      (key) => location[key] === null || typeof location[key] === "string",
    ) &&
    (location.isActive === null || typeof location.isActive === "boolean") &&
    (location.createdAt === null || typeof location.createdAt === "string")
  );
}

export async function fetchLocations(
  accessToken: string,
  signal?: AbortSignal,
): Promise<readonly AssetLocation[]> {
  const result = await apiRequest<unknown>(locationsEndpoint(), {
    accessToken,
    signal,
  });
  if (!Array.isArray(result) || !result.every(isLocation))
    throw new Error("Asset locations response was invalid.");
  return result;
}

export async function saveLocation(
  accessToken: string,
  input: AssetLocationInput,
  id?: number,
): Promise<void> {
  const endpoint = locationsEndpoint();
  await apiRequest(id === undefined ? endpoint : `${endpoint}/${id}`, {
    method: id === undefined ? "POST" : "PUT",
    accessToken,
    body: input,
  });
}

export async function deleteLocation(
  accessToken: string,
  id: number,
): Promise<void> {
  await apiRequest(`${locationsEndpoint()}/${id}`, {
    method: "DELETE",
    accessToken,
  });
}
