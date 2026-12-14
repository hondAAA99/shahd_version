"use client";

import { Plus, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  createBranchOnApi,
  deleteBranchFromApi,
  getBranchDetailsFromApi,
  listBranchesWithSuppliesFromApi,
  updateBranchOnApi,
} from "../services/branches-api-service";
import { createBranchSupplySnapshot } from "../services/branch-dashboard-api-service";
import type { Branch, BranchSupply } from "../types/branch";
import { BranchInventoryManagement } from "./branch-inventory-management";
import { BranchDetailsSheet } from "./branch-details-sheet";
import { BranchFormSheet } from "./branch-form-sheet";
import { BranchSuppliesHistory } from "./branch-supplies-history";
import { BranchesTable } from "./branches-table";
import { DeleteBranchSheet } from "./delete-branch-sheet";
import { BranchSparesManagement } from "@/features/maintenance/components/branch-spares-management";
import { MaintenanceSpareTransferHistory } from "@/features/maintenance/components/maintenance-spare-transfer-history";
import { SalesEntityStatisticsPanel } from "@/features/dashboard/components/sales-statistics-panel";

type LoadState = "loading" | "ready" | "error";
const branchManagementSections = [
  "branches",
  "salesStatistics",
  "supplies",
  "inventory",
  "branchSpares",
] as const;
type BranchManagementSection = (typeof branchManagementSections)[number];
const branchSpareSections = [
  "branchSparesList",
  "branchSpareTransfers",
] as const;
type BranchSpareSection = (typeof branchSpareSections)[number];

