"use client";

import { RotateCcw, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryBadge, StatusBadge } from "@/components/ui/list-value-badge";
import { Input } from "@/components/ui/input";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { getReceiptPaymentTranslationKey, getReceiptStatusTranslationKey } from "@/features/dashboard/utils/receipt-labels";
import type {
  ReceiptPaymentMethod,
  ReceiptSaleStatus,
} from "@/features/dashboard/types/cashier-dashboard";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import {
  getReceiptRelationshipId,
  getReceiptRelationshipName,
} from "@/features/sales/services/receipt-adapter";
import { listReceiptDocuments } from "@/features/sales/services/sales-api-service";
import type { ReceiptApiDocument, ReceiptDocumentPage } from "@/features/sales/services/sales-api-service";
import { SalesReceiptRefundSheet } from "@/features/sales/components/sales-receipt-refund-sheet";

const pageLimit = 20;

function getPaymentMethodLabel(
  method: string | undefined,
  t: ReturnType<typeof useTranslations<"cashierDashboard">>,
  unavailable: string,
) {
  if (!method) return unavailable;
  const normalized = method.toLocaleLowerCase();
  const key = getReceiptPaymentTranslationKey(
    normalized as ReceiptPaymentMethod,
  );
  return key ? t(key) : method;
}

function getStatusLabel(
  status: string | undefined,
  t: ReturnType<typeof useTranslations<"cashierDashboard">>,
  unavailable: string,
) {
  if (!status) return unavailable;
  const key = getReceiptStatusTranslationKey(
    status.toLocaleLowerCase() as ReceiptSaleStatus,
  );
  return key ? t(key) : status;
}

