"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { listMyEmployeeSessionHistory } from "../services/employees-api-service";
import type {
  EmployeeSessionBranchReference,
  EmployeeSessionHistoryRecord,
} from "../types/employee-session";

const pageSize = 25;

type BranchOption = {
  id: string;
  name: string;
};

function toDateBoundary(date: string, endOfDay: boolean): string {
  const time = endOfDay ? "T23:59:59.999" : "T00:00:00.000";
  return new Date(`${date}${time}`).toISOString();
}

function getBranchOption(
  branch: EmployeeSessionBranchReference | null | undefined,
): BranchOption | null {
  if (!branch || typeof branch === "string" || !branch._id || !branch.name) {
    return null;
  }
  return { id: branch._id, name: branch.name };
}

function getBranchName(
  branch: EmployeeSessionBranchReference | null | undefined,
): string {
  if (!branch) return "—";
  return typeof branch === "string" ? branch : branch.name || branch._id || "—";
}

function formatTime(value: string | null | undefined, locale: Locale): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? formatDate(date, locale, { hour: "2-digit", minute: "2-digit" })
    : "—";
}

function formatSessionDate(value: string, locale: Locale): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? formatDate(date, locale, { dateStyle: "medium" })
    : "—";
}

export function EmployeeSessionHistoryPanel() {
  const t = useTranslations("employees.employeeDashboard.history");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, user, isLoading: isAuthLoading } = useAuth();
  const [history, setHistory] = useState<EmployeeSessionHistoryRecord[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [branchId, setBranchId] = useState("");
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const missingAuthentication =
    !isAuthLoading && (!token || !user?.id);
  const requestKey = JSON.stringify([
    user?.id ?? "",
    page,
    dateFrom,
    dateTo,
    branchId,
    reloadKey,
  ]);
  const [completedRequest, setCompletedRequest] = useState({
    key: "",
    error: "",
  });
  const isLoading =
    !hasInvalidDateRange &&
    (isAuthLoading ||
      (!missingAuthentication && completedRequest.key !== requestKey));
  const requestError =
    completedRequest.key === requestKey ? completedRequest.error : "";
  const visibleError = hasInvalidDateRange
    ? t("invalidDateRange")
    : missingAuthentication
      ? t("loadError")
      : requestError;
  const canRetry =
    !hasInvalidDateRange && !isAuthLoading && !missingAuthentication;

  useEffect(() => {
    if (hasInvalidDateRange || isAuthLoading || !token || !user?.id) return;

    let active = true;
    void listMyEmployeeSessionHistory(token, {
      employeeId: user.id,
      page,
      limit: pageSize,
      ...(dateFrom ? { fromDate: toDateBoundary(dateFrom, false) } : {}),
      ...(dateTo ? { toDate: toDateBoundary(dateTo, true) } : {}),
      ...(branchId ? { branchId } : {}),
    })
      .then((response) => {
        if (!active) return;
        setHistory(response.data);
        setTotalItems(response.meta.totalDoc);
        setTotalPages(response.meta.totalPages);
        setBranches((current) => {
          const options = new Map(current.map((branch) => [branch.id, branch]));
          response.data.forEach((record) => {
            const option = getBranchOption(record.branchId);
            if (option) options.set(option.id, option);
          });
          return [...options.values()].sort((left, right) =>
            left.name.localeCompare(right.name),
          );
        });
        setCompletedRequest({ key: requestKey, error: "" });
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          setCompletedRequest({ key: requestKey, error: t("loadError") });
          router.replace("/access-denied");
          return;
        }
        setCompletedRequest({
          key: requestKey,
          error: caught instanceof Error ? caught.message : t("loadError"),
        });
      });

    return () => {
      active = false;
    };
  }, [
    branchId,
    dateFrom,
    dateTo,
    hasInvalidDateRange,
    isAuthLoading,
    page,
    reloadKey,
    requestKey,
    router,
    t,
    token,
    user?.id,
  ]);

  function clearFilters() {
    setDateFrom("");
    setDateTo("");
    setBranchId("");
    setPage(1);
  }

  const firstItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <CardContent className="grid gap-4 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="grid gap-2 text-sm font-medium" htmlFor="history-date-from">
          {t("dateFrom")}
          <Input
            id="history-date-from"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) => {
              setDateFrom(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium" htmlFor="history-date-to">
          {t("dateTo")}
          <Input
            id="history-date-to"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) => {
              setDateTo(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium" htmlFor="history-branch">
          {t("branch")}
          <select
            id="history-branch"
            value={branchId}
            onChange={(event) => {
              setBranchId(event.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
          >
            <option value="">{t("allBranches")}</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={!dateFrom && !dateTo && !branchId}
            onClick={clearFilters}
          >
            {t("clearFilters")}
          </Button>
        </div>
      </CardContent>

      {visibleError ? (
        <div role="alert" className="grid gap-3 p-8 text-center">
          <p className="text-sm text-destructive">{visibleError}</p>
          {canRetry && (
            <Button
              type="button"
              variant="outline"
              className="mx-auto"
              onClick={() => setReloadKey((current) => current + 1)}
            >
              {t("retry")}
            </Button>
          )}
        </div>
      ) : isLoading ? (
        <p role="status" className="p-8 text-center text-sm text-muted-foreground">
          {t("loading")}
        </p>
      ) : history.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-start text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.date")}
                </th>
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.branch")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.start")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.end")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((record) => (
                <tr
                  key={record._id}
                  className="transition-colors hover:bg-muted/30"
                >
                  <td className="px-5 py-4 tabular-nums">
                    {formatSessionDate(record.start, locale)}
                  </td>
                  <td className="px-5 py-4">{getBranchName(record.branchId)}</td>
                  <td
                    data-column-align="center"
                    className="px-5 py-4 tabular-nums"
                  >
                    {formatTime(record.start, locale)}
                  </td>
                  <td
                    data-column-align="center"
                    className="px-5 py-4 tabular-nums"
                  >
                    {formatTime(record.end, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      )}

      {!visibleError && totalItems > 0 && (
        <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {t("range", { from: firstItem, to: lastItem, total: totalItems })}
          </p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">
              {t("pagination", {
                page,
                total: Math.max(1, totalPages),
              })}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((current) => current - 1)}
              >
                {t("previous")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((current) => current + 1)}
              >
                {t("next")}
              </Button>
            </div>
          </div>
        </footer>
      )}
    </Card>
  );
}
