"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import {
  formatCurrency,
  formatDate,
  formatDateKey,
  formatNumber,
  formatPercentage,
} from "@/lib/format";
import {
  getExpenseStatisticsOverTime,
  getExpenseStatisticsSummary,
} from "../services/expense-statistics-service";
import type {
  ExpenseStatisticsGrouping,
  ExpenseStatisticsPage,
  ExpenseStatisticsSummary,
} from "../types/expense-statistics";

type LoadState = "loading" | "ready" | "error";
const pageSizeOptions = [5, 10, 20, 50];

function useStatisticsDateRange() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = formatDateKey(new Date());
      setFrom(`${today.slice(0, 7)}-01`);
      setTo(today);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  return { from, setFrom, to, setTo };
}

export function ExpenseStatisticsPanel() {
  const t = useTranslations("expenses.statistics");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const { from, setFrom, to, setTo } = useStatisticsDateRange();
  const [groupBy, setGroupBy] = useState<ExpenseStatisticsGrouping>("day");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [summary, setSummary] = useState<ExpenseStatisticsSummary | null>(null);
  const [trend, setTrend] = useState<ExpenseStatisticsPage | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const invalidDateRange = Boolean(from && to && from > to);
  const missingDateRange = !from || !to;

  useEffect(() => {
    if (invalidDateRange || missingDateRange || authLoading || !token) return;

    const authToken = token;
    let active = true;
    async function loadStatistics() {
      setLoadState("loading");
      setError("");

      try {
        const filters = { from, to, groupBy, page, limit };
        const [summaryResponse, trendResponse] = await Promise.all([
          getExpenseStatisticsSummary(authToken, filters),
          getExpenseStatisticsOverTime(authToken, filters),
        ]);
        if (!active) return;
        setSummary(summaryResponse);
        setTrend(trendResponse);
        setLoadState("ready");
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
          return;
        }
        setError(t("states.loadError"));
        setLoadState("error");
      }
    }

    void loadStatistics();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    from,
    groupBy,
    invalidDateRange,
    limit,
    missingDateRange,
    page,
    retryCount,
    router,
    t,
    token,
    to,
  ]);

  function changeFrom(value: string) {
    setFrom(value);
    setPage(1);
  }

  function changeTo(value: string) {
    setTo(value);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
        {summary ? (
          <p className="text-xs text-muted-foreground">
            {t("dateBasis", { timeZone: summary.timeZone })}
          </p>
        ) : null}
      </header>

      <div className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-2 text-sm font-medium">
          {t("filters.from")}
          <Input
            type="date"
            value={from}
            onChange={(event) => changeFrom(event.currentTarget.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("filters.to")}
          <Input
            type="date"
            value={to}
            onChange={(event) => changeTo(event.currentTarget.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("filters.groupBy")}
          <select
            aria-label={t("filters.groupBy")}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={groupBy}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value !== "day" && value !== "week" && value !== "month") {
                return;
              }
              setGroupBy(value);
              setPage(1);
            }}
          >
            <option value="day">{t("groups.day")}</option>
            <option value="week">{t("groups.week")}</option>
            <option value="month">{t("groups.month")}</option>
          </select>
        </label>
      </div>

      {invalidDateRange ? (
        <p role="alert" className="text-sm text-destructive">
          {t("states.invalidRange")}
        </p>
      ) : null}

      <div className="space-y-6">
        {invalidDateRange ? null : authLoading ? (
          <p role="status" className="py-8 text-center text-muted-foreground">
            {t("states.loading")}
          </p>
        ) : !token ? (
          <p role="alert" className="py-8 text-center text-sm text-destructive">
            {t("states.unauthorized")}
          </p>
        ) : missingDateRange ? (
          <p role="status" className="py-8 text-center text-muted-foreground">
            {t("states.chooseDates")}
          </p>
        ) : loadState === "error" ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              {t("actions.retry")}
            </Button>
          </div>
        ) : loadState === "loading" || !summary || !trend ? (
          <p role="status" className="py-8 text-center text-muted-foreground">
            {t("states.loading")}
          </p>
        ) : (
          <>
            <section aria-labelledby="expense-statistics-summary">
              <h3
                id="expense-statistics-summary"
                className="mb-4 text-lg font-semibold"
              >
                {t("summary.title")}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <SummaryCard
                  title={t("summary.revenue")}
                  value={formatCurrency(summary.revenue, locale)}
                />
                <SummaryCard
                  title={t("summary.costOfGoodsSold")}
                  value={formatCurrency(summary.costOfGoodsSold, locale)}
                />
                <SummaryCard
                  title={t("summary.totalExpenses")}
                  value={formatCurrency(summary.totalExpenses, locale)}
                />
                <SummaryCard
                  title={t("summary.netProfit")}
                  value={formatCurrency(summary.netProfit, locale)}
                />
                <SummaryCard
                  title={t("summary.netProfitMargin")}
                  value={
                    summary.netProfitMargin === null
                      ? t("summary.marginUnavailable")
                      : formatPercentage(summary.netProfitMargin, locale)
                  }
                />
              </div>
              {summary.missingCostLineCount > 0 ? (
                <p className="mt-3 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                  {t("summary.missingCosts", {
                    count: formatNumber(summary.missingCostLineCount, locale),
                  })}
                </p>
              ) : null}
            </section>

            <section
              aria-labelledby="expense-statistics-over-time"
              className="space-y-4"
            >
              <h3
                id="expense-statistics-over-time"
                className="text-lg font-semibold"
              >
                {t("overTime.title")}
              </h3>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[32rem] text-start text-sm">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t("overTime.date")}
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t("overTime.totalExpenses")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {trend.data.length > 0 ? (
                      trend.data.map((item) => (
                        <tr key={item.bucket}>
                          <th scope="row" className="px-4 py-3 font-medium">
                            {formatDate(item.bucket, locale, {
                              dateStyle: "medium",
                              timeZone: trend.timeZone,
                            })}
                          </th>
                          <td className="px-4 py-3">
                            {formatCurrency(item.totalExpenses, locale)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={2}
                          className="px-4 py-10 text-center text-muted-foreground"
                        >
                          {t("states.empty")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <StatisticsPagination
                result={trend}
                locale={locale}
                onPageChange={setPage}
                onLimitChange={(value) => {
                  setLimit(value);
                  setPage(1);
                }}
              />
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-2xl font-semibold tabular-nums">
        {value}
      </CardContent>
    </Card>
  );
}

function StatisticsPagination({
  result,
  locale,
  onPageChange,
  onLimitChange,
}: {
  result: ExpenseStatisticsPage;
  locale: Locale;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}) {
  const t = useTranslations("expenses.statistics");
  const { currentPage, limit, totalDoc, totalPages } = result.meta;
  const start = totalDoc === 0 ? 0 : (currentPage - 1) * limit + 1;
  const end = Math.min(currentPage * limit, totalDoc);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {t("pagination.showing", {
          start: formatNumber(start, locale),
          end: formatNumber(end, locale),
          total: formatNumber(totalDoc, locale),
        })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          {t("pagination.pageSize")}
          <select
            aria-label={t("pagination.pageSize")}
            className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
            value={limit}
            onChange={(event) =>
              onLimitChange(Number(event.currentTarget.value))
            }
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <span aria-live="polite" className="text-sm text-muted-foreground">
          {t("pagination.page", {
            page: currentPage,
            total: Math.max(totalPages, 1),
          })}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          {t("pagination.previous")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={totalPages === 0 || currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          {t("pagination.next")}
        </Button>
      </div>
    </div>
  );
}
