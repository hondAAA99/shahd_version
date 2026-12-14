"use client";

import { Dialog } from "@base-ui/react/dialog";
import { CreditCard, Eye, LoaderCircle, Plus, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listDeferredSalesFromApi } from "@/features/clients/services/clients-api-service";
import type {
  DeferredSaleAccountReference,
  DeferredSaleClientReference,
  DeferredSaleRecord,
  DeferredSaleReceiptReference,
} from "@/features/clients/types/client";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  mapReceiptDetails,
  type ReceiptPrintData,
} from "../services/receipt-adapter";
import {
  getReceiptDetails,
  payDeferredSale,
  type ReceiptApiDocument,
} from "../services/sales-api-service";
import { CreateSaleSheet } from "./create-sale-sheet";
import { SalesReceiptDetailsSheet } from "./sales-receipt-details-sheet";

type LoadState = "loading" | "ready" | "error";
type BranchLoadState = "loading" | "ready" | "error";

const pageSize = 20;

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function getReceipt(
  value: DeferredSaleRecord["receiptId"],
): DeferredSaleReceiptReference | null {
  return value && typeof value === "object" ? value : null;
}

function getAccount(
  value: DeferredSaleRecord["clientDeferredAccountId"],
): DeferredSaleAccountReference | null {
  return value && typeof value === "object" ? value : null;
}

function getClient(
  value: DeferredSaleAccountReference["clientId"],
): DeferredSaleClientReference | null {
  return value && typeof value === "object" ? value : null;
}

function getBranchName(
  value: DeferredSaleReceiptReference["branchId"],
): string | null {
  return value && typeof value === "object" ? (value.name ?? null) : null;
}

function getReceiptNumber(record: DeferredSaleRecord): string {
  const receipt = getReceipt(record.receiptId);
  return receipt?.receiptNumber ?? "—";
}

function getReceiptId(value: DeferredSaleRecord["receiptId"]): string | null {
  return typeof value === "string" ? value : (value?._id ?? null);
}

