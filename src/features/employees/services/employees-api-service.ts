import { ApiClientError, apiClient } from "@/lib/api-client";
import {
  toSwaggerCreateEmployeeDto,
  toSwaggerUpdateEmployeeDto,
  toBackendEmployeeRole,
  toFrontendEmployeeRole,
} from "./employee-role-adapter";
import type {
  CreateEmployeeInput,
  BackendEmployeeRole,
  EmployeeCredentials,
  EmployeeItem,
  EmployeeListFilters,
  EmployeePage,
  BranchSalesman,
  EmployeeWorkingHours,
  UpdateEmployeeInput,
} from "../types/employee";
import type {
  EmployeeSessionHistoryRecord,
  EmployeeSessionRecord,
  OwnEmployeeSession,
} from "../types/employee-session";

type EmployeeApiItem = {
  _id: string;
  name: string;
  email: string;
  role: BackendEmployeeRole;
  branchId?: string;
  active: boolean;
};

type EmployeeListApiResponse = {
  meta: EmployeePage["meta"];
  data: EmployeeApiItem[];
};

type EmployeeCredentialApiResponse = {
  message: string;
  email: string;
  password: string;
};

type EmployeePasswordApiResponse = {
  message: string;
  password: string;
};

function mapEmployee(item: EmployeeApiItem): EmployeeItem {
  return {
    _id: item._id,
    name: item.name,
    email: item.email,
    role: toFrontendEmployeeRole(item.role),
    branchId: item.branchId ?? "",
    active: item.active,
  };
}

export type BranchWorkerType = "salesMan" | "maintenance-worker";

export async function listBranchWorkers(
  token: string,
  worker: BranchWorkerType,
  branchId?: string,
): Promise<BranchSalesman[]> {
  return apiClient.get<BranchSalesman[]>("/branch/workers", {
    token,
    cache: "no-store",
    params: { worker, ...(branchId ? { branchId } : {}) },
  });
}

export async function listEmployeesFromApi(
  token: string,
  filters: EmployeeListFilters,
): Promise<EmployeePage> {
  const response = await apiClient.get<EmployeeListApiResponse>("/employees", {
    token,
    preserveSessionOnUnauthorized: true,
    params: {
      page: filters.page,
      limit: filters.limit,
      ...(filters.branchId ? { branchId: filters.branchId } : {}),
      ...(filters.active !== undefined ? { active: filters.active } : {}),
      ...(filters.role ? { role: toBackendEmployeeRole(filters.role) } : {}),
    },
  });

  return {
    meta: response.meta,
    data: response.data.map(mapEmployee),
  };
}

export async function listAllEmployeesFromApi(
  token: string,
  filters: Omit<EmployeeListFilters, "page" | "limit">,
): Promise<EmployeeItem[]> {
  const limit = 100;
  const firstPage = await listEmployeesFromApi(token, {
    ...filters,
    page: 1,
    limit,
  });
  const employees = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const result = await listEmployeesFromApi(token, {
      ...filters,
      page,
      limit,
    });
    employees.push(...result.data);
  }

  return employees;
}

export async function getEmployeeFromApi(
  token: string,
  id: string,
): Promise<EmployeeItem> {
  const response = await apiClient.get<EmployeeApiItem>(`/employees/${id}`, {
    token,
  });
  return mapEmployee(response);
}

export async function createEmployeeOnApi(
  token: string,
  input: CreateEmployeeInput,
): Promise<EmployeeCredentials> {
  const request = toSwaggerCreateEmployeeDto(input);
  const response = await apiClient.post<EmployeeCredentialApiResponse>(
    "/employees",
    request,
    { token },
  );
  return { email: response.email, password: response.password };
}

export async function updateEmployeeOnApi(
  token: string,
  id: string,
  input: UpdateEmployeeInput,
): Promise<{ message: string }> {
  const request = toSwaggerUpdateEmployeeDto(input);
  return apiClient.put<{ message: string }>(`/employees/${id}`, request, {
    token,
  });
}

export async function getEmployeeWorkingHours(
  token: string,
): Promise<EmployeeWorkingHours> {
  return apiClient.get<EmployeeWorkingHours>("/employees/working-hours", {
    token,
    cache: "no-store",
  });
}

export async function updateEmployeeWorkingHours(
  token: string,
  workingHours: EmployeeWorkingHours,
): Promise<EmployeeWorkingHours> {
  return apiClient.put<EmployeeWorkingHours>(
    "/employees/working-hours",
    workingHours,
    { token },
  );
}

export async function deleteEmployeeFromApi(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(`/employees/${id}`, { token });
}

export async function setEmployeeActiveOnApi(
  token: string,
  id: string,
  active: boolean,
): Promise<{ message: string }> {
  const action = active ? "activate" : "de-activate";
  return apiClient.put<{ message: string }>(
    `/employees/${id}/${action}`,
    undefined,
    { token },
  );
}

