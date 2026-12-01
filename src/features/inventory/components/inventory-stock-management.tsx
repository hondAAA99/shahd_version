"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  listAllInventories,
} from "../services/inventory-record-service";
import {
  addInventoryStock,
  deleteInventoryStockAssignment,
  getAllInventoryStocks,
  listInventoryStocks,
  updateInventoryStockAssignment,
} from "../services/inventory-stock-service";
import {
  listAllInStockInventory,
} from "../services/inventory-api-service";
import type { InventoryRecord } from "../types/inventory";
import type {
  InventoryStockRecord,
} from "../types/inventory-stock";
import {
  stockStatusValues,
  type StockRecord,
  type StockStatus,
} from "../types/stock";

const pageSize = 10;

export function InventoryStockManagement() {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const router = useRouter();
  const { token, logout } = useAuth();
  const [inventories, setInventories] = useState<InventoryRecord[]>([]);
  const [selectedInventoryId, setSelectedInventoryId] = useState("");
  const [inventoryLoadError, setInventoryLoadError] = useState(false);
  const [status, setStatus] = useState<StockStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<InventoryStockRecord[]>([]);
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [availableStocks, setAvailableStocks] = useState<StockRecord[]>([]);
  const [isLoadingAvailableStocks, setIsLoadingAvailableStocks] =
    useState(false);
  const [availableStocksError, setAvailableStocksError] = useState(false);
  const [availableStocksRetryKey, setAvailableStocksRetryKey] = useState(0);
  const [editing, setEditing] = useState<InventoryStockRecord | null>(null);
  const [deleting, setDeleting] = useState<InventoryStockRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleError = useCallback(
    (error: unknown, fallback: string) => {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : fallback,
      );
      if (error instanceof ApiClientError && error.status === 401) {
        logout();
        router.replace("/login");
      }
    },
    [logout, router, t],
  );

  useEffect(() => {
    if (!token) {
      return;
    }

    let active = true;
    void listAllInventories(token)
      .then((result) => {
        if (active) {
          setInventories(result);
          setInventoryLoadError(false);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setInventoryLoadError(true);
        handleError(error, t("sections.inventoryStocks.feedback.inventoriesError"));
      });

    return () => {
      active = false;
    };
  }, [handleError, t, token]);

  useEffect(() => {
    if (!addOpen || !token) return;

    let active = true;
    void listAllInStockInventory(token)
      .then((result) => {
        if (!active) return;
        setAvailableStocks(result);
        setAvailableStocksError(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAvailableStocks([]);
        setAvailableStocksError(true);
        handleError(
          error,
          t("sections.inventoryStocks.feedback.availableStocksError"),
        );
      })
      .finally(() => {
        if (active) setIsLoadingAvailableStocks(false);
      });

    return () => {
      active = false;
    };
  }, [addOpen, availableStocksRetryKey, handleError, t, token]);

  useEffect(() => {
    if (!token || !selectedInventoryId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems([]);
      setTotalItems(0);
      setTotalPages(0);
      setIsLoading(false);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setLoadError(false);
      const request = query.trim()
        ? getAllInventoryStocks(
            token,
            selectedInventoryId,
            status === "all" ? undefined : status,
          )
        : listInventoryStocks(token, selectedInventoryId, {
            page,
            limit: pageSize,
            ...(status !== "all" ? { status } : {}),
          });

      void request
        .then((result) => {
          if (!active) return;
          if (Array.isArray(result)) {
            const normalizedQuery = query.trim().toLocaleLowerCase();
            const matches = result.filter((item) =>
              (item.serialNumber ?? "")
                .toLocaleLowerCase()
                .includes(normalizedQuery),
            );
            setItems(matches);
            setTotalItems(matches.length);
            setTotalPages(Math.ceil(matches.length / pageSize));
            if (page > Math.max(1, Math.ceil(matches.length / pageSize))) {
              setPage(Math.max(1, Math.ceil(matches.length / pageSize)));
            }
          } else {
            setItems(result.items);
            setTotalItems(result.totalItems);
            setTotalPages(result.totalPages);
            if (page > Math.max(1, result.totalPages)) {
              setPage(Math.max(1, result.totalPages));
            }
          }
        })
        .catch((error: unknown) => {
          if (!active) return;
          setLoadError(true);
          handleError(error, t("sections.inventoryStocks.feedback.loadError"));
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, query.trim() ? 300 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    handleError,
    page,
    query,
    reloadKey,
    selectedInventoryId,
    status,
    t,
    token,
  ]);

  const visibleItems = useMemo(
    () =>
      query.trim()
        ? items.slice((page - 1) * pageSize, page * pageSize)
        : items,
    [items, page, query],
  );
  const displayedInventory = inventories.find(
    (inventory) => inventory._id === selectedInventoryId,
  );
  const shownCount = query.trim() ? items.length : totalItems;

  async function saveAssignment(values: {
    stockId: string;
    quantity: number;
  }): Promise<boolean> {
    if (!token || !selectedInventoryId) return false;
    try {
      setIsSaving(true);
      await addInventoryStock(
        token,
        selectedInventoryId,
        values.stockId,
        values.quantity,
      );
      setFeedback(t("sections.inventoryStocks.feedback.created"));
      setAddOpen(false);
      setPage(1);
      setReloadKey((current) => current + 1);
      return true;
    } catch (error) {
      handleError(error, t("sections.inventoryStocks.feedback.saveError"));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function saveStatus(nextStatus: StockStatus): Promise<boolean> {
    if (!token || !selectedInventoryId || !editing) return false;
    try {
      setIsSaving(true);
      await updateInventoryStockAssignment(
        token,
        selectedInventoryId,
        editing._id,
        nextStatus,
      );
      setFeedback(t("sections.inventoryStocks.feedback.updated"));
      setEditing(null);
      setReloadKey((current) => current + 1);
      return true;
    } catch (error) {
      handleError(error, t("sections.inventoryStocks.feedback.saveError"));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function removeAssignment() {
    if (!token || !selectedInventoryId || !deleting) return;
    try {
      await deleteInventoryStockAssignment(
        token,
        selectedInventoryId,
        deleting._id,
      );
      setFeedback(t("sections.inventoryStocks.feedback.deleted"));
      setDeleting(null);
      setReloadKey((current) => current + 1);
    } catch (error) {
      handleError(error, t("sections.inventoryStocks.feedback.deleteError"));
    }
  }

  const isSuccessFeedback = [
    t("sections.inventoryStocks.feedback.created"),
    t("sections.inventoryStocks.feedback.updated"),
    t("sections.inventoryStocks.feedback.deleted"),
  ].includes(feedback);

  return (
    <section className="space-y-5" aria-labelledby="inventory-stocks-heading">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 id="inventory-stocks-heading" className="text-xl font-semibold">
            {t("sections.inventoryStocks.title")}
          </h2>
          <p className="type-secondary mt-2">
            {t("sections.inventoryStocks.description")}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setFeedback("");
            setAvailableStocks([]);
            setAvailableStocksError(false);
            setIsLoadingAvailableStocks(true);
            setAddOpen(true);
          }}
          disabled={!selectedInventoryId}
          className="w-full sm:w-auto"
        >
          <Plus aria-hidden="true" />
          {t("sections.inventoryStocks.actions.add")}
        </Button>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 sm:max-w-sm">
          <span className="shrink-0 text-sm text-muted-foreground">
            {t("sections.inventoryStocks.filter.inventory")}
          </span>
          <select
            value={selectedInventoryId}
            onChange={(event) => {
              setSelectedInventoryId(event.currentTarget.value);
              setPage(1);
              setQuery("");
              setFeedback("");
            }}
            aria-label={t("sections.inventoryStocks.filter.inventory")}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
          >
            <option value="">
              {t("sections.inventoryStocks.filter.selectInventory")}
            </option>
            {inventories.map((inventory) => (
              <option key={inventory._id} value={inventory._id}>
                {inventory.name}
              </option>
            ))}
          </select>
        </label>
        <label className="relative block w-full sm:max-w-sm sm:flex-1">
          <span className="sr-only">
            {t("sections.inventoryStocks.search.label")}
          </span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setPage(1);
            }}
            placeholder={t("sections.inventoryStocks.search.placeholder")}
            className="ps-9"
            disabled={!selectedInventoryId}
          />
        </label>
        <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 sm:w-auto sm:min-w-48">
          <span className="shrink-0 text-sm text-muted-foreground">
            {t("filter.status")}
          </span>
          <select
            value={status}
            onChange={(event) => {
              const value = event.currentTarget.value;
              const selectedStatus = stockStatusValues.find(
                (stockStatus) => stockStatus === value,
              );
              setStatus(value === "all" ? "all" : selectedStatus ?? status);
              setPage(1);
            }}
            aria-label={t("filter.status")}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            disabled={!selectedInventoryId}
          >
            <option value="all">{t("filter.allStatuses")}</option>
            {stockStatusValues.map((stockStatus) => (
              <option key={stockStatus} value={stockStatus}>
                {t(`status.${stockStatus}`)}
              </option>
            ))}
          </select>
        </label>
        {inventoryLoadError && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (!token) return;
              setInventoryLoadError(false);
              void listAllInventories(token)
                .then(setInventories)
                .catch((error: unknown) => {
                  setInventoryLoadError(true);
                  handleError(
                    error,
                    t("sections.inventoryStocks.feedback.inventoriesError"),
                  );
                });
            }}
          >
            {t("actions.retry")}
          </Button>
        )}
      </div>

      {feedback && (
        <p
          role={isSuccessFeedback ? "status" : "alert"}
          className={
            isSuccessFeedback
              ? "text-sm text-success"
              : "text-sm text-destructive"
          }
        >
          {feedback}
        </p>
      )}

      {!selectedInventoryId ? (
        <Card className="p-8 text-center">
          <h3 className="font-medium">
            {t("sections.inventoryStocks.empty.selectTitle")}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("sections.inventoryStocks.empty.selectDescription")}
          </p>
        </Card>
      ) : isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("sections.inventoryStocks.feedback.loading")}
        </p>
      ) : loadError ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setReloadKey((current) => current + 1)}
        >
          {t("actions.retry")}
        </Button>
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="border-b border-border p-4 text-sm text-muted-foreground">
            {t("sections.inventoryStocks.resultsCount", {
              count: shownCount,
              inventory: displayedInventory?.name ?? "",
            })}
          </div>
          {visibleItems.length > 0 ? (
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[42rem] text-start text-sm">
                  <thead className="bg-muted/40">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-4 py-3 text-start font-medium">
                        {t("sections.inventoryStocks.table.product")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-medium">
                        {t("table.serialNumber")}
                      </th>
                      <th
                        scope="col"
                        data-column-align="center"
                        className="px-4 py-3 font-medium"
                      >
                        {t("table.quantity")}
                      </th>
                      <th
                        scope="col"
                        data-column-align="center"
                        className="px-4 py-3 font-medium"
                      >
                        {t("table.status")}
                      </th>
                      <th
                        scope="col"
                        data-column-align="actions"
                        className="w-28 px-4 py-3 font-medium"
                      >
                        {t("table.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleItems.map((item) => (
                      <tr key={item._id} className="hover:bg-muted/30">
                        <th scope="row" className="px-4 py-3 text-start font-medium">
                          {item.productName ??
                            t("sections.inventoryStocks.table.notAvailable")}
                        </th>
                        <td dir="auto" className="break-all px-4 py-3 font-mono">
                          {item.serialNumber ??
                            t("sections.inventoryStocks.table.notAvailable")}
                        </td>
                        <td dir="ltr" data-column-align="center" className="px-4 py-3 tabular-nums">
                          {item.quantity ??
                            t("sections.inventoryStocks.table.notAvailable")}
                        </td>
                        <td data-column-align="center" className="px-4 py-3">
                          {t(`status.${item.status}`)}
                        </td>
                        <td data-column-align="actions" className="px-3 py-2">
                          <div className="flex justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t("sections.inventoryStocks.actions.editNamed", {
                                name:
                                  item.serialNumber ??
                                  t("sections.inventoryStocks.table.notAvailable"),
                              })}
                              onClick={() => setEditing(item)}
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              aria-label={t("sections.inventoryStocks.actions.deleteNamed", {
                                name:
                                  item.serialNumber ??
                                  t("sections.inventoryStocks.table.notAvailable"),
                              })}
                              onClick={() => setDeleting(item)}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          ) : (
            <div className="p-8 text-center">
              <h3 className="font-medium">
                {query.trim() || status !== "all"
                  ? t("sections.inventoryStocks.empty.noMatchesTitle")
                  : t("sections.inventoryStocks.empty.noRecordsTitle")}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {query.trim() || status !== "all"
                  ? t("sections.inventoryStocks.empty.noMatchesDescription")
                  : t("sections.inventoryStocks.empty.noRecordsDescription")}
              </p>
            </div>
          )}
          {totalPages > 1 && (
            <footer className="flex items-center justify-between border-t border-border p-3">
              <span className="text-sm text-muted-foreground">
                {t("pagination.page", { page, total: totalPages })}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  {t("pagination.previous")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  {t("pagination.next")}
                </Button>
              </div>
            </footer>
          )}
        </Card>
      )}

      <InventoryStockEditorSheet
        key={`${addOpen}:${editing?._id ?? "new"}`}
        mode={editing ? "edit" : "add"}
        open={addOpen || Boolean(editing)}
        assignment={editing}
        isSaving={isSaving}
        availableStocks={availableStocks}
        isLoadingAvailableStocks={isLoadingAvailableStocks}
        availableStocksError={availableStocksError}
        onRetryAvailableStocks={() => {
          setAvailableStocksError(false);
          setIsLoadingAvailableStocks(true);
          setAvailableStocksRetryKey((current) => current + 1);
        }}
        onOpenChange={(open) => {
          if (!open) {
            setAddOpen(false);
            setEditing(null);
          } else if (!editing) {
            setAvailableStocks([]);
            setAvailableStocksError(false);
            setIsLoadingAvailableStocks(true);
          }
        }}
        onAdd={saveAssignment}
        onUpdate={saveStatus}
      />
      <Sheet open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-full gap-0 p-0 sm:max-w-md"
        >
          <SheetHeader className="border-b border-border p-6">
            <SheetTitle>{t("sections.inventoryStocks.delete.title")}</SheetTitle>
            <SheetDescription>
              {t("sections.inventoryStocks.delete.description", {
                serial: deleting?.serialNumber ??
                  t("sections.inventoryStocks.table.notAvailable"),
              })}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className="flex-row justify-end border-t border-border p-6">
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {t("actions.cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void removeAssignment()}>
              {t("actions.delete")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </section>
  );
}

function InventoryStockEditorSheet({
  mode,
  open,
  assignment,
  isSaving,
  availableStocks,
  isLoadingAvailableStocks,
  availableStocksError,
  onRetryAvailableStocks,
  onOpenChange,
  onAdd,
  onUpdate,
}: {
  mode: "add" | "edit";
  open: boolean;
  assignment: InventoryStockRecord | null;
  isSaving: boolean;
  availableStocks: StockRecord[];
  isLoadingAvailableStocks: boolean;
  availableStocksError: boolean;
  onRetryAvailableStocks: () => void;
  onOpenChange: (open: boolean) => void;
  onAdd: (values: { stockId: string; quantity: number }) => Promise<boolean>;
  onUpdate: (status: StockStatus) => Promise<boolean>;
}) {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const [stockId, setStockId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [status, setStatus] = useState<StockStatus>(
    assignment?.status ?? "in-stock",
  );
  const [hasError, setHasError] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "edit") {
      if (await onUpdate(status)) onOpenChange(false);
      return;
    }
    const parsedQuantity = Number(quantity);
    if (!stockId || !Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
      setHasError(true);
      return;
    }
    setHasError(false);
    if (await onAdd({ stockId, quantity: parsedQuantity })) {
      onOpenChange(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 p-0 sm:max-w-lg"
      >
        <form onSubmit={submit} className="flex min-h-full flex-col">
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>
              {mode === "edit"
                ? t("sections.inventoryStocks.form.editTitle")
                : t("sections.inventoryStocks.form.addTitle")}
            </SheetTitle>
            <SheetDescription>
              {t(`sections.inventoryStocks.form.${mode}Description`)}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 p-6">
            {mode === "add" ? (
              <>
                <div className="space-y-2">
                  <label htmlFor="inventory-stock-choice" className="text-sm font-medium">
                    {t("sections.inventoryStocks.form.stock")}
                  </label>
                  <select
                    id="inventory-stock-choice"
                    value={stockId}
                    onChange={(event) => {
                      setStockId(event.currentTarget.value);
                      setHasError(false);
                    }}
                    disabled={isLoadingAvailableStocks || availableStocks.length === 0}
                    aria-required="true"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">
                      {isLoadingAvailableStocks
                        ? t("sections.inventoryStocks.form.loadingStocks")
                        : t("sections.inventoryStocks.form.selectStock")}
                    </option>
                    {availableStocks.map((stock) => (
                      <option key={stock._id} value={stock._id}>
                        {stock.product_id?.serialNumber ??
                          t("sections.inventoryStocks.table.notAvailable")}
                        {" — "}
                        {stock.product_id?.productName ??
                          t("sections.inventoryStocks.table.notAvailable")}
                        {" ("}
                        {t("sections.inventoryStocks.form.stockQuantity", {
                          quantity: stock.total_quantity,
                        })}
                        {")"}
                      </option>
                    ))}
                  </select>
                  {availableStocksError && (
                    <div className="flex items-center justify-between gap-3">
                      <p role="alert" className="text-sm text-destructive">
                        {t("sections.inventoryStocks.feedback.availableStocksError")}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onRetryAvailableStocks}
                      >
                        {t("actions.retry")}
                      </Button>
                    </div>
                  )}
                  {!isLoadingAvailableStocks &&
                    !availableStocksError &&
                    availableStocks.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {t("sections.inventoryStocks.form.noAvailableStocks")}
                      </p>
                    )}
                  {hasError && !stockId && (
                    <p role="alert" className="text-sm text-destructive">
                      {t("sections.inventoryStocks.form.selectStockRequired")}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label htmlFor="inventory-stock-quantity" className="text-sm font-medium">
                    {t("sections.inventoryStocks.form.quantity")}
                  </label>
                  <Input
                    id="inventory-stock-quantity"
                    type="number"
                    min="0"
                    step="1"
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(event.currentTarget.value);
                      setHasError(false);
                    }}
                    aria-required="true"
                  />
                </div>
                {hasError && stockId && (
                  <p role="alert" className="text-sm text-destructive">
                    {t("sections.inventoryStocks.form.validation")}
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-2">
                <label htmlFor="inventory-stock-status" className="text-sm font-medium">
                  {t("filter.status")}
                </label>
                <select
                  id="inventory-stock-status"
                  value={status}
                  onChange={(event) => setStatus(event.currentTarget.value as StockStatus)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {stockStatusValues.map((value) => (
                    <option key={value} value={value}>
                      {t(`status.${value}`)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                isSaving ||
                (mode === "add" &&
                  (isLoadingAvailableStocks || availableStocks.length === 0))
              }
            >
              {mode === "edit"
                ? t("actions.saveChanges")
                : t("sections.inventoryStocks.actions.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
