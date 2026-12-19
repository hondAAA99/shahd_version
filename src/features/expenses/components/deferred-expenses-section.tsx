"use client";

import { Check, Eye, Pencil, Plus, Printer, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { useAuth } from "@/features/auth/providers/auth-provider";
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
import { formatCurrency, formatDate } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type {
  DeferredExpense,
  DeferredExpenseInput,
  DeferredExpenseStatus,
} from "../types/expense";
import type { ExpensePrintRecord } from "../services/expense-print";
import {
  createDeferredExpense,
  deleteDeferredExpense,
  listDeferredExpenses,
  payDeferredExpense,
  updateDeferredExpense,
} from "../services/deferred-expenses-api-service";

type DeferredExpensesSectionProps = {
  canManage: boolean;
  onPrint: (record: ExpensePrintRecord) => void;
};

type DeferredExpenseEditor = {
  expense: DeferredExpense | null;
};

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    Number.isFinite(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function dateInputValue(value: string): string {
  const dateOnly = value.slice(0, 10);
  return isValidDate(dateOnly) ? dateOnly : "";
}

function displayDeferredDate(value: string, locale: Locale): string {
  const dateOnly = dateInputValue(value);
  if (!dateOnly) return "—";
  return formatDate(`${dateOnly}T12:00:00.000Z`, locale, { dateStyle: "medium" });
}

function getStatus(expense: DeferredExpense): DeferredExpenseStatus {
  return expense.status ?? "pending";
}

export function DeferredExpensesSection({
  canManage,
  onPrint,
}: DeferredExpensesSectionProps) {
  const t = useTranslations("expenses.deferred");
  const commonT = useTranslations("expenses");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token } = useAuth();
  const [expenses, setExpenses] = useState<DeferredExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<DeferredExpenseStatus | "all">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editor, setEditor] = useState<DeferredExpenseEditor | null>(null);
  const [viewing, setViewing] = useState<DeferredExpense | null>(null);
  const [deleting, setDeleting] = useState<DeferredExpense | null>(null);
  const [feedback, setFeedback] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const loadExpenses = useCallback(async () => {
    if (!token || !canManage) {
      setError(t("feedback.unauthorized"));
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError("");
    try {
      setExpenses(await listDeferredExpenses(token));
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
  }, [canManage, router, t, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadExpenses();
  }, [loadExpenses, retryCount]);

  const filteredExpenses = expenses.filter((expense) => {
    const statusMatches =
      statusFilter === "all" || getStatus(expense) === statusFilter;
    const expenseDate = dateInputValue(expense.deferredDate);
    const dateMatches =
      (!dateFrom && !dateTo) ||
      Boolean(expenseDate) &&
        (!dateFrom || expenseDate >= dateFrom) &&
        (!dateTo || expenseDate <= dateTo);
    return statusMatches && dateMatches;
  });

  function openCreate() {
    setFeedback("");
    setEditor({ expense: null });
  }

  function openEdit(expense: DeferredExpense) {
    setFeedback("");
    setViewing(null);
    setEditor({ expense });
  }

  async function saveExpense(input: DeferredExpenseInput) {
    if (!editor || !token || !canManage || isSaving) return;
    setIsSaving(true);
    setError("");
    try {
      if (editor.expense) {
        await updateDeferredExpense(token, editor.expense._id, input);
        setFeedback(t("feedback.updated"));
      } else {
        await createDeferredExpense(token, input);
        setFeedback(t("feedback.created"));
      }
      await loadExpenses();
      setEditor(null);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.saveError"),
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting || !token || !canManage) return;
    setError("");
    try {
      await deleteDeferredExpense(token, deleting._id);
      await loadExpenses();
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

  async function payExpense(expense: DeferredExpense) {
    if (!token || !canManage || getStatus(expense) !== "pending") return;
    setError("");
    try {
      await payDeferredExpense(token, expense._id);
      await loadExpenses();
      setFeedback(t("feedback.paid"));
    } catch (caught) {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.payError"),
      );
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  function clearFilters() {
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
  }

  return (
    <section className="space-y-5" aria-labelledby="deferred-expenses-heading">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 id="deferred-expenses-heading" className="text-xl font-semibold">
            {t("title")}
          </h2>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        {canManage && (
          <Button type="button" onClick={openCreate}>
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
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button type="button" variant="outline" onClick={() => setRetryCount((count) => count + 1)}>
            {commonT("actions.retry")}
          </Button>
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3">
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("filter.status")}
              </span>
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.currentTarget.value as DeferredExpenseStatus | "all",
                  )
                }
                aria-label={t("filter.status")}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none"
              >
                <option value="all">{t("filter.allStatuses")}</option>
                <option value="pending">{t("status.pending")}</option>
                <option value="paid">{t("status.paid")}</option>
              </select>
            </label>
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3">
              <span className="shrink-0 text-sm text-muted-foreground">
                {t("filter.dateFrom")}
              </span>
              <Input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.currentTarget.value)}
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
                onChange={(event) => setDateTo(event.currentTarget.value)}
                aria-label={t("filter.dateTo")}
                className="min-w-0 border-0 px-0 shadow-none"
              />
            </label>
          </div>
          {(statusFilter !== "all" || dateFrom || dateTo) && (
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
            {t("resultsCount", { count: filteredExpenses.length })}
          </p>
        </div>

        {isLoading ? (
          <p role="status" className="p-8 text-center text-sm text-muted-foreground">
            {t("feedback.loading")}
          </p>
        ) : filteredExpenses.length > 0 ? (
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[980px] text-start text-sm">
              <thead className="bg-muted/40">
                <tr className="border-b border-border">
                  <th scope="col" className="px-5 py-3.5 text-start font-medium">
                    {t("table.deferredDate")}
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-start font-medium">
                    {t("table.name")}
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-start font-medium">
                    {t("table.comments")}
                  </th>
                  <th
                    scope="col"
                    data-column-align="center"
                    className="px-5 py-3.5 font-medium"
                  >
                    {t("table.price")}
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-start font-medium">
                    {t("table.status")}
                  </th>
                  <th
                    scope="col"
                    data-column-align="actions"
                    className="px-5 py-3.5 font-medium"
                  >
                    {commonT("table.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredExpenses.map((expense) => (
                  <tr key={expense._id} className="hover:bg-muted/30">
                    <td className="whitespace-nowrap px-5 py-4">
                      {displayDeferredDate(expense.deferredDate, locale)}
                    </td>
                    <th scope="row" className="px-5 py-4 text-start font-medium">
                      {expense.name}
                    </th>
                    <td className="max-w-sm px-5 py-4 text-muted-foreground">
                      <span className="block line-clamp-2 break-words">
                        {expense.comments || t("details.notAvailable")}
                      </span>
                    </td>
                    <td dir="ltr" data-column-align="center" className="px-5 py-4 tabular-nums">
                      {formatCurrency(expense.price, locale)}
                    </td>
                    <td className="px-5 py-4">
                      <DeferredStatusBadge status={getStatus(expense)} />
                    </td>
                    <td data-column-align="actions" className="px-4 py-3">
                      <DeferredExpenseActions
                        expense={expense}
                        canManage={canManage}
                        onView={setViewing}
                        onPrint={(expense) => onPrint({ name: expense.name, detail: expense.comments, amount: expense.price, date: expense.deferredDate, statusLabel: getStatus(expense) === "paid" ? t("status.paid") : t("status.pending") })}
                        onEdit={openEdit}
                        onDelete={setDeleting}
                        onPay={payExpense}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
            <h3 className="text-base font-semibold">
              {expenses.length > 0 ? t("empty.noMatchesTitle") : t("empty.title")}
            </h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {expenses.length > 0
                ? t("empty.noMatchesDescription")
                : t("empty.description")}
            </p>
            {expenses.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={clearFilters}
              >
                {t("actions.clearFilters")}
              </Button>
            )}
          </div>
        )}
      </Card>

      <DeferredExpenseFormSheet
        key={`${editor !== null}:${editor?.expense?._id ?? "new"}`}
        editor={editor}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
        onSubmit={saveExpense}
        isSubmitting={isSaving}
      />
      <DeferredExpenseDetailsSheet
        expense={viewing}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) setViewing(null);
        }}
        onEdit={openEdit}
        onDelete={(expense) => {
          setViewing(null);
          setDeleting(expense);
        }}
      />
      <Sheet
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          showCloseButton={false}
          className="w-full gap-0 sm:max-w-md"
        >
          <SheetHeader>
            <SheetTitle>{t("delete.title")}</SheetTitle>
            <SheetDescription>
              {t("delete.description", { name: deleting?.name ?? "" })}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {commonT("actions.cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()}>
              <Trash2 aria-hidden="true" />
              {commonT("actions.delete")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </section>
  );
}

function DeferredStatusBadge({ status }: { status: DeferredExpenseStatus }) {
  const t = useTranslations("expenses.deferred.status");
  return (
    <StatusBadge status={status}>
      {t(status)}
    </StatusBadge>
  );
}

function DeferredExpenseActions({
  expense,
  canManage,
  onView,
  onPrint,
  onEdit,
  onDelete,
  onPay,
}: {
  expense: DeferredExpense;
  canManage: boolean;
  onView: (expense: DeferredExpense) => void;
  onPrint: (expense: DeferredExpense) => void;
  onEdit: (expense: DeferredExpense) => void;
  onDelete: (expense: DeferredExpense) => void;
  onPay: (expense: DeferredExpense) => void;
}) {
  const t = useTranslations("expenses.deferred.actions");
  const statusT = useTranslations("expenses.deferred.status");
  const status = getStatus(expense);
  return (
    <div className="flex justify-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("viewNamed", { name: expense.name })}
        title={t("view")}
        onClick={() => onView(expense)}
      >
        <Eye aria-hidden="true" />
      </Button>
      <Button type="button" variant="ghost" size="icon" aria-label={t("printNamed", { name: expense.name })} title={t("print")} onClick={() => onPrint(expense)}>
        <Printer aria-hidden="true" />
      </Button>
      {canManage && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("editNamed", { name: expense.name })}
            title={t("edit")}
            onClick={() => onEdit(expense)}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("deleteNamed", { name: expense.name })}
            title={t("delete")}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onDelete(expense)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
          {status === "pending" ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("payNamed", { name: expense.name })}
              title={t("pay")}
              className="text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
              onClick={() => onPay(expense)}
            >
              <Check aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={statusT("paid")}
              title={statusT("paid")}
              disabled
              className="text-emerald-700 dark:text-emerald-300"
            >
              <Check aria-hidden="true" />
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function DeferredExpenseFormSheet({
  editor,
  locale,
  onOpenChange,
  onSubmit,
  isSubmitting,
}: {
  editor: DeferredExpenseEditor | null;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: DeferredExpenseInput) => void | Promise<void>;
  isSubmitting: boolean;
}) {
  const t = useTranslations("expenses.deferred");
  const [deferredDate, setDeferredDate] = useState(
    editor?.expense ? dateInputValue(editor.expense.deferredDate) : "",
  );
  const [price, setPrice] = useState(
    editor?.expense ? String(editor.expense.price) : "",
  );
  const [name, setName] = useState(editor?.expense?.name ?? "");
  const [comments, setComments] = useState(editor?.expense?.comments ?? "");
  const [errors, setErrors] = useState({
    deferredDate: false,
    price: false,
    name: false,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedPrice = Number(price);
    const nextErrors = {
      deferredDate: !isValidDate(deferredDate),
      price: !Number.isFinite(parsedPrice) || parsedPrice <= 0,
      name: !name.trim(),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    onSubmit({
      deferredDate,
      price: parsedPrice,
      name: name.trim(),
      comments: comments.trim(),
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
              aria-label={t("actions.close")}
              title={t("actions.close")}
              onClick={() => onOpenChange(false)}
              className="absolute end-3 top-3"
            >
              <X aria-hidden="true" />
            </Button>
            <SheetTitle>
              {editor?.expense ? t("form.editTitle") : t("form.addTitle")}
            </SheetTitle>
            <SheetDescription>{t("form.description")}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            <DeferredField
              id="deferred-expense-date"
              label={t("form.deferredDate")}
              error={errors.deferredDate}
              errorMessage={t("form.validation.dateRequired")}
            >
              <Input
                id="deferred-expense-date"
                type="date"
                value={deferredDate}
                onChange={(event) => {
                  setDeferredDate(event.currentTarget.value);
                  setErrors((current) => ({ ...current, deferredDate: false }));
                }}
                aria-invalid={errors.deferredDate}
                aria-required="true"
                dir="ltr"
              />
            </DeferredField>
            <DeferredField
              id="deferred-expense-price"
              label={t("form.price")}
              error={errors.price}
              errorMessage={t("form.validation.priceInvalid")}
            >
              <Input
                id="deferred-expense-price"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={price}
                onChange={(event) => {
                  setPrice(event.currentTarget.value);
                  setErrors((current) => ({ ...current, price: false }));
                }}
                aria-invalid={errors.price}
                aria-required="true"
                placeholder={t("form.pricePlaceholder")}
              />
            </DeferredField>
            <DeferredField
              id="deferred-expense-name"
              label={t("form.name")}
              error={errors.name}
              errorMessage={t("form.validation.nameRequired")}
            >
              <Input
                id="deferred-expense-name"
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setErrors((current) => ({ ...current, name: false }));
                }}
                aria-invalid={errors.name}
                aria-required="true"
                placeholder={t("form.namePlaceholder")}
              />
            </DeferredField>
            <div className="space-y-2">
              <label htmlFor="deferred-expense-comments" className="text-sm font-medium">
                {t("form.comments")}
              </label>
              <textarea
                id="deferred-expense-comments"
                rows={4}
                value={comments}
                onChange={(event) => setComments(event.currentTarget.value)}
                placeholder={t("form.commentsPlaceholder")}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
              />
            </div>
          </div>
          <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("actions.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {editor?.expense ? t("actions.saveChanges") : t("actions.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function DeferredField({
  id,
  label,
  error,
  errorMessage,
  children,
}: {
  id: string;
  label: string;
  error: boolean;
  errorMessage: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

function DeferredExpenseDetailsSheet({
  expense,
  locale,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  expense: DeferredExpense | null;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onEdit: (expense: DeferredExpense) => void;
  onDelete: (expense: DeferredExpense) => void;
}) {
  const t = useTranslations("expenses.deferred");
  const commonT = useTranslations("expenses");
  return (
    <Sheet open={expense !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        {expense && (
          <>
            <SheetHeader className="relative border-b border-border p-6 pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={commonT("actions.close")}
                title={commonT("actions.close")}
                onClick={() => onOpenChange(false)}
                className="absolute end-3 top-3"
              >
                <X aria-hidden="true" />
              </Button>
              <SheetTitle>{expense.name}</SheetTitle>
              <SheetDescription>{t("details.description")}</SheetDescription>
            </SheetHeader>
            <dl className="grid gap-5 p-6">
              <DeferredDetail label={t("table.deferredDate")} value={displayDeferredDate(expense.deferredDate, locale)} />
              <DeferredDetail label={t("table.price")} value={formatCurrency(expense.price, locale)} />
              <DeferredDetail label={t("table.name")} value={expense.name} />
              <DeferredDetail label={t("table.comments")} value={expense.comments || t("details.notAvailable")} />
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">{t("table.status")}</dt>
                <dd><DeferredStatusBadge status={getStatus(expense)} /></dd>
              </div>
            </dl>
            <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
              <Button type="button" variant="destructive" onClick={() => onDelete(expense)}>
                <Trash2 aria-hidden="true" />
                {commonT("actions.delete")}
              </Button>
              <Button type="button" onClick={() => onEdit(expense)}>
                <Pencil aria-hidden="true" />
                {commonT("actions.edit")}
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function DeferredDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{value}</dd>
    </div>
  );
}
