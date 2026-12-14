"use client";

import { ArrowLeftRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listAllInventories } from "@/features/inventory/services/inventory-record-service";
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import type { StockStatus } from "@/features/inventory/types/stock";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  createInventorySpare,
  deleteInventorySpare,
  getInventorySpare,
  listAllInventorySpares,
  listInventorySpares,
  transferInventorySpare,
  updateInventorySpare,
} from "../services/inventory-spares-service";
import { listAllSpares } from "../services/spares-service";
import type {
  InventorySpare,
  InventorySparePage,
} from "../types/inventory-spare";
import type { Spare } from "../types/spare";
import { DeleteInventorySpareSheet } from "./delete-inventory-spare-sheet";
import { InventorySpareDetailsSheet } from "./inventory-spare-details-sheet";
import {
  InventorySpareTransferSheet,
  type InventorySpareTransferValues,
} from "./inventory-spare-transfer-sheet";
import {
  InventorySpareFormSheet,
  type InventorySpareFormValues,
} from "./inventory-spare-form-sheet";
import { InventorySparesTable } from "./inventory-spares-table";

const pageSizes = [50] as const;

const emptyPage: InventorySparePage = {
  items: [],
  page: 1,
  pageSize: 50,
  totalItems: 0,
  totalPages: 0,
};

