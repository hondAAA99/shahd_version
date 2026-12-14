"use client";

import { Eye, Pencil, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDate, formatNumber } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type {
  Branch,
  BranchSupplyHistoryRecord,
  BranchSupplyInput,
} from "../types/branch";
import {
  deleteBranchSupplyHistory,
  listBranchSuppliesHistory,
  updateBranchSupplyHistory,
  type SupplyHistoryApiRecord,
} from "../services/branch-dashboard-api-service";

const pageSizes = [50] as const;
const supplyMetricFields = [
  "receiptsTotal",
  "salesTotal",
  "maintenanceSum",
  "maintenanceTotal",
] as const;

type SupplyMetricField = (typeof supplyMetricFields)[number];
type SupplyEditor = { record: BranchSupplyHistoryRecord };

function mapSupplyRecord(
  record: SupplyHistoryApiRecord,
  branches: Branch[],
): BranchSupplyHistoryRecord {
  const branchId =
    typeof record.branchId === "string"
      ? record.branchId
      : record.branchId._id ?? "";
  const branchName =
    typeof record.branchId === "string"
      ? branches.find((branch) => branch._id === branchId)?.name
      : record.branchId.name;

  return {
    ...record,
    branchId: {
      _id: branchId,
      name: branchName ?? branchId,
    },
  };
}

function getLocalDateTimeValue(value?: string): string {
  const date = value ? new Date(value) : new Date();
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatSupplyTimestamp(value: string, locale: Locale): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? formatDate(date, locale, { dateStyle: "medium", timeStyle: "short" })
    : "—";
}

