import assert from 'node:assert/strict'
import test from 'node:test'

import { documentFields, isDocumentFieldVisibleForType } from '../src/features/inventory/types/documentFields.ts'

const conditionalFields = [
  'assetId',
  'departmentId',
  'extensionDuration',
  'additionalDepreciated',
  'custodianId',
  'additionalRemaining',
  'inUse',
  'inventoryNumber',
]

test('hides only the specified fields for document types below 20', () => {
  for (const type of ['0', '19']) {
    for (const { key } of documentFields) {
      assert.equal(isDocumentFieldVisibleForType(key, type), !conditionalFields.includes(key), `${key}: ${type}`)
    }
  }
})

test('shows conditional fields for type 20 and above or no selection', () => {
  for (const type of ['', '20', '21', 'invalid']) {
    for (const key of conditionalFields) {
      assert.equal(isDocumentFieldVisibleForType(key, type), true, `${key}: ${type}`)
    }
  }
})
