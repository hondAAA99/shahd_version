export type SalesStatisticsDomain = "overview" | "employees" | "branches";
export type SalesStatisticsGroupBy = "day" | "week" | "month";
export type SalesStatisticsRankBy = "quantity" | "revenue";

export type SalesStatisticsList =
  | "summary"
  | "sales-over-time"
  | "best-sellers"
  | "profit-per-product"
  | "sales-by-employee"
  | "sales-by-branch";

export type SalesStatisticsFilters = {
  from: string;
  to: string;
};

export type SalesStatisticsListFilters = SalesStatisticsFilters & {
  page: number;
  limit: number;
  groupBy?: SalesStatisticsGroupBy;
  rankBy?: SalesStatisticsRankBy;
};

export type SalesStatisticsPage<T> = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: T[];
};

export type SalesTimeBucket = {
  bucket: string;
  revenue: number;
  orderCount: number;
};

export type SalesProductStatistic = {
  productId: string;
  productName: string;
  productNumber?: number;
  quantitySold: number;
  revenue: number;
  costOfGoodsSold: number;
  profit: number;
  missingCostLineCount: number;
};

export type SalesEntityComparison = {
  entityId: string;
  entityName: string;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
};

export type SalesStatisticsSummary = {
  timeZone: string;
  period: SalesStatisticsFilters;
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  costOfGoodsSold: number;
  missingCostLineCount: number;
};
