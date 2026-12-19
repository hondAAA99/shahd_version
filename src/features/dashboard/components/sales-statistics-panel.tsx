"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
} from "@/lib/format";
import {
  getSalesStatisticsList,
  getSalesStatisticsSummary,
} from "../services/sales-statistics-service";
import type {
  SalesEntityComparison,
  SalesProductStatistic,
  SalesStatisticsDomain,
  SalesStatisticsFilters,
  SalesStatisticsGroupBy,
  SalesStatisticsList,
  SalesStatisticsListFilters,
  SalesStatisticsPage,
  SalesStatisticsRankBy,
  SalesStatisticsSummary,
  SalesTimeBucket,
} from "../types/sales-statistics";

type LoadState = "loading" | "ready" | "error";
type ListName = Exclude<SalesStatisticsList, "summary">;
type EntityScope = Extract<SalesStatisticsDomain, "employees" | "branches">;
const groupOptions: SalesStatisticsGroupBy[] = ["day", "week", "month"];
const rankOptions: SalesStatisticsRankBy[] = ["quantity", "revenue"];
const pageSizeOptions = [5, 10, 20, 50];

function addCalendarDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isGroupBy(value: string): value is SalesStatisticsGroupBy {
  return groupOptions.some((option) => option === value);
}

function isRankBy(value: string): value is SalesStatisticsRankBy {
  return rankOptions.some((option) => option === value);
}

function useStatisticsDateRange() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const today = formatDateKey(new Date());
      setTo(today);
      setFrom(addCalendarDays(today, -29));
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  return { from, setFrom, to, setTo };
}

function StatisticsDateFilters({
  from,
  to,
  onFromChange,
  onToChange,
}: {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
}) {
  const t = useTranslations("salesStatistics");

  return (
    <div className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
      <label className="grid gap-2 text-sm font-medium">
        {t("filters.from")}
        <Input
          type="date"
          value={from}
          onChange={(event) => onFromChange(event.currentTarget.value)}
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        {t("filters.to")}
        <Input
          type="date"
          value={to}
          onChange={(event) => onToChange(event.currentTarget.value)}
        />
      </label>
    </div>
  );
}

function StatisticsTable({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-start text-sm">
        {children}
      </table>
    </div>
  );
}

function PaginatedStatisticsList<T>({
  title,
  description,
  domain,
  list,
  filters,
  groupBy,
  rankBy,
  emptyMessage,
  renderTable,
}: {
  title: string;
  description: string;
  domain: SalesStatisticsDomain;
  list: ListName;
  filters: SalesStatisticsFilters;
  groupBy?: SalesStatisticsGroupBy;
  rankBy?: SalesStatisticsRankBy;
  emptyMessage: string;
  renderTable: (data: T[]) => ReactNode;
}) {
  const t = useTranslations("salesStatistics");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState<SalesStatisticsPage<T> | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const { from, to } = filters;

  useEffect(() => {
    if (!from || !to || from > to) return;
    let active = true;

    async function loadList() {
      if (authLoading) return;
      if (!token) {
        setLoadState("error");
        setError(t("states.unauthorized"));
        return;
      }

      setLoadState("loading");
      setError("");
      const query: SalesStatisticsListFilters = {
        from,
        to,
        page,
        limit,
        ...(groupBy ? { groupBy } : {}),
        ...(rankBy ? { rankBy } : {}),
      };

      try {
        const response = await getSalesStatisticsList<T>(
          token,
          domain,
          list,
          query,
        );
        if (!active) return;
        setResult(response);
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

    void loadList();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    domain,
    from,
    groupBy,
    limit,
    list,
    page,
    rankBy,
    retryCount,
    router,
    t,
    token,
    to,
  ]);

  const meta = result?.meta;
  const firstItem = meta && meta.totalDoc > 0 ? (page - 1) * limit + 1 : 0;
  const lastItem = Math.min(page * limit, meta?.totalDoc ?? 0);

  return (
    <Card className="gap-4 p-5">
      <header>
        <h3 className="type-section-title">{title}</h3>
        <p className="type-secondary mt-1">{description}</p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{t("pagination.pageSize")}</span>
          <select
            value={limit}
            onChange={(event) => {
              const nextLimit = Number(event.currentTarget.value);
              if (pageSizeOptions.includes(nextLimit)) {
                setLimit(nextLimit);
                setPage(1);
              }
            }}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground"
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {formatNumber(option, locale)}
              </option>
            ))}
          </select>
        </label>
        {meta && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {t("pagination.showing", {
                start: formatNumber(firstItem, locale),
                end: formatNumber(lastItem, locale),
                total: formatNumber(meta.totalDoc, locale),
              })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1 || loadState === "loading"}
              onClick={() => setPage((current) => current - 1)}
            >
              {t("pagination.previous")}
            </Button>
            <span className="text-sm text-muted-foreground">
              {t("pagination.page", {
                page: formatNumber(page, locale),
                total: formatNumber(Math.max(1, meta.totalPages), locale),
              })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages || loadState === "loading"}
              onClick={() => setPage((current) => current + 1)}
            >
              {t("pagination.next")}
            </Button>
          </div>
        )}
      </div>

      {loadState === "loading" ? (
        <p role="status" className="py-5 text-sm text-muted-foreground">
          {t("states.loading")}
        </p>
      ) : loadState === "error" ? (
        <div className="flex flex-wrap items-center gap-3">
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
      ) : result?.data.length ? (
        renderTable(result.data)
      ) : (
        <p className="py-5 text-sm text-muted-foreground">{emptyMessage}</p>
      )}
    </Card>
  );
}