export function DeferredSalesSection() {
  const t = useTranslations("salesManagement.deferredSales");
  const sales = useTranslations("salesManagement");
  const locale = (useLocale() === "ar" ? "ar" : "en") as Locale;
  const router = useRouter();
  const { token, user, isLoading: authLoading } = useAuth();
  const isAdmin = user?.role === "admin";
  const [records, setRecords] = useState<DeferredSaleRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [createBranchId, setCreateBranchId] = useState("");
  const [branchLoadState, setBranchLoadState] =
    useState<BranchLoadState>("loading");
  const [branchLoadError, setBranchLoadError] = useState("");
  const [branchRetryCount, setBranchRetryCount] = useState(0);
  const [createSaleOpen, setCreateSaleOpen] = useState(false);
  const [clientPhoneSearch, setClientPhoneSearch] = useState("");
  const [debouncedClientPhoneSearch, setDebouncedClientPhoneSearch] =
    useState("");
  const [meta, setMeta] = useState<{
    currentPage: number;
    totalDoc: number;
    totalPages: number;
  }>({ currentPage: 1, totalDoc: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [refreshCount, setRefreshCount] = useState(0);
  const [payingSale, setPayingSale] = useState<DeferredSaleRecord | null>(null);
  const [selectedReceipt, setSelectedReceipt] =
    useState<ReceiptApiDocument | null>(null);
  const [receiptDetails, setReceiptDetails] = useState<ReceiptPrintData | null>(
    null,
  );
  const [detailsState, setDetailsState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [detailsError, setDetailsError] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [feedback, setFeedback] = useState("");
  const requestInFlight = useRef(false);
  const detailsRequestId = useRef(0);

  useEffect(() => {
    const timeout = setTimeout(
      () => setDebouncedClientPhoneSearch(clientPhoneSearch.trim()),
      250,
    );
    return () => clearTimeout(timeout);
  }, [clientPhoneSearch]);

  const handleUnauthorized = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiClientError) || error.status !== 401) {
        return false;
      }
      router.replace("/access-denied");
      return true;
    },
    [router],
  );

  useEffect(() => {
    let active = true;

    async function loadBranches() {
      if (authLoading) return;
      if (!isAdmin) {
        setBranches([]);
        setBranchLoadState("ready");
        return;
      }
      if (!token) {
        setBranchLoadState("error");
        setBranchLoadError(t("create.branchesLoadError"));
        return;
      }

      setBranchLoadState("loading");
      setBranchLoadError("");
      try {
        const result = await listBranchesFromApi(token);
        if (!active) return;
        setBranches(result);
        setCreateBranchId((current) =>
          result.some((branch) => branch._id === current) ? current : "",
        );
        setBranchLoadState("ready");
      } catch (error) {
        if (!active) return;
        if (handleUnauthorized(error)) return;
        setBranchLoadError(
          getErrorMessage(error, t("create.branchesLoadError")),
        );
        setBranchLoadState("error");
      }
    }

    void loadBranches();
    return () => {
      active = false;
    };
  }, [authLoading, branchRetryCount, handleUnauthorized, isAdmin, t, token]);

  useEffect(() => {
    let active = true;

    async function loadDeferredSales() {
      if (authLoading) return;
      if (!token || (user?.role !== "admin" && user?.role !== "cashier")) {
        setLoadState("error");
        setLoadError(t("states.unauthorized"));
        return;
      }
      if (user.role === "cashier" && !user.branchId) {
        setLoadState("error");
        setLoadError(t("states.branchRequired"));
        return;
      }

      setLoadState("loading");
      setLoadError("");
      try {
        const result = await listDeferredSalesFromApi(token, {
          page,
          limit: pageSize,
          ...(user.role === "cashier" ? { branchId: user.branchId } : {}),
          ...(user.role === "cashier" && debouncedClientPhoneSearch
            ? { clientPhoneNumber: debouncedClientPhoneSearch }
            : {}),
        });
        if (!active) return;
        setRecords(result.data);
        setMeta(result.meta);
        setLoadState("ready");
      } catch (error) {
        if (!active) return;
        const unauthorized = handleUnauthorized(error);
        setLoadError(
          unauthorized
            ? t("states.unauthorized")
            : getErrorMessage(error, t("states.loadError")),
        );
        setLoadState("error");
      }
    }

    void loadDeferredSales();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    debouncedClientPhoneSearch,
    handleUnauthorized,
    page,
    refreshCount,
    retryCount,
    t,
    token,
    user,
  ]);

  function openPayment(record: DeferredSaleRecord) {
    setPayingSale(record);
    setPaidAmount("");
    setPaymentError("");
  }

  const loadReceiptDetails = useCallback(
    async (receiptId: string) => {
      const requestId = ++detailsRequestId.current;
      if (!token) {
        setDetailsState("error");
        setDetailsError(t("states.unauthorized"));
        return;
      }

      setDetailsState("loading");
      setDetailsError("");
      setReceiptDetails(null);
      try {
        const response = await getReceiptDetails(token, receiptId);
        if (requestId !== detailsRequestId.current) return;
        setSelectedReceipt(response.receipt);
        setReceiptDetails(mapReceiptDetails(response, receiptId));
        setDetailsState("ready");
      } catch (error) {
        if (requestId !== detailsRequestId.current) return;
        if (handleUnauthorized(error)) return;
        setDetailsState("error");
        setDetailsError(getErrorMessage(error, sales("states.detailsError")));
      }
    },
    [handleUnauthorized, sales, t, token],
  );

  function openReceiptDetails(record: DeferredSaleRecord) {
    const receiptId = getReceiptId(record.receiptId);
    if (!receiptId) return;

    const receiptReference = getReceipt(record.receiptId);
    setSelectedReceipt({
      _id: receiptId,
      receiptNumber: receiptReference?.receiptNumber ?? t("table.unavailable"),
    });
    setReceiptDetails(null);
    setDetailsState("loading");
    setDetailsError("");
    void loadReceiptDetails(receiptId);
  }

  function closeReceiptDetails(open: boolean) {
    if (open) return;
    detailsRequestId.current += 1;
    setSelectedReceipt(null);
    setReceiptDetails(null);
    setDetailsState("loading");
    setDetailsError("");
  }

  function handlePaymentDialogChange(nextOpen: boolean) {
    if (!nextOpen && !isPaying) {
      setPayingSale(null);
      setPaidAmount("");
      setPaymentError("");
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestInFlight.current || !payingSale) return;
    if (!token) {
      setPaymentError(t("states.unauthorized"));
      return;
    }

    const amount = Number(paidAmount);
    const decimalPlaces = paidAmount.split(".")[1]?.length ?? 0;
    if (!Number.isFinite(amount) || amount < 0.01 || decimalPlaces > 2) {
      setPaymentError(t("payment.invalidAmount"));
      return;
    }
    if (amount > payingSale.RemainingDeferredAmount) {
      setPaymentError(t("payment.exceedsRemaining"));
      return;
    }

    requestInFlight.current = true;
    setIsPaying(true);
    setPaymentError("");
    try {
      const result = await payDeferredSale(token, {
        deferredSaleId: payingSale._id,
        paidAmount: amount,
      });
      setPayingSale(null);
      setPaidAmount("");
      setFeedback(
        result.message === "receipt paid"
          ? t("payment.alreadyPaid")
          : t("payment.success"),
      );
      setRefreshCount((count) => count + 1);
    } catch (error) {
      const unauthorized = handleUnauthorized(error);
      setPaymentError(
        unauthorized
          ? t("states.unauthorized")
          : getErrorMessage(error, t("payment.error")),
      );
    } finally {
      requestInFlight.current = false;
      setIsPaying(false);
    }
  }

  const totalPages = Math.max(1, meta.totalPages);
  const firstItem =
    meta.totalDoc === 0 ? 0 : (meta.currentPage - 1) * pageSize + 1;
  const lastItem = Math.min(meta.currentPage * pageSize, meta.totalDoc);
  const deferredBranchId = isAdmin ? createBranchId : user?.branchId;
  const paymentActionLabel =
    user?.role === "cashier" ? t("actions.payCashier") : t("actions.pay");
  const paymentActionAriaLabel =
    user?.role === "cashier"
      ? "actions.payCashierNamed"
      : "actions.payNamed";
  const canCreateSale =
    Boolean(token) &&
    (isAdmin
      ? branchLoadState === "ready" && Boolean(createBranchId)
      : user?.role === "cashier" && Boolean(user.branchId));

  return (
    <>
      <Card className="gap-0 overflow-hidden p-0">
        <CardHeader className="border-b border-border p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>{t("title")}</CardTitle>
              <CardDescription>{t("description")}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3">
              {loadState === "ready" && (
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  {t("count", { count: meta.totalDoc })}
                </span>
              )}
              {isAdmin && (
                <label className="flex items-center gap-2 text-sm">
                  <span>{t("create.branchForSale")}</span>
                  <select
                    value={createBranchId}
                    onChange={(event) =>
                      setCreateBranchId(event.currentTarget.value)
                    }
                    disabled={
                      branchLoadState !== "ready" || branches.length === 0
                    }
                    className="h-10 min-w-44 rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  >
                    <option value="">{t("create.selectBranch")}</option>
                    {branches.map((branch) => (
                      <option key={branch._id} value={branch._id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Button
                type="button"
                disabled={!canCreateSale}
                onClick={() => setCreateSaleOpen(true)}
              >
                <Plus aria-hidden="true" />
                {t("create.button")}
              </Button>
            </div>
          </div>
          {user?.role === "cashier" && (
            <label className="relative mt-4 block max-w-sm">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={clientPhoneSearch}
                onChange={(event) => {
                  setClientPhoneSearch(event.currentTarget.value);
                  setPage(1);
                }}
                aria-label={t("filter.clientPhone")}
                placeholder={t("filter.clientPhone")}
                className="ps-9"
              />
            </label>
          )}
          {isAdmin && branchLoadState === "loading" && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {t("create.branchesLoading")}
            </p>
          )}
          {isAdmin && branchLoadState === "error" && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p role="alert" className="text-sm text-destructive">
                {branchLoadError}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setBranchRetryCount((count) => count + 1)}
              >
                {t("actions.retry")}
              </Button>
            </div>
          )}
          {isAdmin && branchLoadState === "ready" && branches.length === 0 && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {t("create.noBranches")}
            </p>
          )}
        </CardHeader>
        {feedback && (
          <p
            role="status"
            className="border-b border-success/30 bg-success/10 px-5 py-3 text-sm text-success"
          >
            {feedback}
          </p>
        )}
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[880px] text-start text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.receiptNumber")}
                </th>
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.client")}
                </th>
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.phone")}
                </th>
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.branch")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.date")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.remaining")}
                </th>
                <th
                  scope="col"
                  data-column-align="actions"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loadState === "loading" ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center">
                    <span
                      role="status"
                      className="text-sm text-muted-foreground"
                    >
                      {t("states.loading")}
                    </span>
                  </td>
                </tr>
              ) : loadState === "error" ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center">
                    <p role="alert" className="text-sm text-destructive">
                      {loadError}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={() => setRetryCount((count) => count + 1)}
                    >
                      {t("actions.retry")}
                    </Button>
                  </td>
                </tr>
              ) : records.length > 0 ? (
                records.map((record) => {
                  const receipt = getReceipt(record.receiptId);
                  const account = getAccount(record.clientDeferredAccountId);
                  const client = getClient(account?.clientId);
                  const receiptNumber = getReceiptNumber(record);

                  return (
                    <tr key={record._id} className="hover:bg-muted/30">
                      <th
                        scope="row"
                        dir="ltr"
                        className="px-5 py-4 text-start font-medium"
                      >
                        {receiptNumber}
                      </th>
                      <td className="px-5 py-4">
                        {client?.name || t("table.unavailable")}
                      </td>
                      <td dir="ltr" className="px-5 py-4">
                        {client?.phone_number || t("table.unavailable")}
                      </td>
                      <td className="px-5 py-4">
                        {getBranchName(receipt?.branchId) ??
                          t("table.unavailable")}
                      </td>
                      <td
                        dir="ltr"
                        data-column-align="center"
                        className="px-5 py-4"
                      >
                        {receipt?.timestamp
                          ? formatDate(receipt.timestamp, locale, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })
                          : t("table.unavailable")}
                      </td>
                      <td
                        dir="ltr"
                        data-column-align="center"
                        className="px-5 py-4 font-medium tabular-nums"
                      >
                        {formatCurrency(record.RemainingDeferredAmount, locale)}
                      </td>
                      <td data-column-align="actions" className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!getReceiptId(record.receiptId)}
                            aria-label={t("actions.viewNamed", {
                              reference: receiptNumber,
                            })}
                            onClick={() => openReceiptDetails(record)}
                          >
                            <Eye aria-hidden="true" />
                            {t("actions.view")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="border-success bg-success text-success-foreground hover:bg-success/90"
                            disabled={record.RemainingDeferredAmount <= 0}
                            aria-label={t(paymentActionAriaLabel, {
                              reference: receiptNumber,
                            })}
                            onClick={() => openPayment(record)}
                          >
                            <CreditCard aria-hidden="true" />
                            {paymentActionLabel}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-muted-foreground"
                  >
                    {t("states.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
        {loadState === "ready" && meta.totalDoc > 0 && (
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t("pagination.range", {
                start: firstItem,
                end: lastItem,
                total: meta.totalDoc,
              })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={meta.currentPage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                {t("pagination.previous")}
              </Button>
              <span className="px-2 text-sm text-muted-foreground">
                {t("pagination.page", {
                  current: meta.currentPage,
                  total: totalPages,
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={meta.currentPage >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
              >
                {t("pagination.next")}
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Dialog.Root
        open={payingSale !== null}
        onOpenChange={handlePaymentDialogChange}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup
            dir={locale === "ar" ? "rtl" : "ltr"}
            className="fixed left-1/2 top-1/2 z-[60] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-5 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl outline-none sm:p-6"
          >
            <header>
              <Dialog.Title className="text-lg font-semibold">
                {t("payment.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                {payingSale &&
                  t("payment.description", {
                    reference: getReceiptNumber(payingSale),
                    amount: formatCurrency(
                      payingSale.RemainingDeferredAmount,
                      locale,
                    ),
                  })}
              </Dialog.Description>
            </header>
            <form className="space-y-4" onSubmit={submitPayment}>
              <label className="block space-y-2 text-sm font-medium">
                <span>{t("payment.amount")}</span>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={payingSale?.RemainingDeferredAmount}
                  required
                  value={paidAmount}
                  onChange={(event) => setPaidAmount(event.currentTarget.value)}
                  disabled={isPaying}
                />
              </label>
              {paymentError && (
                <p role="alert" className="text-sm text-destructive">
                  {paymentError}
                </p>
              )}
              <footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPaying}
                  onClick={() => handlePaymentDialogChange(false)}
                >
                  {t("actions.cancel")}
                </Button>
                <Button type="submit" disabled={!payingSale || isPaying}>
                  {isPaying ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <CreditCard aria-hidden="true" />
                  )}
                  {isPaying ? t("payment.processing") : paymentActionLabel}
                </Button>
              </footer>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <SalesReceiptDetailsSheet
        open={selectedReceipt !== null}
        receipt={selectedReceipt}
        details={receiptDetails}
        state={detailsState}
        error={detailsError}
        locale={locale}
        canEdit={false}
        onOpenChange={closeReceiptDetails}
        onRetry={() => {
          if (selectedReceipt) {
            void loadReceiptDetails(selectedReceipt._id);
          }
        }}
        onEdit={() => {}}
      />
      <CreateSaleSheet
        key={
          createSaleOpen ? `open-${deferredBranchId ?? "missing"}` : "closed"
        }
        open={createSaleOpen}
        locale={locale}
        mode="deferred"
        branchId={deferredBranchId}
        onOpenChange={setCreateSaleOpen}
        onSaleComplete={(receiptNumber, outcome) => {
          if (outcome === "deferred") {
            setFeedback(
              t("create.successFeedback", { reference: receiptNumber }),
            );
            setPage(1);
            setRefreshCount((count) => count + 1);
          }
          setCreateSaleOpen(false);
        }}
      />
    </>
  );
}
