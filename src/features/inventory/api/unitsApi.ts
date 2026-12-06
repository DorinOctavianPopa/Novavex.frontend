import { apiRequest } from '@/lib'
import type { InventoryUnit, UnitConversion } from '@/features/inventory/types'

function unitsEndpoint() {
  const configured = import.meta.env.VITE_UNITS_API_BASE_URL
  if (configured) return configured.replace(/\/$/, '')
  const assets = import.meta.env.VITE_ASSETS_API_BASE_URL
  if (!assets) return '/api/inventory/units'
  if (!/\/assets\/?$/.test(assets)) {
    throw new Error('Set VITE_UNITS_API_BASE_URL when the assets endpoint does not end in /assets.')
  }
  return assets.replace(/\/assets\/?$/, '/units')
}

export async function fetchUnits(accessToken: string, signal?: AbortSignal): Promise<readonly InventoryUnit[]> {
  const result = await apiRequest<unknown>(unitsEndpoint(), { accessToken, signal })
  if (!Array.isArray(result) || !result.every((item) =>
    item !== null && typeof item === 'object' && Number.isInteger(item.id) && item.id > 0 && typeof item.name === 'string',
  )) throw new Error('Units of measure response was invalid.')
  return result
}

export async function fetchUnitConversions(accessToken: string, signal?: AbortSignal): Promise<readonly UnitConversion[]> {
  const result = await apiRequest<unknown>(`${unitsEndpoint()}/conversions`, { accessToken, signal })
  if (!Array.isArray(result) || !result.every((item) =>
    item !== null && typeof item === 'object' && Number.isInteger(item.sourceUnitId) &&
    Number.isInteger(item.targetUnitId) && typeof item.factor === 'string',
  )) throw new Error('Unit conversions response was invalid.')
  return result
}

export async function saveUnit(accessToken: string, name: string, id?: number): Promise<void> {
  const endpoint = unitsEndpoint()
  await apiRequest(id === undefined ? endpoint : `${endpoint}/${id}`, {
    method: id === undefined ? 'POST' : 'PUT', accessToken, body: { name },
  })
}

export async function deleteUnit(accessToken: string, id: number): Promise<void> {
  await apiRequest(`${unitsEndpoint()}/${id}`, { method: 'DELETE', accessToken })
}

export async function saveUnitConversion(accessToken: string, conversion: UnitConversion, editing: boolean): Promise<void> {
  const endpoint = unitsEndpoint()
  const path = editing ? `${endpoint}/conversions/${conversion.sourceUnitId}/${conversion.targetUnitId}` : `${endpoint}/conversions`
  await apiRequest(path, {
    method: editing ? 'PUT' : 'POST',
    accessToken,
    body: editing ? { factor: conversion.factor } : conversion,
  })
}

export async function deleteUnitConversion(accessToken: string, conversion: UnitConversion): Promise<void> {
  await apiRequest(`${unitsEndpoint()}/conversions/${conversion.sourceUnitId}/${conversion.targetUnitId}`, {
    method: 'DELETE', accessToken,
  })
}
