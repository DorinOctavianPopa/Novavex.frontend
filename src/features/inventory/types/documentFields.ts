export const documentFields = [
  { key: "assetId", kind: "asset" },
  { key: "documentTypeId", kind: "type" },
  { key: "inventoryNumber", kind: "text" },
  { key: "classificationId", kind: "classification" },
  { key: "departmentId", kind: "text" },
  { key: "depreciationAccount", kind: "account" },
  { key: "inventoryValue", kind: "decimal" },
  { key: "depreciationDuration", kind: "integer" },
  { key: "depreciationMethod", kind: "text" },
  { key: "documentDate", kind: "date" },
  { key: "documentNumber", kind: "text" },
  { key: "extensionDuration", kind: "integer" },
  { key: "unitCode", kind: "text" },
  { key: "expenseAccount", kind: "account" },
  { key: "fixedAssetAccount", kind: "account" },
  { key: "month", kind: "integer" },
  { key: "year", kind: "integer" },
  { key: "monthlyDepreciation", kind: "decimal" },
  { key: "annualDepreciation", kind: "decimal" },
  { key: "depreciatedValue", kind: "decimal" },
  { key: "transferAccount", kind: "account" },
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
  { key: "superiorTransferAccount", kind: "account" },
  { key: "fundingSourceId", kind: "text" },
  { key: "additionalDepreciated", kind: "decimal" },
  { key: "additionalRemaining", kind: "decimal" },
  { key: "deleted", kind: "boolean" },
  { key: "newInventoryNumber", kind: "text" },
  { key: "warehouseId", kind: "warehouse" },
] as const;

export type DocumentFieldKey = (typeof documentFields)[number]["key"];
const fieldsHiddenForDocumentTypesBelow20 = new Set<DocumentFieldKey>([
  "assetId",
  "departmentId",
  "extensionDuration",
  "additionalDepreciated",
  "custodianId",
  "additionalRemaining",
  "inUse",
  "inventoryNumber",
]);

export function isDocumentFieldVisibleForType(
  key: DocumentFieldKey,
  documentTypeId: string,
): boolean {
  return !(documentTypeId !== "" && Number(documentTypeId) < 20 &&
    fieldsHiddenForDocumentTypesBelow20.has(key));
}

export type DocumentFields = Record<
  DocumentFieldKey,
  string | number | boolean | null
>;
export type DocumentForm = Record<DocumentFieldKey, string>;
export interface InventoryDocument {
  id: number;
  fields: DocumentFields;
  scannedPdfFileName: string | null;
}
export interface InventoryDocumentType {
  id: number;
  name: string;
}
export interface InventoryDocumentAccount {
  id: string;
  code: string;
  name: string;
  archived: boolean;
}
