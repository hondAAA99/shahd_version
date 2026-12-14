import { apiClient } from "@/lib/api-client";
import type {
  MaintenanceStatisticsFilters,
  MaintenanceStatisticsResponse,
} from "../types/maintenance-statistics";

export function getMaintenanceStatistics(
  token: string,
  filters: MaintenanceStatisticsFilters,
): Promise<MaintenanceStatisticsResponse> {
  return apiClient.get<MaintenanceStatisticsResponse>(
    "/maintenance/statistics",
    {
      token,
      cache: "no-store",
      params: filters,
    },
  );
}
