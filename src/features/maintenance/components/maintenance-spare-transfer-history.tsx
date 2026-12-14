"use client";

import { Eye, LoaderCircle, Pencil, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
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
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listAllInventories } from "@/features/inventory/services/inventory-record-service";
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatDate, formatNumber } from "@/lib/format";
import { listAllSpares } from "../services/spares-service";
import {
  deleteSpareTransferHistory,
  getSpareTransferHistory,
  listSpareTransferHistory,
  type SpareTransferHistoryApiRecord,
  type SpareTransferHistoryKind,
  type UpdateSpareTransferHistoryRequest,
  updateSpareTransferHistory,
} from "../services/spare-transfer-history-service";
import type { Spare } from "../types/spare";

type DisplayRecord = SpareTransferHistoryApiRecord & {
  spareName: string;
  sourceName: string;
  targetName: string;
  targetType?: "branch" | "inventory";
};

type EditValues = {
  spareId: string;
  sourceId: string;
  targetId: string;
  quantity: string;
};

const pageSizes = [50] as const;
const initialEditValues: EditValues = {
  spareId: "",
  sourceId: "",
  targetId: "",
  quantity: "",
};

function relationId(
  relation: SpareTransferHistoryApiRecord["spareId"],
): string {
  return typeof relation === "string" ? relation : relation?._id ?? "";
}

function relationName(
  relation: SpareTransferHistoryApiRecord["spareId"],
): string | undefined {
  return typeof relation === "string" ? undefined : relation?.name;
}

function formatTimestamp(value: string, locale: Locale, fallback: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? formatDate(date, locale, { dateStyle: "medium", timeStyle: "short" })
    : fallback;
}

function toDateBoundary(date: string, endOfDay: boolean): string {
  const time = endOfDay ? "T23:59:59.999" : "T00:00:00.000";
  return new Date(`${date}${time}`).toISOString();
}

function Column({
  children,
  centered = false,
}: {
  children: ReactNode;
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

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  placeholder,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        required
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
    </div>
  );
}

