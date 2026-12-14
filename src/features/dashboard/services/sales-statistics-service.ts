import { apiClient } from "@/lib/api-client";
import type {
  SalesStatisticsDomain,
  SalesStatisticsFilters,
  SalesStatisticsList,
  SalesStatisticsListFilters,
  SalesStatisticsPage,
  SalesStatisticsSummary,
} from "../types/sales-statistics";

export function getSalesStatisticsSummary(
  token: string,
  filters: SalesStatisticsFilters,
): Promise<SalesStatisticsSummary> {
  return apiClient.get<SalesStatisticsSummary>(
    "/sales/statistics/overview/summary",
    {
      token,
      cache: "no-store",
      params: filters,
    },
  );
}

export function getSalesStatisticsList<T>(
  token: string,
  domain: SalesStatisticsDomain,
  list: Exclude<SalesStatisticsList, "summary">,
  filters: SalesStatisticsListFilters,
): Promise<SalesStatisticsPage<T>> {
  return apiClient.get<SalesStatisticsPage<T>>(
    `/sales/statistics/${domain}/${list}`,
    {
      token,
      cache: "no-store",
      params: filters,
    },
  );
}
