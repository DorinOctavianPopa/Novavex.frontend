import type { AssetFields } from './index'
import { defaultDepreciationMethod } from './depreciationMethods'

type FieldKind = 'text' | 'number' | 'integer' | 'date' | 'boolean'

export const registryFields: ReadonlyArray<{
  key: keyof AssetFields
  kind: FieldKind
}> = [
  { key: 'inventoryNumber', kind: 'text' },
  { key: 'depreciationAccount', kind: 'text' },
  { key: 'physicalStock', kind: 'number' },
  { key: 'classificationId', kind: 'text' },
  { key: 'entryDate', kind: 'date' },
  { key: 'exitDate', kind: 'date' },
  { key: 'departmentId', kind: 'text' },
  { key: 'stateId', kind: 'text' },
  { key: 'fixedAssetAccount', kind: 'text' },
  { key: 'expenseAccount', kind: 'text' },
  { key: 'depreciationDuration', kind: 'integer' },
  { key: 'depreciationMethod', kind: 'text' },
  { key: 'inventoryValue', kind: 'number' },
  { key: 'commissioningDate', kind: 'date' },
  { key: 'composed', kind: 'boolean' },
  { key: 'blocked', kind: 'boolean' },
  { key: 'custodianId', kind: 'text' },
  { key: 'transferAccount', kind: 'text' },
  { key: 'depreciatedValue', kind: 'number' },
  { key: 'depreciatedMonths', kind: 'integer' },
  { key: 'monthlyDepreciation', kind: 'number' },
  { key: 'annualDepreciation', kind: 'number' },
  { key: 'inUse', kind: 'boolean' },
  { key: 'category', kind: 'text' },
  { key: 'unitOfMeasureId', kind: 'integer' },
  { key: 'superiorTransferAccount', kind: 'text' },
  { key: 'journalId', kind: 'text' },
  { key: 'transferredValue', kind: 'number' },
  { key: 'inventoryObjectQuantity', kind: 'number' },
  { key: 'name', kind: 'text' },
  { key: 'fundingSourceId', kind: 'text' },
]

export const booleanFieldKeys: ReadonlySet<string> = new Set(
  registryFields.filter((field) => field.kind === 'boolean').map((field) => field.key),
)

export const emptyAssetFields: AssetFields = {
  legacyAssetId: null, inventoryNumber: '', name: '', depreciationAccount: null,
  physicalStock: null, classificationId: null, entryDate: null, exitDate: null,
  departmentId: null, stateId: null, fixedAssetAccount: null,
  expenseAccount: null, depreciationDuration: null, depreciationMethod: defaultDepreciationMethod,
  inventoryValue: null, commissioningDate: null, composed: false, blocked: false,
  custodianId: null, transferAccount: null, depreciatedValue: null,
  depreciatedMonths: null, monthlyDepreciation: null, annualDepreciation: null,
  inUse: false, category: null, unitOfMeasureId: null, superiorTransferAccount: null,
  journalId: null, transferredValue: null, inventoryObjectQuantity: null,
  fundingSourceId: null,
}
