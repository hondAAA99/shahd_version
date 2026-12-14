"use client";

import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { formatNumber } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import {
  stockStatusValues,
  type StockStatus,
} from "@/features/inventory/types/stock";
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import type { InventorySpare } from "../types/inventory-spare";
import type { Spare } from "../types/spare";

type InventorySparesTableProps = {
  records: InventorySpare[];
  spares: Spare[];
  inventories: InventoryRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasRecords: boolean;
  query: string;
  spareFilter: string;
  inventoryFilter: string;
  statusFilter: StockStatus | "all";
  onQueryChange: (query: string) => void;
  onSpareFilterChange: (id: string) => void;
  onInventoryFilterChange: (id: string) => void;
  onStatusFilterChange: (status: StockStatus | "all") => void;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onRestock: () => void;
  onView: (record: InventorySpare) => void;
  onEdit: (record: InventorySpare) => void;
  onDelete: (record: InventorySpare) => void;
};

export function InventorySparesTable({
  records,
  spares,
  inventories,
  page,
  pageSize,
  totalItems,
  totalPages,
  hasRecords,
  query,
  spareFilter,
  inventoryFilter,
  statusFilter,
  onQueryChange,
  onSpareFilterChange,
  onInventoryFilterChange,
  onStatusFilterChange,
  onClearFilters,
  onPageChange,
  onPageSizeChange,
  onRestock,
  onView,
  onEdit,
  onDelete,
}: InventorySparesTableProps) {
  const t = useTranslations("maintenanceInventorySpares");
  const inventoryT = useTranslations("inventory");
  const locale = useLocale() as Locale;
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const hasActiveFilters =
    Boolean(query.trim()) ||
    spareFilter !== "all" ||
    inventoryFilter !== "all" ||
    statusFilter !== "all";

  function spareName(record: InventorySpare) {
    return record.spareName || t("missingSpare");
  }

  function actions(record: InventorySpare) {
    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.viewNamed", { name: spareName(record) })}
          onClick={() => onView(record)}
        >
          <Eye aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.editNamed", { name: spareName(record) })}
          onClick={() => onEdit(record)}
        >
          <Pencil aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.deleteNamed", { name: spareName(record) })}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(record)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="space-y-4 border-b border-border p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="relative block min-w-0">
            <span className="sr-only">{t("search.label")}</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.currentTarget.value)}
              placeholder={t("search.placeholder")}
              className="ps-9"
            />
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filters.spare")}
            </span>
            <select
              value={spareFilter}
              onChange={(event) => onSpareFilterChange(event.currentTarget.value)}
              aria-label={t("filters.spare")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="all">{t("filters.allSpares")}</option>
              {spares.map((spare) => (
                <option key={spare.id} value={spare.id}>
                  {spare.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filters.inventory")}
            </span>
            <select
              value={inventoryFilter}
              onChange={(event) =>
                onInventoryFilterChange(event.currentTarget.value)
              }
              aria-label={t("filters.inventory")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="all">{t("filters.allInventories")}</option>
              {inventories.map((inventory) => (
                <option key={inventory._id} value={inventory._id}>
                  {inventory.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">
              {t("filters.status")}
            </span>
            <select
              value={statusFilter}
              onChange={(event) => {
                const value = event.currentTarget.value;
                const nextStatus = stockStatusValues.find(
                  (status) => status === value,
                );
                onStatusFilterChange(
                  value === "all" ? "all" : nextStatus ?? statusFilter,
                );
              }}
              aria-label={t("filters.status")}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            >
              <option value="all">{t("filters.allStatuses")}</option>
              {stockStatusValues.map((status) => (
                <option key={status} value={status}>
                  {inventoryT(`status.${status}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("resultsCount", { count: totalItems })}
          </p>
          {hasActiveFilters && (
            <Button type="button" variant="ghost" onClick={onClearFilters}>
              {t("actions.clearFilters")}
            </Button>
          )}
        </div>
      </div>

      {totalItems > 0 ? (
        <>
          <CardContent className="hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[54rem] text-start text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.spare")}
                    </th>
                    <th
                      scope="col"
                      data-column-align="center"
                      className="px-5 py-3.5 font-medium"
                    >
                      {t("table.quantity")}
                    </th>
                    <th
                      scope="col"
                      data-column-align="center"
                      className="px-5 py-3.5 font-medium"
                    >
                      {t("table.status")}
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">
                      {t("table.inventory")}
                    </th>
                    <th
                      scope="col"
                      data-column-align="actions"
                      className="px-5 py-3.5 font-medium"
                    >
                      {t("table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {records.map((record) => (
                    <tr
                      key={record.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <th
                        scope="row"
                        className="max-w-72 px-5 py-4 text-start font-medium"
                      >
                        <span className="block truncate">{spareName(record)}</span>
                      </th>
                      <td
                        dir="ltr"
                        data-column-align="center"
                        className="px-5 py-4 tabular-nums"
                      >
                        {formatNumber(record.quantity, locale)}
                      </td>
                      <td data-column-align="center" className="px-5 py-4">
                        <StatusBadge status={record.status}>
                          {inventoryT(`status.${record.status}`)}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">
                        {record.inventoryName}
                      </td>
                      <td data-column-align="actions" className="px-4 py-3">
                        {actions(record)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
          <div className="grid gap-3 p-4 md:hidden">
            {records.map((record) => (
              <article
                key={record.id}
                className="min-w-0 rounded-lg border border-border p-4"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <h2 className="min-w-0 break-words text-sm font-semibold">
                    {spareName(record)}
                  </h2>
                  {actions(record)}
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <dt className="text-muted-foreground">{t("table.quantity")}</dt>
                    <dd dir="ltr" className="tabular-nums">
                      {formatNumber(record.quantity, locale)}
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <dt className="text-muted-foreground">{t("table.status")}</dt>
                    <dd>
                      <StatusBadge status={record.status}>
                        {inventoryT(`status.${record.status}`)}
                      </StatusBadge>
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <dt className="text-muted-foreground">{t("table.inventory")}</dt>
                    <dd className="text-end">{record.inventoryName}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
          <footer className="flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>
                {t("pagination.showing", { start, end, total: totalItems })}
              </span>
              <label className="flex items-center gap-2">
                <span>{t("pagination.pageSize")}</span>
                <select
                  value={pageSize}
                  onChange={(event) =>
                    onPageSizeChange(Number(event.currentTarget.value))
                  }
                  aria-label={t("pagination.pageSize")}
                  className="h-8 rounded-md border border-input bg-background px-2 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                >
                  {[50].map((size) => (
                    <option key={size} value={size}>
                      {size}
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
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                {t("pagination.previous")}
              </Button>
              <span className="min-w-20 text-center text-sm text-muted-foreground">
                {t("pagination.page", { page, total: totalPages })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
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
            {hasRecords ? t("empty.noMatchesTitle") : t("empty.noRecordsTitle")}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasRecords
              ? t("empty.noMatchesDescription")
              : t("empty.noRecordsDescription")}
          </p>
          {hasRecords && hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={onClearFilters}
            >
              {t("actions.clearFilters")}
            </Button>
          ) : !hasRecords ? (
            <Button type="button" onClick={onRestock} className="mt-5">
              <Plus aria-hidden="true" />
              {t("actions.restock")}
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
