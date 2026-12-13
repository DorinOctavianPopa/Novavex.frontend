import type { PagedResult } from "@/features/organization";

export type { PagedResult };

export interface InventoryOrganization {
  readonly id: string;
  readonly name: string;
}

export interface InventoryUnit {
  readonly id: number;
  readonly name: string;
}

export interface AssetLocationInput {
  readonly locationName: string;
  readonly buildingName: string | null;
  readonly floorNumber: string | null;
  readonly roomNumber: string | null;
  readonly isActive: boolean;
}

export interface AssetLocation extends Omit<AssetLocationInput, "isActive"> {
  readonly id: number;
  readonly isActive: boolean | null;
  readonly createdAt: string | null;
}

export interface InventoryPersonInput {
  readonly firstName: string;
  readonly lastName: string;
  readonly employeeNumber: string | null;
  readonly jobTitle: string | null;
  readonly department: string | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly isActive: boolean;
}

export interface InventoryPerson extends InventoryPersonInput {
  readonly id: number;
}

export interface InventoryWarehouseInput {
  readonly name: string;
  readonly code: string;
  readonly active: boolean;
  readonly custodianId: number;
}

export interface InventoryWarehouse extends InventoryWarehouseInput {
  readonly id: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly createdBy: string;
  readonly updatedBy: string;
}

export interface UnitConversion {
  readonly sourceUnitId: number;
  readonly targetUnitId: number;
  readonly factor: string;
}

export interface AssetClassification {
  readonly id: number;
  readonly name: string | null;
  readonly depreciationMin: number | null;
}

export interface InventorySummary {
  readonly totalItems: number;
  readonly lowStockItems: number;
  readonly warehouseCount: number;
}

/** Fields from the Registru worksheet. */
export interface AssetFields {
  readonly legacyAssetId: string | null;
  readonly inventoryNumber: string;
  readonly name: string;
  readonly depreciationAccount: string | null;
  readonly physicalStock: string | null;
  readonly classificationId: string | null;
  readonly entryDate: string | null;
  readonly exitDate: string | null;
  readonly departmentId: string | null;
  readonly stateId: string | null;
  readonly fixedAssetAccount: string | null;
  readonly expenseAccount: string | null;
  readonly depreciationDuration: number | null;
  readonly depreciationMethod: string | null;
  readonly inventoryValue: string | null;
  readonly commissioningDate: string | null;
  readonly composed: boolean | null;
  readonly blocked: boolean | null;
  readonly custodianId: string | null;
  readonly transferAccount: string | null;
  readonly depreciatedValue: string | null;
  readonly depreciatedMonths: number | null;
  readonly monthlyDepreciation: string | null;
  readonly annualDepreciation: string | null;
  readonly inUse: boolean | null;
  readonly category: string | null;
  readonly unitOfMeasureId: number | null;
  readonly superiorTransferAccount: string | null;
  readonly journalId: string | null;
  readonly transferredValue: string | null;
  readonly inventoryObjectQuantity: string | null;
  readonly fundingSourceId: string | null;
}

export interface AssetSummary extends AssetFields {
  /** Decimal bigint string from the API, or a temporary local draft ID. */
  readonly id: string;
  readonly createdAt: string;
}

export interface AssetListParams {
  readonly organizationId: string;
  readonly search?: string;
  readonly classificationId?: string;
  readonly stateId?: string;
  readonly page?: number;
  readonly pageSize?: number;
}

/** Payload shared by POST (create) and PUT (update) /api/inventory/assets. */
export interface AssetInput extends AssetFields {
  readonly organizationId: string;
}