export function EmployeeSalesRecordsPanel() {
  const t = useTranslations("employees.employeeDashboard.records");
  const cashierT = useTranslations("cashierDashboard");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, user, isLoading: authLoading } = useAuth();
  const [records, setRecords] = useState<ReceiptDocumentPage | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchOptionsState, setBranchOptionsState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [branchOptionsError, setBranchOptionsError] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [branchId, setBranchId] = useState("");
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [refundingReceipt, setRefundingReceipt] = useState<ReceiptApiDocument | null>(null);
  const hasInvalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const missingAuthentication =
    !authLoading && (!token || !user?.id);
  const requestKey = JSON.stringify([
    user?.id ?? "",
    page,
    dateFrom,
    dateTo,
    receiptNumber,
    branchId,
    retryCount,
  ]);
  const [completedRequest, setCompletedRequest] = useState({
    key: "",
    error: "",
  });
  const isLoading =
    !hasInvalidRange &&
    (authLoading ||
      (!missingAuthentication && completedRequest.key !== requestKey));
  const requestError =
    completedRequest.key === requestKey ? completedRequest.error : "";
  const hasActiveFilters = Boolean(
    dateFrom || dateTo || receiptNumber.trim() || branchId,
  );

  useEffect(() => {
    if (authLoading || !token) return;

    let active = true;
    void listBranchesFromApi(token)
      .then((response) => {
        if (!active) return;
        setBranches(response);
        setBranchOptionsState("ready");
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
          return;
        }
        setBranchOptionsError(
          caught instanceof Error ? caught.message : t("states.branchesError"),
        );
        setBranchOptionsState("error");
      });

    return () => {
      active = false;
    };
  }, [authLoading, retryCount, router, t, token]);

  useEffect(() => {
    if (authLoading || hasInvalidRange || !token || !user?.id) return;

    let active = true;
    const timer = window.setTimeout(
      () => {
        void listReceiptDocuments(token, {
          page,
          limit: pageLimit,
          employeeId: user.id,
          ...(branchId ? { branchId } : {}),
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
          ...(receiptNumber.trim()
            ? { receiptNumber: receiptNumber.trim() }
            : {}),
        })
          .then((response) => {
            if (!active) return;
            setRecords(response);
            setCompletedRequest({ key: requestKey, error: "" });
          })
          .catch((caught: unknown) => {
            if (!active) return;
            if (caught instanceof ApiClientError && caught.status === 401) {
              setCompletedRequest({ key: requestKey, error: t("states.unauthorized") });
              router.replace("/access-denied");
              return;
            }
            setCompletedRequest({
              key: requestKey,
              error:
                caught instanceof Error
                  ? caught.message
                  : t("states.loadError"),
            });
          });
      },
      receiptNumber.trim() ? 300 : 0,
    );

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    authLoading,
    branchId,
    dateFrom,
    dateTo,
    hasInvalidRange,
    page,
    receiptNumber,
    retryCount,
    requestKey,
    router,
    t,
    token,
    user?.id,
  ]);

  function clearFilters() {
    setDateFrom("");
    setDateTo("");
    setReceiptNumber("");
    setBranchId("");
    setPage(1);
  }

  function getBranchName(receipt: ReceiptApiDocument) {
    const receiptBranchId = getReceiptRelationshipId(receipt.branchId);
    return (
      getReceiptRelationshipName(receipt.branchId) ??
      branches.find((branch) => branch._id === receiptBranchId)?.name ??
      t("table.unavailable")
    );
  }

  const firstItem =
    !records || records.meta.totalDoc === 0
      ? 0
      : (records.meta.currentPage - 1) * records.meta.limit + 1;
  const lastItem = records
    ? Math.min(
        records.meta.currentPage * records.meta.limit,
        records.meta.totalDoc,
      )
    : 0;

  return (
    <div className="space-y-4">
      <header>
        <h2 className="type-section-title">{t("title")}</h2>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>

      <Card className="gap-0 overflow-hidden p-0">
        <CardContent className="grid gap-4 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-2 text-sm font-medium">
            {t("filters.dateFrom")}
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
          <label className="grid gap-2 text-sm font-medium">
            {t("filters.dateTo")}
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
          <label className="grid gap-2 text-sm font-medium">
            {t("filters.receiptNumber")}
            <span className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={receiptNumber}
                placeholder={t("filters.receiptNumberPlaceholder")}
                className="ps-9"
                onChange={(event) => {
                  setReceiptNumber(event.currentTarget.value);
                  setPage(1);
                }}
              />
            </span>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            {t("filters.branch")}
            <select
              aria-label={t("filters.branch")}
              value={branchId}
              disabled={branchOptionsState !== "ready"}
              onChange={(event) => {
                setBranchId(event.currentTarget.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20"
            >
              <option value="">{t("filters.allBranches")}</option>
              {branches.map((branch) => (
                <option key={branch._id} value={branch._id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
          {hasActiveFilters ? (
            <div className="flex items-end justify-end sm:col-span-2 lg:col-span-4">
              <Button type="button" variant="ghost" onClick={clearFilters}>
                {t("filters.clear")}
              </Button>
            </div>
          ) : null}
        </CardContent>

        {branchOptionsState === "error" ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-center gap-3 p-4"
          >
            <p className="text-sm text-destructive">{branchOptionsError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRetryCount((current) => current + 1)}
            >
              {t("states.retry")}
            </Button>
          </div>
        ) : null}

        {hasInvalidRange ? (
          <p role="alert" className="p-8 text-center text-sm text-destructive">
            {t("states.invalidRange")}
          </p>
        ) : missingAuthentication ? (
          <p role="alert" className="p-8 text-center text-sm text-destructive">
            {t("states.unauthorized")}
          </p>
        ) : isLoading ? (
          <p role="status" className="p-8 text-center text-sm text-muted-foreground">
            {t("states.loading")}
          </p>
        ) : requestError ? (
          <div role="alert" className="grid gap-3 p-8 text-center">
            <p className="text-sm text-destructive">{requestError}</p>
            {token ? (
              <Button
                type="button"
                variant="outline"
                className="mx-auto"
                onClick={() => setRetryCount((current) => current + 1)}
              >
                {t("states.retry")}
              </Button>
            ) : null}
          </div>
        ) : records && records.data.length > 0 ? (
          <>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[900px] text-start text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.receiptNumber")}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.date")}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.branch")}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.amount")}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.paymentMethod")}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.status")}
                    </th>
                    {user?.role === "cashier" && <th scope="col" className="px-5 py-3.5 text-end font-medium">{cashierT("receipts.actions")}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {records.data.map((record) => {
                    const grossAmount = record.price_after_sale ?? record.receiptPrice;
                    const amount = grossAmount === undefined
                      ? undefined
                      : Math.max(0, grossAmount - (record.refundedAmount ?? 0));
                    const status = record.status ?? "";
                    return (
                      <tr key={record._id} className="transition-colors hover:bg-muted/30">
                        <th scope="row" dir="ltr" className="px-5 py-4 text-start font-medium">
                          {record.receiptNumber}
                        </th>
                        <td className="px-5 py-4">
                          {record.timestamp
                            ? formatDate(record.timestamp, locale, {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })
                            : t("table.unavailable")}
                        </td>
                        <td className="px-5 py-4">{getBranchName(record)}</td>
                        <td className="px-5 py-4 font-medium">
                          {typeof amount === "number"
                            ? formatCurrency(amount, locale)
                            : t("table.unavailable")}
                        </td>
                        <td className="px-5 py-4">
                          <CategoryBadge>
                            {getPaymentMethodLabel(
                              record.payment_method,
                              cashierT,
                              t("table.unavailable"),
                            )}
                          </CategoryBadge>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={status || "unknown"}>
                            {getStatusLabel(
                              status,
                              cashierT,
                              t("table.unavailable"),
                            )}
                          </StatusBadge>
                        </td>
                        {user?.role === "cashier" && <td className="px-3 py-3 text-end">{(status === "paid" || status === "refunded") && <Button type="button" variant="ghost" size="icon" aria-label={cashierT("receipts.refundActionNamed", { reference: record.receiptNumber })} title={cashierT("receipts.refundAction")} onClick={() => setRefundingReceipt(record)}><RotateCcw aria-hidden="true" /></Button>}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
            <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {t("pagination.range", {
                  from: formatNumber(firstItem, locale),
                  to: formatNumber(lastItem, locale),
                  total: formatNumber(records.meta.totalDoc, locale),
                })}
              </p>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  {t("pagination.page", {
                    page: records.meta.currentPage,
                    total: Math.max(records.meta.totalPages, 1),
                  })}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={records.meta.currentPage <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    {t("pagination.previous")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      records.meta.totalPages === 0 ||
                      records.meta.currentPage >= records.meta.totalPages
                    }
                    onClick={() => setPage((current) => current + 1)}
                  >
                    {t("pagination.next")}
                  </Button>
                </div>
              </div>
            </footer>
          </>
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {t("states.empty")}
          </p>
        )}
      </Card>
      <SalesReceiptRefundSheet
        receipt={refundingReceipt}
        locale={locale}
        onOpenChange={(open) => { if (!open) setRefundingReceipt(null); }}
        onRefundComplete={() => setRetryCount((current) => current + 1)}
      />
    </div>
  );
}
