import { apiClient } from "@/lib/api-client";
import type { StockStatus } from "@/features/inventory/types/stock";
import type {
  CreateInventorySpareRequest,
  InventorySpare,
  InventorySparePage,
  InventorySpareTransferRequest,
  UpdateInventorySpareRequest,
} from "../types/inventory-spare";

type PopulatedSpare = {
  _id: string;
  name: string;
  price?: number;
};

type PopulatedInventory = {
  _id: string;
  name: string;
};

type InventorySpareApiRecord = {
  _id: string;
  spareId: PopulatedSpare | null;
  inventoryId: PopulatedInventory;
  quantity: number;
  status: StockStatus;
};

type InventorySpareListApiResponse = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: InventorySpareApiRecord[];
};

function mapInventorySpare(record: InventorySpareApiRecord): InventorySpare {
  return {
    id: record._id,
    spareId: record.spareId?._id ?? "",
    spareName: record.spareId?.name ?? "",
    ...(record.spareId?.price !== undefined
      ? { sparePrice: Number(record.spareId.price) }
      : {}),
    inventoryId: record.inventoryId._id,
    inventoryName: record.inventoryId.name,
    quantity: Number(record.quantity),
    status: record.status,
  };
}

export async function listInventorySpares(
  token: string,
  params: { name?: string; inventoryId?: string; page: number; limit: number },
): Promise<InventorySparePage> {
  const response = await apiClient.get<InventorySpareListApiResponse>(
    "/inventory/spares",
    {
      token,
      cache: "no-store",
      params: {
        ...(params.name ? { name: params.name } : {}),
        ...(params.inventoryId ? { inventoryId: params.inventoryId } : {}),
        page: params.page,
        limit: params.limit,
      },
    },
  );

  return {
    items: response.data.map(mapInventorySpare),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export async function listAllInventorySpares(
  token: string,
  params: { name?: string; inventoryId?: string },
): Promise<InventorySpare[]> {
  const firstPage = await listInventorySpares(token, {
    ...params,
    page: 1,
    limit: 100,
  });
  const records = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listInventorySpares(token, {
      ...params,
      page,
      limit: 100,
    });
    records.push(...result.items);
  }

  return records;
}

export async function getInventorySpare(
  token: string,
  id: string,
): Promise<InventorySpare> {
  const response = await apiClient.get<InventorySpareApiRecord>(
    `/inventory/spares/${encodeURIComponent(id)}`,
    { token, cache: "no-store" },
  );

  return mapInventorySpare(response);
}

export async function createInventorySpare(
  token: string,
  request: CreateInventorySpareRequest,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    "/inventory/spares",
    request,
    { token },
  );
}

export async function updateInventorySpare(
  token: string,
  id: string,
  request: UpdateInventorySpareRequest,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/inventory/spares/${encodeURIComponent(id)}`,
    { quantity: request.quantity },
    { token },
  );
}

export async function deleteInventorySpare(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/inventory/spares/${encodeURIComponent(id)}`,
    { token },
  );
}

export async function transferInventorySpare(
  token: string,
  sourceInventoryId: string,
  targetType: "branch" | "inventory",
  request: InventorySpareTransferRequest,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/inventory/${encodeURIComponent(sourceInventoryId)}/transfers/spares/${targetType}`,
    request,
    { token },
  );
}
