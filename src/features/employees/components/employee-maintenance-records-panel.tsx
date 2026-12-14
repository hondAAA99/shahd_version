"use client";

import { Eye, LoaderCircle, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatDate, formatNumber } from "@/lib/format";
import {
  getMaintenanceRepair,
  listMaintenanceRepairs,
  updateMaintenanceRepairStatus,
  type MaintenanceRepairPage,
  type MaintenanceStatusOperation,
} from "@/features/maintenance/services/maintenance-orders-service";
import {
  maintenanceOrderStatuses,
  type MaintenanceOrder,
} from "@/features/maintenance/types/maintenance-order";
import { MaintenanceOrderDetailsSheet } from "@/features/maintenance/components/maintenance-order-details-sheet";

const pageSize = 20;

export function EmployeeMaintenanceRecordsPanel() {
  const t = useTranslations(
    "employees.employeeDashboard.maintenanceRecords",
  );
  const orders = useTranslations("maintenanceOrders");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, user, isLoading: isAuthLoading } = useAuth();
  const [repairPage, setRepairPage] = useState<MaintenanceRepairPage | null>(
    null,
  );
  const [listState, setListState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [loadError, setLoadError] = useState("");
  const [listRetry, setListRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [phoneSearch, setPhoneSearch] = useState("");
  const [phoneSearchQuery, setPhoneSearchQuery] = useState("");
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
      if (!token || user?.role !== "maintenance-worker" || !user.id) {
        setLoadError(t("states.unauthorized"));
        setListState("error");
        return;
      }

      setListState("loading");
      setLoadError("");
      try {
        const result = await listMaintenanceRepairs(token, {
          page,
          limit: pageSize,
          workerId: user.id,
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
        setLoadError(t("states.loadError"));
        setListState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [
    isAuthLoading,
    listRetry,
    page,
    phoneSearchQuery,
    router,
    t,
    token,
    user?.id,
    user?.role,
  ]);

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
      setDetailsError(t("states.unauthorized"));
      return;
    }

    setIsLoadingDetails(true);
    try {
      const details = await getMaintenanceRepair(token, order.id);
      if (detailRequestId.current === requestId) setViewing(details);
    } catch (error: unknown) {
      if (detailRequestId.current !== requestId) return;
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setDetailsError(t("states.detailsError"));
    } finally {
      if (detailRequestId.current === requestId) setIsLoadingDetails(false);
    }
  }

  async function handleStatusOperation(
    repair: MaintenanceOrder,
    operation: MaintenanceStatusOperation,
  ) {
    if (activeOperation) return;
    if (!token || user?.role !== "maintenance-worker") {
      setOperationError(t("states.unauthorized"));
      return;
    }

    setActiveOperation({ repairId: repair.id, operation });
    setFeedback("");
    setOperationError("");
    try {
      await updateMaintenanceRepairStatus(token, repair.id, operation);
      setFeedback(t("states.operationSuccess"));
      setListRetry((current) => current + 1);
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setOperationError(
        error instanceof ApiClientError && error.message
          ? error.message
          : t("states.operationError"),
      );
    } finally {
      setActiveOperation(null);
    }
  }

  const repairs = repairPage?.items ?? [];
  const currentPage = repairPage?.page ?? page;
  const responsePageSize = repairPage?.pageSize ?? pageSize;
  const totalPages = repairPage?.totalPages ?? 0;
  const totalItems = repairPage?.totalItems ?? 0;
  const firstItem =
    totalItems === 0 ? 0 : (currentPage - 1) * responsePageSize + 1;
  const lastItem = Math.min(currentPage * responsePageSize, totalItems);
  const operationLabels: Record<MaintenanceStatusOperation, string> = {
    complete: t("actions.complete"),
    cancel: t("actions.cancel"),
    delivery: t("actions.deliver"),
  };

  return (
    <div className="space-y-4">
      <header>
        <h2 className="type-section-title">{t("title")}</h2>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>

      <div className="relative max-w-sm">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={phoneSearch}
          aria-label={t("searchPlaceholder")}
          placeholder={t("searchPlaceholder")}
          className="ps-9"
          onChange={(event) => {
            setPhoneSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>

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

      <Card className="gap-0 overflow-hidden p-0">
        {isAuthLoading || listState === "loading" ? (
          <p
            role="status"
            className="px-6 py-12 text-center text-sm text-muted-foreground"
          >
            {t("states.loading")}
          </p>
        ) : listState === "error" ? (
          <div className="space-y-4 px-6 py-12 text-center">
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
            {token && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setListRetry((current) => current + 1)}
              >
                {t("states.retry")}
              </Button>
            )}
          </div>
        ) : repairs.length > 0 ? (
          <>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[64rem] text-start text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <Column>{t("table.repairNumber")}</Column>
                    <Column>{t("table.date")}</Column>
                    <Column>{t("table.branch")}</Column>
                    <Column>{t("table.clientPhone")}</Column>
                    <Column>{t("table.device")}</Column>
                    <Column>{t("table.status")}</Column>
                    <Column centered>{t("table.actions")}</Column>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {repairs.map((repair) => (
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
                      <td className="px-4 py-3">
                        {repair.createdAt
                          ? formatDate(repair.createdAt, locale, {
                              dateStyle: "medium",
                            })
                          : t("table.unavailable")}
                      </td>
                      <td className="px-4 py-3">
                        {repair.branchName || t("table.unavailable")}
                      </td>
                      <td dir="ltr" className="px-4 py-3">
                        {repair.clientPhoneNumber || t("table.unavailable")}
                      </td>
                      <td className="px-4 py-3">
                        {repair.phoneName || t("table.unavailable")}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={repair.status || "unknown"}>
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
                                  void handleStatusOperation(repair, operation)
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
                            aria-label={t("table.viewNamed", {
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
            </CardContent>
            <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {t("pagination.range", {
                  from: formatNumber(firstItem, locale),
                  to: formatNumber(lastItem, locale),
                  total: formatNumber(totalItems, locale),
                })}
              </p>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  {t("pagination.page", {
                    page: currentPage,
                    total: Math.max(totalPages, 1),
                  })}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((current) => current - 1)}
                  >
                    {t("pagination.previous")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={totalPages === 0 || currentPage >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    {t("pagination.next")}
                  </Button>
                </div>
              </div>
            </footer>
          </>
        ) : (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            {phoneSearchQuery ? t("states.noSearchResults") : t("states.empty")}
          </p>
        )}
      </Card>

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
      className={`px-4 py-3.5 font-medium ${
        centered ? "text-center" : "text-start"
      }`}
    >
      {children}
    </th>
  );
}
