import { apiClient } from "@/lib/api-client";
import type {
  CreateTransferDto,
  TransferItem,
  TransferPage,
  TransferBranchReference,
  TransferProductReference,
  TransferTargetType,
  UpdateTransferDto,
} from "../types/transfer";

type PaginationMeta = {
  totalDoc: number;
  currentPage: number;
  totalPages: number;
  limit: number;
};

type TransferListApiResponse = {
  meta: PaginationMeta;
  data: TransferApiItem[];
};

type TransferApiTargetReference = {
  _id: string;
  name?: string;
};

type TransferApiItem = Omit<
  TransferItem,
  "branchId" | "inventoryId" | "targetType"
> & {
  branchId?: TransferBranchReference | null;
  inventoryId?: TransferApiTargetReference | null;
  targetId?: string | TransferApiTargetReference | null;
  targetType?: TransferTargetType;
};

function mapTransfer(item: TransferApiItem): TransferItem {
  const { targetId, targetType, ...transfer } = item;
  const targetReference =
    typeof targetId === "string" ? { _id: targetId } : targetId;
  const branchId =
    transfer.branchId ??
    (targetType === "branch" && targetReference ? targetReference : null);
  const inventoryId =
    transfer.inventoryId ??
    (targetType === "inventory" && targetReference ? targetReference : null);

  return {
    ...transfer,
    branchId,
    inventoryId,
    targetType:
      targetType ??
      (branchId ? "branch" : inventoryId ? "inventory" : null),
  };
}

export async function listTransfers(
  token: string,
  params: {
    page: number;
    limit: number;
    targetType?: TransferTargetType | "";
    targetId?: string;
    sourceId?: string;
    productId?: string;
    DateFrom?: string;
    DateTo?: string;
  },
): Promise<TransferPage> {
  const response = await apiClient.get<TransferListApiResponse>(
    "/inventory/transfers",
    {
      token,
      params: {
        page: params.page,
        limit: params.limit,
        ...(params.targetType ? { targetType: params.targetType } : {}),
        ...(params.targetId ? { targetId: params.targetId } : {}),
        ...(params.sourceId ? { sourceId: params.sourceId } : {}),
        ...(params.productId && params.productId !== "all"
          ? { productId: params.productId }
          : {}),
        ...(params.DateFrom ? { DateFrom: params.DateFrom } : {}),
        ...(params.DateTo ? { DateTo: params.DateTo } : {}),
      },
    },
  );

  return {
    items: response.data.map(mapTransfer),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export function resolveTransferProduct(
  transfer: TransferItem,
  products: TransferProductReference[],
): TransferItem {
  if (!transfer.productId) return transfer;

  const product = products.find(
    (item) => item._id === transfer.productId?._id,
  );

  return {
    ...transfer,
    productId: {
      ...transfer.productId,
      productName: transfer.productId.productName || product?.productName,
      serialNumber: transfer.productId.serialNumber || product?.serialNumber,
      productNumber: transfer.productId.productNumber ?? product?.productNumber,
    },
  };
}

export async function getTransfer(
  token: string,
  id: string,
): Promise<TransferItem> {
  const response = await apiClient.get<TransferApiItem>(
    `/inventory/transfers/${id}`,
    { token },
  );
  return mapTransfer(response);
}

export async function createTransfer(
  token: string,
  request: CreateTransferDto,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/inventory/${request.sourceInventoryId}/transfers/${request.targetType}`,
    {
      productId: request.productId,
      target: request.targetId,
      quantity: request.quantity,
    },
    { token },
  );
}

export async function updateTransfer(
  token: string,
  id: string,
  request: UpdateTransferDto,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/inventory/transfers/${id}`,
    request,
    { token },
  );
}

export async function deleteTransfer(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(`/inventory/transfers/${id}`, {
    token,
  });
}