export function SalesStatisticsPanel() {
  const t = useTranslations("salesStatistics");
  const commonT = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const { from, setFrom, to, setTo } = useStatisticsDateRange();
  const [groupBy, setGroupBy] = useState<SalesStatisticsGroupBy>("day");
  const [rankBy, setRankBy] = useState<SalesStatisticsRankBy>("quantity");
  const [summary, setSummary] = useState<SalesStatisticsSummary | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const filters = { from, to };
  const validRange = Boolean(from && to && from <= to);

  useEffect(() => {
    if (!validRange) return;
    let active = true;

    async function loadSummary() {
      if (authLoading) return;
      if (!token) {
        setLoadState("error");
        setError(t("states.unauthorized"));
        return;
      }

      setLoadState("loading");
      setError("");
      try {
        const response = await getSalesStatisticsSummary(token, { from, to });
        if (!active) return;
        setSummary(response);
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

    void loadSummary();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    from,
    retryCount,
    router,
    t,
    token,
    to,
    validRange,
  ]);

  return (
    <section className="space-y-5">
      <header>
        <h2 className="type-section-title">{t("scopes.overview.title")}</h2>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>

      <StatisticsDateFilters
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
      />

      {from && to && from > to && (
        <p role="alert" className="text-sm text-destructive">
          {t("states.invalidRange")}
        </p>
      )}

      {!validRange ? null : loadState === "loading" ? (
        <Card className="min-h-32 items-center justify-center">
          <p role="status" className="text-sm text-muted-foreground">
            {t("states.loading")}
          </p>
        </Card>
      ) : loadState === "error" ? (
        <div className="flex flex-wrap items-center gap-3">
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
      ) : summary ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="gap-2 p-5">
              <p className="text-sm text-muted-foreground">
                {t("summary.totalRevenue")}
              </p>
              <p className="text-2xl font-semibold">
                {formatCurrency(summary.totalRevenue, locale)}
              </p>
            </Card>
            <Card className="gap-2 p-5">
              <p className="text-sm text-muted-foreground">
                {t("summary.totalOrders")}
              </p>
              <p className="text-2xl font-semibold">
                {formatNumber(summary.totalOrders, locale)}
              </p>
            </Card>
            <Card className="gap-2 p-5">
              <p className="text-sm text-muted-foreground">
                {t("summary.averageOrderValue")}
              </p>
              <p className="text-2xl font-semibold">
                {formatCurrency(summary.averageOrderValue, locale)}
              </p>
            </Card>
          </div>
          {summary.missingCostLineCount > 0 && (
            <p
              role="status"
              className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
            >
              {t("legacyCostsWarning", {
                count: summary.missingCostLineCount,
              })}
            </p>
          )}
        </>
      ) : null}

      {validRange && (
        <>
          <div className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">
              {t("filters.groupBy")}
              <select
                value={groupBy}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (isGroupBy(value)) setGroupBy(value);
                }}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
              >
                {groupOptions.map((option) => (
                  <option key={option} value={option}>
                    {t(`groupings.${option}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-medium">
              {t("filters.rankBy")}
              <select
                value={rankBy}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (isRankBy(value)) setRankBy(value);
                }}
                className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
              >
                {rankOptions.map((option) => (
                  <option key={option} value={option}>
                    {t(`rankingMetrics.${option}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <PaginatedStatisticsList<SalesTimeBucket>
              key={`sales-over-time:${from}:${to}:${groupBy}`}
              title={t("salesOverTime.title")}
              description={t("salesOverTime.description")}
              domain="overview"
              list="sales-over-time"
              filters={filters}
              groupBy={groupBy}
              emptyMessage={t("states.noData")}
              renderTable={(data) => (
                <StatisticsTable>
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="px-3 py-2 font-medium">
                        {t("salesOverTime.period")}
                      </th>
                      <th className="px-3 py-2 font-medium">
                        {t("summary.totalRevenue")}
                      </th>
                      <th className="px-3 py-2 font-medium">
                        {t("summary.totalOrders")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((bucket) => (
                      <tr
                        key={bucket.bucket}
                        className="border-b border-border last:border-0"
                      >
                        <td className="px-3 py-2">
                          {formatDate(bucket.bucket, locale, {
                            dateStyle: "medium",
                          })}
                        </td>
                        <td className="px-3 py-2">
                          {formatCurrency(bucket.revenue, locale)}
                        </td>
                        <td className="px-3 py-2">
                          {formatNumber(bucket.orderCount, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </StatisticsTable>
              )}
            />
            <PaginatedStatisticsList<SalesProductStatistic>
              key={`best-sellers:${from}:${to}:${rankBy}`}
              title={t("products.bestSellers")}
              description={t("products.rankingDescription", {
                metric: t(`rankingMetrics.${rankBy}`),
              })}
              domain="overview"
              list="best-sellers"
              filters={filters}
              rankBy={rankBy}
              emptyMessage={t("states.noData")}
              renderTable={(data) => (
                <StatisticsTable>
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="px-3 py-2 font-medium">
                        {t("products.product")}
                      </th>
                      <th className="px-3 py-2 font-medium">
                        {t("products.quantity")}
                      </th>
                      <th className="px-3 py-2 font-medium">
                        {t("products.revenue")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((product) => (
                      <tr
                        key={product.productId}
                        className="border-b border-border last:border-0"
                      >
                        <td className="px-3 py-2 font-medium">
                          {product.productName}
                          <span className="block text-xs font-normal text-muted-foreground">{commonT("productNumber")}: {product.productNumber ?? "—"}</span>
                        </td>
                        <td className="px-3 py-2">
                          {formatNumber(product.quantitySold, locale)}
                        </td>
                        <td className="px-3 py-2">
                          {formatCurrency(product.revenue, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </StatisticsTable>
              )}
            />
          </div>

          <PaginatedStatisticsList<SalesProductStatistic>
            key={`profit-per-product:${from}:${to}`}
            title={t("profitPerProduct.title")}
            description={t("profitPerProduct.description")}
            domain="overview"
            list="profit-per-product"
            filters={filters}
            emptyMessage={t("states.noData")}
            renderTable={(data) => (
              <StatisticsTable>
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="px-3 py-2 font-medium">
                      {t("products.product")}
                    </th>
                    <th className="px-3 py-2 font-medium">
                      {t("products.quantity")}
                    </th>
                    <th className="px-3 py-2 font-medium">
                      {t("products.profit")}
                    </th>
                    <th className="px-3 py-2 font-medium">
                      {t("products.missingCosts")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((product) => (
                    <tr
                      key={product.productId}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-3 py-2 font-medium">
                        {product.productName}
                        <span className="block text-xs font-normal text-muted-foreground">{commonT("productNumber")}: {product.productNumber ?? "—"}</span>
                      </td>
                      <td className="px-3 py-2">
                        {formatNumber(product.quantitySold, locale)}
                      </td>
                      <td className="px-3 py-2">
                        {formatCurrency(product.profit, locale)}
                      </td>
                      <td className="px-3 py-2">
                        {formatNumber(product.missingCostLineCount, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </StatisticsTable>
            )}
          />
        </>
      )}
    </section>
  );
}

export function SalesEntityStatisticsPanel({ scope }: { scope: EntityScope }) {
  const t = useTranslations("salesStatistics");
  const locale = useLocale() as Locale;
  const { from, setFrom, to, setTo } = useStatisticsDateRange();
  const filters = { from, to };
  const list =
    scope === "employees" ? "sales-by-employee" : "sales-by-branch";
  const rowsMessage =
    scope === "employees"
      ? t("states.noEmployees")
      : t("states.noBranches");

  return (
    <section className="space-y-5">
      <header>
        <h2 className="type-section-title">{t(`scopes.${scope}.title`)}</h2>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>
      <StatisticsDateFilters
        from={from}
        to={to}
        onFromChange={setFrom}
        onToChange={setTo}
      />
      {from && to && from > to ? (
        <p role="alert" className="text-sm text-destructive">
          {t("states.invalidRange")}
        </p>
      ) : from && to ? (
        <PaginatedStatisticsList<SalesEntityComparison>
          key={`${scope}:${from}:${to}`}
          title={t(`scopes.${scope}.comparisonTitle`)}
          description={t("comparisonDescription")}
          domain={scope}
          list={list}
          filters={filters}
          emptyMessage={rowsMessage}
          renderTable={(data) => (
            <StatisticsTable>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="px-3 py-2 font-medium">
                    {t("comparison.entity")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("summary.totalRevenue")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("summary.totalOrders")}
                  </th>
                  <th className="px-3 py-2 font-medium">
                    {t("summary.averageOrderValue")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.map((entity) => (
                  <tr
                    key={entity.entityId}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-3 py-2 font-medium">
                      {entity.entityName}
                    </td>
                    <td className="px-3 py-2">
                      {formatCurrency(entity.totalRevenue, locale)}
                    </td>
                    <td className="px-3 py-2">
                      {formatNumber(entity.totalOrders, locale)}
                    </td>
                    <td className="px-3 py-2">
                      {formatCurrency(entity.averageOrderValue, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </StatisticsTable>
          )}
        />
      ) : null}
    </section>
  );
}
