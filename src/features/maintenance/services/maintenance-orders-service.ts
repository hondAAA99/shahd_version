import { apiClient } from "@/lib/api-client";
import type {
  MaintenanceOrder,
  MaintenanceOrderStatus,
} from "../types/maintenance-order";

type ApiRelation =
  | string
  | {
      _id?: string;
      id?: string;
      name?: string;
      price?: number;
      phoneNumber?: string;
      phone_number?: string;
      clientId?: ApiRelation;
      spareId?: ApiRelation;
    };

type RepairListApiRecord = {
  _id: string;
  branchId: ApiRelation;
  deviceId: ApiRelation;
  status: MaintenanceOrderStatus;
  workerId: ApiRelation;
  spareId: ApiRelation;
  repairNumber: number;
  cost: number;
  worker_cost?: number;
  workerCost?: number;
  clientPhoneNumber?: string;
  completedAt?: string;
  createdAt?: string;
  comments?: string;
};

type MaintenanceRepairListApiResponse = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: RepairListApiRecord[];
};

export type MaintenanceRepairClient = {
  _id?: string;
  name?: string | null;
  phoneNumber?: string;
  phone_number?: string;
};

export type CreateMaintenanceRepairRequest = {
  spareId: string;
  branchId?: string;
  worker_cost: number;
  workerId: string;
  clientPhoneNumber: string;
  phoneName: string;
  comments?: string;
};

export type CreateMaintenanceRepairResponse = {
  client?: MaintenanceRepairClient | null;
  repair: {
    _id: string;
    repairNumber: number;
    status?: string;
  };
};

export type UpdateMaintenanceRepairRequest = Pick<
  CreateMaintenanceRepairRequest,
  | "spareId"
  | "worker_cost"
  | "workerId"
  | "clientPhoneNumber"
  | "phoneName"
> & {
  cost?: number;
  comments?: string;
};

export type MaintenanceRepairListParams = {
  page?: number;
  limit?: number;
  workerId?: string;
  spareId?: string;
  status?: string;
  DateFrom?: string;
  DateTo?: string;
  branchId?: string;
  search?: string;
  clientPhoneNumber?: string;
};

export type MaintenanceRepairPage = {
  items: MaintenanceOrder[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

function isApiRelation(
  relation: ApiRelation | undefined,
): relation is Exclude<ApiRelation, string> {
  return typeof relation === "object" && relation !== null;
}

function relationId(relation: ApiRelation | undefined): string {
  if (typeof relation === "string") return relation;
  return relation?._id ?? relation?.id ?? "";
}

function relationName(relation: ApiRelation | undefined): string {
  if (!isApiRelation(relation)) return "";
  if (relation.name) return relation.name;
  return relationName(relation.spareId);
}

function mapListRecord(record: RepairListApiRecord): MaintenanceOrder {
  const spareRelation = isApiRelation(record.spareId)
    ? record.spareId.spareId
    : undefined;
  const device = isApiRelation(record.deviceId) ? record.deviceId : undefined;
  const client =
    device && isApiRelation(device.clientId) ? device.clientId : undefined;

  return {
    id: record._id,
    repairNumber: String(record.repairNumber),
    spareId: relationId(spareRelation) || relationId(record.spareId),
    branchSpareId: relationId(record.spareId),
    spareName: relationName(spareRelation) || relationName(record.spareId),
    branchId: relationId(record.branchId),
    branchName: relationName(record.branchId),
    cost: Number(record.cost),
    workerCost: Number(record.worker_cost ?? record.workerCost ?? 0),
    workerId: relationId(record.workerId),
    workerName: relationName(record.workerId),
    clientName: client?.name ?? "",
    clientPhoneNumber:
      record.clientPhoneNumber ??
      client?.phoneNumber ??
      client?.phone_number ??
      "",
    phoneName: relationName(record.deviceId),
    status: record.status,
    comments: record.comments ?? "",
    createdAt: record.completedAt ?? record.createdAt ?? "",
    isLocal: false,
  };
}

export async function listMaintenanceRepairs(
  token: string,
  params: MaintenanceRepairListParams,
): Promise<MaintenanceRepairPage> {
  const response = await apiClient.get<MaintenanceRepairListApiResponse>(
    "/maintenance",
    {
      token,
      cache: "no-store",
      params,
    },
  );

  return {
    items: response.data.map(mapListRecord),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export async function listAllMaintenanceRepairs(
  token: string,
  params: Omit<MaintenanceRepairListParams, "page" | "limit">,
): Promise<MaintenanceOrder[]> {
  const firstPage = await listMaintenanceRepairs(token, {
    ...params,
    page: 1,
    limit: 100,
  });
  const repairs = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listMaintenanceRepairs(token, {
      ...params,
      page,
      limit: 100,
    });
    repairs.push(...result.items);
  }

  return repairs;
}

export async function getMaintenanceRepair(
  token: string,
  id: string,
): Promise<MaintenanceOrder> {
  const response = await apiClient.get<RepairListApiRecord>(
    `/maintenance/${encodeURIComponent(id)}`,
    { token, cache: "no-store" },
  );
  return mapListRecord(response);
}

export async function createMaintenanceRepair(
  token: string,
  request: CreateMaintenanceRepairRequest,
): Promise<CreateMaintenanceRepairResponse> {
  return apiClient.post<CreateMaintenanceRepairResponse>(
    "/maintenance",
    request,
    { token },
  );
}

export type MaintenanceStatusOperation = "complete" | "cancel" | "delivery";

export async function updateMaintenanceRepairStatus(
  token: string,
  repairId: string,
  operation: MaintenanceStatusOperation,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/maintenance/${encodeURIComponent(repairId)}/${operation}`,
    {},
    { token },
  );
}

export async function updateMaintenanceRepair(
  token: string,
  id: string,
  request: UpdateMaintenanceRepairRequest,
): Promise<string> {
  return apiClient.patch<string>(
    `/maintenance/${encodeURIComponent(id)}`,
    request,
    { token },
  );
}

export async function deleteMaintenanceRepair(
  token: string,
  id: string,
): Promise<string> {
  return apiClient.del<string>(
    `/maintenance/${encodeURIComponent(id)}`,
    { token },
  );
}