export function BranchesManagement() {
  const t = useTranslations("branchManagement");
  const locale = useLocale();
  const router = useRouter();
  const { token, user } = useAuth();
  const canManage = user?.role === "admin";
  const [section, setSection] =
    useState<BranchManagementSection>("branches");
  const [branchSpareSection, setBranchSpareSection] =
    useState<BranchSpareSection>("branchSparesList");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [supplyHistoryRefreshKey, setSupplyHistoryRefreshKey] = useState(0);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [retryCount, setRetryCount] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [viewingBranch, setViewingBranch] = useState<Branch | null>(null);
  const [viewingSupply, setViewingSupply] = useState<BranchSupply | null>(null);
  const [detailsLoadState, setDetailsLoadState] =
    useState<LoadState>("loading");
  const [detailsError, setDetailsError] = useState("");
  const [deletingBranch, setDeletingBranch] = useState<Branch | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [isSupplying, setIsSupplying] = useState(false);
  const detailsRequestId = useRef(0);

  const handleApiError = useCallback(
    (caught: unknown, fallback = t("states.operationError")) => {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("states.unauthorized")
          : fallback,
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    },
    [router, t],
  );

  const loadBranches = useCallback(async () => {
    if (!token) {
      setBranches([]);
      setLoadState("error");
      setError(t("states.unauthorized"));
      return;
    }

    try {
      const result = await listBranchesWithSuppliesFromApi(token);
      setBranches(result);
      setLoadState("ready");
      setError("");
    } catch (caught) {
      setLoadState("error");
      handleApiError(caught);
    }
  }, [handleApiError, t, token]);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!token) {
        setLoadState("error");
        setError(t("states.unauthorized"));
        return;
      }

      try {
        const result = await listBranchesWithSuppliesFromApi(token);
        if (active) {
          setBranches(result);
          setLoadState("ready");
          setError("");
        }
      } catch (caught) {
        if (active) {
          setLoadState("error");
          handleApiError(caught, t("states.loadError"));
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [handleApiError, retryCount, t, token]);

  function openCreateForm() {
    setEditingBranch(null);
    setEditorOpen(true);
    setFeedback("");
    setError("");
  }

  function openEditForm(branch: Branch) {
    detailsRequestId.current += 1;
    setViewingBranch(null);
    setViewingSupply(null);
    setEditingBranch(branch);
    setEditorOpen(true);
    setFeedback("");
    setError("");
  }

  function closeEditor(open: boolean) {
    setEditorOpen(open);
    if (!open) setEditingBranch(null);
  }

  async function handleSave(name: string) {
    if (!token || !canManage) return;
    try {
      if (editingBranch) {
        await updateBranchOnApi(token, editingBranch._id, name);
        setFeedback(t("feedback.updated"));
      } else {
        await createBranchOnApi(token, name);
        setFeedback(t("feedback.created"));
      }
      setError("");
      closeEditor(false);
      await loadBranches();
    } catch (caught) {
      handleApiError(caught);
    }
  }

  async function handleDelete() {
    if (!deletingBranch || !token || !canManage) return;

    try {
      await deleteBranchFromApi(token, deletingBranch._id);
      setFeedback(t("feedback.deleted"));
      setError("");
      setDeletingBranch(null);
      detailsRequestId.current += 1;
      setViewingBranch(null);
      setViewingSupply(null);
      await loadBranches();
    } catch (caught) {
      handleApiError(caught);
    }
  }

  async function openDetails(branch: Branch) {
    const requestId = ++detailsRequestId.current;
    setViewingBranch(branch);
    setViewingSupply(null);
    setDetailsLoadState("loading");
    setDetailsError("");

    if (!token) {
      setDetailsLoadState("error");
      setDetailsError(t("states.unauthorized"));
      return;
    }

    try {
      const details = await getBranchDetailsFromApi(token, branch._id);
      if (requestId !== detailsRequestId.current) return;
      setViewingBranch(details.branch);
      setViewingSupply(details.supply);
      setDetailsLoadState("ready");
      setFeedback("");
      setError("");
    } catch (caught) {
      if (requestId !== detailsRequestId.current) return;
      setDetailsLoadState("error");
      setDetailsError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("states.unauthorized")
          : t("details.loadError"),
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  async function handleSupply() {
    if (!token || !viewingBranch || !canManage || isSupplying) return;
    setIsSupplying(true);
    setError("");
    try {
      await createBranchSupplySnapshot(token, viewingBranch._id);
      await loadBranches();
      setSupplyHistoryRefreshKey((current) => current + 1);
      await openDetails(viewingBranch);
      setFeedback(t("feedback.supplied"));
    } catch (caught) {
      handleApiError(caught);
    } finally {
      setIsSupplying(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex items-end justify-between gap-6">
        <div>
          <h1 className="type-page-title">{t("title")}</h1>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        {canManage && section === "branches" && (
          <Button type="button" onClick={openCreateForm}>
            <Plus aria-hidden="true" />
            {t("actions.add")}
          </Button>
        )}
      </header>

      {feedback && (
        <p role="status" className="text-sm text-success">
          {feedback}
        </p>
      )}

      {error && loadState === "ready" && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <nav
        role="tablist"
        aria-label={t("sections.label")}
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {branchManagementSections.map((item, index) => (
          <button
            key={item}
            id={`branches-tab-${item}`}
            type="button"
            role="tab"
            aria-selected={section === item}
            aria-controls={`branches-panel-${item}`}
            onClick={() => {
              setSection(item);
            }}
            onKeyDown={(event) => {
              const nextKey = event.key === (locale === "ar" ? "ArrowLeft" : "ArrowRight");
              const previousKey = event.key === (locale === "ar" ? "ArrowRight" : "ArrowLeft");
              const nextIndex = nextKey
                ? (index + 1) % branchManagementSections.length
                : previousKey
                  ? (index - 1 + branchManagementSections.length) %
                    branchManagementSections.length
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? branchManagementSections.length - 1
                      : null;
              if (nextIndex !== null) {
                event.preventDefault();
                setSection(branchManagementSections[nextIndex]);
                event.currentTarget.parentElement
                  ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]
                  ?.focus();
              }
            }}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              section === item
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(`sections.${item}`)}
          </button>
        ))}
      </nav>

      <div
        id="branches-panel-branches"
        role="tabpanel"
        aria-labelledby="branches-tab-branches"
        hidden={section !== "branches"}
      >
        {section === "branches" && loadState === "loading" ? (
          <Card
            aria-label={t("states.loading")}
            className="min-h-64 items-center justify-center"
          >
            <p className="text-sm text-muted-foreground" role="status">
              {t("states.loading")}
            </p>
          </Card>
        ) : section === "branches" && loadState === "error" ? (
          <Card className="min-h-64 items-center justify-center text-center">
            <p role="alert" className="text-sm text-destructive">
              {error || t("states.loadError")}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setLoadState("loading");
                setRetryCount((count) => count + 1);
              }}
            >
              <RefreshCw aria-hidden="true" />
              {t("actions.retry")}
            </Button>
          </Card>
        ) : section === "branches" ? (
          <BranchesTable
            branches={branches}
            canManage={canManage}
            onAdd={openCreateForm}
            onView={openDetails}
            onEdit={openEditForm}
            onDelete={(branch) => {
              setDeletingBranch(branch);
              setFeedback("");
              setError("");
            }}
          />
        ) : null}
      </div>
      <div
        id="branches-panel-supplies"
        role="tabpanel"
        aria-labelledby="branches-tab-supplies"
        hidden={section !== "supplies"}
      >
        {section === "supplies" && (
          <BranchSuppliesHistory
            branches={branches}
            canManage={canManage}
            token={token}
            refreshKey={supplyHistoryRefreshKey}
          />
        )}
      </div>
      <div
        id="branches-panel-salesStatistics"
        role="tabpanel"
        aria-labelledby="branches-tab-salesStatistics"
        hidden={section !== "salesStatistics"}
      >
        {section === "salesStatistics" && (
          <SalesEntityStatisticsPanel scope="branches" />
        )}
      </div>
      <div
        id="branches-panel-inventory"
        role="tabpanel"
        aria-labelledby="branches-tab-inventory"
        hidden={section !== "inventory"}
      >
        {section === "inventory" && <BranchInventoryManagement />}
      </div>
      <div
        id="branches-panel-branchSpares"
        role="tabpanel"
        aria-labelledby="branches-tab-branchSpares"
        hidden={section !== "branchSpares"}
      >
        {section === "branchSpares" && (
          <>
            <nav
              role="tablist"
              aria-label={t("sections.branchSpareSectionsLabel")}
              className="flex gap-1 overflow-x-auto border-b border-border"
            >
              {branchSpareSections.map((item, index) => (
                <button
                  key={item}
                  id={`branch-spares-tab-${item}`}
                  type="button"
                  role="tab"
                  aria-selected={branchSpareSection === item}
                  aria-controls={`branch-spares-panel-${item}`}
                  onClick={() => setBranchSpareSection(item)}
                  onKeyDown={(event) => {
                    const nextKey =
                      locale === "ar" ? "ArrowLeft" : "ArrowRight";
                    const previousKey =
                      locale === "ar" ? "ArrowRight" : "ArrowLeft";
                    const nextIndex =
                      event.key === nextKey
                        ? (index + 1) % branchSpareSections.length
                        : event.key === previousKey
                          ? (index - 1 + branchSpareSections.length) %
                            branchSpareSections.length
                          : event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? branchSpareSections.length - 1
                              : null;

                    if (nextIndex !== null) {
                      event.preventDefault();
                      setBranchSpareSection(branchSpareSections[nextIndex]);
                      event.currentTarget.parentElement
                        ?.querySelectorAll<HTMLButtonElement>(
                          '[role="tab"]',
                        )[nextIndex]
                        ?.focus();
                    }
                  }}
                  className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    branchSpareSection === item
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t(`sections.${item}`)}
                </button>
              ))}
            </nav>
            <div
              id="branch-spares-panel-branchSparesList"
              role="tabpanel"
              aria-labelledby="branch-spares-tab-branchSparesList"
              hidden={branchSpareSection !== "branchSparesList"}
            >
              {branchSpareSection === "branchSparesList" && (
                <BranchSparesManagement />
              )}
            </div>
            <div
              id="branch-spares-panel-branchSpareTransfers"
              role="tabpanel"
              aria-labelledby="branch-spares-tab-branchSpareTransfers"
              hidden={branchSpareSection !== "branchSpareTransfers"}
            >
              {branchSpareSection === "branchSpareTransfers" && (
                <MaintenanceSpareTransferHistory kind="branch" />
              )}
            </div>
          </>
        )}
      </div>

      {canManage && (
        <BranchFormSheet
          key={`${editorOpen}:${editingBranch?._id ?? "new"}`}
          open={editorOpen}
          branch={editingBranch}
          onOpenChange={closeEditor}
          onSubmit={handleSave}
        />
      )}
      <BranchDetailsSheet
        branch={viewingBranch}
        supply={viewingSupply}
        loadState={detailsLoadState}
        error={detailsError}
        canManage={canManage}
        isSupplying={isSupplying}
        onOpenChange={(open) => {
          if (!open) {
            detailsRequestId.current += 1;
            setViewingBranch(null);
            setViewingSupply(null);
          }
        }}
        onRetry={() => {
          if (viewingBranch) void openDetails(viewingBranch);
        }}
        onEdit={openEditForm}
        onDelete={(branch) => {
          detailsRequestId.current += 1;
          setViewingBranch(null);
          setViewingSupply(null);
          setDeletingBranch(branch);
        }}
        onSupply={() => void handleSupply()}
      />
      {canManage && (
        <DeleteBranchSheet
          branch={deletingBranch}
          onOpenChange={(open) => {
            if (!open) setDeletingBranch(null);
          }}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