export function InventorySparesManagement() {
  const t = useTranslations("maintenanceInventorySpares");
  const router = useRouter();
  const { token, isLoading: isAuthLoading } = useAuth();
  const [spares, setSpares] = useState<Spare[]>([]);
  const [inventories, setInventories] = useState<InventoryRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState(false);
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [sparePage, setSparePage] = useState<InventorySparePage>(emptyPage);
  const [hasAnyRecords, setHasAnyRecords] = useState(false);
  const [query, setQuery] = useState("");
  const [spareFilter, setSpareFilter] = useState("all");
  const [inventoryFilter, setInventoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StockStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [reloadKey, setReloadKey] = useState(0);
  const [editorMode, setEditorMode] = useState<"restock" | "edit" | null>(null);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [editing, setEditing] = useState<InventorySpare | null>(null);
  const [viewing, setViewing] = useState<InventorySpare | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [deleting, setDeleting] = useState<InventorySpare | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<
    "success" | "error" | null
  >(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const listRequestId = useRef(0);
  const detailRequestId = useRef(0);
  const isOptionsLoading =
    isAuthLoading || (token !== null && isLoadingOptions);
  const hasClientFilters =
    spareFilter !== "all" ||
    inventoryFilter !== "all" ||
    statusFilter !== "all";

  const handleApiError = useCallback(
    (error: unknown, fallbackMessage: string) => {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : fallbackMessage,
      );
      setFeedbackStatus("error");
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    },
    [router, t],
  );

  const loadTransferAvailableQuantity = useCallback(
    async (inventoryId: string, spareId: string) => {
      if (!token) {
        const error = new ApiClientError("Unauthorized.", 401);
        handleApiError(error, t("transfer.availableQuantityError"));
        throw error;
      }

      try {
        const records = await listAllInventorySpares(token, { inventoryId });
        return (
          records.find((record) => record.spareId === spareId)?.quantity ?? 0
        );
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 401) {
          handleApiError(error, t("transfer.availableQuantityError"));
        }
        throw error;
      }
    },
    [handleApiError, t, token],
  );

  useEffect(() => {
    if (!token) return;

    let active = true;
    void Promise.allSettled([
      listAllSpares(token),
      listAllInventories(token),
      listBranchesFromApi(token),
    ])
      .then(([sparesResult, inventoriesResult, branchesResult]) => {
        if (!active) return;

        if (sparesResult.status === "fulfilled") {
          setSpares(sparesResult.value);
        }
        if (inventoriesResult.status === "fulfilled") {
          setInventories(inventoriesResult.value);
        }
        if (branchesResult.status === "fulfilled") {
          setBranches(branchesResult.value);
        }

        const failedResult = [
          sparesResult,
          inventoriesResult,
          branchesResult,
        ].find((result) => result.status === "rejected");
        if (failedResult?.status === "rejected") {
          setOptionsError(true);
          handleApiError(failedResult.reason, t("feedback.optionsError"));
        } else {
          setOptionsError(false);
          setFeedback("");
          setFeedbackStatus(null);
        }
      })
      .finally(() => {
        if (active) setIsLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [handleApiError, optionsRetry, t, token]);

  const loadPage = useCallback(async () => {
    const requestId = listRequestId.current + 1;
    listRequestId.current = requestId;

    if (isAuthLoading) return;

    if (!token) {
      setSparePage(emptyPage);
      setHasAnyRecords(false);
      setHasLoaded(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(false);
    const name = query.trim() || undefined;

    try {
      if (hasClientFilters) {
        const allRecords = await listAllInventorySpares(token, { name });
        if (listRequestId.current !== requestId) return;

        const filteredRecords = allRecords.filter((record) => {
          const matchesSpare =
            spareFilter === "all" || record.spareId === spareFilter;
          const matchesInventory =
            inventoryFilter === "all" ||
            record.inventoryId === inventoryFilter;
          const matchesStatus =
            statusFilter === "all" || record.status === statusFilter;
          return matchesSpare && matchesInventory && matchesStatus;
        });
        const totalItems = filteredRecords.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
        const currentPage = Math.min(page, totalPages);

        setSparePage({
          items: filteredRecords.slice(
            (currentPage - 1) * pageSize,
            currentPage * pageSize,
          ),
          page: currentPage,
          pageSize,
          totalItems,
          totalPages: totalItems === 0 ? 0 : totalPages,
        });
        setHasAnyRecords(allRecords.length > 0);
        if (currentPage !== page) setPage(currentPage);
      } else {
        const result = await listInventorySpares(token, {
          ...(name ? { name } : {}),
          page,
          limit: pageSize,
        });
        if (listRequestId.current !== requestId) return;
        setSparePage(result);
        setHasAnyRecords(result.totalItems > 0);
        setPage(result.page);
      }
    } catch (error) {
      if (listRequestId.current === requestId) {
        setLoadError(true);
        handleApiError(error, t("feedback.loadError"));
      }
    } finally {
      if (listRequestId.current === requestId) {
        setIsLoading(false);
        setHasLoaded(true);
      }
    }
  }, [
    handleApiError,
    hasClientFilters,
    isAuthLoading,
    inventoryFilter,
    page,
    pageSize,
    query,
    spareFilter,
    statusFilter,
    t,
    token,
  ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPage();
  }, [loadPage, reloadKey]);

  const totalPages = Math.max(1, sparePage.totalPages);
  const currentPage = Math.min(sparePage.page, totalPages);

  function clearFeedback() {
    setFeedback("");
    setFeedbackStatus(null);
  }

  function clearFilters() {
    clearFeedback();
    setQuery("");
    setSpareFilter("all");
    setInventoryFilter("all");
    setStatusFilter("all");
    setPage(1);
  }

  function closeEditor(open: boolean) {
    if (open) return;
    setEditorMode(null);
    setEditing(null);
  }

  function closeDetails(open: boolean) {
    if (open) return;
    detailRequestId.current += 1;
    setViewing(null);
    setIsLoadingDetails(false);
  }

  async function handleView(record: InventorySpare) {
    if (!token) {
      handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return;
    }

    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setIsLoadingDetails(true);
    clearFeedback();

    try {
      const details = await getInventorySpare(token, record.id);
      if (detailRequestId.current === requestId) {
        setViewing(details);
        clearFeedback();
      }
    } catch (error) {
      if (detailRequestId.current === requestId) {
        handleApiError(error, t("feedback.detailsError"));
      }
    } finally {
      if (detailRequestId.current === requestId) {
        setIsLoadingDetails(false);
      }
    }
  }

  async function saveAssignment(
    values: InventorySpareFormValues,
  ): Promise<boolean> {
    if (!token) {
      handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return false;
    }

    setIsSaving(true);
    try {
      if (values.mode === "restock") {
        await createInventorySpare(token, {
          spareId: values.spareId,
          inventoryId: values.inventoryId,
          quantity: values.quantity,
        });
        setFeedback(t("feedback.restocked"));
        setQuery("");
        setSpareFilter("all");
        setInventoryFilter("all");
        setStatusFilter("all");
      } else if (editing) {
        await updateInventorySpare(token, editing.id, {
          quantity: values.quantity,
        });
        setFeedback(t("feedback.updated"));
      }

      setFeedbackStatus("success");
      setPage(1);
      setReloadKey((current) => current + 1);
      closeEditor(false);
      return true;
    } catch (error) {
      handleApiError(error, t("feedback.saveError"));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function removeAssignment() {
    if (!deleting || !token) {
      if (!token) handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return;
    }

    setIsDeleting(true);
    try {
      await deleteInventorySpare(token, deleting.id);
      setDeleting(null);
      setFeedback(t("feedback.deleted"));
      setFeedbackStatus("success");
      const nextPage =
        currentPage > 1 && sparePage.items.length === 1
          ? currentPage - 1
          : currentPage;
      setPage(nextPage);
      setReloadKey((current) => current + 1);
    } catch (error) {
      handleApiError(error, t("feedback.deleteError"));
    } finally {
      setIsDeleting(false);
    }
  }

  async function submitTransfer(
    values: InventorySpareTransferValues,
  ): Promise<boolean> {
    if (!token) {
      handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return false;
    }

    setIsTransferring(true);
    try {
      await transferInventorySpare(
        token,
        values.sourceInventoryId,
        values.targetType,
        {
          spareId: values.spareId,
          target: values.targetId,
          quantity: values.quantity,
        },
      );
      setFeedback(
        t(
          values.targetType === "branch"
            ? "feedback.transferredToBranch"
            : "feedback.transferredToInventory",
        ),
      );
      setFeedbackStatus("success");
      setPage(1);
      setReloadKey((current) => current + 1);
      setIsTransferOpen(false);
      return true;
    } catch (error) {
      handleApiError(error, t("feedback.transferError"));
      return false;
    } finally {
      setIsTransferring(false);
    }
  }

  function openRestockForm() {
    setEditing(null);
    setEditorMode("restock");
    clearFeedback();
  }

  function openTransferForm() {
    setIsTransferOpen(true);
    clearFeedback();
  }

  function openEditForm(record: InventorySpare) {
    setViewing(null);
    setEditing(record);
    setEditorMode("edit");
    clearFeedback();
  }

  function changeFilters(update: () => void) {
    clearFeedback();
    update();
    setPage(1);
  }

  return (
    <section className="space-y-5" aria-labelledby="inventory-spares-heading">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 id="inventory-spares-heading" className="text-xl font-semibold">
            {t("title")}
          </h1>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button
            type="button"
            onClick={openRestockForm}
            className="w-full sm:w-auto"
          >
            <Plus aria-hidden="true" />
            {t("actions.restock")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={openTransferForm}
            className="w-full sm:w-auto"
            disabled={
              isOptionsLoading || spares.length === 0 || inventories.length === 0
            }
          >
            <ArrowLeftRight aria-hidden="true" />
            {t("actions.transfer")}
          </Button>
        </div>
      </header>

      {optionsError && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="alert" className="text-sm text-destructive">
            {feedback || t("feedback.optionsError")}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIsLoadingOptions(true);
              setOptionsError(false);
              clearFeedback();
              setOptionsRetry((current) => current + 1);
            }}
          >
            {t("actions.retry")}
          </Button>
        </div>
      )}
      {!optionsError && feedback && (
        <p
          role={feedbackStatus === "error" ? "alert" : "status"}
          className={`text-sm ${
            feedbackStatus === "error" ? "text-destructive" : "text-success"
          }`}
        >
          {feedback}
        </p>
      )}

      {isOptionsLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loadingOptions")}
        </p>
      )}
      {isLoading && !hasLoaded ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loading")}
        </p>
      ) : loadError ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            clearFeedback();
            setIsLoading(true);
            setLoadError(false);
            setReloadKey((current) => current + 1);
          }}
        >
          {t("actions.retry")}
        </Button>
      ) : (
        <div aria-busy={isLoading}>
          {isLoading && (
            <p role="status" className="mb-3 text-sm text-muted-foreground">
              {t("feedback.loading")}
            </p>
          )}
          <InventorySparesTable
            records={sparePage.items}
            spares={spares}
            inventories={inventories}
            page={currentPage}
            pageSize={sparePage.pageSize}
            totalItems={sparePage.totalItems}
            totalPages={totalPages}
            hasRecords={hasAnyRecords}
            query={query}
            spareFilter={spareFilter}
            inventoryFilter={inventoryFilter}
            statusFilter={statusFilter}
            onQueryChange={(value) =>
              changeFilters(() => setQuery(value))
            }
            onSpareFilterChange={(id) =>
              changeFilters(() => setSpareFilter(id))
            }
            onInventoryFilterChange={(id) =>
              changeFilters(() => setInventoryFilter(id))
            }
            onStatusFilterChange={(status) =>
              changeFilters(() => setStatusFilter(status))
            }
            onClearFilters={clearFilters}
            onPageChange={(nextPage) => {
              clearFeedback();
              setPage(nextPage);
            }}
            onPageSizeChange={(value) => {
              const nextPageSize = pageSizes.find((size) => size === value);
              if (nextPageSize !== undefined) {
                changeFilters(() => setPageSize(nextPageSize));
              }
            }}
            onRestock={openRestockForm}
            onView={handleView}
            onEdit={openEditForm}
            onDelete={(record) => {
              setDeleting(record);
              clearFeedback();
            }}
          />
        </div>
      )}

      {isLoadingDetails && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loadingDetails")}
        </p>
      )}

      <InventorySpareFormSheet
        key={`${editorMode ?? "closed"}:${editing?.id ?? "new"}`}
        open={editorMode !== null}
        mode={editorMode ?? "restock"}
        assignment={editing}
        spares={spares}
        inventories={inventories}
        isLoadingOptions={isOptionsLoading}
        isSaving={isSaving}
        errorMessage={
          editorMode && feedbackStatus === "error" ? feedback : ""
        }
        onOpenChange={closeEditor}
        onSubmit={saveAssignment}
      />
      <InventorySpareTransferSheet
        key={isTransferOpen ? "open" : "closed"}
        open={isTransferOpen}
        inventories={inventories}
        branches={branches}
        spares={spares}
        isLoadingOptions={isOptionsLoading}
        isTransferring={isTransferring}
        onLoadAvailableQuantity={loadTransferAvailableQuantity}
        errorMessage={
          isTransferOpen && feedbackStatus === "error" ? feedback : ""
        }
        onOpenChange={setIsTransferOpen}
        onSubmit={submitTransfer}
      />
      <InventorySpareDetailsSheet
        assignment={viewing}
        onOpenChange={closeDetails}
        onEdit={openEditForm}
        onDelete={(record) => {
          setDeleting(record);
          setViewing(null);
        }}
      />
      <DeleteInventorySpareSheet
        assignment={deleting}
        errorMessage={
          deleting && feedbackStatus === "error" ? feedback : ""
        }
        isDeleting={isDeleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={removeAssignment}
      />
    </section>
  );
}
