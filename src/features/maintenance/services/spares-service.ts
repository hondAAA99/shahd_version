import { apiClient } from "@/lib/api-client";
import type { Spare, SpareFormValues, SparePage } from "../types/spare";

type SpareApiRecord = {
  _id: string;
  name: string;
  price: number;
};

type SpareListApiResponse = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: SpareApiRecord[];
};

function mapSpare(record: SpareApiRecord): Spare {
  return {
    id: record._id,
    name: record.name,
    price: Number(record.price),
  };
}

export async function listSpares(
  token: string,
  params: { name?: string; page: number; limit: number },
): Promise<SparePage> {
  const response = await apiClient.get<SpareListApiResponse>("/spares", {
    token,
    cache: "no-store",
    params: {
      ...(params.name ? { name: params.name } : {}),
      page: params.page,
      limit: params.limit,
    },
  });

  return {
    items: response.data.map(mapSpare),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export async function listAllSpares(token: string): Promise<Spare[]> {
  const firstPage = await listSpares(token, { page: 1, limit: 100 });
  const spares = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listSpares(token, { page, limit: 100 });
    spares.push(...result.items);
  }

  return spares;
}

export async function getSpare(token: string, id: string): Promise<Spare> {
  const response = await apiClient.get<SpareApiRecord>(
    `/spares/${encodeURIComponent(id)}`,
    { token, cache: "no-store" },
  );

  return mapSpare(response);
}

export async function createSpare(
  token: string,
  request: SpareFormValues,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>("/spares", request, { token });
}

export async function updateSpare(
  token: string,
  id: string,
  request: SpareFormValues,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/spares/${encodeURIComponent(id)}`,
    request,
    { token },
  );
}

export async function deleteSpare(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/spares/${encodeURIComponent(id)}`,
    { token },
  );
}
