"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listAllInventories } from "@/features/inventory/services/inventory-record-service";
import { listInventoryStocks } from "@/features/inventory/services/inventory-stock-service";
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import type { InventoryStockRecord } from "@/features/inventory/types/inventory-stock";
import { listProductItems } from "@/features/products/services/products-service";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import type {
  TransferFormValues,
  TransferItem,
  TransferProductReference,
} from "../types/transfer";
import {
  createTransfer,
  deleteTransfer,
  getTransfer,
  listTransfers,
  resolveTransferProduct,
  updateTransfer,
} from "../services/transfers-service";
import { DeleteTransferSheet } from "./delete-transfer-sheet";
import { TransferDetailsSheet } from "./transfer-details-sheet";
import { TransferFormSheet } from "./transfer-form-sheet";
import { TransfersTable } from "./transfers-table";

const pageSizes = [50] as const;
const productLookupPageSize = 100;

function toDateBoundary(date: string, endOfDay: boolean) {
  return new Date(
    `${date}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`,
  ).toISOString();
}

async function loadInventoryAssignments(
  token: string,
): Promise<InventoryStockRecord[]> {
  const firstPage = await listInventoryStocks(token, {
    page: 1,
    limit: productLookupPageSize,
  });
  const records = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listInventoryStocks(token, {
      page,
      limit: productLookupPageSize,
    });
    records.push(...result.items);
  }

  return records;
}

async function loadProductOptions(
  token: string,
): Promise<TransferProductReference[]> {
  const firstPage = await listProductItems(token, {
    page: 1,
    limit: productLookupPageSize,
  });
  const products: TransferProductReference[] = firstPage.items.map(
    ({ _id, productName, productNumber, serialNumber }) => ({ _id, productName, productNumber, serialNumber }),
  );

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listProductItems(token, {
      page,
      limit: productLookupPageSize,
    });
    products.push(
      ...result.items.map(({ _id, productName, productNumber, serialNumber }) => ({ _id, productName, productNumber, serialNumber })),
    );
  }

  return products;
}

