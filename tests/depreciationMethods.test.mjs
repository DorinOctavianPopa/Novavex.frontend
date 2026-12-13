import assert from 'node:assert/strict'
import test from 'node:test'

import {
  defaultDepreciationMethod,
  isDepreciationMethod,
} from '../src/features/inventory/types/depreciationMethods.ts'

test('accepts the four depreciation methods and defaults to Straight-Line', () => {
  assert.equal(defaultDepreciationMethod, 'Straight-Line')
  for (const value of ['Straight-Line', 'Declining Balance', 'Accelerated', 'Units of Production']) {
    assert.equal(isDepreciationMethod(value), true)
  }
})

test('rejects missing and unrecognized depreciation methods', () => {
  for (const value of [null, undefined, '', 'straight-line', 'Other', 0]) {
    assert.equal(isDepreciationMethod(value), false)
  }
})
