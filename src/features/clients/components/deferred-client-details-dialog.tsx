"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  CreditCard,
  Eye,
  LoaderCircle,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchSafesFromApi } from "@/features/branches/services/branches-api-service";
import type { BranchSafe } from "@/features/branches/types/branch";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency, formatNumber } from "@/lib/format";
import {
  getReceiptDetails,
  payDeferredSale,
} from "@/features/sales/services/sales-api-service";
import {
  getReceiptRelationshipId,
  mapReceiptDetails,
  type ReceiptPrintData,
} from "@/features/sales/services/receipt-adapter";
import { SalesReceiptDetailsSheet } from "@/features/sales/components/sales-receipt-details-sheet";
import {
  listDeferredSalesForAccountFromApi,
} from "../services/clients-api-service";
import type { DeferredClientRecord } from "../types/client";
import type { ReceiptApiDocument } from "@/features/sales/services/sales-api-service";

type DeferredReceiptPresentation = {
  deferredSaleId: string;
  remainingDeferredAmount: number;
  receipt: ReceiptApiDocument;
  printData: ReceiptPrintData;
};

type ReceiptPageState = {
  currentPage: number;
  totalDoc: number;
  totalPages: number;
  limit: number;
};

type ReceiptListState = "idle" | "loading" | "ready" | "error";

type DeferredClientDetailsDialogProps = {
  deferredClient: DeferredClientRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBalanceUpdated: (accountId: string, deferredAmount: number) => void;
};

const receiptPageSize = 10;

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function getReceiptId(
  value: string | { _id: string } | null,
): string | null {
  return typeof value === "string" ? value : value?._id ?? null;
}

