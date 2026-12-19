"use client";

import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDate, formatNumber } from "@/lib/format";
import type {
  TransferBranchReference,
  TransferItem,
  TransferPage,
  TransferProductReference,
} from "../types/transfer";
import type { InventoryRecord } from "@/features/inventory/types/inventory";

type TransfersTableProps = {
  transfers: TransferPage;
  branches: TransferBranchReference[];
  inventories: InventoryRecord[];
  products: TransferProductReference[];
  targetType: "branch" | "inventory" | "";
  targetId: string;
  sourceInventoryId: string;
  productId: string;
  dateFrom: string;
  dateTo: string;
  filtersDisabled: boolean;
  canAdd: boolean;
  addDisabled: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onTargetTypeChange: (type: "branch" | "inventory" | "") => void;
  onTargetChange: (id: string) => void;
  onSourceInventoryChange: (id: string) => void;
  onProductChange: (id: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onAdd: () => void;
  onView: (transfer: TransferItem) => void;
  onEdit: (transfer: TransferItem) => void;
  onDelete: (transfer: TransferItem) => void;
};

export function TransfersTable({
  transfers,
  branches,
  inventories,
  products,
  targetType,
  targetId,
  sourceInventoryId,
  productId,
  dateFrom,
  dateTo,
  filtersDisabled,
  canAdd,
  addDisabled,
  canEdit,
  canDelete,
  onTargetTypeChange,
  onTargetChange,
  onSourceInventoryChange,
  onProductChange,
  onDateFromChange,
  onDateToChange,
  onClearFilters,
  onPageChange,
  onPageSizeChange,
  onAdd,
  onView,
  onEdit,
  onDelete,
}: TransfersTableProps) {
  const t = useTranslations("transfers");
  const commonT = useTranslations("common");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const start =
    transfers.totalItems === 0
      ? 0
      : (transfers.page - 1) * transfers.pageSize + 1;
  const end = Math.min(transfers.page * transfers.pageSize, transfers.totalItems);
  const hasActiveFilters = Boolean(
    targetType || targetId || sourceInventoryId || dateFrom || dateTo ||
    productId !== "all",
  );
  const targetOptions =
    targetType === "branch" ? branches : targetType === "inventory" ? inventories : [];

  function getTargetName(transfer: TransferItem) {
    const targetId =
      transfer.targetType === "inventory"
        ? transfer.inventoryId?._id
        : transfer.branchId?._id;
    return (
      (transfer.targetType === "inventory"
        ? inventories.find((inventory) => inventory._id === targetId)?.name
        : branches.find((branch) => branch._id === targetId)?.name) ??
      (transfer.targetType === "inventory"
        ? transfer.inventoryId?.name
        : transfer.branchId?.name) ??
      t("details.notAvailable")
    );
  }

  function getTimestamp(transfer: TransferItem) {
    if (
      !transfer.timestamp ||
      Number.isNaN(new Date(transfer.timestamp).getTime())
    ) {
      return t("details.notAvailable");
    }

    return formatDate(transfer.timestamp, locale, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function actions(transfer: TransferItem) {
    const productName =
      transfer.productId?.productName ?? t("details.notAvailable");
    const canEditTransfer = Boolean(
      transfer.branchId?._id && transfer.productId?._id,
    );
    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.viewNamed", {
            name: productName,
          })}
          title={t("actions.view")}
          onClick={() => onView(transfer)}
        >
          <Eye aria-hidden="true" />
        </Button>
        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={!canEditTransfer}
            aria-label={t("actions.editNamed", {
              name: productName,
            })}
            title={t("actions.edit")}
            onClick={() => onEdit(transfer)}
          >
            <Pencil aria-hidden="true" />
          </Button>
        )}
        {canDelete && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("actions.deleteNamed", {
              name: productName,
            })}
            title={t("actions.delete")}
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete(transfer)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">{t("filter.targetType")}</span>
            <select
              value={targetType}
              disabled={filtersDisabled}
              onChange={(event) => {
                const value = event.currentTarget.value;
                onTargetTypeChange(
                  value === "branch" || value === "inventory" ? value : "",
                );
              }}
              aria-label={t("filter.targetType")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="">{t("filter.allTargetTypes")}</option>
              <option value="branch">{t("filter.targetTypes.branch")}</option>
              <option value="inventory">{t("filter.targetTypes.inventory")}</option>
            </select>
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">{t("filter.target")}</span>
            <select
              value={targetId}
              disabled={filtersDisabled || !targetType}
              onChange={(event) => onTargetChange(event.currentTarget.value)}
              aria-label={t("filter.target")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">{t("filter.allTargets")}</option>
              {targetOptions.map((option) => (
                <option key={option._id} value={option._id}>{option.name}</option>
              ))}
            </select>
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">{t("filter.sourceInventory")}</span>
            <select
              value={sourceInventoryId}
              disabled={filtersDisabled}
              onChange={(event) => onSourceInventoryChange(event.currentTarget.value)}
              aria-label={t("filter.sourceInventory")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="">{t("filter.allSourceInventories")}</option>
              {inventories.map((inventory) => (
                <option key={inventory._id} value={inventory._id}>{inventory.name}</option>
              ))}
            </select>
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filter.product")}
            </span>
            <select
              value={productId}
              disabled={filtersDisabled}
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
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">{t("filter.dateFrom")}</span>
            <Input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => onDateFromChange(event.currentTarget.value)} />
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">{t("filter.dateTo")}</span>
            <Input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => onDateToChange(event.currentTarget.value)} />
          </label>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              className="self-start lg:self-auto"
              onClick={onClearFilters}
            >
              {t("actions.clearFilters")}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t("resultsCount", { count: transfers.totalItems })}
        </p>
      </div>

      {transfers.totalItems > 0 ? (
        <>
          <CardContent className="hidden p-0 2xl:block">
            <table className="w-full table-fixed text-start text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b border-border">
                  <th scope="col" className="w-[22%] px-4 py-3.5 text-start font-medium">
                    {t("table.destination")}
                  </th>
                  <th scope="col" className="w-[27%] px-4 py-3.5 text-start font-medium">
                    {t("table.product")}
                  </th>
                  <th scope="col" className="w-[19%] px-4 py-3.5 text-start font-medium">
                    {t("table.timestamp")}
                  </th>
                  <th scope="col" data-column-align="center" className="w-[12%] px-4 py-3.5 font-medium">
                    {t("table.quantity")}
                  </th>
                  <th scope="col" data-column-align="actions" className="w-[20%] px-4 py-3.5 font-medium">
                    {t("table.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transfers.items.map((transfer) => (
                  <tr
                    key={transfer._id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <th scope="row" className="px-4 py-4 text-start font-medium">
                      <span className="block break-words">
                        {getTargetName(transfer)}
                      </span>
                    </th>
                    <td className="px-4 py-4">
                      <span className="block break-words">
                        {transfer.productId?.productName ?? t("details.notAvailable")}
                      </span>
                      <span className="block text-xs text-muted-foreground">{commonT("productNumber")}: {transfer.productId?.productNumber ?? t("details.notAvailable")}</span>
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">
                      {getTimestamp(transfer)}
                    </td>
                    <td dir="ltr" data-column-align="center" className="px-4 py-4 tabular-nums">
                      {formatNumber(transfer.quantity, locale)}
                    </td>
                    <td data-column-align="actions" className="px-2 py-3">{actions(transfer)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
          <div className="grid gap-3 p-4 2xl:hidden">
            {transfers.items.map((transfer) => (
              <article
                key={transfer._id}
                className="min-w-0 rounded-lg border border-border p-4"
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-semibold">
                      {transfer.productId?.productName ?? t("details.notAvailable")}
                    </h2>
                    <p className="mt-1 break-words text-sm text-muted-foreground">
                      {getTargetName(transfer)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{commonT("productNumber")}: {transfer.productId?.productNumber ?? t("details.notAvailable")}</p>
                  </div>
                  {actions(transfer)}
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{t("table.timestamp")}</dt>
                    <dd dir="auto" className="text-end">
                      {getTimestamp(transfer)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{t("table.quantity")}</dt>
                    <dd dir="ltr" className="text-end tabular-nums">
                      {formatNumber(transfer.quantity, locale)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
          <footer className="flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {t("pagination.showing", { start, end, total: transfers.totalItems })}
              </span>
              <label className="flex items-center gap-2">
                <span>{t("pagination.pageSize")}</span>
                <select
                  value={transfers.pageSize}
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
                disabled={transfers.page <= 1}
                onClick={() => onPageChange(transfers.page - 1)}
              >
                {t("pagination.previous")}
              </Button>
              <span className="min-w-20 text-center text-sm text-muted-foreground">
                {t("pagination.page", {
                  page: transfers.page,
                  total: transfers.totalPages,
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={transfers.page >= transfers.totalPages}
                onClick={() => onPageChange(transfers.page + 1)}
              >
                {t("pagination.next")}
              </Button>
            </div>
          </footer>
        </>
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            {hasActiveFilters ? (
              <Search aria-hidden="true" className="size-5" />
            ) : (
              <Plus aria-hidden="true" className="size-5" />
            )}
          </span>
          <h2 className="mt-4 text-base font-semibold">
            {hasActiveFilters
              ? t("empty.noMatchesTitle")
              : t("empty.noTransfersTitle")}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasActiveFilters
              ? t("empty.noMatchesDescription")
              : t("empty.noTransfersDescription")}
          </p>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={onClearFilters}
            >
              {t("actions.clearFilters")}
            </Button>
          ) : canAdd ? (
            <Button
              type="button"
              className="mt-5"
              onClick={onAdd}
              disabled={addDisabled}
            >
              <Plus aria-hidden="true" />
              {t("actions.new")}
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
