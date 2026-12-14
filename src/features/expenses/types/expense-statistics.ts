export type ExpenseStatisticsGrouping = "day" | "week" | "month";

export type ExpenseStatisticsFilters = {
  from: string;
  to: string;
  groupBy: ExpenseStatisticsGrouping;
  page: number;
  limit: number;
};

export type ExpenseStatisticsSummary = {
  timeZone: string;
  period: { from: string; to: string };
  revenue: number;
  costOfGoodsSold: number;
  totalExpenses: number;
  netProfit: number;
  netProfitMargin: number | null;
  missingCostLineCount: number;
};

export type ExpenseStatisticsBucket = {
  bucket: string;
  totalExpenses: number;
};

export type ExpenseStatisticsPage = {
  timeZone: string;
  period: { from: string; to: string };
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: ExpenseStatisticsBucket[];
};