export function DeferredClientDetailsDialog({
  deferredClient,
  open,
  onOpenChange,
  onBalanceUpdated,
}: DeferredClientDetailsDialogProps) {
  const t = useTranslations("clientsDashboard");
  const cashier = useTranslations("cashierDashboard");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token } = useAuth();
  const clientAccountId = deferredClient?._id;
  const [receipts, setReceipts] = useState<DeferredReceiptPresentation[]>([]);
  const [receiptPage, setReceiptPage] = useState<ReceiptPageState>({
    currentPage: 1,
    totalDoc: 0,
    totalPages: 0,
    limit: receiptPageSize,
  });
  const [receiptListState, setReceiptListState] =
    useState<ReceiptListState>("idle");
  const [receiptListError, setReceiptListError] = useState("");
  const [receiptRetry, setReceiptRetry] = useState(0);
  const [selectedReceipt, setSelectedReceipt] =
    useState<DeferredReceiptPresentation | null>(null);
  const [payingSale, setPayingSale] =
    useState<DeferredReceiptPresentation | null>(null);
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [branchSafes, setBranchSafes] = useState<BranchSafe[]>([]);
  const [safeId, setSafeId] = useState("");
  const [safesLoadState, setSafesLoadState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [safesLoadError, setSafesLoadError] = useState("");
  const [safesRetry, setSafesRetry] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const requestInFlight = useRef(false);
  const paymentBranchId = getReceiptRelationshipId(
    payingSale?.receipt.branchId,
  );
  const payingSaleId = payingSale?.deferredSaleId;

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
    if (!payingSaleId) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setSafeId("");
      setBranchSafes([]);
      setSafesLoadError("");
      if (!token || !paymentBranchId) {
        setSafesLoadState("error");
        setSafesLoadError(cashier("confirmDialog.safesLoadError"));
        return;
      }

      setSafesLoadState("loading");
      try {
        const safes = await listBranchSafesFromApi(token, paymentBranchId);
        if (!active) return;
        setBranchSafes(safes);
        setSafesLoadState("ready");
      } catch (error) {
        if (!active) return;
        handleUnauthorized(error);
        setSafesLoadError(cashier("confirmDialog.safesLoadError"));
        setSafesLoadState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [
    cashier,
    handleUnauthorized,
    payingSaleId,
    paymentBranchId,
    safesRetry,
    token,
  ]);

  const loadReceipts = useCallback(
    async (
      accountId: string,
      page: number,
    ): Promise<{
      rows: DeferredReceiptPresentation[];
      meta: ReceiptPageState;
    }> => {
      if (!token) throw new Error(t("states.unauthorized"));

      const result = await listDeferredSalesForAccountFromApi(token, {
        clientDeferredAccountId: accountId,
        page,
        limit: receiptPageSize,
      });
      const rows = await Promise.all(
        result.data.map(async (deferredSale) => {
          const receiptId = getReceiptId(deferredSale.receiptId);
          if (!receiptId) {
            throw new Error(t("deferred.receipts.invalidReceipt"));
          }

          const receiptDetails = await getReceiptDetails(token, receiptId);
          return {
            deferredSaleId: deferredSale._id,
            remainingDeferredAmount: deferredSale.RemainingDeferredAmount,
            receipt: receiptDetails.receipt,
            printData: mapReceiptDetails(receiptDetails, receiptId),
          };
        }),
      );

      return {
        rows,
        meta: {
          currentPage: result.meta.currentPage,
          totalDoc: result.meta.totalDoc,
          totalPages: result.meta.totalPages,
          limit: result.meta.limit,
        },
      };
    },
    [t, token],
  );

  useEffect(() => {
    if (!open || !clientAccountId) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setReceiptListState("loading");
      setReceiptListError("");
      try {
        const result = await loadReceipts(clientAccountId, receiptPage.currentPage);
        if (!active) return;
        setReceipts(result.rows);
        setReceiptPage(result.meta);
        setReceiptListState("ready");
      } catch (error) {
        if (!active) return;
        const unauthorized = handleUnauthorized(error);
        setReceiptListError(
          unauthorized
            ? t("states.unauthorized")
            : getErrorMessage(error, t("deferred.receipts.loadError")),
        );
        setReceiptListState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [
    clientAccountId,
    handleUnauthorized,
    loadReceipts,
    open,
    receiptPage.currentPage,
    receiptRetry,
    t,
  ]);

  function showPaymentError(error: unknown) {
    const unauthorized = handleUnauthorized(error);
    setPaymentError(
      unauthorized
        ? t("states.unauthorized")
        : getErrorMessage(error, t("deferred.receipts.paymentError")),
    );
  }

  function openPayment(sale: DeferredReceiptPresentation) {
    setPayingSale(sale);
    setPaidAmount("");
    setSafeId("");
    setBranchSafes([]);
    setSafesLoadState("loading");
    setSafesLoadError("");
    setPaymentError("");
    setFeedback("");
  }

  function handlePaymentDialogChange(nextOpen: boolean) {
    if (!nextOpen && !isPaying) {
      setPayingSale(null);
      setPaidAmount("");
      setSafeId("");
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
    if (
      !Number.isFinite(amount) ||
      amount < 0.01 ||
      decimalPlaces > 2
    ) {
      setPaymentError(t("deferred.receipts.paymentValidation.invalidAmount"));
      return;
    }
    if (amount > payingSale.remainingDeferredAmount) {
      setPaymentError(
        t("deferred.receipts.paymentValidation.exceedsRemaining"),
      );
      return;
    }
    if (!safeId || safesLoadState !== "ready") {
      setPaymentError(
        t("deferred.receipts.payment.safeRequired"),
      );
      return;
    }

    requestInFlight.current = true;
    setIsPaying(true);
    setPaymentError("");
    setFeedback("");
    try {
      const result = await payDeferredSale(token, {
        deferredSaleId: payingSale.deferredSaleId,
        paidAmount: amount,
        safeId,
      });
      const amountApplied =
        result.message === "receipt paid"
          ? payingSale.remainingDeferredAmount
          : amount;
      const remaining =
        result.message === "receipt paid"
          ? 0
          : Math.max(0, payingSale.remainingDeferredAmount - amountApplied);
      const nextBalance = Math.max(
        0,
        (deferredClient?.deferredAmount ?? 0) - amountApplied,
      );

      setReceipts((current) =>
        current.map((receipt) =>
          receipt.deferredSaleId === payingSale.deferredSaleId
            ? { ...receipt, remainingDeferredAmount: remaining }
            : receipt,
        ),
      );
      if (clientAccountId) onBalanceUpdated(clientAccountId, nextBalance);
      setReceiptRetry((count) => count + 1);
      setFeedback(t("deferred.receipts.paymentSuccess"));
      setPayingSale(null);
      setPaidAmount("");
    } catch (error) {
      showPaymentError(error);
    } finally {
      requestInFlight.current = false;
      setIsPaying(false);
    }
  }

  const totalPages = Math.max(1, receiptPage.totalPages);
  const firstItem =
    receiptPage.totalDoc === 0
      ? 0
      : (receiptPage.currentPage - 1) * receiptPage.limit + 1;
  const lastItem = Math.min(
    receiptPage.currentPage * receiptPage.limit,
    receiptPage.totalDoc,
  );
  const displayedDeferredAmount = deferredClient?.deferredAmount ?? 0;

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && isPaying) return;
          onOpenChange(nextOpen);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup
            dir={locale === "ar" ? "rtl" : "ltr"}
            className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
          >
            <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={cashier("actions.close")}
                title={cashier("actions.close")}
                onClick={() => onOpenChange(false)}
                className="absolute end-3 top-3"
              >
                <X aria-hidden="true" />
              </Button>
              <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
                {t("deferred.details.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("deferred.details.description")}
              </Dialog.Description>
            </header>

            {deferredClient && (
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
                {feedback && (
                  <p role="status" className="rounded-md border border-success/30 bg-success/10 p-3 text-sm text-success">
                    {feedback}
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_16rem]">
                  <Card className="gap-0 p-4">
                    <CardContent className="grid gap-4 p-0 sm:grid-cols-2">
                      <DetailField
                        label={t("deferred.details.clientData")}
                        value={deferredClient.clientId.name}
                      />
                      <DetailField
                        label={t("deferred.table.phoneNumber")}
                        value={deferredClient.clientId.phone_number}
                        dir="ltr"
                      />
                    </CardContent>
                  </Card>
                  <Card className="gap-1 border-primary/30 bg-primary/5 p-4">
                    <CardContent className="space-y-1 p-0">
                      <p className="text-sm text-muted-foreground">
                        {t("deferred.details.deferredAmount")}
                      </p>
                      <p dir="ltr" className="text-2xl font-semibold tabular-nums">
                        {formatNumber(displayedDeferredAmount)}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <section className="space-y-3">
                  <h2 className="font-semibold">
                    {t("deferred.details.receiptsTitle")}
                  </h2>
                  <Card className="gap-0 overflow-hidden p-0">
                    <CardContent className="overflow-x-auto p-0">
                      <table className="w-full min-w-[760px] text-start text-sm">
                        <thead className="bg-muted/40">
                          <tr className="border-b border-border">
                            <th scope="col" className="px-5 py-3.5 text-start font-medium">
                              {t("deferred.receipts.table.receiptNumber")}
                            </th>
                            <th
                              scope="col"
                              data-column-align="center"
                              className="px-5 py-3.5 font-medium"
                            >
                              {t("deferred.receipts.table.receiptPrice")}
                            </th>
                            <th scope="col" className="px-5 py-3.5 text-start font-medium">
                              {t("deferred.receipts.table.comments")}
                            </th>
                            <th
                              scope="col"
                              data-column-align="actions"
                              className="px-4 py-3.5 font-medium"
                            >
                              {t("deferred.receipts.table.actions")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {receiptListState === "loading" ? (
                            <tr>
                              <td colSpan={4} className="px-5 py-10 text-center">
                                <span role="status" className="text-sm text-muted-foreground">
                                  {t("deferred.receipts.loading")}
                                </span>
                              </td>
                            </tr>
                          ) : receiptListState === "error" ? (
                            <tr>
                              <td colSpan={4} className="px-5 py-8 text-center">
                                <p role="alert" className="text-sm text-destructive">
                                  {receiptListError}
                                </p>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="mt-3"
                                  onClick={() => setReceiptRetry((count) => count + 1)}
                                >
                                  {t("deferred.receipts.retry")}
                                </Button>
                              </td>
                            </tr>
                          ) : receipts.length > 0 ? (
                            receipts.map((receipt) => (
                              <tr key={receipt.deferredSaleId}>
                                <th scope="row" dir="ltr" className="px-5 py-4 text-start font-medium">
                                  {receipt.receipt.receiptNumber}
                                </th>
                                <td dir="ltr" data-column-align="center" className="px-5 py-4 tabular-nums">
                                  {typeof receipt.receipt.receiptPrice === "number"
                                    ? formatNumber(receipt.receipt.receiptPrice)
                                    : "—"}
                                </td>
                                <td className="px-5 py-4">
                                  {receipt.receipt.comments?.trim() || "—"}
                                </td>
                                <td data-column-align="actions" className="px-4 py-3">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={receipt.remainingDeferredAmount <= 0}
                                      className="border-success bg-success text-success-foreground hover:bg-success/90"
                                      onClick={() => openPayment(receipt)}
                                    >
                                      <CreditCard aria-hidden="true" />
                                      {t("deferred.receipts.actions.pay")}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setSelectedReceipt(receipt)}
                                    >
                                      <Eye aria-hidden="true" />
                                      {t("deferred.receipts.actions.getDetail")}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      disabled
                                      title={t("deferred.details.updateDeletePending")}
                                    >
                                      <Pencil aria-hidden="true" />
                                      {t("deferred.receipts.actions.update")}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      disabled
                                      title={t("deferred.details.updateDeletePending")}
                                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    >
                                      <Trash2 aria-hidden="true" />
                                      {t("deferred.receipts.actions.delete")}
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">
                                {t("deferred.receipts.empty")}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </CardContent>
                    {receiptListState === "ready" && receiptPage.totalDoc > 0 && (
                      <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                        <p className="text-sm text-muted-foreground" aria-live="polite">
                          {t("pagination.range", {
                            start: firstItem,
                            end: lastItem,
                            total: receiptPage.totalDoc,
                          })}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={receiptPage.currentPage <= 1}
                            onClick={() =>
                              setReceiptPage((current) => ({
                                ...current,
                                currentPage: current.currentPage - 1,
                              }))
                            }
                          >
                            {t("pagination.previous")}
                          </Button>
                          <span className="min-w-16 text-center text-sm text-muted-foreground">
                            {t("pagination.page", {
                              page: receiptPage.currentPage,
                              pages: totalPages,
                            })}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={receiptPage.currentPage >= totalPages}
                            onClick={() =>
                              setReceiptPage((current) => ({
                                ...current,
                                currentPage: current.currentPage + 1,
                              }))
                            }
                          >
                            {t("pagination.next")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>
                </section>
              </div>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      <SalesReceiptDetailsSheet
        open={selectedReceipt !== null}
        receipt={selectedReceipt?.receipt ?? null}
        details={selectedReceipt?.printData ?? null}
        state={selectedReceipt ? "ready" : "loading"}
        locale={locale}
        canEdit={false}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedReceipt(null);
        }}
        onRetry={() => setReceiptRetry((count) => count + 1)}
        onEdit={() => {}}
      />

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
            <form onSubmit={submitPayment} className="space-y-5">
              <header>
                <Dialog.Title className="text-lg font-semibold">
                  {t("deferred.receipts.payment.title")}
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                  {payingSale &&
                    t("deferred.receipts.payment.description", {
                      receipt: payingSale.receipt.receiptNumber,
                    })}
                </Dialog.Description>
              </header>
              {payingSale && (
                <>
                  <p className="rounded-md border border-border bg-muted/40 p-3 text-sm">
                    {t("deferred.receipts.payment.remaining", {
                      amount: formatNumber(payingSale.remainingDeferredAmount),
                    })}
                  </p>
                  <div className="space-y-2">
                    <label htmlFor="deferred-payment-amount" className="text-sm font-medium">
                      {t("deferred.receipts.payment.amount")}
                    </label>
                    <Input
                      id="deferred-payment-amount"
                      type="number"
                      min="0.01"
                      max={payingSale.remainingDeferredAmount}
                      step="0.01"
                      inputMode="decimal"
                      value={paidAmount}
                      required
                      disabled={isPaying}
                      onChange={(event) => {
                        setPaidAmount(event.currentTarget.value);
                        setPaymentError("");
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="client-deferred-payment-safe" className="text-sm font-medium">
                      {cashier("confirmDialog.safe")}
                    </label>
                    <select
                      id="client-deferred-payment-safe"
                      value={safeId}
                      required
                      disabled={safesLoadState !== "ready" || isPaying}
                      onChange={(event) => {
                        setSafeId(event.currentTarget.value);
                        setPaymentError("");
                      }}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                    >
                      <option value="">{cashier("confirmDialog.selectSafe")}</option>
                      {branchSafes.map((safe) => (
                        <option key={safe._id} value={safe._id}>
                          {safe.name} — {formatCurrency(safe.money_amount, locale)}
                        </option>
                      ))}
                    </select>
                    {safesLoadState === "loading" && (
                      <p role="status" className="text-xs text-muted-foreground">
                        {cashier("confirmDialog.safesLoading")}
                      </p>
                    )}
                    {safesLoadState === "error" && (
                      <div className="flex items-center justify-between gap-2">
                        <p role="alert" className="text-xs text-destructive">
                          {safesLoadError}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSafesRetry((count) => count + 1)}
                        >
                          {cashier("confirmDialog.retrySafes")}
                        </Button>
                      </div>
                    )}
                    {safesLoadState === "ready" && branchSafes.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        {cashier("confirmDialog.safesEmpty")}
                      </p>
                    )}
                  </div>
                </>
              )}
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
                  {t("deferred.receipts.payment.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !payingSale ||
                    !safeId ||
                    safesLoadState !== "ready" ||
                    isPaying
                  }
                >
                  {isPaying ? (
                    <>
                      <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                      {t("deferred.receipts.payment.processing")}
                    </>
                  ) : (
                    t("deferred.receipts.payment.confirm")
                  )}
                </Button>
              </footer>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function DetailField({
  label,
  value,
  dir,
}: {
  label: string;
  value: string;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div className="space-y-1">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd dir={dir} className="font-medium">
        {value}
      </dd>
    </div>
  );
}
