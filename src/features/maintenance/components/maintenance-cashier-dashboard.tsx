"use client";

import { Eye, LoaderCircle, Pencil, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listBranchWorkers } from "@/features/employees/services/employees-api-service";
import type { BranchSalesman } from "@/features/employees/types/employee";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  deleteMaintenanceRepair,
  getMaintenanceRepair,
  listMaintenanceRepairs,
  updateMaintenanceRepair,
  updateMaintenanceRepairStatus,
  type MaintenanceStatusOperation,
  type MaintenanceRepairPage,
} from "../services/maintenance-orders-service";
import { listAllBranchSpares } from "../services/branch-spares-service";
import type { BranchSpare } from "../types/branch-spare";
import {
  maintenanceOrderStatuses,
  type MaintenanceOrder,
  type MaintenanceOrderStatus,
  type MaintenanceOrderSubmitValues,
} from "../types/maintenance-order";
import { DeleteMaintenanceOrderSheet } from "./delete-maintenance-order-sheet";
import { MaintenanceOrderDetailsSheet } from "./maintenance-order-details-sheet";
import { MaintenanceOrderFormSheet } from "./maintenance-order-form-sheet";
import { MaintenanceRepairOperationDialog } from "./maintenance-repair-operation-dialog";

type LoadState = "loading" | "ready" | "error";
const pageSize = 50;

