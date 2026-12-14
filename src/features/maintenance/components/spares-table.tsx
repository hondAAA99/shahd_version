"use client";

import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type { Spare } from "../types/spare";

type SparesTableProps = {
  spares: Spare[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  query: string;
  onQueryChange: (query: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onAdd: () => void;
  onView: (spare: Spare) => void;
  onEdit: (spare: Spare) => void;
  onDelete: (spare: Spare) => void;
};

export function SparesTable({
  spares,
  page,
  pageSize,
  totalItems,
  totalPages,
  query,
  onQueryChange,
  onPageChange,
  onPageSizeChange,
  onAdd,
  onView,
  onEdit,
  onDelete,
}: SparesTableProps) {
  const t = useTranslations("maintenanceSpares");
  const locale = useLocale() as Locale;
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const hasQuery = Boolean(query.trim());

  function actions(spare: Spare) {
    return (
      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.viewNamed", { name: spare.name })}
          onClick={() => onView(spare)}
        >
          <Eye aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.editNamed", { name: spare.name })}
          onClick={() => onEdit(spare)}
        >
          <Pencil aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("actions.deleteNamed", { name: spare.name })}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(spare)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5">
        <label className="relative block w-full md:max-w-sm">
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
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t("resultsCount", { count: totalItems })}
        </p>
      </div>

      {totalItems > 0 ? (
        <>
          <CardContent className="hidden p-0 md:block">
            <table className="w-full text-start text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b border-border">
                  <th scope="col" className="px-5 py-3.5 text-start font-medium">
                    {t("table.name")}
                  </th>
                  <th
                    scope="col"
                    data-column-align="center"
                    className="px-5 py-3.5 font-medium"
                  >
                    {t("table.price")}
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
                {spares.map((spare) => (
                  <tr
                    key={spare.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <th
                      scope="row"
                      className="max-w-72 px-5 py-4 text-start font-medium text-foreground"
                    >
                      <span className="block truncate">{spare.name}</span>
                    </th>
                    <td
                      data-column-align="center"
                      className="px-5 py-4 tabular-nums text-muted-foreground"
                    >
                      {formatCurrency(spare.price, locale)}
                    </td>
                    <td data-column-align="actions" className="px-4 py-3">
                      {actions(spare)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
          <div className="grid gap-3 p-4 md:hidden">
            {spares.map((spare) => (
              <article
                key={spare.id}
                className="min-w-0 rounded-lg border border-border p-4"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <h2 className="min-w-0 break-words text-sm font-semibold">
                    {spare.name}
                  </h2>
                  {actions(spare)}
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <dt className="text-muted-foreground">
                      {t("table.price")}
                    </dt>
                    <dd className="text-end tabular-nums">
                      {formatCurrency(spare.price, locale)}
                    </dd>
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
            {hasQuery ? t("empty.noMatchesTitle") : t("empty.noRecordsTitle")}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasQuery
              ? t("empty.noMatchesDescription")
              : t("empty.noRecordsDescription")}
          </p>
          {hasQuery ? (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => onQueryChange("")}
            >
              {t("actions.clearSearch")}
            </Button>
          ) : (
            <Button type="button" onClick={onAdd} className="mt-5">
              <Plus aria-hidden="true" />
              {t("actions.createSpare")}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
