import { apiClient } from "@/lib/api-client";
import type {
  DeferredExpense,
  DeferredExpenseInput,
} from "../types/expense";

type DeferredExpensePage = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: DeferredExpense[];
};

export async function listDeferredExpenses(
  token: string,
): Promise<DeferredExpense[]> {
  const firstPage = await apiClient.get<DeferredExpensePage>(
    "/expenses/deferred",
    { token, cache: "no-store", params: { page: 1, limit: 50 } },
  );
  const expenses = [...firstPage.data];

  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await apiClient.get<DeferredExpensePage>(
      "/expenses/deferred",
      { token, cache: "no-store", params: { page, limit: 50 } },
    );
    expenses.push(...response.data);
  }

  return expenses;
}

export async function createDeferredExpense(
  token: string,
  input: DeferredExpenseInput,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>("/expenses/deferred", input, {
    token,
  });
}

export async function updateDeferredExpense(
  token: string,
  id: string,
  input: Partial<DeferredExpenseInput>,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/expenses/deferred/${encodeURIComponent(id)}`,
    input,
    { token },
  );
}

export async function deleteDeferredExpense(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/expenses/deferred/${encodeURIComponent(id)}`,
    { token },
  );
}

export async function payDeferredExpense(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/expenses/deferred/${encodeURIComponent(id)}`,
    undefined,
    { token },
  );
}
