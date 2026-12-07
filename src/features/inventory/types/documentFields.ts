export const documentFields = [
  { key: "assetId", kind: "asset" },
  { key: "documentTypeId", kind: "type" },
  { key: "legacyModeId", kind: "integer" },
  { key: "legacyTypeId", kind: "integer" },
  { key: "inventoryNumber", kind: "text" },
  { key: "classificationId", kind: "integer" },
  { key: "departmentId", kind: "text" },
  { key: "depreciationAccount", kind: "text" },
  { key: "inventoryValue", kind: "decimal" },
  { key: "depreciationDuration", kind: "integer" },
  { key: "depreciationMethod", kind: "text" },
  { key: "documentDate", kind: "date" },
  { key: "documentNumber", kind: "text" },
  { key: "extensionDuration", kind: "integer" },
  { key: "unitCode", kind: "text" },
  { key: "expenseAccount", kind: "text" },
  { key: "fixedAssetAccount", kind: "text" },
  { key: "month", kind: "integer" },
  { key: "year", kind: "integer" },
  { key: "monthlyDepreciation", kind: "decimal" },
  { key: "annualDepreciation", kind: "decimal" },
  { key: "depreciatedValue", kind: "decimal" },
  { key: "transferAccount", kind: "text" },
  { key: "legacyAssetId", kind: "text" },
  { key: "commissioningDate", kind: "date" },
  { key: "composed", kind: "boolean" },
  { key: "firstYearDepreciation", kind: "decimal" },
  { key: "custodianId", kind: "text" },
  { key: "additionalValue", kind: "decimal" },
  { key: "depreciatedMonths", kind: "integer" },
  { key: "legacyBkId", kind: "text" },
  { key: "inUse", kind: "boolean" },
  { key: "category", kind: "text" },
  { key: "inventoryObjectQuantity", kind: "decimal" },
  { key: "name", kind: "text" },
  { key: "receivingCommission", kind: "text" },
  { key: "unitOfMeasureId", kind: "text" },
  { key: "superiorTransferAccount", kind: "text" },
  { key: "fundingSourceId", kind: "text" },
  { key: "additionalDepreciated", kind: "decimal" },
  { key: "additionalRemaining", kind: "decimal" },
  { key: "deleted", kind: "boolean" },
  { key: "newInventoryNumber", kind: "text" },
] as const;

export type DocumentFieldKey = (typeof documentFields)[number]["key"];
export type DocumentFields = Record<
  DocumentFieldKey,
  string | number | boolean | null
>;
export type DocumentForm = Record<DocumentFieldKey, string>;
export interface InventoryDocument {
  id: number;
  fields: DocumentFields;
}
export interface InventoryDocumentType {
  id: number;
  name: string;
  legacyTypeId: number;
}
