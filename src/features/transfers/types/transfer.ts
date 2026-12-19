import type { Branch } from "@/features/branches/types/branch";

export type TransferBranchReference = Pick<Branch, "_id"> &
  Partial<Pick<Branch, "name">>;

export type TransferProductReference = {
  _id: string;
  productName?: string;
  productNumber?: number;
  serialNumber?: string;
};

export type TransferTargetType = "branch" | "inventory";

export type TransferItem = {
  _id: string;
  timestamp?: string;
  branchId: TransferBranchReference | null;
  inventoryId?: { _id: string; name?: string } | null;
  targetType?: TransferTargetType | null;
  productId: TransferProductReference | null;
  quantity: number;
};

export type CreateTransferDto = {
  sourceInventoryId: string;
  targetType: TransferTargetType;
  targetId: string;
  productId: string;
  quantity: number;
};

export type UpdateTransferDto = {
  branchId?: string;
  productId?: string;
  quantity?: number;
};

export type TransferPage = {
  items: TransferItem[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type TransferFormValues = Omit<CreateTransferDto, "sourceInventoryId"> & {
  sourceInventoryId?: string;
};
