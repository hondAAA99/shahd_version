import type { StockStatus } from "@/features/inventory/types/stock";

export type BranchSpare = {
  id: string;
  spareId: string;
  spareName: string;
  sparePrice?: number;
  branchId: string;
  branchName: string;
  quantity: number;
  status: StockStatus;
};

export type BranchSparePage = {
  items: BranchSpare[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type CreateBranchSpareRequest = {
  spareId: string;
  branchId: string;
  quantity: number;
};

export type UpdateBranchSpareRequest = {
  quantity: number;
};

export type BranchSpareTransferRequest = {
  spareId: string;
  target: string;
  quantity: number;
};
