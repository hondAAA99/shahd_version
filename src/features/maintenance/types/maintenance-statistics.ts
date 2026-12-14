export type MaintenanceStatisticsStatusCount = {
  status: string;
  count: number;
};

export type MaintenanceStatisticsStatus =
  | "pending"
  | "delivered"
  | "completed"
  | "cancelled";

export type MaintenanceStatisticsOverview = {
  totalOrders: number;
  spareCostTotal: number;
  workerCostTotal: number;
};

export type MaintenanceStatisticsEntity = {
  entityType: "branch" | "worker";
  entityId: string;
  entityName: string;
  totalOrders: number;
  spareCostTotal: number;
  workerCostTotal: number;
  statusBreakdown: MaintenanceStatisticsStatusCount[];
};

export type MaintenanceStatisticsPage = {
  data: MaintenanceStatisticsEntity[];
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
};

export type MaintenanceStatisticsResponse = {
  timeZone: string;
  period: {
    from: string | null;
    to: string | null;
  };
  overview: MaintenanceStatisticsOverview;
  breakdown: MaintenanceStatisticsPage;
};

export type MaintenanceStatisticsFilters = {
  from?: string;
  to?: string;
  branchId?: string;
  workerId?: string;
  status?: MaintenanceStatisticsStatus;
  page: number;
  limit: number;
};