function getLocalDateKey(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function BranchSuppliesHistory({
  branches,
  canManage,
  token,
  refreshKey,
  branchId,
  title,
  description,
}: {
  branches: Branch[];
  canManage: boolean;
  token: string | null;
  refreshKey: number;
  branchId?: string;
  title?: string;
  description?: string;
}) {
  const t = useTranslations("branchManagement.supplies");
  const branchT = useTranslations("branchManagement");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [records, setRecords] = useState<BranchSupplyHistoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [editor, setEditor] = useState<SupplyEditor | null>(null);
  const [viewing, setViewing] = useState<BranchSupplyHistoryRecord | null>(null);
  const [deleting, setDeleting] = useState<BranchSupplyHistoryRecord | null>(null);
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadRecords = useCallback(async () => {
    if (!token) {
      setError(t("feedback.unauthorized"));
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError("");
      const result = await listBranchSuppliesHistory(
        token,
        branchId ? { branchId } : {},
      );
      setRecords(
        result.map(record => mapSupplyRecord(record, branches)),
      );
    } catch (caught) {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.loadError"),
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    } finally {
      setIsLoading(false);
    }
  }, [branchId, branches, router, t, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadRecords();
  }, [loadRecords, refreshKey]);

  const filteredRecords = useMemo(
    () =>
      records.filter((record) => {
        const branchMatches =
          branchFilter === "all" || record.branchId._id === branchFilter;
        const recordDate = getLocalDateKey(record.timestamp);
        const fromMatches = !dateFrom || recordDate >= dateFrom;
        const toMatches = !dateTo || recordDate <= dateTo;
        return branchMatches && fromMatches && toMatches;
      }),
    [branchFilter, dateFrom, dateTo, records],
  );
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const pageRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);
  const start = filteredRecords.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, filteredRecords.length);

  function clearFilters() {
    setBranchFilter("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  async function saveSupply(input: BranchSupplyInput) {
    if (!editor || !token || !canManage || isSaving) return;
    setIsSaving(true);
    setError("");
    try {
      await updateBranchSupplyHistory(token, editor.record._id, {
        receiptsTotal: input.receiptsTotal,
        salesTotal: input.salesTotal,
        maintenanceSum: input.maintenanceSum,
        maintenanceTotal: input.maintenanceTotal,
      });
      await loadRecords();
      setFeedback(t("feedback.updated"));
      setEditor(null);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.updateError"),
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    } finally {
      setIsSaving(false);
    }
  }

  function openEdit(record: BranchSupplyHistoryRecord) {
    setFeedback("");
    setViewing(null);
    setEditor({ record });
  }

  async function confirmDelete() {
    if (!deleting || !token || !canManage) return;
    setError("");
    try {
      await deleteBranchSupplyHistory(token, deleting._id);
      await loadRecords();
      setDeleting(null);
      setViewing(null);
      setFeedback(t("feedback.deleted"));
    } catch (caught) {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.deleteError"),
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="branch-supplies-heading">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 id="branch-supplies-heading" className="text-xl font-semibold">
            {title ?? t("title")}
          </h2>
          <p className="type-secondary mt-2">{description ?? t("description")}</p>
        </div>
      </header>

      {feedback && (
        <p role="status" className="text-sm text-success">
          {feedback}
        </p>
      )}
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button type="button" variant="outline" onClick={() => void loadRecords()}>
            {branchT("actions.retry")}
          </Button>
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5">
          <div
            className={
              branchId
                ? "grid gap-3 sm:grid-cols-2"
                : "grid gap-3 sm:grid-cols-3"
            }
          >
            {!branchId && (
              <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3">
                <span className="shrink-0 text-sm text-muted-foreground">
                  {t("filter.branch")}
                </span>
                <select
                  value={branchFilter}
                  onChange={(event) => {
                    setBranchFilter(event.currentTarget.value);
                    setPage(1);
                  }}
                  aria-label={t("filter.branch")}
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
                >
                  <option value="all">{t("filter.allBranches")}</option>
                  {branches.map((branch) => (
                    <option key={branch._id} value={branch._id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3">
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("filter.dateFrom")}
              </span>
              <Input
                type="date"
                value={dateFrom}
                onChange={(event) => {
                  setDateFrom(event.currentTarget.value);
                  setPage(1);
                }}
                aria-label={t("filter.dateFrom")}
                className="min-w-0 border-0 px-0 shadow-none"
              />
            </label>
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3">
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("filter.dateTo")}
              </span>
              <Input
                type="date"
                value={dateTo}
                onChange={(event) => {
                  setDateTo(event.currentTarget.value);
                  setPage(1);
                }}
                aria-label={t("filter.dateTo")}
                className="min-w-0 border-0 px-0 shadow-none"
              />
            </label>
          </div>
          {(branchFilter !== "all" || dateFrom || dateTo) && (
            <Button
              type="button"
              variant="ghost"
              className="self-start"
              onClick={clearFilters}
            >
              {t("actions.clearFilters")}
            </Button>
          )}
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("resultsCount", { count: filteredRecords.length })}
          </p>
        </div>

        {isLoading ? (
          <p role="status" className="p-8 text-center text-sm text-muted-foreground">
            {t("feedback.loading")}
          </p>
        ) : pageRecords.length > 0 ? (
          <>
            <CardContent className="hidden overflow-x-auto p-0 md:block">
              <table className="w-full min-w-[1050px] text-start text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">{t("table.branch")}</th>
                    <th scope="col" className="px-5 py-3.5 text-start font-medium">{t("table.timestamp")}</th>
                    {supplyMetricFields.map((field) => (
                      <th key={field} scope="col" data-column-align="center" className="px-5 py-3.5 font-medium">
                        {t(`table.${field}`)}
                      </th>
                    ))}
                    <th scope="col" data-column-align="actions" className="px-5 py-3.5 font-medium">
                      {branchT("table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pageRecords.map((record) => (
                    <tr key={record._id} className="hover:bg-muted/30">
                      <th scope="row" className="px-5 py-4 text-start font-medium">{record.branchId.name}</th>
                      <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                        {formatSupplyTimestamp(record.timestamp, locale)}
                      </td>
                      {supplyMetricFields.map((field) => (
                        <td key={field} dir="ltr" data-column-align="center" className="px-5 py-4 tabular-nums">
                          {formatNumber(record[field], locale)}
                        </td>
                      ))}
                      <td data-column-align="actions" className="px-4 py-3">
                        <SupplyRecordActions
                          record={record}
                          canManage={canManage}
                          onView={setViewing}
                          onEdit={openEdit}
                          onDelete={setDeleting}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
            <div className="grid gap-3 p-4 md:hidden">
              {pageRecords.map((record) => (
                <article key={record._id} className="rounded-lg border border-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold">{record.branchId.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatSupplyTimestamp(record.timestamp, locale)}
                      </p>
                    </div>
                    <SupplyRecordActions
                      record={record}
                      canManage={canManage}
                      onView={setViewing}
                      onEdit={openEdit}
                      onDelete={setDeleting}
                    />
                  </div>
                  <dl className="mt-3 grid gap-2 text-sm">
                    {supplyMetricFields.map((field) => (
                      <div key={field} className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{t(`table.${field}`)}</dt>
                        <dd dir="ltr" className="tabular-nums">{formatNumber(record[field], locale)}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
            <footer className="flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>{t("pagination.showing", { start, end, total: filteredRecords.length })}</span>
                <label className="flex items-center gap-2">
                  <span>{t("pagination.pageSize")}</span>
                  <select
                    value={pageSize}
                    onChange={(event) => {
                      const nextSize = pageSizes.find((size) => size === Number(event.currentTarget.value));
                      if (nextSize) {
                        setPageSize(nextSize);
                        setPage(1);
                      }
                    }}
                    className="h-8 rounded-md border border-input bg-background px-2"
                  >
                    {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
                  {t("pagination.previous")}
                </Button>
                <span className="min-w-24 text-center text-sm text-muted-foreground">
                  {t("pagination.page", { page, total: totalPages })}
                </span>
                <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>
                  {t("pagination.next")}
                </Button>
              </div>
            </footer>
          </>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
            <h3 className="text-base font-semibold">{t("empty.title")}</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {records.length > 0 ? t("empty.filteredDescription") : t("empty.description")}
            </p>
          </div>
        )}
      </Card>

      <BranchSupplyFormSheet
        key={`${editor !== null}:${editor?.record?._id ?? "new"}`}
        editor={editor}
        branches={branches}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
        onSubmit={saveSupply}
        isSaving={isSaving}
      />
      <BranchSupplyDetailsSheet
        record={viewing}
        locale={locale}
        canManage={canManage}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
        onEdit={openEdit}
        onDelete={(record) => {
          setViewing(null);
          setDeleting(record);
        }}
      />
      <Sheet
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <SheetContent side={locale === "ar" ? "left" : "right"} className="w-full gap-0 sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{t("delete.title")}</SheetTitle>
            <SheetDescription>
              {t("delete.description", {
                branch: deleting?.branchId.name ?? "",
              })}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {branchT("actions.cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()}>
              <Trash2 aria-hidden="true" />
              {branchT("actions.delete")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </section>
  );
}

function SupplyRecordActions({
  record,
  canManage,
  onView,
  onEdit,
  onDelete,
}: {
  record: BranchSupplyHistoryRecord;
  canManage: boolean;
  onView: (record: BranchSupplyHistoryRecord) => void;
  onEdit: (record: BranchSupplyHistoryRecord) => void;
  onDelete: (record: BranchSupplyHistoryRecord) => void;
}) {
  const t = useTranslations("branchManagement.supplies.actions");
  return (
    <div className="flex shrink-0 justify-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("viewNamed", { name: record.branchId.name })}
        title={t("view")}
        onClick={() => onView(record)}
      >
        <Eye aria-hidden="true" />
      </Button>
      {canManage && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("editNamed", { name: record.branchId.name })}
            title={t("edit")}
            onClick={() => onEdit(record)}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("deleteNamed", { name: record.branchId.name })}
            title={t("delete")}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onDelete(record)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </>
      )}
    </div>
  );
}

function BranchSupplyFormSheet({
  editor,
  branches,
  locale,
  onOpenChange,
  onSubmit,
  isSaving,
}: {
  editor: SupplyEditor | null;
  branches: Branch[];
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: BranchSupplyInput) => void | Promise<void>;
  isSaving: boolean;
}) {
  const t = useTranslations("branchManagement.supplies");
  const branchT = useTranslations("branchManagement");
  const [branchId, setBranchId] = useState(editor?.record.branchId._id ?? "");
  const [timestamp, setTimestamp] = useState(
    getLocalDateTimeValue(editor?.record.timestamp),
  );
  const [metrics, setMetrics] = useState<Record<SupplyMetricField, string>>({
    receiptsTotal: String(editor?.record.receiptsTotal ?? ""),
    salesTotal: String(editor?.record.salesTotal ?? ""),
    maintenanceSum: String(editor?.record.maintenanceSum ?? ""),
    maintenanceTotal: String(editor?.record.maintenanceTotal ?? ""),
  });
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const branch = branches.find((item) => item._id === branchId);
    const values = Object.fromEntries(
      supplyMetricFields.map((field) => [field, Number(metrics[field])]),
    ) as Record<SupplyMetricField, number>;
    const invalidMetric = supplyMetricFields.some(
      (field) =>
        !metrics[field].trim() ||
        !Number.isFinite(values[field]) ||
        values[field] < 0,
    );
    if (!branch || !timestamp || !Number.isFinite(new Date(timestamp).getTime()) || invalidMetric) {
      setError(t("form.validation.required"));
      return;
    }
    setError("");
    onSubmit({
      branchId: { _id: branch._id, name: branch.name },
      timestamp: new Date(timestamp).toISOString(),
      ...values,
    });
  }

  return (
    <Sheet open={editor !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form noValidate onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <SheetHeader className="relative border-b border-border p-6 pe-14">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={branchT("actions.close")}
              title={branchT("actions.close")}
              onClick={() => onOpenChange(false)}
              className="absolute end-3 top-3"
            >
              <X aria-hidden="true" />
            </Button>
            <SheetTitle>
              {t("form.editTitle")}
            </SheetTitle>
            <SheetDescription>{t("form.description")}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            <div className="space-y-2">
              <label htmlFor="branch-supply-branch" className="text-sm font-medium">
                {t("table.branch")}
              </label>
              <select
                id="branch-supply-branch"
                value={branchId}
                disabled
                onChange={(event) => {
                  setBranchId(event.currentTarget.value);
                  setError("");
                }}
                aria-required="true"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="" disabled>{t("form.selectBranch")}</option>
                {branches.map((branch) => (
                  <option key={branch._id} value={branch._id}>{branch.name}</option>
                ))}
              </select>
            </div>
            {supplyMetricFields.map((field) => (
              <div key={field} className="space-y-2">
                <label htmlFor={`branch-supply-${field}`} className="text-sm font-medium">
                  {t(`table.${field}`)}
                </label>
                <Input
                  id={`branch-supply-${field}`}
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={metrics[field]}
                  onChange={(event) => {
                    setMetrics((current) => ({
                      ...current,
                      [field]: event.currentTarget.value,
                    }));
                    setError("");
                  }}
                  aria-required="true"
                  placeholder="0"
                />
              </div>
            ))}
            <div className="space-y-2">
              <label htmlFor="branch-supply-timestamp" className="text-sm font-medium">
                {t("table.timestamp")}
              </label>
              <Input
                id="branch-supply-timestamp"
                type="datetime-local"
                value={timestamp}
                disabled
                onChange={(event) => {
                  setTimestamp(event.currentTarget.value);
                  setError("");
                }}
                aria-required="true"
                dir="ltr"
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {branchT("actions.cancel")}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {branchT("actions.saveChanges")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function BranchSupplyDetailsSheet({
  record,
  locale,
  canManage,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  record: BranchSupplyHistoryRecord | null;
  locale: Locale;
  canManage: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (record: BranchSupplyHistoryRecord) => void;
  onDelete: (record: BranchSupplyHistoryRecord) => void;
}) {
  const t = useTranslations("branchManagement.supplies");
  const branchT = useTranslations("branchManagement");
  return (
    <Sheet open={record !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        {record && (
          <>
            <SheetHeader className="relative border-b border-border p-6 pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={branchT("actions.close")}
                onClick={() => onOpenChange(false)}
                className="absolute end-3 top-3"
              >
                <X aria-hidden="true" />
              </Button>
              <SheetTitle>{record.branchId.name}</SheetTitle>
              <SheetDescription>{t("details.description")}</SheetDescription>
            </SheetHeader>
            <dl className="grid gap-5 p-6">
              <SupplyDetail label={t("table.branch")} value={record.branchId.name} />
              <SupplyDetail label={t("table.timestamp")} value={formatSupplyTimestamp(record.timestamp, locale)} />
              {supplyMetricFields.map((field) => (
                <SupplyDetail
                  key={field}
                  label={t(`table.${field}`)}
                  value={formatNumber(record[field], locale)}
                />
              ))}
            </dl>
            {canManage && (
              <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
                <Button type="button" variant="destructive" onClick={() => onDelete(record)}>
                  <Trash2 aria-hidden="true" />
                  {branchT("actions.delete")}
                </Button>
                <Button type="button" onClick={() => onEdit(record)}>
                  <Pencil aria-hidden="true" />
                  {branchT("actions.edit")}
                </Button>
              </SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function SupplyDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{value}</dd>
    </div>
  );
}