export async function regenerateEmployeePasswordOnApi(
  token: string,
  id: string,
): Promise<EmployeePasswordApiResponse> {
  return apiClient.put<EmployeePasswordApiResponse>(
    `/employees/${id}/password`,
    undefined,
    { token },
  );
}

type SessionHistoryPage = {
  meta: EmployeePage["meta"];
  data: EmployeeSessionHistoryRecord[];
};

export type EmployeeSessionHistoryFilters = {
  employeeId: string;
  page: number;
  limit: number;
  fromDate?: string;
  toDate?: string;
  branchId?: string;
};

export type EmployeeSessionHistoryResponse = {
  meta: EmployeePage["meta"];
  data: EmployeeSessionHistoryRecord[];
};

type EmployeeSessionsPage = {
  meta: EmployeePage["meta"];
  data: EmployeeSessionRecord[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isEmployeeReference(
  value: unknown,
): value is EmployeeSessionHistoryRecord["employeeId"] {
  return (
    typeof value === "string" ||
    (isRecord(value) &&
      ((typeof value._id === "string" && value._id.length > 0) ||
        (typeof value.name === "string" && value.name.length > 0)))
  );
}

function toSessionDate(value: unknown): string | undefined {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "string" && Number.isFinite(new Date(value).getTime())) {
    return value;
  }
  return undefined;
}

function normalizeOwnEmployeeSession(value: unknown): OwnEmployeeSession {
  if (!isRecord(value)) {
    throw new Error("The session response is not a valid session document.");
  }

  const document = isRecord(value._doc) ? value._doc : value;
  const status =
    document.status === "open" || document.status === "close"
      ? document.status
      : undefined;
  const start =
    toSessionDate(document.start) ?? toSessionDate(document.timestamp);
  const timestamp =
    toSessionDate(document.timestamp) ?? toSessionDate(document.start);
  if (!status || !start || !timestamp) {
    throw new Error(
      "The session response is missing its status or start time.",
    );
  }

  return {
    ...(typeof document._id === "string" ? { _id: document._id } : {}),
    ...(isEmployeeReference(document.employeeId)
      ? { employeeId: document.employeeId }
      : {}),
    status,
    start,
    timestamp,
  };
}

export async function listEmployeeSessions(
  token: string,
): Promise<EmployeeSessionRecord[]> {
  const firstPage = await apiClient.get<EmployeeSessionsPage>(
    "/employees/status",
    { token, cache: "no-store", params: { page: 1, limit: 100 } },
  );
  const records = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<EmployeeSessionsPage>(
      "/employees/status",
      { token, cache: "no-store", params: { page, limit: 100 } },
    );
    records.push(...response.data);
  }

  return records;
}

export async function listMyEmployeeSessionHistory(
  token: string,
  filters: EmployeeSessionHistoryFilters,
): Promise<EmployeeSessionHistoryResponse> {
  return apiClient.get<EmployeeSessionHistoryResponse>(
    "/employees/my/status/history",
    {
      token,
      cache: "no-store",
      params: {
        employeeId: filters.employeeId,
        page: filters.page,
        limit: filters.limit,
        ...(filters.fromDate ? { fromDate: filters.fromDate } : {}),
        ...(filters.toDate ? { toDate: filters.toDate } : {}),
        ...(filters.branchId ? { branchId: filters.branchId } : {}),
      },
    },
  );
}

export async function listEmployeeSessionHistory(
  token: string,
): Promise<EmployeeSessionHistoryRecord[]> {
  const firstPage = await apiClient.get<SessionHistoryPage>(
    "/employees/status/history",
    { token, cache: "no-store", params: { page: 1, limit: 100 } },
  );
  const records = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<SessionHistoryPage>(
      "/employees/status/history",
      { token, cache: "no-store", params: { page, limit: 100 } },
    );
    records.push(...response.data);
  }

  return records;
}

export async function updateEmployeeSessionHistory(
  token: string,
  id: string,
  input: { start?: string; end?: string },
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/employees/status/history/${encodeURIComponent(id)}`,
    input,
    { token },
  );
}

export async function deleteEmployeeSessionHistory(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/employees/status/history/${encodeURIComponent(id)}`,
    { token },
  );
}

export async function getOwnEmployeeSession(
  token: string,
): Promise<OwnEmployeeSession | null> {
  try {
    const response = await apiClient.get<unknown>("/employees/my/status", {
      token,
      cache: "no-store",
    });
    return normalizeOwnEmployeeSession(response);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function openOwnEmployeeSession(
  token: string,
  employeeId: string,
): Promise<OwnEmployeeSession> {
  const response = await apiClient.post<unknown>(
    `/employees/${encodeURIComponent(employeeId)}/status/start`,
    undefined,
    { token },
  );
  return normalizeOwnEmployeeSession(response);
}

export async function closeOwnEmployeeSession(
  token: string,
  employeeId: string,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/employees/${encodeURIComponent(employeeId)}/status/end`,
    undefined,
    { token },
  );
}
