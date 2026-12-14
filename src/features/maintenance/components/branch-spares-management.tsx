"use client";

import { ArrowLeftRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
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
  deleteBranchSpare,
  getBranchSpare,
  listAllBranchSpares,
  listBranchSpares,
  transferBranchSpare,
  updateBranchSpare,
} from "../services/branch-spares-service";
import { listAllSpares } from "../services/spares-service";
import type { BranchSpare, BranchSparePage } from "../types/branch-spare";
import type { Spare } from "../types/spare";
import { DeleteBranchSpareSheet } from "./delete-branch-spare-sheet";
import { BranchSpareDetailsSheet } from "./branch-spare-details-sheet";
import {
  BranchSpareTransferSheet,
  type BranchSpareTransferValues,
} from "./branch-spare-transfer-sheet";
import {
  BranchSpareFormSheet,
  type BranchSpareFormValues,
} from "./branch-spare-form-sheet";
import { BranchSparesTable } from "./branch-spares-table";

const pageSizes = [50] as const;

const emptyPage: BranchSparePage = {
  items: [],
  page: 1,
  pageSize: 50,
  totalItems: 0,
  totalPages: 0,
};

export function BranchSparesManagement() {
  const t = useTranslations("maintenanceBranchSpares");
  const router = useRouter();
  const { token, isLoading: isAuthLoading } = useAuth();
  const [spares, setSpares] = useState<Spare[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [inventories, setInventories] = useState<InventoryRecord[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState(false);
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [sparePage, setSparePage] = useState<BranchSparePage>(emptyPage);
  const [hasAnyRecords, setHasAnyRecords] = useState(false);
  const [query, setQuery] = useState("");
  const [spareFilter, setSpareFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StockStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [reloadKey, setReloadKey] = useState(0);
  const [editorMode, setEditorMode] = useState<"edit" | null>(null);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [editing, setEditing] = useState<BranchSpare | null>(null);
  const [viewing, setViewing] = useState<BranchSpare | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [deleting, setDeleting] = useState<BranchSpare | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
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
    branchFilter !== "all" ||
    statusFilter !== "all";

  const handleApiError = useCallback(
    (error: unknown, fallbackMessage: string) => {
      const isUnauthorized =
        error instanceof ApiClientError && error.status === 401;
      setFeedback(
        isUnauthorized ? t("feedback.unauthorized") : fallbackMessage,
      );
      setFeedbackStatus("error");
      if (isUnauthorized) {
        router.replace("/access-denied");
      }
    },
    [router, t],
  );

  const loadTransferAvailableQuantity = useCallback(
    async (branchId: string, spareId: string) => {
      if (!token) {
        const error = new ApiClientError("Unauthorized.", 401);
        handleApiError(error, t("transfer.availableQuantityError"));
        throw error;
      }

      try {
        const records = await listAllBranchSpares(token, { branchId });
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
    if (isAuthLoading || !token) return;

    let active = true;
    void Promise.all([
      listAllSpares(token),
      listBranchesFromApi(token),
      listAllInventories(token),
    ])
      .then(([nextSpares, nextBranches, nextInventories]) => {
        if (!active) return;
        setSpares(nextSpares);
        setBranches(nextBranches);
        setInventories(nextInventories);
        setOptionsError(false);
        setFeedback("");
        setFeedbackStatus(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setOptionsError(true);
        handleApiError(error, t("feedback.optionsError"));
      })
      .finally(() => {
        if (active) setIsLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [handleApiError, optionsRetry, t, token, isAuthLoading]);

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
        const allRecords = (await listAllBranchSpares(token, { name })).map(
          (record) => ({
            ...record,
            spareName: record.spareName || t("missingSpare"),
          }),
        );
        if (listRequestId.current !== requestId) return;

        const selectedSpareName = spares.find(
          (spare) => spare.id === spareFilter,
        )?.name;
        const selectedBranchName = branches.find(
          (branch) => branch._id === branchFilter,
        )?.name;
        const filteredRecords = allRecords.filter((record) => {
          const matchesSpare =
            spareFilter === "all" ||
            record.spareId === spareFilter ||
            (!record.spareId && record.spareName === selectedSpareName);
          const matchesBranch =
            branchFilter === "all" ||
            record.branchId === branchFilter ||
            (!record.branchId && record.branchName === selectedBranchName);
          const matchesStatus =
            statusFilter === "all" || record.status === statusFilter;
          return matchesSpare && matchesBranch && matchesStatus;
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
        const result = await listBranchSpares(token, {
          ...(name ? { name } : {}),
          page,
          limit: pageSize,
        });
        if (listRequestId.current !== requestId) return;
        setSparePage({
          ...result,
          items: result.items.map((record) => ({
            ...record,
            spareName: record.spareName || t("missingSpare"),
          })),
        });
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
    branchFilter,
    handleApiError,
    hasClientFilters,
    isAuthLoading,
    page,
    pageSize,
    query,
    branches,
    spares,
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
    setBranchFilter("all");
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

  async function handleView(record: BranchSpare) {
    if (!token) {
      handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return;
    }

    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setIsLoadingDetails(true);
    clearFeedback();

    try {
      const details = await getBranchSpare(token, record.id);
      if (detailRequestId.current === requestId) {
        setViewing({
          ...details,
          spareName: details.spareName || t("missingSpare"),
        });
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
    values: BranchSpareFormValues,
  ): Promise<boolean> {
    if (!token) {
      handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return false;
    }

    setIsSaving(true);
    try {
      if (!editing) {
        return false;
      }

      await updateBranchSpare(token, editing.id, {
        quantity: values.quantity,
      });
      setFeedback(t("feedback.updated"));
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

  async function submitTransfer(
    values: BranchSpareTransferValues,
  ): Promise<boolean> {
    if (!token) {
      handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return false;
    }

    setIsTransferring(true);
    try {
      await transferBranchSpare(
        token,
        values.sourceBranchId,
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

  async function removeAssignment() {
    if (!deleting || !token) {
      if (!token) handleApiError(new ApiClientError("Unauthorized.", 401), "");
      return;
    }

    setIsDeleting(true);
    try {
      await deleteBranchSpare(token, deleting.id);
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

  function openTransferForm() {
    setIsTransferOpen(true);
    clearFeedback();
  }

  function openEditForm(record: BranchSpare) {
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
    <section className="space-y-5" aria-labelledby="branch-spares-heading">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 id="branch-spares-heading" className="text-xl font-semibold">
            {t("title")}
          </h1>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        <Button
          type="button"
          onClick={openTransferForm}
          className="w-full sm:w-auto"
          disabled={isOptionsLoading || spares.length === 0 || branches.length === 0}
        >
          <ArrowLeftRight aria-hidden="true" />
          {t("actions.transfer")}
        </Button>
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
          <BranchSparesTable
            records={sparePage.items}
            spares={spares}
            branches={branches}
            page={currentPage}
            pageSize={sparePage.pageSize}
            totalItems={sparePage.totalItems}
            totalPages={totalPages}
            hasRecords={hasAnyRecords}
            query={query}
            spareFilter={spareFilter}
            branchFilter={branchFilter}
            statusFilter={statusFilter}
            onQueryChange={(value) => changeFilters(() => setQuery(value))}
            onSpareFilterChange={(id) => changeFilters(() => setSpareFilter(id))}
            onBranchFilterChange={(id) =>
              changeFilters(() => setBranchFilter(id))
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
            onTransfer={openTransferForm}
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

      <BranchSpareFormSheet
        key={`edit:${editing?.id ?? "closed"}`}
        open={editorMode === "edit"}
        assignment={editing}
        isSaving={isSaving}
        errorMessage={
          editorMode && feedbackStatus === "error" ? feedback : ""
        }
        onOpenChange={closeEditor}
        onSubmit={saveAssignment}
      />
      <BranchSpareTransferSheet
        open={isTransferOpen}
        branches={branches}
        inventories={inventories}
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
      <BranchSpareDetailsSheet
        assignment={viewing}
        onOpenChange={closeDetails}
        onEdit={openEditForm}
        onDelete={(record) => {
          setDeleting(record);
          setViewing(null);
        }}
      />
      <DeleteBranchSpareSheet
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
