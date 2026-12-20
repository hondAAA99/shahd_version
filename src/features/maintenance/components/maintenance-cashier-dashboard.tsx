"use client";

import { Eye, LoaderCircle, Search } from "lucide-react";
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
  getMaintenanceRepair,
  listMaintenanceRepairs,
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
} from "../types/maintenance-order";
import { MaintenanceOrderDetailsSheet } from "./maintenance-order-details-sheet";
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
  const [isLoadingBranches, setIsLoadingBranches] = useState(false);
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
  const [phoneSearch, setPhoneSearch] = useState("");
  const [phoneSearchQuery, setPhoneSearchQuery] = useState("");
  const [spareFilter, setSpareFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<MaintenanceOrderStatus | "all">("all");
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

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setPhoneSearchQuery(phoneSearch.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [phoneSearch]);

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
        const nextSpares = await listAllBranchSpares(token, user.role === "cashier" ? { branchId: user.branchId } : {});
        if (!active) return;
        setSpares(nextSpares);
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
          ...(spareFilter !== "all" ? { spareId: spareFilter } : {}),
          ...(statusFilter !== "all" ? { status: statusFilter } : {}),
          ...(phoneSearchQuery
            ? { clientPhoneNumber: phoneSearchQuery }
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
    phoneSearchQuery,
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
      if (!token) return;
      setIsLoadingBranches(true);
      try {
        const nextBranches = await listBranchesFromApi(token);
        setBranches(nextBranches);
        const initialBranchId = nextBranches.some(
          (branch) => branch._id === selectedBranchId,
        )
          ? selectedBranchId
          : nextBranches[0]?._id ?? "";
        setSelectedBranchId(initialBranchId);
        if (initialBranchId) await loadRepairWorkers(initialBranchId);
      } catch (error: unknown) {
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setWorkersError(t("optionsError"));
      } finally {
        setIsLoadingBranches(false);
      }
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
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        <Button
          type="button"
          size="lg"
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
      {operationError && (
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
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
          <label className="relative flex min-h-10 min-w-0 items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 size-4 text-muted-foreground"
            />
            <Input
              type="search"
              value={phoneSearch}
              aria-label={t("filters.searchClientPhone")}
              placeholder={t("filters.searchClientPhone")}
              className="ps-9"
              onChange={(event) => {
                setPhoneSearch(event.currentTarget.value);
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
              <option key={spare.id} value={spare.id}>
                {spare.spareName}
              </option>
            ))}
          </FilterSelect>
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
              {phoneSearchQuery ? t("noSearchResults") : t("emptyTitle")}
            </h2>
            {!phoneSearchQuery && (
              <p className="mt-2 text-sm text-muted-foreground">
                {t("emptyDescription")}
              </p>
            )}
          </div>
        )}
      </Card>

      <MaintenanceRepairOperationDialog
        open={isRepairDialogOpen}
        isLoadingOptions={optionsState === "loading" || isLoadingBranches || isLoadingWorkers}
        optionsError={workersError || optionsError}
        spares={adminMode && selectedBranchId
          ? spares.filter((spare) => spare.branchId === selectedBranchId)
          : spares}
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
        canManage={false}
        onOpenChange={(open) => {
          if (!open) {
            detailRequestId.current += 1;
            setIsLoadingDetails(false);
            setViewing(null);
          }
        }}
        onEdit={() => {}}
        onDelete={() => {}}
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
