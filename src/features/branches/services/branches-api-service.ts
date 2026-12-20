import { ApiClientError, apiClient } from "@/lib/api-client";
import type { Branch, BranchDetails, BranchSafe, BranchSupply } from "../types/branch";

type BranchApiItem = {
  _id: string;
  name: string;
};

type BranchPageApiResponse = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: BranchApiItem[];
};

type BranchDetailApiResponse = {
  branch: BranchApiItem;
  supply?: BranchSupply | null;
};

type BranchSupplyPageApiResponse = {
  meta: {
    totalPages: number;
  };
  data: BranchSupplyApiItem[];
};

type BranchSupplyApiItem = Omit<BranchSupply, "branchId"> & {
  branchId?: string | { _id?: string };
};

const branchPageSize = 100;

function isEmptyBranchListError(error: unknown): boolean {
  if (
    !(error instanceof ApiClientError) ||
    error.status !== 404 ||
    typeof error.details !== "object" ||
    error.details === null ||
    !("message" in error.details)
  ) {
    return false;
  }

  return error.details.message === "branch not found";
}

export async function listBranchesFromApi(token: string): Promise<Branch[]> {
  let firstPage: BranchPageApiResponse;
  try {
    firstPage = await apiClient.get<BranchPageApiResponse>("/branch", {
      token,
      params: { page: 1, limit: branchPageSize },
    });
  } catch (error) {
    if (isEmptyBranchListError(error)) return [];
    throw error;
  }

  const branches = [...firstPage.data];
  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<BranchPageApiResponse>("/branch", {
      token,
      params: { page, limit: branchPageSize },
    });
    branches.push(...response.data);
  }

  return branches.map((branch) => ({ _id: branch._id, name: branch.name }));
}

export async function listBranchesWithSuppliesFromApi(
  token: string,
): Promise<Branch[]> {
  const [branches, firstSupplyPage] = await Promise.all([
    listBranchesFromApi(token),
    apiClient.get<BranchSupplyPageApiResponse>("/branch/supplies", {
      token,
      cache: "no-store",
      params: { page: 1, limit: branchPageSize },
    }),
  ]);
  const supplies = [...firstSupplyPage.data];

  for (let page = 2; page <= firstSupplyPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<BranchSupplyPageApiResponse>(
      "/branch/supplies",
      {
        token,
        cache: "no-store",
        params: { page, limit: branchPageSize },
      },
    );
    supplies.push(...response.data);
  }

  const supplyByBranchId = new Map<string, BranchSupply>();
  for (const supply of supplies) {
    const branchId =
      typeof supply.branchId === "string"
        ? supply.branchId
        : supply.branchId?._id;
    if (!branchId) continue;

    const normalizedSupply: BranchSupply = { ...supply, branchId };
    const current = supplyByBranchId.get(branchId);
    if (
      !current ||
      new Date(normalizedSupply.timestamp).getTime() >
        new Date(current.timestamp).getTime()
    ) {
      supplyByBranchId.set(branchId, normalizedSupply);
    }
  }

  return branches.map((branch) => ({
    ...branch,
    supply: supplyByBranchId.get(branch._id) ?? null,
  }));
}

export async function getBranchDetailsFromApi(
  token: string,
  id: string,
): Promise<BranchDetails> {
  const response = await apiClient.get<BranchDetailApiResponse>(`/branch/${id}`, {
    token,
  });
  return {
    branch: {
      _id: response.branch._id,
      name: response.branch.name,
    },
    supply: response.supply ?? null,
  };
}

export async function createBranchOnApi(
  token: string,
  name: string,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>("/branch", { name }, { token });
}

export async function updateBranchOnApi(
  token: string,
  id: string,
  name: string,
): Promise<{ message: string }> {
  return apiClient.put<{ message: string }>(
    `/branch/${id}`,
    { name },
    { token },
  );
}

export async function deleteBranchFromApi(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(`/branch/${id}`, { token });
}

export async function listBranchSafesFromApi(
  token: string,
  branchId?: string,
): Promise<BranchSafe[]> {
  return apiClient.get<BranchSafe[]>("/branch/safes", {
    token,
    cache: "no-store",
    params: branchId ? { branchId } : undefined,
  });
}

export async function createBranchSafeOnApi(
  token: string,
  request: { branchId?: string; name: string; money_amount: number },
): Promise<BranchSafe> {
  return apiClient.post<BranchSafe>("/branch/safes", request, { token });
}

export async function updateBranchSafeOnApi(
  token: string,
  id: string,
  request: { name: string; money_amount: number },
): Promise<BranchSafe> {
  return apiClient.patch<BranchSafe>(`/branch/safes/${id}`, request, { token });
}

export async function deleteBranchSafeFromApi(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(`/branch/safes/${id}`, { token });
}
