import { apiClient } from "@/lib/api-client";

export type SpareTransferHistoryKind = "branch" | "inventory";

export type SpareTransferHistoryRelation =
  | string
  | {
      _id?: string;
      name?: string;
      price?: number;
    }
  | null;

export type SpareTransferHistoryApiRecord = {
  _id: string;
  spareId: SpareTransferHistoryRelation;
  quantity: number;
  sourceId: string;
  targetId: string;
  targetType?: "branch" | "inventory";
  createdAt: string;
  updatedAt?: string;
};

type SpareTransferHistoryApiPage = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: SpareTransferHistoryApiRecord[];
};

export type SpareTransferHistoryPage = {
  items: SpareTransferHistoryApiRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type UpdateSpareTransferHistoryRequest = {
  spareId: string;
  quantity: number;
  sourceId: string;
  targetId: string;
};

function getHistoryPath(kind: SpareTransferHistoryKind): string {
  return kind === "branch"
    ? "/branch/spares/transfers/history"
    : "/inventory/spares/transfers/history";
}

export async function listSpareTransferHistory(
  token: string,
  kind: SpareTransferHistoryKind,
  params: {
    page: number;
    limit: number;
    spareId?: string;
    targetType?: "branch" | "inventory";
    targetId?: string;
    sourceId?: string;
    DateFrom?: string;
    DateTo?: string;
  },
): Promise<SpareTransferHistoryPage> {
  const response = await apiClient.get<SpareTransferHistoryApiPage>(
    getHistoryPath(kind),
    {
      token,
      cache: "no-store",
      params,
    },
  );

  return {
    items: response.data,
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export async function getSpareTransferHistory(
  token: string,
  kind: SpareTransferHistoryKind,
  id: string,
): Promise<SpareTransferHistoryApiRecord> {
  return apiClient.get<SpareTransferHistoryApiRecord>(
    `${getHistoryPath(kind)}/${encodeURIComponent(id)}`,
    { token, cache: "no-store" },
  );
}

export async function updateSpareTransferHistory(
  token: string,
  kind: SpareTransferHistoryKind,
  id: string,
  request: UpdateSpareTransferHistoryRequest,
): Promise<SpareTransferHistoryApiRecord> {
  return apiClient.patch<SpareTransferHistoryApiRecord>(
    `${getHistoryPath(kind)}/${encodeURIComponent(id)}`,
    request,
    { token },
  );
}

export async function deleteSpareTransferHistory(
  token: string,
  kind: SpareTransferHistoryKind,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `${getHistoryPath(kind)}/${encodeURIComponent(id)}`,
    { token },
  );
}
