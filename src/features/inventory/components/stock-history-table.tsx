"use client";

import { Eye, Printer, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import type { ProductDetail } from "@/features/products/types/product";
import type { SupplierListItem } from "@/features/suppliers/types/supplier";
import type {
  StockHistoryItem,
  StockHistoryPage,
} from "../types/stock-history";

type StockHistoryTableProps = {
  history: StockHistoryPage;
  products: ProductDetail[];
  productId: string;
  suppliers: SupplierListItem[];
  supplierId: string;
  dateFrom: string;
  dateTo: string;
  isSuppliersLoading: boolean;
  hasSupplierLoadError: boolean;
  hasHistory: boolean;
  onProductChange: (id: string) => void;
  onSupplierChange: (id: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onView: (record: StockHistoryItem) => void;
  onPrint: (record: StockHistoryItem) => void;
};

export function StockHistoryTable({
  history,
  products,
  productId,
  suppliers,
  supplierId,
  dateFrom,
  dateTo,
  isSuppliersLoading,
  hasSupplierLoadError,
  hasHistory,
  onProductChange,
  onSupplierChange,
  onDateFromChange,
  onDateToChange,
  onClearFilters,
  onPageChange,
  onPageSizeChange,
  onView,
  onPrint,
}: StockHistoryTableProps) {
  const t = useTranslations("stockHistory");
  const commonT = useTranslations("common");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const start =
    history.totalItems === 0
      ? 0
      : (history.page - 1) * history.pageSize + 1;
  const end = Math.min(history.page * history.pageSize, history.totalItems);
  const hasActiveFilters =
    productId !== "all" ||
    Boolean(supplierId) ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  function displayDate(value: string) {
    if (
      typeof value !== "string" ||
      !value.trim() ||
      Number.isNaN(new Date(value).getTime())
    ) {
      return t("details.notAvailable");
    }

    return formatDate(value, locale, { dateStyle: "medium" });
  }

  function recordActions(record: StockHistoryItem) {
    const productName =
      record.productId?.productName ?? t("details.notAvailable");
    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("actions.viewNamed", {
            name: productName,
          })}
          title={t("actions.viewDetails")}
          onClick={() => onView(record)}
        >
          <Eye aria-hidden="true" />
          <span className="hidden sm:inline">{t("actions.viewDetails")}</span>
          <span className="sm:hidden">{t("actions.view")}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.printNamed", {
            name: productName,
          })}
          title={t("actions.print")}
          onClick={() => onPrint(record)}
        >
          <Printer aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
          <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 md:w-auto md:min-w-64">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filter.product")}
            </span>
            <select
              value={productId}
              onChange={(event) => onProductChange(event.currentTarget.value)}
              aria-label={t("filter.product")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="all">{t("filter.allProducts")}</option>
              {products.map((product) => (
                <option key={product._id} value={product._id}>
                  {product.productName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 md:w-auto md:min-w-64">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filter.supplier")}
            </span>
            <select
              value={supplierId}
              onChange={(event) => onSupplierChange(event.currentTarget.value)}
              aria-label={t("filter.supplier")}
              disabled={isSuppliersLoading || hasSupplierLoadError}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="">{t("filter.allSuppliers")}</option>
              {suppliers.map((supplier) => (
                <option key={supplier._id} value={supplier._id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 md:w-auto">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filter.dateFrom")}
            </span>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => onDateFromChange(event.currentTarget.value)}
              aria-label={t("filter.dateFrom")}
              className="min-w-0 bg-transparent py-2 text-sm text-foreground outline-none"
            />
          </label>
          <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 md:w-auto">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filter.dateTo")}
            </span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => onDateToChange(event.currentTarget.value)}
              aria-label={t("filter.dateTo")}
              className="min-w-0 bg-transparent py-2 text-sm text-foreground outline-none"
            />
          </label>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              className="self-start md:self-auto"
              onClick={onClearFilters}
            >
              {t("actions.clearFilters")}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t("resultsCount", {
            count: history.totalItems,
          })}
        </p>
      </div>

      {history.totalItems > 0 ? (
        <>
          <CardContent className="hidden overflow-x-auto p-0 xl:block">
            <table className="w-full min-w-[1040px] table-fixed text-start text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b border-border">
                  <th scope="col" className="w-[18%] px-5 py-3.5 text-start font-medium">
                    {t("table.product")}
                  </th>
                  <th scope="col" className="w-[10%] px-3 py-3.5 text-start font-medium">
                    {commonT("productNumber")}
                  </th>
                  <th scope="col" className="w-[14%] px-4 py-3.5 text-start font-medium">
                    {t("table.supplier")}
                  </th>
                  <th scope="col" className="w-[14%] px-4 py-3.5 text-start font-medium">
                    {t("table.date")}
                  </th>
                  <th scope="col" data-column-align="center" className="w-[8%] px-3 py-3.5 font-medium">
                    {t("table.quantity")}
                  </th>
                  <th scope="col" data-column-align="center" className="w-[12%] px-3 py-3.5 font-medium">
                    {t("table.batchSellingPrice")}
                  </th>
                  <th scope="col" data-column-align="center" className="w-[12%] px-3 py-3.5 font-medium">
                    {t("table.batchPurchasePrice")}
                  </th>
                  <th scope="col" data-column-align="center" className="w-[12%] px-3 py-3.5 font-medium">
                    {t("table.batchWholesalePrice")}
                  </th>
                  <th scope="col" data-column-align="center" className="w-[8%] px-3 py-3.5 font-medium">
                    {t("table.profitMargin")}
                  </th>
                  <th scope="col" data-column-align="actions" className="w-[10%] px-4 py-3.5 font-medium">
                    {t("table.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.items.map((record) => (
                  <tr key={record._id} className="transition-colors hover:bg-muted/30">
                    <th scope="row" className="px-5 py-4 text-start font-medium">
                      <span className="block break-words">{record.productId?.productName ?? t("details.notAvailable")}</span>
                    </th>
                    <td dir="ltr" className="px-3 py-4 font-mono text-muted-foreground">{record.productId?.productNumber ?? t("details.notAvailable")}</td>
                    <td className="px-4 py-4 text-muted-foreground">
                      <span className="block break-words">{record.supplierId?.name ?? t("details.notAvailable")}</span>
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">{displayDate(record.timestamp)}</td>
                    <td dir="ltr" data-column-align="center" className="px-3 py-4 tabular-nums">{formatNumber(record.quantity, locale)}</td>
                    <td dir="ltr" data-column-align="center" className="px-3 py-4 tabular-nums">{formatCurrency(record.batch_selling_price, locale)}</td>
                    <td dir="ltr" data-column-align="center" className="px-3 py-4 tabular-nums">{formatCurrency(record.batch_purchase_price, locale)}</td>
                    <td dir="ltr" data-column-align="center" className="px-3 py-4 tabular-nums">{formatCurrency(record.batch_wholesale_price, locale)}</td>
                    <td dir="ltr" data-column-align="center" className="px-3 py-4 tabular-nums">{formatNumber(record.profit_margin, locale)}</td>
                    <td data-column-align="actions" className="px-4 py-3">{recordActions(record)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
          <div className="grid gap-3 p-4 xl:hidden">
            {history.items.map((record) => (
              <article
                key={record._id}
                className="min-w-0 rounded-lg border border-border p-4"
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-semibold">
                      {record.productId?.productName ?? t("details.notAvailable")}
                    </h2>
                    <p className="mt-1 break-words text-sm text-muted-foreground">
                      {record.supplierId?.name ?? t("details.notAvailable")}
                    </p>
                  </div>
                  {recordActions(record)}
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  <MobileDetail
                    label={commonT("productNumber")}
                    value={record.productId?.productNumber?.toString() ?? t("details.notAvailable")}
                  />
                  <MobileDetail
                    label={t("table.date")}
                    value={displayDate(record.timestamp)}
                  />
                  <MobileDetail
                    label={t("table.quantity")}
                    value={formatNumber(record.quantity, locale)}
                  />
                  <MobileDetail
                    label={t("table.batchSellingPrice")}
                    value={formatCurrency(record.batch_selling_price, locale)}
                  />
                  <MobileDetail
                    label={t("table.batchPurchasePrice")}
                    value={formatCurrency(record.batch_purchase_price, locale)}
                  />
                  <MobileDetail
                    label={t("table.batchWholesalePrice")}
                    value={formatCurrency(record.batch_wholesale_price, locale)}
                  />
                  <MobileDetail
                    label={t("table.profitMargin")}
                    value={formatNumber(record.profit_margin, locale)}
                  />
                </dl>
              </article>
            ))}
          </div>
          <footer className="flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {t("pagination.showing", {
                  start,
                  end,
                  total: history.totalItems,
                })}
              </span>
              <label className="flex items-center gap-2">
                <span>{t("pagination.pageSize")}</span>
                <select
                  value={history.pageSize}
                  onChange={(event) =>
                    onPageSizeChange(Number(event.currentTarget.value))
                  }
                  aria-label={t("pagination.pageSize")}
                  className="h-8 rounded-md border border-input bg-background px-2 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                >
                  {[50].map((pageSize) => (
                    <option key={pageSize} value={pageSize}>
                      {pageSize}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={history.page <= 1}
                onClick={() => onPageChange(history.page - 1)}
              >
                {t("pagination.previous")}
              </Button>
              <span className="min-w-20 text-center text-sm text-muted-foreground">
                {t("pagination.page", {
                  page: history.page,
                  total: history.totalPages,
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={history.page >= history.totalPages}
                onClick={() => onPageChange(history.page + 1)}
              >
                {t("pagination.next")}
              </Button>
            </div>
          </footer>
        </>
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Search aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold">
            {hasHistory
              ? t("empty.noMatchesTitle")
              : t("empty.noRecordsTitle")}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasHistory
              ? t("empty.noMatchesDescription")
              : t("empty.noRecordsDescription")}
          </p>
          {hasHistory && hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={onClearFilters}
            >
              {t("actions.clearFilters")}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

function MobileDetail({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd dir="auto" className="break-words text-end tabular-nums">
        {value}
      </dd>
    </div>
  );
}
