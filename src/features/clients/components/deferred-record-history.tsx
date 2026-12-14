"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import type {
  DeferredSaleAccountReference,
  DeferredSaleClientReference,
  DeferredSaleReceiptReference,
  DeferredPaymentHistoryRecord,
} from "@/features/clients/types/client";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/format";
import { listDeferredPaymentHistoryFromApi } from "../services/clients-api-service";

type LoadState = "loading" | "ready" | "error";
const pageSize = 20;

function getReceipt(
  value: DeferredPaymentHistoryRecord["receiptId"],
): DeferredSaleReceiptReference | null {
  return value && typeof value === "object" ? value : null;
}

function getAccount(
  value: DeferredPaymentHistoryRecord["clientDeferredAccountId"],
): DeferredSaleAccountReference | null {
  return value && typeof value === "object" ? value : null;
}

function getClient(
  value: DeferredSaleAccountReference["clientId"],
): DeferredSaleClientReference | null {
  return value && typeof value === "object" ? value : null;
}

function getBranchName(
  value: DeferredSaleReceiptReference["branchId"],
): string | null {
  return value && typeof value === "object" ? (value.name ?? null) : null;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function DeferredRecordHistory() {
  const t = useTranslations("clientsDashboard");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token, isLoading: authLoading } = useAuth();
  const [records, setRecords] = useState<DeferredPaymentHistoryRecord[]>([]);
  const [clientPhoneNumber, setClientPhoneNumber] = useState("");
  const [debouncedClientPhoneNumber, setDebouncedClientPhoneNumber] =
    useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    currentPage: 1,
    totalDoc: 0,
    totalPages: 0,
  });
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const hasActiveFilters = Boolean(
    clientPhoneNumber.trim() || dateFrom || dateTo,
  );

  useEffect(() => {
    const timeout = setTimeout(
      () => setDebouncedClientPhoneNumber(clientPhoneNumber.trim()),
      300,
    );
    return () => clearTimeout(timeout);
  }, [clientPhoneNumber]);

  const handleUnauthorized = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiClientError) || error.status !== 401) {
        return false;
      }
      router.replace("/access-denied");
      return true;
    },
    [router],
  );

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    async function loadHistory() {
      if (!token) {
        setLoadState("error");
        setLoadError(t("states.unauthorized"));
        return;
      }

      setLoadState("loading");
      setLoadError("");
      try {
        const result = await listDeferredPaymentHistoryFromApi(token, {
          page,
          limit: pageSize,
          clientPhoneNumber: debouncedClientPhoneNumber,
          dateFrom,
          dateTo,
        });
        if (!active) return;
        setRecords(result.data);
        setMeta(result.meta);
        setLoadState("ready");
      } catch (error) {
        if (!active) return;
        const unauthorized = handleUnauthorized(error);
        setLoadError(
          unauthorized
            ? t("states.unauthorized")
            : getErrorMessage(error, t("deferred.history.loadError")),
        );
        setLoadState("error");
      }
    }

    void loadHistory();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    dateFrom,
    dateTo,
    debouncedClientPhoneNumber,
    handleUnauthorized,
    page,
    retryCount,
    t,
    token,
  ]);

  const totalPages = Math.max(1, meta.totalPages);
  const firstItem =
    meta.totalDoc === 0 ? 0 : (meta.currentPage - 1) * pageSize + 1;
  const lastItem = Math.min(meta.currentPage * pageSize, meta.totalDoc);

  function clearFilters() {
    setClientPhoneNumber("");
    setDebouncedClientPhoneNumber("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <CardHeader className="border-b border-border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>{t("deferred.history.title")}</CardTitle>
            <CardDescription>
              {t("deferred.history.description")}
            </CardDescription>
          </div>
          {loadState === "ready" && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              {t("deferred.history.count", { count: meta.totalDoc })}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5 p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,2fr)_minmax(10rem,1fr)_minmax(10rem,1fr)_auto]">
          <label className="space-y-2 text-sm font-medium">
            <span>{t("deferred.history.filters.phoneNumber")}</span>
            <Input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={32}
              value={clientPhoneNumber}
              onChange={(event) => {
                setClientPhoneNumber(event.currentTarget.value);
                setPage(1);
              }}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>{t("deferred.history.filters.dateFrom")}</span>
            <Input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.currentTarget.value);
                setPage(1);
              }}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>{t("deferred.history.filters.dateTo")}</span>
            <Input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.currentTarget.value);
                setPage(1);
              }}
            />
          </label>
          {hasActiveFilters && (
            <div className="flex items-end">
              <Button type="button" variant="ghost" onClick={clearFilters}>
                {t("deferred.history.filters.clear")}
              </Button>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-start text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                {[
                  t("deferred.history.table.date"),
                  t("deferred.history.table.receiptNumber"),
                  t("deferred.history.table.client"),
                  t("deferred.history.table.phoneNumber"),
                  t("deferred.history.table.branch"),
                  t("deferred.history.table.paid"),
                ].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="px-5 py-3.5 text-start font-medium"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loadState === "loading" ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <span
                      role="status"
                      className="text-sm text-muted-foreground"
                    >
                      {t("deferred.history.loading")}
                    </span>
                  </td>
                </tr>
              ) : loadState === "error" ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <p role="alert" className="text-sm text-destructive">
                      {loadError}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={() => setRetryCount((count) => count + 1)}
                    >
                      {t("actions.retry")}
                    </Button>
                  </td>
                </tr>
              ) : records.length > 0 ? (
                records.map((record) => {
                  const receipt = getReceipt(record.receiptId);
                  const client = getClient(
                    getAccount(record.clientDeferredAccountId)?.clientId,
                  );

                  return (
                    <tr key={record._id} className="hover:bg-muted/30">
                      <td dir="ltr" className="px-5 py-4">
                        {formatDate(record.createdAt, locale, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </td>
                      <th
                        scope="row"
                        dir="ltr"
                        className="px-5 py-4 text-start font-medium"
                      >
                        {receipt?.receiptNumber ?? "—"}
                      </th>
                      <td className="px-5 py-4">{client?.name || "—"}</td>
                      <td dir="ltr" className="px-5 py-4 tabular-nums">
                        {client?.phone_number || "—"}
                      </td>
                      <td className="px-5 py-4">
                        {getBranchName(receipt?.branchId) ?? "—"}
                      </td>
                      <td
                        dir="ltr"
                        className="px-5 py-4 font-medium tabular-nums"
                      >
                        {formatCurrency(record.paidAmount, locale)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-sm text-muted-foreground"
                  >
                    {t("deferred.history.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
      {loadState === "ready" && meta.totalDoc > 0 && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
          <p className="text-sm text-muted-foreground">
            {t("pagination.range", {
              start: firstItem,
              end: lastItem,
              total: meta.totalDoc,
            })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.currentPage <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              {t("pagination.previous")}
            </Button>
            <span className="text-sm text-muted-foreground">
              {t("pagination.page", {
                page: meta.currentPage,
                pages: totalPages,
              })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={meta.currentPage >= totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              {t("pagination.next")}
            </Button>
          </div>
        </footer>
      )}
    </Card>
  );
}
