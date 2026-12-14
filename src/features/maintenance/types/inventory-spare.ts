import type { StockStatus } from "@/features/inventory/types/stock";

export type InventorySpare = {
  id: string;
  spareId: string;
  spareName: string;
  sparePrice?: number;
  inventoryId: string;
  inventoryName: string;
  quantity: number;
  status: StockStatus;
};

export type InventorySparePage = {
  items: InventorySpare[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type CreateInventorySpareRequest = {
  spareId: string;
  inventoryId: string;
  quantity: number;
};

export type UpdateInventorySpareRequest = {
  quantity: number;
};

export type InventorySpareTransferRequest = {
  spareId: string;
  target: string;
  quantity: number;
};
