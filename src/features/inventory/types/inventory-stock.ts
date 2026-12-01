import type { StockStatus } from "./stock";

export type InventoryStockStatus = StockStatus;

export type InventoryStockRecord = {
  _id: string;
  stockId: string;
  status: InventoryStockStatus;
  quantity?: number;
  productName?: string;
  serialNumber?: string;
};

export type InventoryStockPage = {
  items: InventoryStockRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};