export function TransfersManagement({
  showCreateButton = true,
  createRequest = 0,
  createOnly = false,
  onCreated,
}: {
  showCreateButton?: boolean;
  createRequest?: number;
  createOnly?: boolean;
  onCreated?: () => void;
} = {}) {
  const t = useTranslations("transfers");
  const router = useRouter();
  const { token, user } = useAuth();
  const canCreate = user?.role === "admin" || user?.role === "inventory-man";
  const canManage = user?.role === "admin";
  const [branches, setBranches] = useState<Branch[]>([]);
  const [inventories, setInventories] = useState<InventoryRecord[]>([]);
  const [products, setProducts] = useState<TransferProductReference[]>([]);
  const [inventoryQuantities, setInventoryQuantities] = useState<
    Record<string, number>
  >({});
  const [isInventoryLoading, setIsInventoryLoading] = useState(true);
  const [inventoryLoadError, setInventoryLoadError] = useState(false);
  const [transfers, setTransfers] = useState({
    items: [] as TransferItem[],
    page: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 1,
  });
  const [targetType, setTargetType] = useState<"branch" | "inventory" | "">("");
  const [targetId, setTargetId] = useState("");
  const [sourceInventoryId, setSourceInventoryId] = useState("");
  const [productId, setProductId] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState<TransferItem | null>(
    null,
  );
  const [viewingTransfer, setViewingTransfer] = useState<TransferItem | null>(
    null,
  );
  const [deletingTransfer, setDeletingTransfer] =
    useState<TransferItem | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLookupsLoading, setIsLookupsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const listRequestId = useRef(0);

  const handleApiError = useCallback(
    (caught: unknown, fallback: string) => {
      const isUnauthorized =
        caught instanceof ApiClientError && caught.status === 401;
      setError(isUnauthorized ? t("feedback.unauthorized") : fallback);
      if (isUnauthorized) {
        router.replace("/access-denied");
      }
    },
    [router, t],
  );

  const loadLookups = useCallback(async () => {
    if (!token) {
      setBranches([]);
      setInventories([]);
      setProducts([]);
      setInventoryQuantities({});
      setLookupError(t("feedback.unauthorized"));
      setIsInventoryLoading(false);
      setIsLookupsLoading(false);
      return;
    }

    try {
      setIsLookupsLoading(true);
      setIsInventoryLoading(true);
      setLookupError("");
      setInventoryLoadError(false);
      const [
        nextBranches,
        nextInventories,
        nextProducts,
        inventoryAssignments,
      ] = await Promise.all([
        listBranchesFromApi(token),
        listAllInventories(token),
        loadProductOptions(token),
        loadInventoryAssignments(token),
      ]);
      setBranches(nextBranches);
      setInventories(nextInventories);
      setProducts(nextProducts);
      const nextQuantities: Record<string, number> = {};
      for (const assignment of inventoryAssignments) {
        if (!assignment.inventoryId || !assignment.productId) continue;
        const key = `${assignment.inventoryId}:${assignment.productId}`;
        nextQuantities[key] =
          (nextQuantities[key] ?? 0) + (assignment.quantity ?? 0);
      }
      setInventoryQuantities(nextQuantities);
    } catch (caught) {
      setInventoryQuantities({});
      setInventoryLoadError(true);
      setLookupError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.optionsError"),
      );
      handleApiError(caught, t("feedback.optionsError"));
    } finally {
      setIsInventoryLoading(false);
      setIsLookupsLoading(false);
    }
  }, [handleApiError, t, token]);

  const loadTransferPage = useCallback(
    async (
      nextPage = page,
      nextPageSize = pageSize,
      nextTargetType = targetType,
      nextTargetId = targetId,
      nextSourceInventoryId = sourceInventoryId,
      nextProductId = productId,
      nextDateFrom = dateFrom,
      nextDateTo = dateTo,
    ) => {
      if (!token) {
        setIsLoading(false);
        setError(t("feedback.unauthorized"));
        return;
      }

      const requestId = ++listRequestId.current;
      try {
        setIsLoading(true);
        setError("");
        const result = await listTransfers(token, {
          page: nextPage,
          limit: nextPageSize,
          targetType: nextTargetType,
          targetId: nextTargetId,
          sourceId: nextSourceInventoryId,
          productId: nextProductId,
          ...(nextDateFrom
            ? { DateFrom: toDateBoundary(nextDateFrom, false) }
            : {}),
          ...(nextDateTo ? { DateTo: toDateBoundary(nextDateTo, true) } : {}),
        });
        if (requestId !== listRequestId.current) return;
        setTransfers({
          ...result,
          items: result.items.map((transfer) =>
            resolveTransferProduct(transfer, products),
          ),
        });
        const lastPage = Math.max(1, result.totalPages);
        if (nextPage > lastPage) {
          setPage(lastPage);
        } else if (result.page !== page) {
          setPage(result.page);
        }
      } catch (caught) {
        if (requestId === listRequestId.current) {
          handleApiError(caught, t("feedback.loadError"));
        }
      } finally {
        if (requestId === listRequestId.current) {
          setIsLoading(false);
        }
      }
    },
    [
      dateFrom,
      dateTo,
      handleApiError,
      page,
      pageSize,
      productId,
      products,
      sourceInventoryId,
      targetId,
      targetType,
      t,
      token,
    ],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    if (createOnly) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadTransferPage(page, pageSize);
  }, [createOnly, dateFrom, dateTo, loadTransferPage, page, pageSize, productId, sourceInventoryId, targetId, targetType]);

  function getTransferTargetName(transfer: TransferItem) {
    const id =
      transfer.targetType === "inventory"
        ? transfer.inventoryId?._id
        : transfer.branchId?._id;
    return (
      (transfer.targetType === "inventory"
        ? inventories.find((inventory) => inventory._id === id)?.name
        : branches.find((branch) => branch._id === id)?.name) ??
      (transfer.targetType === "inventory"
        ? transfer.inventoryId?.name
        : transfer.branchId?.name) ??
      t("details.notAvailable")
    );
  }

  const openCreateForm = useCallback(() => {
    if (!canCreate || isLookupsLoading || lookupError) return;
    setEditingTransfer(null);
    setEditorOpen(true);
    setFeedback("");
    setError("");
  }, [canCreate, isLookupsLoading, lookupError]);

  const lastCreateRequest = useRef(0);
  useEffect(() => {
    if (
      createRequest > 0 &&
      createRequest !== lastCreateRequest.current &&
      canCreate &&
      !isLookupsLoading &&
      !lookupError
    ) {
      lastCreateRequest.current = createRequest;
      openCreateForm();
    }
  }, [canCreate, createRequest, isLookupsLoading, lookupError, openCreateForm]);

  function openEditForm(transfer: TransferItem) {
    if (!canManage || !transfer.branchId?._id || !transfer.productId?._id) return;
    setViewingTransfer(null);
    setEditingTransfer(transfer);
    setEditorOpen(true);
    setFeedback("");
    setError("");
  }

  function closeEditor(open: boolean) {
    setEditorOpen(open);
    if (!open) setEditingTransfer(null);
  }

  async function handleSave(values: TransferFormValues) {
    if (!token || (!editingTransfer && !canCreate) || (editingTransfer && !canManage)) {
      return;
    }

    try {
      setIsSubmitting(true);
      setError("");
      if (editingTransfer) {
        await updateTransfer(token, editingTransfer._id, {
          branchId: values.targetId,
          productId: values.productId,
          quantity: values.quantity,
        });
        setFeedback(t("feedback.updated"));
        setEditorOpen(false);
        setEditingTransfer(null);
        await loadTransferPage(page, pageSize);
      } else {
        if (!values.sourceInventoryId) {
          setError(t("form.validation.sourceInventoryRequired"));
          return;
        }
        await createTransfer(token, {
          sourceInventoryId: values.sourceInventoryId,
          targetType: values.targetType,
          targetId: values.targetId,
          productId: values.productId,
          quantity: values.quantity,
        });
        setFeedback(t("feedback.created"));
        onCreated?.();
        setEditorOpen(false);
        setPage(1);
        if (!createOnly) await loadTransferPage(1, pageSize);
        await loadLookups();
      }
    } catch (caught) {
      handleApiError(caught, t("feedback.saveError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deletingTransfer || !token || !canManage) return;

    try {
      setIsDeleting(true);
      setError("");
      await deleteTransfer(token, deletingTransfer._id);
      setFeedback(t("feedback.deleted"));
      setDeletingTransfer(null);
      setViewingTransfer(null);
      const nextPage =
        transfers.items.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await loadTransferPage(nextPage, pageSize);
    } catch (caught) {
      handleApiError(caught, t("feedback.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleView(transfer: TransferItem) {
    if (!token) return;
    try {
      setIsDetailLoading(true);
      setError("");
      const details = await getTransfer(token, transfer._id);
      const resolvedDetails = resolveTransferProduct(details, products);
      setViewingTransfer({
        ...resolvedDetails,
        timestamp: resolvedDetails.timestamp ?? transfer.timestamp,
      });
    } catch (caught) {
      handleApiError(caught, t("feedback.detailsError"));
    } finally {
      setIsDetailLoading(false);
    }
  }

  function clearFilters() {
    setTargetType("");
    setTargetId("");
    setSourceInventoryId("");
    setProductId("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const canOpenForm =
    canCreate &&
    !isLookupsLoading &&
    !lookupError;

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-6">
      {createOnly && feedback && (
        <p role="status" className="text-sm text-success">
          {feedback}
        </p>
      )}
      {createOnly && (error || lookupError) && (
        <p role="alert" className="text-sm text-destructive">
          {error || lookupError}
        </p>
      )}
      {!createOnly && (
        <>
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="type-page-title">{t("title")}</h1>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        {showCreateButton && canCreate && (
          <Button
            type="button"
            onClick={openCreateForm}
            disabled={!canOpenForm}
            className="w-full sm:w-auto"
          >
            <Plus aria-hidden="true" />
            {t("actions.new")}
          </Button>
        )}
      </header>

      {feedback && (
        <p role="status" className="text-sm text-success">
          {feedback}
        </p>
      )}
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          {!isLoading && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                void loadTransferPage(page, pageSize)
              }
            >
              {t("actions.retry")}
            </Button>
          )}
        </div>
      )}
      {lookupError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">
            {lookupError}
          </p>
          {!isLookupsLoading && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadLookups()}
            >
              {t("actions.retry")}
            </Button>
          )}
        </div>
      )}
      {isLookupsLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loadingOptions")}
        </p>
      )}
      {!isLookupsLoading && !lookupError && inventories.length === 0 && (
        <p role="alert" className="text-sm text-destructive">
          {t("feedback.noInventories")}
        </p>
      )}
      {!isLookupsLoading && !lookupError && branches.length === 0 && (
        <p role="alert" className="text-sm text-destructive">
          {t("feedback.noBranches")}
        </p>
      )}
      {!isLookupsLoading && !lookupError && products.length === 0 && (
        <p role="alert" className="text-sm text-destructive">
          {t("feedback.noProducts")}
        </p>
      )}
      {isDetailLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loadingDetails")}
        </p>
      )}

      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loading")}
        </p>
      ) : error ? null : (
        <TransfersTable
          transfers={transfers}
          branches={branches}
          inventories={inventories}
          products={products}
          targetType={targetType}
          targetId={targetId}
          sourceInventoryId={sourceInventoryId}
          productId={productId}
          dateFrom={dateFrom}
          dateTo={dateTo}
          filtersDisabled={isLoading || isLookupsLoading || Boolean(lookupError)}
          canAdd={canCreate}
          addDisabled={!canOpenForm}
          canEdit={canManage}
          canDelete={canManage}
          onTargetTypeChange={(value) => {
            setTargetType(value);
            setTargetId("");
            setPage(1);
            setFeedback("");
          }}
          onTargetChange={(id) => {
            setTargetId(id);
            setPage(1);
            setFeedback("");
          }}
          onSourceInventoryChange={(id) => {
            setSourceInventoryId(id);
            setPage(1);
            setFeedback("");
          }}
          onProductChange={(id) => {
            setProductId(id);
            setPage(1);
            setFeedback("");
          }}
          onDateFromChange={(value) => {
            setDateFrom(value);
            setPage(1);
            setFeedback("");
          }}
          onDateToChange={(value) => {
            setDateTo(value);
            setPage(1);
            setFeedback("");
          }}
          onClearFilters={clearFilters}
          onPageChange={setPage}
          onPageSizeChange={(value) => {
            const nextPageSize = pageSizes.find((size) => size === value);
            if (nextPageSize !== undefined) {
              setPageSize(nextPageSize);
              setPage(1);
            }
          }}
          onAdd={openCreateForm}
          onView={(transfer) => {
            setFeedback("");
            void handleView(transfer);
          }}
          onEdit={openEditForm}
          onDelete={(transfer) => {
            if (!canManage) return;
            setDeletingTransfer(transfer);
            setFeedback("");
          }}
        />
      )}
        </>
      )}

      <TransferFormSheet
        key={`${editorOpen}:${editingTransfer?._id ?? "new"}`}
        open={editorOpen}
        transfer={editingTransfer}
        branches={branches}
        inventories={inventories}
        products={products}
        inventoryQuantities={inventoryQuantities}
        isInventoryLoading={isInventoryLoading}
        inventoryLoadError={inventoryLoadError}
        isSubmitting={isSubmitting}
        onOpenChange={closeEditor}
        onSubmit={handleSave}
      />
      {!createOnly && (
        <>
          <TransferDetailsSheet
            transfer={viewingTransfer}
            destinationName={
              viewingTransfer
                ? getTransferTargetName(viewingTransfer)
                : t("details.notAvailable")
            }
            canEdit={canManage}
            canDelete={canManage}
            onOpenChange={(open) => {
              if (!open) setViewingTransfer(null);
            }}
            onEdit={openEditForm}
            onDelete={(transfer) => {
              if (!canManage) return;
              setViewingTransfer(null);
              setDeletingTransfer(transfer);
            }}
          />
          <DeleteTransferSheet
            transfer={deletingTransfer}
            destinationName={
              deletingTransfer
                ? getTransferTargetName(deletingTransfer)
                : t("details.notAvailable")
            }
            isDeleting={isDeleting}
            onOpenChange={(open) => {
              if (!open) setDeletingTransfer(null);
            }}
            onConfirm={() => void handleDelete()}
          />
        </>
      )}
    </div>
  );
}
