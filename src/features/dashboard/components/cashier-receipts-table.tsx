"use client";

import { Ban, Check, Eye, Printer, ReceiptText, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { BranchSalesman } from "@/features/employees/types/employee";
import { CategoryBadge, StatusBadge } from "@/components/ui/list-value-badge";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type {
  CashierReceipt,
  CashierReceiptFilters,
} from "../types/cashier-dashboard";
import {
  getReceiptPaymentTranslationKey,
  getReceiptStatusTranslationKey,
} from "../utils/receipt-labels";

type CashierReceiptsTableProps = {
  receipts: CashierReceipt[];
  total: number;
  page: number;
  totalPages: number;
  loadState: "loading" | "ready" | "error";
  error: string;
  printingReceiptId: string | null;
  confirmingReceiptId: string | null;
  cancelingReceiptId: string | null;
  refundingReceiptId: string | null;
  filterValues: CashierReceiptFilters;
  employees: BranchSalesman[];
  employeeLoadState: "loading" | "ready" | "error";
  employeeLoadError: string;
  locale: Locale;
  onView: (receipt: CashierReceipt) => void;
  onPrint: (receipt: CashierReceipt) => void;
  onConfirm: (receipt: CashierReceipt) => void;
  onCancel: (receipt: CashierReceipt) => void;
  onRefund: (receipt: CashierReceipt) => void;
  onFiltersChange: (filters: CashierReceiptFilters) => void;
  onClearFilters: () => void;
  onRetryEmployees: () => void;
  onRetry: () => void;
  onPageChange: (page: number) => void;
};

export function CashierReceiptsTable({
  receipts,
  total,
  page,
  totalPages,
  loadState,
  error,
  printingReceiptId,
  confirmingReceiptId,
  cancelingReceiptId,
  refundingReceiptId,
  filterValues,
  employees,
  employeeLoadState,
  employeeLoadError,
  locale,
  onView,
  onPrint,
  onConfirm,
  onCancel,
  onRefund,
  onFiltersChange,
  onClearFilters,
  onRetryEmployees,
  onRetry,
  onPageChange,
}: CashierReceiptsTableProps) {
  const t = useTranslations("cashierDashboard");
  const unavailable = t("receipts.notAvailable");
  const hasFilters = Object.values(filterValues).some(
    (value) => value.trim().length > 0,
  );

  function updateFilter<K extends keyof CashierReceiptFilters>(
    key: K,
    value: CashierReceiptFilters[K],
  ) {
    onFiltersChange({ ...filterValues, [key]: value });
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <CardHeader className="gap-0 border-b border-border p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>{t("receipts.title")}</CardTitle>
            <CardDescription>{t("receipts.description")}</CardDescription>
          </div>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            {t("receipts.count", { count: total })}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="space-y-2">
            <label htmlFor="cashier-receipt-number-filter" className="text-sm font-medium">
              {t("receipts.filters.receiptNumber")}
            </label>
            <Input
              id="cashier-receipt-number-filter"
              type="search"
              value={filterValues.receiptNumber}
              placeholder={t("receipts.filters.receiptNumberPlaceholder")}
              onChange={(event) =>
                updateFilter("receiptNumber", event.currentTarget.value)
              }
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="cashier-receipt-date-from-filter" className="text-sm font-medium">
              {t("receipts.filters.dateFrom")}
            </label>
            <Input
              id="cashier-receipt-date-from-filter"
              type="date"
              max={filterValues.dateTo || undefined}
              value={filterValues.dateFrom}
              onChange={(event) => updateFilter("dateFrom", event.currentTarget.value)}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="cashier-receipt-date-to-filter" className="text-sm font-medium">
              {t("receipts.filters.dateTo")}
            </label>
            <Input
              id="cashier-receipt-date-to-filter"
              type="date"
              min={filterValues.dateFrom || undefined}
              value={filterValues.dateTo}
              onChange={(event) => updateFilter("dateTo", event.currentTarget.value)}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="cashier-receipt-status-filter" className="text-sm font-medium">
              {t("receipts.filters.status")}
            </label>
            <select
              id="cashier-receipt-status-filter"
              value={filterValues.status}
              onChange={(event) => updateFilter("status", event.currentTarget.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              <option value="">{t("receipts.filters.allStatuses")}</option>
              <option value="pending">{t("statuses.pending")}</option>
              <option value="paid">{t("statuses.paid")}</option>
              <option value="canceled">{t("statuses.canceled")}</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="cashier-receipt-payment-filter" className="text-sm font-medium">
              {t("receipts.filters.paymentMethod")}
            </label>
            <select
              id="cashier-receipt-payment-filter"
              value={filterValues.paymentMethod}
              onChange={(event) =>
                updateFilter("paymentMethod", event.currentTarget.value)
              }
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              <option value="">{t("receipts.filters.allPaymentMethods")}</option>
              <option value="CASH">{t("paymentMethods.cash")}</option>
              <option value="E-PAYMENT">{t("paymentMethods.ePayment")}</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="cashier-receipt-employee-filter" className="text-sm font-medium">
              {t("receipts.filters.employee")}
            </label>
            <select
              id="cashier-receipt-employee-filter"
              value={filterValues.employeeId}
              disabled={employeeLoadState !== "ready"}
              onChange={(event) =>
                updateFilter("employeeId", event.currentTarget.value)
              }
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              <option value="">{t("receipts.filters.allEmployees")}</option>
              {employees.map((employee) => (
                <option key={employee._id} value={employee._id}>
                  {employee.name}
                </option>
              ))}
            </select>
            {employeeLoadState === "loading" && (
              <p role="status" className="text-xs text-muted-foreground">
                {t("receipts.filters.employeesLoading")}
              </p>
            )}
            {employeeLoadState === "error" && (
              <div className="flex items-center justify-between gap-2">
                <p role="alert" className="text-xs text-destructive">
                  {employeeLoadError}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRetryEmployees}
                >
                  {t("actions.retry")}
                </Button>
              </div>
            )}
          </div>
          {hasFilters && (
            <div className="flex items-end sm:col-span-2 lg:col-span-3 xl:col-span-6">
              <Button
                type="button"
                variant="outline"
                onClick={onClearFilters}
              >
                {t("receipts.filters.clear")}
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      {loadState === "loading" ? (
        <div className="flex min-h-56 items-center justify-center px-6 py-10">
          <p role="status" className="text-sm text-muted-foreground">
            {t("receipts.loading")}
          </p>
        </div>
      ) : loadState === "error" ? (
        <div className="flex min-h-56 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button type="button" variant="outline" onClick={onRetry}>
            {t("actions.retry")}
          </Button>
        </div>
      ) : receipts.length > 0 ? (
        <CardContent className="p-0">
          <div className="overflow-x-auto">
          <table className="min-w-[1000px] w-full table-fixed text-start text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th scope="col" data-column-align="center" className="w-[16%] px-5 py-3.5 font-medium">
                  {t("receipts.reference")}
                </th>
                <th scope="col" data-column-align="center" className="w-[12%] px-5 py-3.5 font-medium">
                  {t("receipts.time")}
                </th>
                <th scope="col" data-column-align="center" className="w-[13%] px-5 py-3.5 font-medium">
                  {t("receipts.amount")}
                </th>
                <th scope="col" className="w-[12%] px-5 py-3.5 text-start font-medium">
                  {t("receipts.paymentMethod")}
                </th>
                <th scope="col" className="w-[12%] px-5 py-3.5 text-start font-medium">
                  {t("receipts.status")}
                </th>
                <th scope="col" className="w-[14%] px-5 py-3.5 text-start font-medium">
                  {t("receipts.employee")}
                </th>
                <th scope="col" data-column-align="actions" className="w-[21%] px-3 py-3.5 font-medium">
                  {t("receipts.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {receipts.map((receipt) => (
                <tr
                  key={receipt._id}
                  className="transition-colors hover:bg-muted/30"
                >
                  <th scope="row" dir="ltr" data-column-align="center" className="px-5 py-4 font-medium">
                    {receipt.referenceNumber}
                  </th>
                  <td dir="ltr" data-column-align="center" className="px-5 py-4 text-muted-foreground">
                    {formatDate(receipt.timestamp, locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td dir="ltr" data-column-align="center" className="px-5 py-4 font-medium">
                    {formatCurrency(receipt.totalAmount, locale)}
                  </td>
                  <td className="px-5 py-4">
                    <CategoryBadge>
                      {(() => {
                      const key = getReceiptPaymentTranslationKey(
                        receipt.paymentMethod,
                      );
                      return key ? t(key) : receipt.paymentMethod;
                      })()}
                    </CategoryBadge>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={receipt.status}>
                      {(() => {
                        const key = getReceiptStatusTranslationKey(
                          receipt.status,
                        );
                        return key ? t(key) : receipt.status;
                      })()}
                    </StatusBadge>
                  </td>
                  <td className="px-5 py-4">
                    {receipt.salesmanName ?? unavailable}
                  </td>
                  <td data-column-align="actions" className="px-2 py-3">
                    <div className="flex justify-end">
                      {receipt.status === "pending" && !receipt.confirmed && (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("receipts.confirmNamed", {
                              reference: receipt.referenceNumber,
                            })}
                            title={t("receipts.confirm")}
                            disabled={
                              confirmingReceiptId !== null ||
                              cancelingReceiptId !== null
                            }
                            onClick={() => onConfirm(receipt)}
                          >
                            <Check aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("receipts.cancelNamed", {
                              reference: receipt.referenceNumber,
                            })}
                            title={t("receipts.cancel")}
                            disabled={
                              confirmingReceiptId !== null ||
                              cancelingReceiptId !== null
                            }
                            onClick={() => onCancel(receipt)}
                          >
                            <Ban aria-hidden="true" />
                          </Button>
                        </>
                      )}
                      {(receipt.status === "paid" ||
                        receipt.status === "refunded") && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("receipts.refundActionNamed", {
                            reference: receipt.referenceNumber,
                          })}
                          title={t("receipts.refundAction")}
                          disabled={refundingReceiptId !== null}
                          onClick={() => onRefund(receipt)}
                        >
                          <RotateCcw aria-hidden="true" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("receipts.viewNamed", {
                          reference: receipt.referenceNumber,
                        })}
                        title={t("receipts.view")}
                        onClick={() => onView(receipt)}
                      >
                        <Eye aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("receipts.printNamed", {
                          reference: receipt.referenceNumber,
                        })}
                        title={t("receipts.print")}
                        disabled={printingReceiptId !== null}
                        onClick={() => onPrint(receipt)}
                      >
                        <Printer aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <footer className="flex items-center justify-between border-t border-border px-5 py-3">
            <span className="text-sm text-muted-foreground">
              {t("receipts.page", { current: page, total: totalPages })}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                {t("receipts.previous")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                {t("receipts.next")}
              </Button>
            </div>
          </footer>
        </CardContent>
      ) : (
        <div className="flex min-h-56 flex-col items-center justify-center px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ReceiptText aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold">{t("receipts.emptyTitle")}</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {t("receipts.emptyDescription")}
          </p>
        </div>
      )}
    </Card>
  );
}
