export type InventoryRecord = {
  _id: string;
  name: string;
};

export type InventoryPage = {
  items: InventoryRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};