export function MaintenanceSpareTransferHistory({
  kind,
}: {
  kind: SpareTransferHistoryKind;
}) {
  const t = useTranslations("maintenanceTransferHistory");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token, isLoading: isAuthLoading } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [inventories, setInventories] = useState<InventoryRecord[]>([]);
  const [spares, setSpares] = useState<Spare[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [records, setRecords] = useState<SpareTransferHistoryApiRecord[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [targetType, setTargetType] = useState<"branch" | "inventory" | "">("");
  const [targetId, setTargetId] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [spareId, setSpareId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);
  const [viewing, setViewing] = useState<DisplayRecord | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [editor, setEditor] = useState<DisplayRecord | null>(null);
  const [deleting, setDeleting] = useState<DisplayRecord | null>(null);
  const [editValues, setEditValues] = useState(initialEditValues);
  const [validationError, setValidationError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const detailRequestId = useRef(0);

  const sourceOptions =
    kind === "branch"
      ? branches.map((branch) => ({ id: branch._id, name: branch.name }))
      : inventories.map((inventory) => ({
          id: inventory._id,
          name: inventory.name,
        }));
  const targetOptions = useMemo(
    () => [
      ...branches.map((branch) => ({
        id: branch._id,
        name: branch.name,
        type: "branch" as const,
      })),
      ...inventories.map((inventory) => ({
        id: inventory._id,
        name: inventory.name,
        type: "inventory" as const,
      })),
    ],
    [branches, inventories],
  );
  const filteredTargetOptions = useMemo(
    () =>
      targetType
        ? targetOptions.filter((option) => option.type === targetType)
        : [],
    [targetOptions, targetType],
  );
  const visibleRecords = useMemo<DisplayRecord[]>(
    () =>
      records.map((record) => {
        const branchSource =
          kind === "branch"
            ? branches.find((branch) => branch._id === record.sourceId)
            : undefined;
        const inventorySource =
          kind === "inventory"
            ? inventories.find(
                (inventory) => inventory._id === record.sourceId,
              )
            : undefined;
        const targetBranch = branches.find(
          (branch) => branch._id === record.targetId,
        );
        const targetInventory = inventories.find(
          (inventory) => inventory._id === record.targetId,
        );
        const targetType =
          record.targetType ??
          (targetBranch ? "branch" : targetInventory ? "inventory" : undefined);
        const targetName =
          targetType === "branch"
            ? targetBranch?.name ?? record.targetId
            : targetType === "inventory"
              ? targetInventory?.name ?? record.targetId
              : targetBranch && targetInventory
                ? `${t("locations.branch")}: ${targetBranch.name} / ${t("locations.inventory")}: ${targetInventory.name}`
                : targetBranch?.name ?? targetInventory?.name ?? record.targetId;
        const spareId = relationId(record.spareId);

        return {
          ...record,
          targetType,
          spareName:
            relationName(record.spareId) ??
            spares.find((spare) => spare.id === spareId)?.name ??
            (spareId || t("feedback.unavailable")),
          sourceName:
            branchSource?.name ??
            inventorySource?.name ??
            record.sourceId,
          targetName,
        };
      }),
    [branches, inventories, kind, records, spares, t],
  );

  const handleRequestError = useCallback(
    (error: unknown, fallback: string) => {
      const unauthorized =
        error instanceof ApiClientError && error.status === 401;
      if (unauthorized) {
        router.replace("/access-denied");
        return t("feedback.unauthorized");
      }
      return error instanceof ApiClientError && error.message
        ? error.message
        : fallback;
    },
    [router, t],
  );

  useEffect(() => {
    if (isAuthLoading) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      if (!token) {
        setOptionsError(t("feedback.unauthorized"));
        setIsLoadingOptions(false);
        return;
      }

      setIsLoadingOptions(true);
      setOptionsError("");
      try {
        const [nextBranches, nextInventories, nextSpares] = await Promise.all([
          listBranchesFromApi(token),
          listAllInventories(token),
          listAllSpares(token),
        ]);
        if (!active) return;
        setBranches(nextBranches);
        setInventories(nextInventories);
        setSpares(nextSpares);
      } catch (error) {
        if (!active) return;
        setOptionsError(
          handleRequestError(error, t("feedback.optionsError")),
        );
      } finally {
        if (active) setIsLoadingOptions(false);
      }
    });

    return () => {
      active = false;
    };
  }, [handleRequestError, isAuthLoading, optionsRetry, t, token]);

  useEffect(() => {
    if (isAuthLoading) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      if (!token) {
        setLoadError(t("feedback.unauthorized"));
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setLoadError("");
      try {
        const result = await listSpareTransferHistory(token, kind, {
          page,
          limit: pageSize,
          ...(spareId ? { spareId } : {}),
          ...(targetType ? { targetType } : {}),
          ...(targetId ? { targetId } : {}),
          ...(sourceId ? { sourceId } : {}),
          ...(dateFrom
            ? { DateFrom: toDateBoundary(dateFrom, false) }
            : {}),
          ...(dateTo
            ? { DateTo: toDateBoundary(dateTo, true) }
            : {}),
        });
        if (!active) return;
        setRecords(result.items);
        setTotalItems(result.totalItems);
        setTotalPages(result.totalPages);
        if (result.page !== page) setPage(result.page);
      } catch (error) {
        if (!active) return;
        setLoadError(
          handleRequestError(error, t("feedback.loadError")),
        );
      } finally {
        if (active) setIsLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [
    isAuthLoading,
    handleRequestError,
    kind,
    page,
    pageSize,
    targetType,
    targetId,
    sourceId,
    spareId,
    dateFrom,
    dateTo,
    reloadKey,
    t,
    token,
  ]);

  function openEditor(record: DisplayRecord) {
    detailRequestId.current += 1;
    setFeedback("");
    setFeedbackError(false);
    setViewing(null);
    setDetailsError("");
    setValidationError("");
    setEditor(record);
    setEditValues({
      spareId: relationId(record.spareId),
      sourceId: record.sourceId,
      targetId: record.targetId,
      quantity: String(record.quantity),
    });
  }

  function clearFilters() {
    setTargetType("");
    setTargetId("");
    setSourceId("");
    setSpareId("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  async function handleView(record: DisplayRecord) {
    if (!token) {
      setFeedback(t("feedback.unauthorized"));
      setFeedbackError(true);
      return;
    }
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setViewing(record);
    setDetailsError("");
    setIsLoadingDetails(true);
    setFeedback("");
    try {
      const result = await getSpareTransferHistory(
        token,
        kind,
        record._id,
      );
      const branchSource =
        kind === "branch"
          ? branches.find((branch) => branch._id === result.sourceId)
          : undefined;
      const inventorySource =
        kind === "inventory"
          ? inventories.find(
              (inventory) => inventory._id === result.sourceId,
            )
          : undefined;
      const targetBranch = branches.find(
        (branch) => branch._id === result.targetId,
      );
      const targetInventory = inventories.find(
        (inventory) => inventory._id === result.targetId,
      );
      const targetName =
        targetBranch && targetInventory
          ? `${t("locations.branch")}: ${targetBranch.name} / ${t("locations.inventory")}: ${targetInventory.name}`
          : targetBranch?.name ?? targetInventory?.name ?? result.targetId;
      const spareId = relationId(result.spareId);
      if (detailRequestId.current === requestId) {
        setViewing({
          ...result,
          spareName:
            relationName(result.spareId) ??
            spares.find((spare) => spare.id === spareId)?.name ??
            (spareId || t("feedback.unavailable")),
          sourceName:
            branchSource?.name ?? inventorySource?.name ?? result.sourceId,
          targetName,
        });
      }
    } catch (error) {
      if (detailRequestId.current === requestId) {
        setDetailsError(handleRequestError(error, t("feedback.detailsError")));
      }
    } finally {
      if (detailRequestId.current === requestId) setIsLoadingDetails(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || !token || isSaving) return;
    const quantity = Number(editValues.quantity);
    if (
      !editValues.spareId ||
      !editValues.sourceId ||
      !editValues.targetId ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      setValidationError(t("form.validation.required"));
      return;
    }

    const request: UpdateSpareTransferHistoryRequest = {
      spareId: editValues.spareId,
      sourceId: editValues.sourceId,
      targetId: editValues.targetId,
      quantity,
    };

    setIsSaving(true);
    setFeedback("");
    try {
      await updateSpareTransferHistory(token, kind, editor._id, request);
      setEditor(null);
      setViewing(null);
      setFeedback(t("feedback.updated"));
      setFeedbackError(false);
      setReloadKey((current) => current + 1);
    } catch (error) {
      setFeedback(handleRequestError(error, t("feedback.updateError")));
      setFeedbackError(true);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting || !token || isDeleting) return;
    setIsDeleting(true);
    setFeedback("");
    try {
      await deleteSpareTransferHistory(token, kind, deleting._id);
      setDeleting(null);
      setViewing(null);
      setFeedback(t("feedback.deleted"));
      setFeedbackError(false);
      if (visibleRecords.length === 1 && page > 1) {
        setPage((current) => current - 1);
      }
      setReloadKey((current) => current + 1);
    } catch (error) {
      setFeedback(handleRequestError(error, t("feedback.deleteError")));
      setFeedbackError(true);
    } finally {
      setIsDeleting(false);
    }
  }

  const title = kind === "branch" ? t("titles.branch") : t("titles.inventory");

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="border-b border-border p-5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {kind === "branch"
            ? t("descriptions.branch")
            : t("descriptions.inventory")}
        </p>
      </div>
      {feedback && (
        <p
          role={feedbackError ? "alert" : "status"}
          className={`px-5 pt-4 text-sm ${
            feedbackError ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {feedback}
        </p>
      )}
      {optionsError && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <p role="alert" className="text-sm text-destructive">
            {optionsError}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOptionsRetry((current) => current + 1)}
          >
            {t("actions.retry")}
          </Button>
        </div>
      )}
      <div className="space-y-4 border-y border-border p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <label
              htmlFor="inventory-transfer-history-target-type"
              className="text-sm font-medium"
            >
              {t("filters.targetType")}
            </label>
            <select
              id="inventory-transfer-history-target-type"
              value={targetType}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setTargetType(
                  value === "branch" || value === "inventory" ? value : "",
                );
                setTargetId("");
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              <option value="">{t("filters.allTargetTypes")}</option>
              <option value="branch">{t("locations.branch")}</option>
              <option value="inventory">{t("locations.inventory")}</option>
            </select>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="inventory-transfer-history-target"
              className="text-sm font-medium"
            >
              {t("filters.targetName")}
            </label>
            <select
              id="inventory-transfer-history-target"
              value={targetId}
              disabled={!targetType}
              onChange={(event) => {
                setTargetId(event.currentTarget.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">{t("filters.allTargets")}</option>
              {filteredTargetOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="inventory-transfer-history-spare"
              className="text-sm font-medium"
            >
              {t("fields.spare")}
            </label>
            <select
              id="inventory-transfer-history-spare"
              value={spareId}
              onChange={(event) => {
                setSpareId(event.currentTarget.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              <option value="">{t("filters.allSpares")}</option>
              {spares.map((spare) => (
                <option key={spare.id} value={spare.id}>
                  {spare.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="inventory-transfer-history-source"
              className="text-sm font-medium"
            >
              {t("filters.sourceName")}
            </label>
            <select
              id="inventory-transfer-history-source"
              value={sourceId}
              onChange={(event) => {
                setSourceId(event.currentTarget.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
            >
              <option value="">{t("filters.allSources")}</option>
              {sourceOptions.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="inventory-transfer-history-date-from"
              className="text-sm font-medium"
            >
              {t("filters.dateFrom")}
            </label>
            <Input
              id="inventory-transfer-history-date-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.currentTarget.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-2">
            <label
              htmlFor="inventory-transfer-history-date-to"
              className="text-sm font-medium"
            >
              {t("filters.dateTo")}
            </label>
            <Input
              id="inventory-transfer-history-date-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.currentTarget.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        {(targetType || targetId || sourceId || spareId || dateFrom || dateTo) && (
          <Button type="button" variant="ghost" onClick={clearFilters}>
            {t("filters.clear")}
          </Button>
        )}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t("resultsCount", { count: totalItems })}
        </p>
      </div>
      {isLoading || isLoadingOptions ? (
        <p role="status" className="px-6 py-12 text-center text-sm text-muted-foreground">
          {t("feedback.loading")}
        </p>
      ) : loadError ? (
        <div className="space-y-4 px-6 py-12 text-center">
          <p role="alert" className="text-sm text-destructive">
            {loadError}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setReloadKey((current) => current + 1)}
          >
            {t("actions.retry")}
          </Button>
        </div>
      ) : visibleRecords.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted-foreground">
          {t("feedback.empty")}
        </p>
      ) : (
        <>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table
                className={`w-full ${
                  "min-w-[64rem]"
                } text-start text-sm`}
              >
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <Column>{t("fields.source")}</Column>
                    <Column>{t("fields.target")}</Column>
                    <Column>{t("fields.spare")}</Column>
                    <Column centered>{t("fields.quantity")}</Column>
                    <Column>{t("fields.timestamp")}</Column>
                    <Column centered>{t("fields.actions")}</Column>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleRecords.map((record) => (
                    <tr
                      key={record._id}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-4 py-3">{record.sourceName}</td>
                      <td className="px-4 py-3">{record.targetName}</td>
                      <td className="px-4 py-3">{record.spareName}</td>
                      <td
                        dir="ltr"
                        className="px-4 py-3 text-center tabular-nums"
                      >
                        {formatNumber(record.quantity, locale)}
                      </td>
                      <td dir="ltr" className="px-4 py-3">
                        {formatTimestamp(
                          record.createdAt,
                          locale,
                          t("feedback.unavailable"),
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.view")}
                            onClick={() => void handleView(record)}
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                          {kind === "branch" && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.edit")}
                                disabled={
                                  isLoadingOptions || Boolean(optionsError)
                                }
                                onClick={() => openEditor(record)}
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.delete")}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => {
                                  setFeedback("");
                                  setFeedbackError(false);
                                  setDeleting(record);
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
                {t("pagination.page", { page, total: totalPages })}
              </span>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  {t("pagination.pageSize")}
                  <select
                    value={pageSize}
                    onChange={(event) => {
                      setPageSize(Number(event.currentTarget.value) as (typeof pageSizes)[number]);
                      setPage(1);
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2 text-foreground"
                  >
                    {pageSizes.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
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
            </div>
          )}
        </>
      )}

      <Sheet
        open={viewing !== null}
        onOpenChange={(open) => {
          if (!open) {
            detailRequestId.current += 1;
            setIsLoadingDetails(false);
            setViewing(null);
          }
        }}
      >
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
        >
          {viewing && (
            <>
              <SheetHeader className="relative border-b border-border p-6 pe-14">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("actions.close")}
                  onClick={() => setViewing(null)}
                  className="absolute end-3 top-3"
                >
                  <X aria-hidden="true" />
                </Button>
                <SheetTitle>{t("details.title")}</SheetTitle>
                <SheetDescription>{title}</SheetDescription>
              </SheetHeader>
              {isLoadingDetails && (
                <p role="status" className="px-6 pt-5 text-sm text-muted-foreground">
                  {t("feedback.loadingDetails")}
                </p>
              )}
              {detailsError && (
                <p role="alert" className="px-6 pt-5 text-sm text-destructive">
                  {detailsError}
                </p>
              )}
              <dl className="grid gap-5 p-6 sm:grid-cols-2">
                <Detail label={t("fields.spare")} value={viewing.spareName} />
                <Detail label={t("fields.source")} value={viewing.sourceName} />
                <Detail label={t("fields.target")} value={viewing.targetName} />
                <Detail
                  label={t("fields.quantity")}
                  value={formatNumber(viewing.quantity, locale)}
                />
                <Detail
                  label={t("fields.timestamp")}
                  value={formatTimestamp(
                    viewing.createdAt,
                    locale,
                    t("feedback.unavailable"),
                  )}
                />
                {viewing.updatedAt && (
                  <Detail
                    label={t("fields.updatedAt")}
                    value={formatTimestamp(
                      viewing.updatedAt,
                      locale,
                      t("feedback.unavailable"),
                    )}
                  />
                )}
              </dl>
              {kind === "branch" && (
                <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => {
                      detailRequestId.current += 1;
                      setDeleting(viewing);
                      setViewing(null);
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    {t("actions.delete")}
                  </Button>
                  <Button type="button" onClick={() => openEditor(viewing)}>
                    <Pencil aria-hidden="true" />
                    {t("actions.edit")}
                  </Button>
                </SheetFooter>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>

      <Sheet
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open && !isSaving) setEditor(null);
        }}
      >
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
        >
          <form onSubmit={(event) => void handleSave(event)} className="flex min-h-full flex-col">
            <SheetHeader className="border-b border-border p-6 pe-14">
              <SheetTitle>{t("form.title")}</SheetTitle>
              <SheetDescription>{t("form.description")}</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 p-6">
              <SelectField
                id="transfer-history-spare"
                label={t("fields.spare")}
                value={editValues.spareId}
                placeholder={t("form.selectSpare")}
                onChange={(value) =>
                  {
                    setEditValues((current) => ({ ...current, spareId: value }));
                    setValidationError("");
                  }
                }
              >
                {editValues.spareId &&
                  !spares.some((spare) => spare.id === editValues.spareId) && (
                    <option value={editValues.spareId}>
                      {editValues.spareId}
                    </option>
                  )}
                {spares.map((spare) => (
                  <option key={spare.id} value={spare.id}>
                    {spare.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="transfer-history-source"
                label={t("fields.source")}
                value={editValues.sourceId}
                placeholder={t("form.selectSource")}
                onChange={(value) =>
                  {
                    setEditValues((current) => ({
                      ...current,
                      sourceId: value,
                    }));
                    setValidationError("");
                  }
                }
              >
                {editValues.sourceId &&
                  !sourceOptions.some((option) => option.id === editValues.sourceId) && (
                    <option value={editValues.sourceId}>{editValues.sourceId}</option>
                  )}
                {sourceOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="transfer-history-target"
                label={t("fields.target")}
                value={editValues.targetId}
                placeholder={t("form.selectTarget")}
                onChange={(value) =>
                  {
                    setEditValues((current) => ({
                      ...current,
                      targetId: value,
                    }));
                    setValidationError("");
                  }
                }
              >
                {editValues.targetId &&
                  !targetOptions.some((option) => option.id === editValues.targetId) && (
                    <option value={editValues.targetId}>{editValues.targetId}</option>
                  )}
                {targetOptions.map((option) => (
                  <option key={`${option.type}:${option.id}`} value={option.id}>
                    {option.type === "branch"
                      ? t("locations.branchName", { name: option.name })
                      : t("locations.inventoryName", { name: option.name })}
                  </option>
                ))}
              </SelectField>
              <div className="space-y-2">
                <label htmlFor="transfer-history-quantity" className="text-sm font-medium">
                  {t("fields.quantity")}
                </label>
                <Input
                  id="transfer-history-quantity"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={editValues.quantity}
                  onChange={(event) => {
                    setEditValues((current) => ({
                      ...current,
                      quantity: event.currentTarget.value,
                    }));
                    setValidationError("");
                  }}
                />
              </div>
              {validationError && (
                <p role="alert" className="text-sm text-destructive">
                  {validationError}
                </p>
              )}
              {feedbackError && feedback && (
                <p role="alert" className="text-sm text-destructive">
                  {feedback}
                </p>
              )}
            </div>
            <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditor(null)}
                disabled={isSaving}
              >
                {t("actions.cancel")}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                    {t("actions.saving")}
                  </>
                ) : (
                  t("actions.save")
                )}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeleting(null);
        }}
      >
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-full gap-0 p-0 sm:max-w-md"
        >
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>{t("delete.title")}</SheetTitle>
            <SheetDescription>{t("delete.description")}</SheetDescription>
          </SheetHeader>
          {feedbackError && feedback && (
            <p role="alert" className="px-6 pt-4 text-sm text-destructive">
              {feedback}
            </p>
          )}
          <SheetFooter className="flex-row justify-end p-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={isDeleting}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={isDeleting}
            >
              {isDeleting ? t("actions.deleting") : t("actions.delete")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </Card>
  );

}
