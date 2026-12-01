import { apiClient } from "@/lib/api-client";
import type { InventoryPage, InventoryRecord } from "../types/inventory";

type InventoryListApiResponse = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: InventoryRecord[];
};

export async function listInventories(
  token: string,
  params: { page: number; limit: number },
): Promise<InventoryPage> {
  const response = await apiClient.get<InventoryListApiResponse>(
    "/inventory/",
    { token, params },
  );

  return {
    items: response.data,
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export async function listAllInventories(
  token: string,
): Promise<InventoryRecord[]> {
  const firstPage = await listInventories(token, { page: 1, limit: 100 });
  const inventories = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listInventories(token, { page, limit: 100 });
    inventories.push(...result.items);
  }

  return inventories;
}

export async function createInventory(
  token: string,
  name: string,
): Promise<InventoryRecord> {
  return apiClient.post<InventoryRecord>("/inventory/", { name }, { token });
}

export async function updateInventory(
  token: string,
  id: string,
  name: string,
): Promise<InventoryRecord> {
  return apiClient.patch<InventoryRecord>(
    `/inventory/${id}`,
    { name },
    { token },
  );
}

export async function deleteInventory(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(`/inventory/${id}`, { token });
}
