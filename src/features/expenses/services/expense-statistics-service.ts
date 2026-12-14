import { apiClient } from "@/lib/api-client";
import type {
  ExpenseStatisticsFilters,
  ExpenseStatisticsPage,
  ExpenseStatisticsSummary,
} from "../types/expense-statistics";

export function getExpenseStatisticsSummary(
  token: string,
  filters: ExpenseStatisticsFilters,
): Promise<ExpenseStatisticsSummary> {
  return apiClient.get<ExpenseStatisticsSummary>(
    "/expenses/statistics/net-profit",
    {
      token,
      cache: "no-store",
      params: filters,
    },
  );
}

export function getExpenseStatisticsOverTime(
  token: string,
  filters: ExpenseStatisticsFilters,
): Promise<ExpenseStatisticsPage> {
  return apiClient.get<ExpenseStatisticsPage>(
    "/expenses/statistics/expenses-over-time",
    {
      token,
      cache: "no-store",
      params: filters,
    },
  );
}