export function MaintenanceCashierDashboard({ adminMode = false }: { adminMode?: boolean }) {
  const t = useTranslations("maintenanceCashier");
  const orders = useTranslations("maintenanceOrders");
  const router = useRouter();
  const { token, user, isLoading: isAuthLoading } = useAuth();
  const [repairPage, setRepairPage] = useState<MaintenanceRepairPage | null>(null);
  const [spares, setSpares] = useState<BranchSpare[]>([]);
  const [workers, setWorkers] = useState<BranchSalesman[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [isLoadingWorkers, setIsLoadingWorkers] = useState(false);
  const [workersError, setWorkersError] = useState("");
  const workerRequestId = useRef(0);
  const [listState, setListState] = useState<LoadState>("loading");
  const [optionsState, setOptionsState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [listRetry, setListRetry] = useState(0);
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [spareFilter, setSpareFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<MaintenanceOrderStatus | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [isRepairDialogOpen, setIsRepairDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [operationError, setOperationError] = useState("");
  const [activeOperation, setActiveOperation] = useState<{
    repairId: string;
    operation: MaintenanceStatusOperation;
  } | null>(null);
  const [viewing, setViewing] = useState<MaintenanceOrder | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const detailRequestId = useRef(0);
  const [editorOrder, setEditorOrder] = useState<MaintenanceOrder | null>(null);
  const [formSession, setFormSession] = useState(0);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleting, setDeleting] = useState<MaintenanceOrder | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setOrderSearchQuery(orderSearch.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [orderSearch]);

  useEffect(() => {
    if (isAuthLoading) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      if (!token || (user?.role !== "cashier" && !(adminMode && user?.role === "admin")) || (user?.role === "cashier" && !user.branchId)) {
        setOptionsState("error");
        setOptionsError(t("loadError"));
        return;
      }

      setOptionsState("loading");
      setOptionsError("");
      try {
        const [nextSpares, nextBranches] = await Promise.all([
          listAllBranchSpares(
            token,
            user.role === "cashier" ? { branchId: user.branchId } : {},
          ),
          adminMode ? listBranchesFromApi(token) : Promise.resolve([]),
        ]);
        if (!active) return;
        setSpares(nextSpares);
        setBranches(nextBranches);
        setOptionsState("ready");
      } catch (error: unknown) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setOptionsError(t("optionsError"));
        setOptionsState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [adminMode, isAuthLoading, optionsRetry, router, t, token, user?.branchId, user?.role]);

  useEffect(() => {
    if (isAuthLoading) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      if (!token || (user?.role !== "cashier" && !(adminMode && user?.role === "admin")) || (user?.role === "cashier" && !user.branchId)) {
        setListState("error");
        setLoadError(t("loadError"));
        return;
      }

      setListState("loading");
      setLoadError("");
      try {
        const result = await listMaintenanceRepairs(token, {
          page,
          limit: pageSize,
          ...(user.role === "cashier" ? { branchId: user.branchId } : {}),
          ...(adminMode && branchFilter !== "all"
            ? { branchId: branchFilter }
            : {}),
          ...(spareFilter !== "all" ? { spareId: spareFilter } : {}),
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          ...(dateFrom ? { DateFrom: toDateBoundary(dateFrom, false) } : {}),
          ...(dateTo ? { DateTo: toDateBoundary(dateTo, true) } : {}),
          ...(orderSearchQuery
            ? { search: orderSearchQuery }
            : {}),
        });
        if (!active) return;
        setRepairPage(result);
        setPage(result.page);
        setListState("ready");
      } catch (error: unknown) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setLoadError(t("loadError"));
        setListState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [
    adminMode,
    isAuthLoading,
    listRetry,
    page,
    branchFilter,
    dateFrom,
    dateTo,
    orderSearchQuery,
    router,
    spareFilter,
    statusFilter,
    t,
    token,
    user?.branchId,
    user?.role,
  ]);

  const spareFilterOptions = useMemo(() => {
    const uniqueSpares = new Map<string, BranchSpare>();
    for (const spare of spares) {
      if (!uniqueSpares.has(spare.spareId)) {
        uniqueSpares.set(spare.spareId, spare);
      }
    }
    return Array.from(uniqueSpares.values());
  }, [spares]);

  function getStatusLabel(status: string) {
    const knownStatus = maintenanceOrderStatuses.find(
      (candidate) => candidate === status,
    );
    return knownStatus ? orders(`status.${knownStatus}`) : status;
  }

  async function handleView(order: MaintenanceOrder) {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setViewing(order);
    setDetailsError("");
    if (!token) {
      setDetailsError(t("loadError"));
      return;
    }

    setIsLoadingDetails(true);
    try {
      const details = await getMaintenanceRepair(token, order.id);
      if (detailRequestId.current === requestId) setViewing(details);
    } catch (error) {
      if (detailRequestId.current !== requestId) return;
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setDetailsError(t("detailsError"));
    } finally {
      if (detailRequestId.current === requestId) setIsLoadingDetails(false);
    }
  }

  async function handleStatusOperation(
    repair: MaintenanceOrder,
    operation: MaintenanceStatusOperation,
  ) {
    if (activeOperation) return;
    if (!token || (user?.role !== "cashier" && !(adminMode && user?.role === "admin"))) {
      setOperationError(t("sessionExpired"));
      return;
    }

    setActiveOperation({ repairId: repair.id, operation });
    setFeedback("");
    setOperationError("");
    try {
      await updateMaintenanceRepairStatus(token, repair.id, operation);
      setFeedback(t("operationSuccess"));
      setListRetry((current) => current + 1);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setOperationError(
        error instanceof ApiClientError && error.message
          ? error.message
          : t("operationError"),
      );
    } finally {
      setActiveOperation(null);
    }
  }

  const currentPage = repairPage?.page ?? page;
  const totalPages = repairPage?.totalPages ?? 0;
  const visibleRepairs = repairPage?.items ?? [];
  const operationLabels: Record<MaintenanceStatusOperation, string> = {
    complete: t("actions.complete"),
    cancel: t("actions.cancelOperation"),
    delivery: t("actions.deliver"),
  };
  const hasActiveFilters =
    Boolean(orderSearch.trim()) ||
    spareFilter !== "all" ||
    statusFilter !== "all" ||
    (adminMode && branchFilter !== "all") ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  function clearFilters() {
    setOrderSearch("");
    setOrderSearchQuery("");
    setSpareFilter("all");
    setBranchFilter("all");
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  function openEditForm(order: MaintenanceOrder) {
    if (!adminMode) return;
    detailRequestId.current += 1;
    setViewing(null);
    setEditorOrder(order);
    setFormSession((session) => session + 1);
    setIsFormOpen(true);
    setOperationError("");
  }

  async function handleSave(
    values: MaintenanceOrderSubmitValues,
  ): Promise<boolean> {
    if (
      !adminMode ||
      user?.role !== "admin" ||
      !token ||
      !editorOrder ||
      editorOrder.isLocal
    ) {
      setOperationError(t("sessionExpired"));
      return false;
    }

    setIsSaving(true);
    setOperationError("");
    try {
      await updateMaintenanceRepair(token, editorOrder.id, {
        cost: values.cost,
        spareId: values.branchSpareId,
        worker_cost: values.workerCost,
        workerId: values.workerId,
        clientPhoneNumber: values.clientPhoneNumber,
        phoneName: values.phoneName,
        ...(values.comments.trim() ? { comments: values.comments.trim() } : {}),
      });
      setFeedback(t("repairUpdated"));
      setListRetry((current) => current + 1);
      return true;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setOperationError(
        error instanceof ApiClientError && error.message
          ? error.message
          : orders("feedback.saveError"),
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    if (!adminMode || user?.role !== "admin" || !token) {
      setDeleteError(t("sessionExpired"));
      return;
    }

    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteMaintenanceRepair(token, deleting.id);
      setFeedback(orders("feedback.deleted"));
      setDeleting(null);
      if (viewing?.id === deleting.id) setViewing(null);
      if (currentPage > 1 && visibleRepairs.length === 1) {
        setPage(currentPage - 1);
      }
      setListRetry((current) => current + 1);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setDeleteError(
        error instanceof ApiClientError && error.message
          ? error.message
          : orders("feedback.deleteError"),
      );
    } finally {
      setIsDeleting(false);
    }
  }

  async function loadRepairWorkers(branchId: string) {
    const requestId = ++workerRequestId.current;
    if (!token || !branchId) {
      setWorkers([]);
      setWorkersError("");
      setIsLoadingWorkers(false);
      return;
    }
    setIsLoadingWorkers(true);
    setWorkersError("");
    try {
      const nextWorkers = await listBranchWorkers(
        token,
        "maintenance-worker",
        branchId,
      );
      if (requestId === workerRequestId.current) setWorkers(nextWorkers);
    } catch (error: unknown) {
      if (requestId !== workerRequestId.current) return;
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setWorkers([]);
      setWorkersError(t("optionsError"));
    } finally {
      if (requestId === workerRequestId.current) setIsLoadingWorkers(false);
    }
  }

  async function openRepairDialog() {
    setFeedback("");
    setIsRepairDialogOpen(true);
    setWorkers([]);
    setWorkersError("");

    if (adminMode) {
      const initialBranchId = branches.some(
        (branch) => branch._id === selectedBranchId,
      )
        ? selectedBranchId
        : branches[0]?._id ?? "";
      setSelectedBranchId(initialBranchId);
      if (initialBranchId) await loadRepairWorkers(initialBranchId);
      return;
    }

    if (user?.branchId) await loadRepairWorkers(user.branchId);
  }

  function handleBranchChange(branchId: string) {
    setSelectedBranchId(branchId);
    void loadRepairWorkers(branchId);
  }

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="type-page-title">{t("title")}</h1>
          <p className="type-secondary mt-2">
            {adminMode ? orders("description") : t("description")}
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          disabled={optionsState !== "ready"}
          onClick={() => void openRepairDialog()}
        >
          {t("actions.performRepair")}
        </Button>
      </section>

      {feedback && (
        <p role="status" className="text-sm text-muted-foreground">
          {feedback}
        </p>
      )}
      {operationError && !isFormOpen && (
        <p role="alert" className="text-sm text-destructive">
          {operationError}
        </p>
      )}
      {optionsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 p-4 text-sm text-destructive"
        >
          <span>{optionsError}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOptionsRetry((current) => current + 1)}
          >
            {t("actions.retry")}
          </Button>
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="space-y-3 border-b border-border p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="relative flex min-h-10 min-w-0 items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 size-4 text-muted-foreground"
            />
            <Input
              type="search"
              value={orderSearch}
              aria-label={orders("search.label")}
              placeholder={orders("search.placeholder")}
              className="ps-9"
              onChange={(event) => {
                setOrderSearch(event.currentTarget.value);
                setPage(1);
              }}
            />
          </label>
          <FilterSelect
            label={t("filters.spare")}
            value={spareFilter}
            allLabel={t("filters.allSpares")}
            onChange={(value) => {
              setSpareFilter(value);
              setPage(1);
            }}
          >
            {spareFilterOptions.map((spare) => (
              <option key={spare.spareId} value={spare.spareId}>
                {spare.spareName}
              </option>
            ))}
          </FilterSelect>
          {adminMode && (
            <FilterSelect
              label={orders("filters.branch")}
              value={branchFilter}
              allLabel={orders("filters.allBranches")}
              onChange={(value) => {
                setBranchFilter(value);
                setPage(1);
              }}
            >
              {branches.map((branch) => (
                <option key={branch._id} value={branch._id}>
                  {branch.name}
                </option>
              ))}
            </FilterSelect>
          )}
          <FilterSelect
            label={t("filters.status")}
            value={statusFilter}
            allLabel={t("filters.allStatuses")}
            onChange={(value) => {
              setStatusFilter(value as MaintenanceOrderStatus | "all");
              setPage(1);
            }}
          >
            {maintenanceOrderStatuses.map((status) => (
              <option key={status} value={status}>
                {orders(`status.${status}`)}
              </option>
            ))}
          </FilterSelect>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">
              {orders("filters.dateFrom")}
            </span>
            <Input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              aria-label={orders("filters.dateFrom")}
              onChange={(event) => {
                setDateFrom(event.currentTarget.value);
                setPage(1);
              }}
            />
          </label>
          <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <span className="shrink-0 text-sm text-muted-foreground">
              {orders("filters.dateTo")}
            </span>
            <Input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              aria-label={orders("filters.dateTo")}
              onChange={(event) => {
                setDateTo(event.currentTarget.value);
                setPage(1);
              }}
            />
          </label>
          </div>
          {hasActiveFilters && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={clearFilters}
              >
                {orders("actions.clearFilters")}
              </Button>
            </div>
          )}
        </div>

        {listState === "loading" ? (
          <p role="status" className="px-6 py-12 text-center text-sm text-muted-foreground">
            {t("loading")}
          </p>
        ) : listState === "error" ? (
          <div className="space-y-4 px-6 py-12 text-center">
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setListRetry((current) => current + 1)}
            >
              {t("actions.retry")}
            </Button>
          </div>
        ) : visibleRepairs.length > 0 ? (
          <>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[48rem] text-start text-sm">
                  <thead className="bg-muted/40">
                    <tr className="border-b border-border">
                      <Column>{orders("fields.repairNumber")}</Column>
                      <Column>{orders("fields.clientPhoneNumber")}</Column>
                      <Column>{orders("fields.status")}</Column>
                      <Column centered>{orders("table.actions")}</Column>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleRepairs.map((repair) => (
                      <tr
                        key={repair.id}
                        className="transition-colors hover:bg-muted/30"
                      >
                        <th
                          scope="row"
                          dir="ltr"
                          className="px-4 py-3 text-start font-medium"
                        >
                          {repair.repairNumber}
                        </th>
                        <td dir="ltr" className="px-4 py-3">
                          {repair.clientPhoneNumber}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={repair.status}>
                            {getStatusLabel(repair.status)}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {(
                              ["complete", "cancel", "delivery"] as const
                            ).map((operation) => {
                              const isActive =
                                activeOperation?.repairId === repair.id &&
                                activeOperation.operation === operation;
                              const isAllowed =
                                operation === "complete"
                                  ? repair.status === "pending"
                                  : operation === "cancel"
                                    ? ![
                                        "completed",
                                        "cancelled",
                                        "delivered",
                                      ].includes(repair.status)
                                    : repair.status === "completed";
                              return (
                                <Button
                                  key={operation}
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={Boolean(activeOperation) || !isAllowed}
                                  aria-label={operationLabels[operation]}
                                  onClick={() =>
                                    void handleStatusOperation(
                                      repair,
                                      operation,
                                    )
                                  }
                                >
                                  {isActive && (
                                    <LoaderCircle
                                      aria-hidden="true"
                                      className="animate-spin"
                                    />
                                  )}
                                  {operationLabels[operation]}
                                </Button>
                              );
                            })}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={Boolean(activeOperation)}
                              aria-label={orders("actions.viewNamed", {
                                repairNumber: repair.repairNumber,
                              })}
                              onClick={() => void handleView(repair)}
                            >
                              <Eye aria-hidden="true" />
                            </Button>
                            {adminMode && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={Boolean(activeOperation) || isSaving}
                                  aria-label={orders("actions.updateNamed", {
                                    repairNumber: repair.repairNumber,
                                  })}
                                  onClick={() => openEditForm(repair)}
                                >
                                  <Pencil aria-hidden="true" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={Boolean(activeOperation) || isDeleting}
                                  aria-label={orders("actions.deleteNamed", {
                                    repairNumber: repair.repairNumber,
                                  })}
                                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  onClick={() => {
                                    setDeleteError("");
                                    setDeleting(repair);
                                  }}
                                >
                                  <Trash2 aria-hidden="true" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
                <span className="text-sm text-muted-foreground">
                  {orders("pagination.page", {
                    page: currentPage,
                    total: totalPages,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    {orders("pagination.previous")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    {orders("pagination.next")}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="px-6 py-12 text-center">
            <h2 className="font-medium">
              {hasActiveFilters
                ? orders("empty.noMatchesTitle")
                : t("emptyTitle")}
            </h2>
            {hasActiveFilters ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {orders("empty.noMatchesDescription")}
              </p>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {t("emptyDescription")}
              </p>
            )}
          </div>
        )}
      </Card>

      <MaintenanceRepairOperationDialog
        open={isRepairDialogOpen}
        isLoadingOptions={optionsState === "loading" || isLoadingWorkers}
        optionsError={workersError || optionsError}
        branchId={adminMode ? selectedBranchId : user?.branchId ?? ""}
        workers={workers}
        branches={branches}
        selectedBranchId={selectedBranchId}
        showBranchSelect={adminMode}
        onBranchChange={handleBranchChange}
        onRetryWorkers={() => {
          const branchId = adminMode ? selectedBranchId : user?.branchId;
          if (adminMode) void openRepairDialog();
          else if (branchId) void loadRepairWorkers(branchId);
        }}
        onOpenChange={setIsRepairDialogOpen}
        onRepairCreated={(repairNumber) => {
          setFeedback(
            t("repairAdded", {
              repairNumber: String(repairNumber),
            }),
          );
          setListRetry((current) => current + 1);
        }}
      />
      <MaintenanceOrderDetailsSheet
        order={viewing}
        isLoading={isLoadingDetails}
        errorMessage={detailsError}
        canManage={adminMode}
        onOpenChange={(open) => {
          if (!open) {
            detailRequestId.current += 1;
            setIsLoadingDetails(false);
            setViewing(null);
          }
        }}
        onEdit={openEditForm}
        onDelete={(order) => {
          detailRequestId.current += 1;
          setViewing(null);
          setDeleteError("");
          setDeleting(order);
        }}
      />
      <MaintenanceOrderFormSheet
        key={formSession}
        open={isFormOpen}
        order={editorOrder}
        spares={[]}
        branches={branches}
        isLoadingOptions={optionsState === "loading"}
        isSaving={isSaving}
        submitError={isFormOpen ? operationError : ""}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditorOrder(null);
        }}
        onSubmit={handleSave}
      />
      <DeleteMaintenanceOrderSheet
        order={deleting}
        errorMessage={deleteError}
        isDeleting={isDeleting}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleting(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  allLabel,
  onChange,
  children,
}: {
  label: string;
  value: string;
  allLabel: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-input bg-background px-3">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
      >
        <option value="all">{allLabel}</option>
        {children}
      </select>
    </label>
  );
}

function Column({
  children,
  centered = false,
}: {
  children: React.ReactNode;
  centered?: boolean;
}) {
  return (
    <th
      scope="col"
      className={`px-4 py-3.5 font-medium ${centered ? "text-center" : "text-start"}`}
    >
      {children}
    </th>
  );
}

function toDateBoundary(date: string, endOfDay: boolean): string {
  const time = endOfDay ? "T23:59:59.999" : "T00:00:00.000";
  return new Date(`${date}${time}`).toISOString();
}
