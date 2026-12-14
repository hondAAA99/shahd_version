"use client";

import { Eye, Pencil, Search, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listAllSpares } from "@/features/maintenance/services/spares-service";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import type { Spare } from "../types/spare";
import {
  maintenanceOrderStatuses,
  type MaintenanceOrder,
  type MaintenanceOrderStatus,
  type MaintenanceOrderSubmitValues,
} from "../types/maintenance-order";
import {
  deleteMaintenanceRepair,
  getMaintenanceRepair,
  listAllMaintenanceRepairs,
  listMaintenanceRepairs,
  type MaintenanceRepairListParams,
  updateMaintenanceRepair,
} from "../services/maintenance-orders-service";
import { DeleteMaintenanceOrderSheet } from "./delete-maintenance-order-sheet";
import { MaintenanceOrderDetailsSheet } from "./maintenance-order-details-sheet";
import { MaintenanceOrderFormSheet } from "./maintenance-order-form-sheet";

export function MaintenanceOrdersManagement() {
  const t = useTranslations("maintenanceOrders");
  const router = useRouter();
  const { token, isLoading: isAuthLoading } = useAuth();
  const [remoteOrders, setRemoteOrders] = useState<MaintenanceOrder[]>([]);
  const [localOrders, setLocalOrders] = useState<MaintenanceOrder[]>([]);
  const [totalRemoteOrders, setTotalRemoteOrders] = useState(0);
  const [totalRemotePages, setTotalRemotePages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [loadedListKey, setLoadedListKey] = useState<string | null>(null);
  const [listRetry, setListRetry] = useState(0);
  const [listError, setListError] = useState("");
  const [spares, setSpares] = useState<Spare[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loadedOptionsKey, setLoadedOptionsKey] = useState<string | null>(null);
  const [optionsError, setOptionsError] = useState("");
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [spareFilter, setSpareFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<MaintenanceOrderStatus | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [formSession, setFormSession] = useState(0);
  const [editorOrder, setEditorOrder] = useState<MaintenanceOrder | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [viewing, setViewing] = useState<MaintenanceOrder | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const detailRequestId = useRef(0);
  const [deleting, setDeleting] = useState<MaintenanceOrder | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [feedback, setFeedback] = useState("");

  const handleOptionsError = useCallback(
    (error: unknown) => {
      const isUnauthorized =
        error instanceof ApiClientError && error.status === 401;
      setOptionsError(
        isUnauthorized ? t("feedback.unauthorized") : t("feedback.optionsError"),
      );
      if (isUnauthorized) {
        router.replace("/access-denied");
      }
    },
    [router, t],
  );

  useEffect(() => {
    if (isAuthLoading || !token) return;

    let active = true;
    const requestKey = `${token}:${optionsRetry}`;
    void Promise.all([listAllSpares(token), listBranchesFromApi(token)])
      .then(([nextSpares, nextBranches]) => {
        if (!active) return;
        setSpares(nextSpares);
        setBranches(nextBranches);
        setOptionsError("");
      })
      .catch((error: unknown) => {
        if (active) handleOptionsError(error);
      })
      .finally(() => {
        if (active) setLoadedOptionsKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [handleOptionsError, isAuthLoading, optionsRetry, token]);

  const isLoadingOptions =
    isAuthLoading ||
    (token !== null && loadedOptionsKey !== `${token}:${optionsRetry}`);

  const listFilters = useMemo<Omit<MaintenanceRepairListParams, "page" | "limit">>(
    () => ({
      ...(branchFilter !== "all" ? { branchId: branchFilter } : {}),
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(dateFrom ? { DateFrom: toDateBoundary(dateFrom, false) } : {}),
      ...(dateTo ? { DateTo: toDateBoundary(dateTo, true) } : {}),
      ...(query.trim() ? { search: query.trim() } : {}),
    }),
    [branchFilter, dateFrom, dateTo, query, statusFilter],
  );
  const listRequestKey = JSON.stringify({
    token,
    page,
    pageSize,
    spareFilter,
    listFilters,
    listRetry,
  });
  const isLoadingList =
    isAuthLoading || (token !== null && loadedListKey !== listRequestKey);

  useEffect(() => {
    if (isAuthLoading || !token) return;

    const authToken = token;
    let active = true;
    async function loadRepairs() {
      try {
        if (spareFilter === "all") {
          const result = await listMaintenanceRepairs(authToken, {
            ...listFilters,
            page,
            limit: pageSize,
          });
          if (!active) return;
          setRemoteOrders(result.items);
          setTotalRemoteOrders(result.totalItems);
          setTotalRemotePages(result.totalPages);
          if (result.page !== page) setPage(result.page);
        } else {
          const records = await listAllMaintenanceRepairs(
            authToken,
            listFilters,
          );
          if (!active) return;
          const matchingRecords = records.filter(
            (record) => record.spareId === spareFilter,
          );
          const totalPages = Math.ceil(matchingRecords.length / pageSize);
          const currentPage = Math.min(page, Math.max(1, totalPages));
          setRemoteOrders(
            matchingRecords.slice(
              (currentPage - 1) * pageSize,
              currentPage * pageSize,
            ),
          );
          setTotalRemoteOrders(matchingRecords.length);
          setTotalRemotePages(totalPages);
          if (currentPage !== page) setPage(currentPage);
        }
        setListError("");
      } catch (error) {
        if (!active) return;
        const isUnauthorized =
          error instanceof ApiClientError && error.status === 401;
        setListError(
          isUnauthorized ? t("feedback.unauthorized") : t("feedback.loadError"),
        );
        if (isUnauthorized) {
          router.replace("/access-denied");
        }
      } finally {
        if (active) setLoadedListKey(listRequestKey);
      }
    }

    void loadRepairs();
    return () => {
      active = false;
    };
  }, [
    isAuthLoading,
    listFilters,
    listRequestKey,
    listRetry,
    page,
    pageSize,
    router,
    spareFilter,
    t,
    token,
  ]);

  const filteredLocalOrders = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return localOrders.filter((order) => {
      const matchesQuery =
        !normalizedQuery ||
        order.clientPhoneNumber.toLocaleLowerCase().includes(normalizedQuery) ||
        order.repairNumber.toLocaleLowerCase().includes(normalizedQuery);
      const orderDate = order.createdAt.slice(0, 10);
      return (
        matchesQuery &&
        (spareFilter === "all" || order.spareId === spareFilter) &&
        (branchFilter === "all" || order.branchId === branchFilter) &&
        (statusFilter === "all" || order.status === statusFilter) &&
        (!dateFrom || orderDate >= dateFrom) &&
        (!dateTo || orderDate <= dateTo)
      );
    });
  }, [
    branchFilter,
    dateFrom,
    dateTo,
    localOrders,
    query,
    spareFilter,
    statusFilter,
  ]);
  const filteredOrders = [
    ...(page === 1 ? filteredLocalOrders : []),
    ...remoteOrders,
  ];
  const totalItems = totalRemoteOrders + filteredLocalOrders.length;
  const totalPages = totalRemotePages;
  const statusOptions = Array.from(
    new Set([
      ...remoteOrders.map((order) => order.status),
      ...localOrders.map((order) => order.status),
      ...(statusFilter === "all" ? [] : [statusFilter]),
    ]),
  );
  const statusLabel = (status: string) => {
    const knownStatus = maintenanceOrderStatuses.find(
      (candidate) => candidate === status,
    );
    return knownStatus ? t(`status.${knownStatus}`) : status;
  };

  function openEditForm(order: MaintenanceOrder) {
    detailRequestId.current += 1;
    setViewing(null);
    setEditorOrder(order);
    setFormSession((session) => session + 1);
    setIsFormOpen(true);
  }

  async function handleSave(
    values: MaintenanceOrderSubmitValues,
  ): Promise<boolean> {
    if (editorOrder && !editorOrder.isLocal) {
      if (!values.branchSpareId || !values.workerId || !token) {
        setFeedback(t("feedback.saveError"));
        return false;
      }

      setIsSaving(true);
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
        setRemoteOrders((current) =>
          current.map((order) =>
            order.id === editorOrder.id
              ? { ...order, ...values }
              : order,
          ),
        );
        setListRetry((retry) => retry + 1);
        setFeedback(t("feedback.updated"));
        return true;
      } catch (error) {
        const isUnauthorized =
          error instanceof ApiClientError && error.status === 401;
        setFeedback(
          isUnauthorized ? t("feedback.unauthorized") : t("feedback.saveError"),
        );
        if (isUnauthorized) {
          router.replace("/access-denied");
        }
        return false;
      } finally {
        setIsSaving(false);
      }
    }

    if (!("spareId" in values)) return false;
    const spare = spares.find((item) => item.id === values.spareId);
    const branch = branches.find((item) => item._id === values.branchId);
    if (!spare || !branch) {
      setFeedback(t("feedback.optionsRequired"));
      return false;
    }

    if (editorOrder) {
      setLocalOrders((current) =>
        current.map((order) =>
          order.id === editorOrder.id
            ? {
                ...order,
                ...values,
                spareName: spare.name,
                branchName: branch.name,
              }
            : order,
        ),
      );
      setFeedback(t("feedback.localUpdated"));
    } else {
      setLocalOrders((current) => [
        {
          ...values,
          id: crypto.randomUUID(),
          repairNumber: `REP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          spareName: spare.name,
          branchName: branch.name,
          createdAt: new Date().toISOString(),
          isLocal: true,
        },
        ...current,
      ]);
      setPage(1);
      setFeedback(t("feedback.localCreated"));
    }
    return true;
  }

  async function handleView(order: MaintenanceOrder) {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setViewing(order);
    setDetailsError("");
    if (order.isLocal) {
      setIsLoadingDetails(false);
      return;
    }
    if (!token) {
      setDetailsError(t("feedback.unauthorized"));
      return;
    }

    setIsLoadingDetails(true);
    try {
      const details = await getMaintenanceRepair(token, order.id);
      if (detailRequestId.current === requestId) setViewing(details);
    } catch (error) {
      if (detailRequestId.current !== requestId) return;
      const isUnauthorized =
        error instanceof ApiClientError && error.status === 401;
      setDetailsError(
        isUnauthorized ? t("feedback.unauthorized") : t("feedback.detailsError"),
      );
      if (isUnauthorized) {
        router.replace("/access-denied");
      }
    } finally {
      if (detailRequestId.current === requestId) setIsLoadingDetails(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      if (deleting.isLocal) {
        setLocalOrders((current) =>
          current.filter((order) => order.id !== deleting.id),
        );
      } else {
        if (!token) {
          setDeleteError(t("feedback.unauthorized"));
          return;
        }
        await deleteMaintenanceRepair(token, deleting.id);
        setListRetry((retry) => retry + 1);
      }
      setFeedback(
        deleting.isLocal ? t("feedback.localDeleted") : t("feedback.deleted"),
      );
      setDeleting(null);
      if (viewing?.id === deleting.id) setViewing(null);
    } catch (error) {
      const isUnauthorized =
        error instanceof ApiClientError && error.status === 401;
      setDeleteError(
        isUnauthorized ? t("feedback.unauthorized") : t("feedback.deleteError"),
      );
      if (isUnauthorized) {
        router.replace("/access-denied");
      }
    } finally {
      setIsDeleting(false);
    }
  }

  function clearFilters() {
    setQuery("");
    setSpareFilter("all");
    setBranchFilter("all");
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const hasActiveFilters =
    Boolean(query.trim()) ||
    spareFilter !== "all" ||
    branchFilter !== "all" ||
    statusFilter !== "all" ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("description")}
          </p>
        </div>
      </div>

      <p className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
        {t("prototypeNotice")}
      </p>

      {optionsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 p-4 text-sm text-destructive"
        >
          <span>{optionsError}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setOptionsError("");
              setOptionsRetry((retry) => retry + 1);
            }}
          >
            {t("actions.retry")}
          </Button>
        </div>
      )}
      {listError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 p-4 text-sm text-destructive"
        >
          <span>{listError}</span>
          <Button
            type="button"
            variant="outline"
            onClick={() => setListRetry((retry) => retry + 1)}
          >
            {t("actions.retry")}
          </Button>
        </div>
      )}
      {feedback && (
        <p role="status" className="text-sm text-muted-foreground">
          {feedback}
        </p>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="space-y-4 border-b border-border p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="relative block min-w-0">
              <span className="sr-only">{t("search.label")}</span>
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
                placeholder={t("search.placeholder")}
                className="ps-9"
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
              {spares.map((spare) => (
                <option key={spare.id} value={spare.id}>
                  {spare.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label={t("filters.branch")}
              value={branchFilter}
              allLabel={t("filters.allBranches")}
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
            <FilterSelect
              label={t("filters.status")}
              value={statusFilter}
              allLabel={t("filters.allStatuses")}
              onChange={(value) => {
                setStatusFilter(value as MaintenanceOrderStatus | "all");
                setPage(1);
              }}
            >
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </FilterSelect>
            <label className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("filters.dateFrom")}
              </span>
              <Input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => {
                  setDateFrom(event.currentTarget.value);
                  setPage(1);
                }}
                aria-label={t("filters.dateFrom")}
              />
            </label>
            <label className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("filters.dateTo")}
              </span>
              <Input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => {
                  setDateTo(event.currentTarget.value);
                  setPage(1);
                }}
                aria-label={t("filters.dateTo")}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t("resultsCount", { count: totalItems })}
            </p>
            {hasActiveFilters && (
              <Button type="button" variant="ghost" onClick={clearFilters}>
                {t("actions.clearFilters")}
              </Button>
            )}
          </div>
        </div>

        {isLoadingList ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            {t("feedback.loading")}
          </p>
        ) : filteredOrders.length > 0 ? (
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-start text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <Column>{t("fields.repairNumber")}</Column>
                    <Column>{t("fields.clientPhoneNumber")}</Column>
                    <Column>{t("fields.status")}</Column>
                    <Column centered>{t("table.actions")}</Column>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <th scope="row" dir="ltr" className="px-4 py-3 text-start font-medium">
                        {order.repairNumber}
                      </th>
                      <td dir="ltr" className="px-4 py-3">{order.clientPhoneNumber}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={order.status}>
                          {statusLabel(order.status)}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.viewNamed", {
                              repairNumber: order.repairNumber,
                            })}
                            onClick={() => void handleView(order)}
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.updateNamed", {
                              repairNumber: order.repairNumber,
                            })}
                            onClick={() => openEditForm(order)}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.deleteNamed", {
                              repairNumber: order.repairNumber,
                            })}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => {
                              setDeleteError("");
                              setDeleting(order);
                            }}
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
          <div className="px-6 py-12 text-center">
            <h3 className="font-medium">
              {totalItems === 0
                ? t("empty.noRecordsTitle")
                : t("empty.noMatchesTitle")}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {totalItems === 0
                ? t("empty.noRecordsDescription")
                : t("empty.noMatchesDescription")}
            </p>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{t("pagination.pageSize")}</span>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.currentTarget.value));
                  setPage(1);
                }}
                className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              >
                {[50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || isLoadingList}
                onClick={() => setPage((current) => current - 1)}
              >
                {t("pagination.previous")}
              </Button>
              <span className="text-sm text-muted-foreground">
                {t("pagination.page", { page, total: totalPages })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoadingList}
                onClick={() => setPage((current) => current + 1)}
              >
                {t("pagination.next")}
              </Button>
            </div>
          </div>
        )}
      </Card>

      <MaintenanceOrderFormSheet
        key={formSession}
        open={isFormOpen}
        order={editorOrder}
        spares={spares}
        branches={branches}
        isLoadingOptions={isLoadingOptions}
        isSaving={isSaving}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSave}
      />
      <MaintenanceOrderDetailsSheet
        order={viewing}
        isLoading={isLoadingDetails}
        errorMessage={detailsError}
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
      <DeleteMaintenanceOrderSheet
        order={deleting}
        errorMessage={deleteError}
        isDeleting={isDeleting}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleting(null);
        }}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

type FilterSelectProps = {
  label: string;
  value: string;
  allLabel: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
};

function FilterSelect({
  label,
  value,
  allLabel,
  onChange,
  children,
}: FilterSelectProps) {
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
