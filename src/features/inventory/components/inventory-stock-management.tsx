"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { formatNumber } from "@/lib/format";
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
import { TransfersManagement } from "@/features/transfers/components/transfers-management";
import {
  listAllInventories,
} from "../services/inventory-record-service";
import {
  addInventoryStock,
  deleteInventoryStockAssignment,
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

const pageSize = 50;

export function InventoryStockManagement() {
  const t = useTranslations("inventory");
  const commonT = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const { token } = useAuth();
  const [inventories, setInventories] = useState<InventoryRecord[]>([]);
  const [inventoryFilterId, setInventoryFilterId] = useState("");
  const [isLoadingInventories, setIsLoadingInventories] = useState(true);
  const [inventoryLoadError, setInventoryLoadError] = useState(false);
  const [inventoryRetryKey, setInventoryRetryKey] = useState(0);
  const [status, setStatus] = useState<StockStatus | "all">("all");
  const [selectedStockId, setSelectedStockId] = useState("");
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
    useState(true);
  const [availableStocksError, setAvailableStocksError] = useState(false);
  const [availableStocksRetryKey, setAvailableStocksRetryKey] = useState(0);
  const [editing, setEditing] = useState<InventoryStockRecord | null>(null);
  const [deleting, setDeleting] = useState<InventoryStockRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [transferCreateRequest, setTransferCreateRequest] = useState(0);

  const handleError = useCallback(
    (error: unknown, fallback: string) => {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : fallback,
      );
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    },
    [router, t],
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
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setInventoryLoadError(true);
        handleError(error, t("sections.inventoryStocks.feedback.inventoriesError"));
      })
      .finally(() => {
        if (active) setIsLoadingInventories(false);
      });

    return () => {
      active = false;
    };
  }, [handleError, inventoryRetryKey, t, token]);

  useEffect(() => {
    if (!token) return;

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
  }, [availableStocksRetryKey, handleError, t, token]);

  useEffect(() => {
    if (!token) {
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
      void listInventoryStocks(token, {
        page,
        limit: pageSize,
        ...(inventoryFilterId ? { inventoryId: inventoryFilterId } : {}),
        ...(status !== "all" ? { status } : {}),
        ...(selectedStockId ? { stockId: selectedStockId } : {}),
      })
        .then((result) => {
          if (!active) return;
          setItems(result.items);
          setTotalItems(result.totalItems);
          setTotalPages(result.totalPages);
          if (page > Math.max(1, result.totalPages)) {
            setPage(Math.max(1, result.totalPages));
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
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    handleError,
    inventoryFilterId,
    page,
    reloadKey,
    selectedStockId,
    status,
    t,
    token,
  ]);

  const visibleItems = items;
  const shownCount = totalItems;

  async function saveAssignment(values: {
    stockId: string;
    inventoryId: string;
    quantity: number;
  }): Promise<boolean> {
    if (!token || !values.inventoryId) return false;
    try {
      setIsSaving(true);
      await addInventoryStock(token, {
        stockId: values.stockId,
        inventoryId: values.inventoryId,
        quantity: values.quantity,
      });
      setFeedback(t("sections.inventoryStocks.feedback.created"));
      setAddOpen(false);
      setIsLoadingAvailableStocks(true);
      setAvailableStocksError(false);
      setAvailableStocksRetryKey((current) => current + 1);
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

  async function saveStockAssignment(values: {
    status: StockStatus;
    quantity: number;
  }): Promise<boolean> {
    if (!token || !editing) return false;
    try {
      setIsSaving(true);
      await updateInventoryStockAssignment(
        token,
        editing._id,
        values,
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
    if (!token || !deleting) return;
    try {
      await deleteInventoryStockAssignment(
        token,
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
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={() => setTransferCreateRequest((current) => current + 1)} className="w-full sm:w-auto">
            <Plus aria-hidden="true" />
            {t("sections.inventoryStocks.actions.createTransfer")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              setFeedback("");
              setAddOpen(true);
            }}
            className="w-full sm:w-auto"
          >
            <Plus aria-hidden="true" />
            {t("sections.inventoryStocks.actions.add")}
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 sm:max-w-sm">
          <span className="shrink-0 text-sm text-muted-foreground">
            {t("sections.inventoryStocks.filter.inventory")}
          </span>
          <select
            value={inventoryFilterId}
            onChange={(event) => {
              setInventoryFilterId(event.currentTarget.value);
              setPage(1);
              setSelectedStockId("");
              setFeedback("");
            }}
            aria-label={t("sections.inventoryStocks.filter.inventory")}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
          >
            <option value="">
              {t("sections.inventoryStocks.filter.allInventories")}
            </option>
            {inventories.map((inventory) => (
              <option key={inventory._id} value={inventory._id}>
                {inventory.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 sm:w-auto sm:min-w-56">
          <span className="shrink-0 text-sm text-muted-foreground">
            {t("sections.inventoryStocks.filter.stock")}
          </span>
          <select
            value={selectedStockId}
            onChange={(event) => {
              setSelectedStockId(event.currentTarget.value);
              setPage(1);
            }}
            aria-label={t("sections.inventoryStocks.filter.stock")}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
            disabled={isLoadingAvailableStocks || availableStocksError}
          >
            <option value="">
              {isLoadingAvailableStocks
                ? t("sections.inventoryStocks.filter.loadingStocks")
                : t("sections.inventoryStocks.filter.allStocks")}
            </option>
            {availableStocks.map((stock) => (
              <option key={stock._id} value={stock._id}>
                {stock.product_id?.serialNumber ??
                  t("sections.inventoryStocks.table.notAvailable")}
                {" — "}
                {stock.product_id?.productNumber ?? "—"}
                {" — "}
                {stock.product_id?.productName ??
                  t("sections.inventoryStocks.table.notAvailable")}
              </option>
            ))}
          </select>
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
          >
            <option value="all">{t("filter.allStatuses")}</option>
            {stockStatusValues.map((stockStatus) => (
              <option key={stockStatus} value={stockStatus}>
                {t(`status.${stockStatus}`)}
              </option>
            ))}
          </select>
        </label>
        {availableStocksError && (
          <div className="flex items-center gap-2">
            <p role="alert" className="text-sm text-destructive">
              {t("sections.inventoryStocks.feedback.availableStocksError")}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setAvailableStocksError(false);
                setIsLoadingAvailableStocks(true);
                setAvailableStocksRetryKey((current) => current + 1);
              }}
            >
              {t("actions.retry")}
            </Button>
          </div>
        )}
        {inventoryLoadError && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIsLoadingInventories(true);
              setInventoryRetryKey((current) => current + 1);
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

      {isLoading ? (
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
            })}
          </div>
          {visibleItems.length > 0 ? (
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[52rem] text-start text-sm">
                  <thead className="bg-muted/40">
                    <tr className="border-b border-border">
                      <th scope="col" className="px-4 py-3 text-start font-medium">
                        {t("sections.inventoryStocks.table.product")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-medium">
                        {commonT("productNumber")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-medium">
                        {t("table.serialNumber")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-start font-medium">
                        {t("sections.inventoryStocks.table.inventory")}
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
                        <td dir="ltr" className="px-4 py-3 font-mono">
                          {item.productNumber ?? t("sections.inventoryStocks.table.notAvailable")}
                        </td>
                        <td dir="auto" className="break-all px-4 py-3 font-mono">
                          {item.serialNumber ??
                            t("sections.inventoryStocks.table.notAvailable")}
                        </td>
                        <td className="px-4 py-3">
                          {item.inventoryName ??
                            inventories.find(
                              (inventory) => inventory._id === item.inventoryId,
                            )?.name ??
                            t("sections.inventoryStocks.table.notAvailable")}
                        </td>
                        <td dir="ltr" data-column-align="center" className="px-4 py-3 tabular-nums">
                          {item.quantity ??
                            t("sections.inventoryStocks.table.notAvailable")}
                        </td>
                        <td data-column-align="center" className="px-4 py-3">
                          <StatusBadge status={item.status}>
                            {t(`status.${item.status}`)}
                          </StatusBadge>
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
                {inventoryFilterId || selectedStockId || status !== "all"
                  ? t("sections.inventoryStocks.empty.noMatchesTitle")
                  : t("sections.inventoryStocks.empty.noRecordsTitle")}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {inventoryFilterId || selectedStockId || status !== "all"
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
        inventories={inventories}
        defaultInventoryId={inventoryFilterId}
        isLoadingInventories={isLoadingInventories}
        inventoryLoadError={inventoryLoadError}
        onRetryInventories={() => {
          setInventoryLoadError(false);
          setIsLoadingInventories(true);
          setInventoryRetryKey((current) => current + 1);
        }}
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
          }
        }}
        onAdd={saveAssignment}
        onUpdate={saveStockAssignment}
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
      {transferCreateRequest > 0 && (
        <TransfersManagement
          createOnly
          createRequest={transferCreateRequest}
          showCreateButton={false}
          onCreated={() => setReloadKey((current) => current + 1)}
        />
      )}
    </section>
  );
}

function InventoryStockEditorSheet({
  mode,
  open,
  assignment,
  inventories,
  defaultInventoryId,
  isLoadingInventories,
  inventoryLoadError,
  onRetryInventories,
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
  inventories: InventoryRecord[];
  defaultInventoryId: string;
  isLoadingInventories: boolean;
  inventoryLoadError: boolean;
  onRetryInventories: () => void;
  isSaving: boolean;
  availableStocks: StockRecord[];
  isLoadingAvailableStocks: boolean;
  availableStocksError: boolean;
  onRetryAvailableStocks: () => void;
  onOpenChange: (open: boolean) => void;
  onAdd: (values: {
    stockId: string;
    inventoryId: string;
    quantity: number;
  }) => Promise<boolean>;
  onUpdate: (values: { status: StockStatus; quantity: number }) => Promise<boolean>;
}) {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const [inventoryId, setInventoryId] = useState(defaultInventoryId);
  const [stockId, setStockId] = useState("");
  const [quantity, setQuantity] = useState(
    mode === "edit" ? String(assignment?.quantity ?? 0) : "1",
  );
  const [status, setStatus] = useState<StockStatus>(
    assignment?.status ?? "in-stock",
  );
  const [hasError, setHasError] = useState(false);
  const selectedStock = availableStocks.find((stock) => stock._id === stockId);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "edit") {
      const parsedQuantity = Number(quantity);
      if (
        quantity.trim() === "" ||
        !Number.isInteger(parsedQuantity) ||
        parsedQuantity < 0
      ) {
        setHasError(true);
        return;
      }
      setHasError(false);
      if (await onUpdate({ status, quantity: parsedQuantity })) {
        onOpenChange(false);
      }
      return;
    }
    const parsedQuantity = Number(quantity);
    if (
      !inventoryId ||
      !stockId ||
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 0
    ) {
      setHasError(true);
      return;
    }
    setHasError(false);
    if (await onAdd({ inventoryId, stockId, quantity: parsedQuantity })) {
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
                  <label htmlFor="inventory-stock-inventory" className="text-sm font-medium">
                    {t("sections.inventoryStocks.filter.inventory")}
                  </label>
                  <select
                    id="inventory-stock-inventory"
                    value={inventoryId}
                    onChange={(event) => {
                      setInventoryId(event.currentTarget.value);
                      setHasError(false);
                    }}
                    disabled={isLoadingInventories || inventories.length === 0}
                    aria-required="true"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">
                      {isLoadingInventories
                        ? t("sections.inventoryStocks.form.loadingInventories")
                        : t("sections.inventoryStocks.filter.selectInventory")}
                    </option>
                    {inventories.map((inventory) => (
                      <option key={inventory._id} value={inventory._id}>
                        {inventory.name}
                      </option>
                    ))}
                  </select>
                  {inventoryLoadError && (
                    <div className="flex items-center justify-between gap-3">
                      <p role="alert" className="text-sm text-destructive">
                        {t("sections.inventoryStocks.feedback.inventoriesError")}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onRetryInventories}
                      >
                        {t("actions.retry")}
                      </Button>
                    </div>
                  )}
                  {!isLoadingInventories &&
                    !inventoryLoadError &&
                    inventories.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {t("sections.inventoryStocks.form.noInventoriesAvailable")}
                      </p>
                    )}
                  {hasError && !inventoryId && (
                    <p role="alert" className="text-sm text-destructive">
                      {t("sections.inventoryStocks.form.selectInventoryRequired")}
                    </p>
                  )}
                </div>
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
                        {stock.product_id?.productNumber ?? "—"}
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
                {selectedStock && (
                  <section
                  aria-live="polite"
                  className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm"
                  >
                  {t("sections.inventoryStocks.form.availableQuantity", {
                    quantity: formatNumber(
                      selectedStock.total_quantity,
                      locale,
                    ),
                  })}
                  </section>
                )}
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
              <>
                <div className="space-y-2">
                  <label htmlFor="inventory-stock-quantity" className="text-sm font-medium">
                    {t("sections.inventoryStocks.form.quantity")}
                  </label>
                  <Input
                    id="inventory-stock-quantity"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(event.currentTarget.value);
                      setHasError(false);
                    }}
                  />
                  {hasError && (
                    <p role="alert" className="text-sm text-destructive">
                      {t("sections.inventoryStocks.form.validation")}
                    </p>
                  )}
                </div>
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
              </>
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
                  (isLoadingInventories ||
                    inventoryLoadError ||
                    inventories.length === 0 ||
                    isLoadingAvailableStocks ||
                    availableStocks.length === 0))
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
