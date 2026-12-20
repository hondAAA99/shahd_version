import { apiClient } from "@/lib/api-client";
import type {
  BranchSupply,
  BranchSupplyHistoryRecord,
  BranchSupplyInput,
} from "../types/branch";

type PaginatedResponse<T> = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: T[];
};

export type BranchTransferApiRecord = {
  _id: string;
  source: string | { _id?: string; name?: string };
  target: string | { _id?: string; name?: string };
  targetType: "branch" | "inventory";
  stockId?:
    | string
    | {
        _id: string;
        productId?:
          | string
          | {
              _id?: string;
              productName?: string;
              serialNumber?: string;
              productNumber?: number;
            }
          | null;
        productName?: string;
        serialNumber?: string;
        productNumber?: number;
      }
    | null;
  quantity: number;
  createdAt?: string;
};

export async function listBranchTransferHistory(
  token: string,
  branchId?: string,
  filters: {
    targetType?: "branch" | "inventory";
    stockId?: string;
    DateFrom?: string;
    DateTo?: string;
  } = {},
): Promise<BranchTransferApiRecord[]> {
  const params = {
    ...(branchId ? { branchId } : {}),
    ...filters,
    page: 1,
    limit: 100,
  };
  const firstPage = await apiClient.get<
    PaginatedResponse<BranchTransferApiRecord>
  >("/branch/inventory/transfer/history", {
    token,
    cache: "no-store",
    params,
  });
  const records = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<
      PaginatedResponse<BranchTransferApiRecord>
    >("/branch/inventory/transfer/history", {
      token,
      cache: "no-store",
      params: { ...params, page },
    });
    records.push(...response.data);
  }

  return records;
}

export async function createBranchTransfer(
  token: string,
  branchId: string,
  targetType: "branch" | "inventory",
  input: { target: string; stockId: string; quantity: number },
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/branch/${encodeURIComponent(branchId)}/inventory/transfer/${targetType}`,
    input,
    { token },
  );
}

export async function updateBranchTransfer(
  token: string,
  transferId: string,
  input: {
    sourceBranchId: string;
    targetType: "branch" | "inventory";
    targetId: string;
    stockId: string;
    quantity: number;
  },
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/branch/inventory/transfer/history/${encodeURIComponent(transferId)}`,
    input,
    { token },
  );
}

export async function deleteBranchTransfer(
  token: string,
  transferId: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/branch/inventory/transfer/history/${encodeURIComponent(transferId)}`,
    { token },
  );
}

export type SupplyHistoryApiRecord = Omit<
  BranchSupplyHistoryRecord,
  "branchId"
> & {
  branchId: string | { _id?: string; name?: string };
};

export async function listBranchSuppliesHistory(
  token: string,
  filters: { branchId?: string } = {},
): Promise<SupplyHistoryApiRecord[]> {
  const params = { ...filters, page: 1, limit: 100 };
  const firstPage = await apiClient.get<
    PaginatedResponse<SupplyHistoryApiRecord>
  >("/branch/supplies/history", {
    token,
    cache: "no-store",
    params,
  });
  const records = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<
      PaginatedResponse<SupplyHistoryApiRecord>
    >("/branch/supplies/history", {
      token,
      cache: "no-store",
      params: { ...params, page },
    });
    records.push(...response.data);
  }

  return records;
}

export async function getBranchSupplyStatus(
  token: string,
  branchId: string,
): Promise<BranchSupply | null> {
  const params = { branchId, page: 1, limit: 100 };
  const firstPage = await apiClient.get<PaginatedResponse<BranchSupply>>(
    "/branch/supplies/status",
    { token, cache: "no-store", params },
  );
  const supplies = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<PaginatedResponse<BranchSupply>>(
      "/branch/supplies/status",
      {
        token,
        cache: "no-store",
        params: { ...params, page },
      },
    );
    supplies.push(...response.data);
  }

  return (
    supplies
      .filter((supply) => supply.branchId === branchId)
      .sort(
        (left, right) =>
          new Date(right.timestamp).getTime() -
          new Date(left.timestamp).getTime(),
      )[0] ?? null
  );
}

export async function updateBranchSupplyHistory(
  token: string,
  id: string,
  input: Pick<
    BranchSupplyInput,
    "receiptsTotal" | "salesTotal" | "maintenanceSum" | "maintenanceTotal"
  >,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/branch/supplies/history/${encodeURIComponent(id)}`,
    input,
    { token },
  );
}

export async function deleteBranchSupplyHistory(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/branch/supplies/history/${encodeURIComponent(id)}`,
    { token },
  );
}

export async function createBranchSupplySnapshot(
  token: string,
  branchId: string,
): Promise<BranchSupply> {
  return apiClient.post<BranchSupply>(
    "/branch/supplies",
    { branchId },
    { token },
  );
}
