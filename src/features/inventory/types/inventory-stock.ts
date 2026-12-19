import type { StockStatus } from "./stock";

export type InventoryStockStatus = StockStatus;

export type InventoryStockRecord = {
  _id: string;
  stockId: string;
  inventoryId?: string;
  inventoryName?: string;
  status: InventoryStockStatus;
  quantity?: number;
  productId?: string;
  productName?: string;
  productNumber?: number;
  serialNumber?: string;
};

export type InventoryStockPage = {
  items: InventoryStockRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};
