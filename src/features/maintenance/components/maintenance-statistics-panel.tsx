"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listAllEmployeesFromApi } from "@/features/employees/services/employees-api-service";
import type { EmployeeItem } from "@/features/employees/types/employee";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency, formatNumber } from "@/lib/format";
import { getMaintenanceStatistics } from "../services/maintenance-statistics-service";
import type {
  MaintenanceStatisticsEntity,
  MaintenanceStatisticsPage,
  MaintenanceStatisticsResponse,
  MaintenanceStatisticsStatus,
} from "../types/maintenance-statistics";

type LoadState = "loading" | "ready" | "error";
const pageSizeOptions = [5, 10, 20, 50];

function StatisticsPagination({
  result,
  onPageChange,
  onLimitChange,
}: {
  result: MaintenanceStatisticsPage;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}) {
  const t = useTranslations("maintenanceStatistics");
  const locale = useLocale() as Locale;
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

function BreakdownTable({
  items,
  emptyMessage,
  statusLabel,
  locale,
}: {
  items: MaintenanceStatisticsEntity[];
  emptyMessage: string;
  statusLabel: (status: string) => string;
  locale: Locale;
}) {
  const t = useTranslations("maintenanceStatistics");

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[58rem] text-start text-sm">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("table.entityType")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("table.entityName")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("table.orders")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("table.statuses")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("table.spareCost")}
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              {t("table.workerCost")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.length > 0 ? (
            items.map((item) => (
              <tr key={`${item.entityType}-${item.entityId}`}>
                <td className="px-4 py-3">
                  {item.entityType === "branch"
                    ? t("table.branch")
                    : t("table.worker")}
                </td>
                <th scope="row" className="px-4 py-3 font-medium">
                  {item.entityName}
                </th>
                <td className="px-4 py-3">
                  {formatNumber(item.totalOrders, locale)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {item.statusBreakdown.map(({ status, count }) => (
                      <StatusBadge key={status} status={status}>
                        {statusLabel(status)}: {formatNumber(count, locale)}
                      </StatusBadge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {formatCurrency(item.spareCostTotal, locale)}
                </td>
                <td className="px-4 py-3">
                  {formatCurrency(item.workerCostTotal, locale)}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={6}
                className="px-4 py-10 text-center text-muted-foreground"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function MaintenanceStatisticsPanel() {
  const t = useTranslations("maintenanceStatistics");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [branchId, setBranchId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [status, setStatus] = useState<MaintenanceStatisticsStatus | "">("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [result, setResult] = useState<MaintenanceStatisticsResponse | null>(
    null,
  );
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [workers, setWorkers] = useState<EmployeeItem[]>([]);
  const [optionsState, setOptionsState] = useState<LoadState>("loading");
  const [optionsError, setOptionsError] = useState("");
  const [optionsRetry, setOptionsRetry] = useState(0);
  const invalidDateRange = Boolean(from && to && from > to);

  useEffect(() => {
    if (authLoading || !token) return;

    const authToken = token;
    let active = true;
    async function loadOptions() {
      setOptionsState("loading");
      setOptionsError("");

      try {
        const [branchOptions, workerOptions] = await Promise.all([
          listBranchesFromApi(authToken),
          listAllEmployeesFromApi(authToken, {
            role: "maintenance-worker",
          }),
        ]);
        if (!active) return;
        setBranches(branchOptions);
        setWorkers(workerOptions);
        setOptionsState("ready");
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setOptionsError(t("states.optionsError"));
        setOptionsState("error");
      }
    }

    void loadOptions();
    return () => {
      active = false;
    };
  }, [authLoading, optionsRetry, router, t, token]);

  useEffect(() => {
    if (invalidDateRange) return;

    if (authLoading || !token) return;

    const authToken = token;
    let active = true;
    async function loadStatistics() {
      setLoadState("loading");
      setError("");

      try {
        const response = await getMaintenanceStatistics(authToken, {
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
          ...(branchId ? { branchId } : {}),
          ...(workerId ? { workerId } : {}),
          ...(status ? { status } : {}),
          page,
          limit,
        });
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

    void loadStatistics();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    branchId,
    from,
    invalidDateRange,
    limit,
    page,
    retryCount,
    router,
    status,
    t,
    token,
    to,
    workerId,
  ]);

  const statusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: t("status.pending"),
      in_progress: t("status.inProgress"),
      completed: t("status.completed"),
      delivered: t("status.delivered"),
      cancelled: t("status.cancelled"),
    };
    return labels[status] ?? status;
  };

  function changeFrom(value: string) {
    setFrom(value);
    setResult(null);
    setLoadState("loading");
    setPage(1);
  }

  function changeTo(value: string) {
    setTo(value);
    setResult(null);
    setLoadState("loading");
    setPage(1);
  }

  function changeBranch(value: string) {
    setBranchId(value);
    setResult(null);
    setLoadState("loading");
    setPage(1);
  }

  function changeWorker(value: string) {
    setWorkerId(value);
    setResult(null);
    setLoadState("loading");
    setPage(1);
  }

  function changeStatus(value: string) {
    if (
      value !== "" &&
      value !== "pending" &&
      value !== "delivered" &&
      value !== "completed" &&
      value !== "cancelled"
    ) {
      return;
    }

    setStatus(value);
    setResult(null);
    setLoadState("loading");
    setPage(1);
  }

  function clearFilters() {
    setFrom("");
    setTo("");
    setBranchId("");
    setWorkerId("");
    setStatus("");
    setResult(null);
    setLoadState("loading");
    setPage(1);
  }

  const hasActiveFilters = Boolean(from || to || branchId || workerId || status);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
        <p className="text-xs text-muted-foreground">{t("dateBasis")}</p>
      </header>

      <div className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2 xl:grid-cols-5">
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
          {t("filters.branch")}
          <select
            aria-label={t("filters.branch")}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={branchId}
            disabled={optionsState !== "ready"}
            onChange={(event) => changeBranch(event.currentTarget.value)}
          >
            <option value="">{t("filters.allBranches")}</option>
            {branches.map((branch) => (
              <option key={branch._id} value={branch._id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("filters.worker")}
          <select
            aria-label={t("filters.worker")}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={workerId}
            disabled={optionsState !== "ready"}
            onChange={(event) => changeWorker(event.currentTarget.value)}
          >
            <option value="">{t("filters.allWorkers")}</option>
            {workers.map((worker) => (
              <option key={worker._id} value={worker._id}>
                {worker.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("filters.status")}
          <select
            aria-label={t("filters.status")}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={status}
            onChange={(event) => changeStatus(event.currentTarget.value)}
          >
            <option value="">{t("filters.allStatuses")}</option>
            <option value="pending">{t("status.pending")}</option>
            <option value="delivered">{t("status.delivered")}</option>
            <option value="completed">{t("status.completed")}</option>
            <option value="cancelled">{t("status.cancelled")}</option>
          </select>
        </label>
        {hasActiveFilters ? (
          <div className="flex items-end justify-end sm:col-span-2 xl:col-span-5">
            <Button type="button" variant="ghost" onClick={clearFilters}>
              {t("actions.clearFilters")}
            </Button>
          </div>
        ) : null}
      </div>

      {invalidDateRange ? (
        <p role="alert" className="text-sm text-destructive">
          {t("states.invalidRange")}
        </p>
      ) : null}

      {optionsState === "error" ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">
            {optionsError}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOptionsRetry((count) => count + 1)}
          >
            {t("actions.retry")}
          </Button>
        </div>
      ) : null}

      <div className="space-y-8">
        {invalidDateRange ? null : authLoading ? (
          <p role="status" className="py-8 text-center text-muted-foreground">
            {t("states.loading")}
          </p>
        ) : !token || loadState === "error" ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p role="alert" className="text-sm text-destructive">
              {!token ? t("states.unauthorized") : error}
            </p>
            {token ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                {t("actions.retry")}
              </Button>
            ) : null}
          </div>
        ) : loadState === "loading" ? (
          <p role="status" className="py-8 text-center text-muted-foreground">
            {t("states.loading")}
          </p>
        ) : result ? (
          <div className="space-y-8">
            <section aria-labelledby="maintenance-statistics-overview">
              <h3
                id="maintenance-statistics-overview"
                className="mb-4 text-lg font-semibold"
              >
                {t("overview.title")}
              </h3>
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardTitle>{t("overview.totalOrders")}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-3xl font-semibold">
                    {formatNumber(result.overview.totalOrders, locale)}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>{t("overview.spareCost")}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-3xl font-semibold">
                    {formatCurrency(result.overview.spareCostTotal, locale)}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>{t("overview.workerCost")}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-3xl font-semibold">
                    {formatCurrency(result.overview.workerCostTotal, locale)}
                  </CardContent>
                </Card>
              </div>
            </section>

            <section
              aria-labelledby="maintenance-statistics-breakdown"
              className="space-y-4"
            >
              <h3
                id="maintenance-statistics-breakdown"
                className="text-lg font-semibold"
              >
                {t("tables.breakdownTitle")}
              </h3>
              <BreakdownTable
                items={result.breakdown.data}
                emptyMessage={t("states.empty")}
                statusLabel={statusLabel}
                locale={locale}
              />
              <StatisticsPagination
                result={result.breakdown}
                onPageChange={setPage}
                onLimitChange={(limit) => {
                  setLimit(limit);
                  setPage(1);
                }}
              />
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
