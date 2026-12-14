"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Eye, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryBadge, StatusBadge } from "@/components/ui/list-value-badge";
import { useAuth } from "@/features/auth/providers/auth-provider";
import {
  getReceiptPaymentTranslationKey,
  getReceiptStatusTranslationKey,
} from "@/features/dashboard/utils/receipt-labels";
import type {
  ReceiptPaymentMethod,
  ReceiptSaleStatus,
} from "@/features/dashboard/types/cashier-dashboard";
import type { Locale } from "@/i18n/routing";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  type ClientReceiptDocument,
  type ClientReceiptPage,
  getReceiptDetails,
  type ReceiptApiDocument,
} from "@/features/sales/services/sales-api-service";
import {
  getReceiptRelationshipName,
  mapReceiptDetails,
  type ReceiptPrintData,
} from "@/features/sales/services/receipt-adapter";
import { SalesReceiptDetailsSheet } from "@/features/sales/components/sales-receipt-details-sheet";
import { listClientReceiptsFromApi } from "../services/clients-api-service";
import type { ClientRecord } from "../types/client";

type ClientDetailsSheetProps = {
  client: ClientRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type LoadState = "loading" | "ready" | "error";
type ReceiptDetailsState = "loading" | "ready" | "error";

const receiptPageSize = 10;

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function emptyReceiptPage(): ClientReceiptPage {
  return {
    meta: { totalDoc: 0, currentPage: 1, totalPages: 0, limit: receiptPageSize },
    data: [],
  };
}

function getReceiptRecord(
  receipt: ClientReceiptDocument,
): ReceiptApiDocument {
  return "_doc" in receipt ? receipt._doc : receipt;
}

export function ClientDetailsSheet({
  client,
  open,
  onOpenChange,
}: ClientDetailsSheetProps) {
  const t = useTranslations("clientsDashboard");
  const sales = useTranslations("salesManagement");
  const cashier = useTranslations("cashierDashboard");
  const locale: Locale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token } = useAuth();
  const [page, setPage] = useState(1);
  const [receipts, setReceipts] =
    useState<ClientReceiptPage>(emptyReceiptPage);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [selectedReceipt, setSelectedReceipt] =
    useState<ReceiptApiDocument | null>(null);
  const [receiptDetails, setReceiptDetails] =
    useState<ReceiptPrintData | null>(null);
  const [detailsState, setDetailsState] =
    useState<ReceiptDetailsState>("loading");
  const [detailsError, setDetailsError] = useState("");
  const detailsRequestId = useRef(0);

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
    if (!open || !client) return;
    const clientId = client._id;
    let active = true;

    async function loadReceipts() {
      if (!token) {
        setLoadState("error");
        setLoadError(t("states.unauthorized"));
        return;
      }

      setLoadState("loading");
      setLoadError("");
      try {
        const result = await listClientReceiptsFromApi(token, clientId, {
          page,
          limit: receiptPageSize,
        });
        if (!active) return;
        setReceipts(result);
        setLoadState("ready");
      } catch (error) {
        if (!active) return;
        const unauthorized = handleUnauthorized(error);
        setLoadError(
          unauthorized
            ? t("states.unauthorized")
            : getErrorMessage(error, t("clientDetails.loadError")),
        );
        setLoadState("error");
      }
    }

    void loadReceipts();
    return () => {
      active = false;
    };
  }, [client, handleUnauthorized, open, page, retryCount, t, token]);

  const loadReceiptDetails = useCallback(
    async (receipt: ReceiptApiDocument) => {
      if (!token) {
        setDetailsState("error");
        setDetailsError(t("states.unauthorized"));
        return;
      }

      const requestId = ++detailsRequestId.current;
      setDetailsState("loading");
      setDetailsError("");
      setReceiptDetails(null);
      try {
        const result = await getReceiptDetails(token, receipt._id);
        if (requestId !== detailsRequestId.current) return;
        setReceiptDetails(mapReceiptDetails(result, receipt._id));
        setDetailsState("ready");
      } catch (error) {
        if (requestId !== detailsRequestId.current) return;
        if (handleUnauthorized(error)) {
          setDetailsError(t("states.unauthorized"));
          setDetailsState("error");
          return;
        }
        setDetailsError(
          getErrorMessage(error, sales("states.detailsError")),
        );
        setDetailsState("error");
      }
    },
    [handleUnauthorized, sales, t, token],
  );

  const totalPages = Math.max(1, receipts.meta.totalPages);
  const firstItem =
    receipts.meta.totalDoc === 0
      ? 0
      : (receipts.meta.currentPage - 1) * receipts.meta.limit + 1;
  const lastItem = Math.min(
    receipts.meta.currentPage * receipts.meta.limit,
    receipts.meta.totalDoc,
  );
  function getPaymentLabel(method: string | undefined): string {
    if (!method) return sales("table.unavailable");
    const key = getReceiptPaymentTranslationKey(
      method.toLocaleLowerCase() as ReceiptPaymentMethod,
    );
    return key ? cashier(key) : method;
  }

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            detailsRequestId.current += 1;
            setSelectedReceipt(null);
            setReceiptDetails(null);
          }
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
                {t("clientDetails.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("clientDetails.description")}
              </Dialog.Description>
            </header>

            {client && (
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
              <Card className="gap-0 p-4">
                <CardContent className="grid gap-4 p-0 sm:grid-cols-2">
                  <DetailField
                    label={t("table.name")}
                    value={client.name}
                  />
                  <DetailField
                    label={t("table.phoneNumber")}
                    value={client.phone_number}
                    dir="ltr"
                  />
                </CardContent>
              </Card>

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">
                    {t("clientDetails.receiptsTitle")}
                  </h2>
                  {loadState === "ready" && (
                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                      {sales("records.count", { count: receipts.meta.totalDoc })}
                    </span>
                  )}
                </div>

                <Card className="gap-0 overflow-hidden p-0">
                  {loadState === "loading" ? (
                    <p
                      role="status"
                      className="p-8 text-center text-sm text-muted-foreground"
                    >
                      {t("clientDetails.loading")}
                    </p>
                  ) : loadState === "error" ? (
                    <div className="flex flex-col items-center gap-4 p-8 text-center">
                      <p role="alert" className="text-sm text-destructive">
                        {loadError}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setRetryCount((count) => count + 1)}
                      >
                        {sales("actions.retry")}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <CardContent className="overflow-x-auto p-0">
                        <table className="min-w-[1350px] w-full table-fixed text-start text-sm">
                          <thead className="bg-muted/40">
                            <tr className="border-b border-border">
                              <th data-column-align="center" className="w-48 px-4 py-3 font-medium">
                                {sales("table.reference")}
                              </th>
                              <th data-column-align="center" className="w-44 px-4 py-3 font-medium">
                                {sales("table.dateTime")}
                              </th>
                              <th className="w-32 px-4 py-3 text-start font-medium">
                                {sales("table.branch")}
                              </th>
                              <th className="w-36 px-4 py-3 text-start font-medium">
                                {sales("table.cashier")}
                              </th>
                              <th className="w-36 px-4 py-3 text-start font-medium">
                                {sales("table.salesman")}
                              </th>
                              <th data-column-align="center" className="w-36 px-4 py-3 font-medium">
                                {sales("table.amount")}
                              </th>
                              <th className="w-32 px-4 py-3 text-start font-medium">
                                {sales("table.paymentMethod")}
                              </th>
                              <th className="w-36 px-4 py-3 text-start font-medium">
                                {sales("table.status")}
                              </th>
                              <th data-column-align="actions" className="w-20 px-3 py-3 font-medium">
                                {sales("table.actions")}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {receipts.data.map((receiptDocument) => {
                              const receipt = getReceiptRecord(receiptDocument);
                              const status = (receipt.status ?? "") as ReceiptSaleStatus;
                              const statusKey = getReceiptStatusTranslationKey(status);
                              const amount =
                                receipt.price_after_sale ?? receipt.receiptPrice;

                              return (
                                <tr key={receipt._id} className="hover:bg-muted/30">
                                  <th dir="ltr" data-column-align="center" className="px-4 py-3 font-medium">
                                    {receipt.receiptNumber}
                                  </th>
                                  <td dir="ltr" data-column-align="center" className="px-4 py-3 text-muted-foreground">
                                    {receipt.timestamp
                                      ? formatDate(receipt.timestamp, locale, {
                                          dateStyle: "medium",
                                          timeStyle: "short",
                                        })
                                      : sales("table.unavailable")}
                                  </td>
                                  <td className="px-4 py-3">
                                    {getReceiptRelationshipName(receipt.branchId) ??
                                      sales("table.unavailable")}
                                  </td>
                                  <td className="px-4 py-3">
                                    {getReceiptRelationshipName(receipt.cashierId) ??
                                      sales("table.unavailable")}
                                  </td>
                                  <td className="px-4 py-3">
                                    {getReceiptRelationshipName(receipt.employeeId) ??
                                      sales("table.unavailable")}
                                  </td>
                                  <td dir="ltr" data-column-align="center" className="px-4 py-3 font-medium">
                                    {amount === undefined
                                      ? sales("table.unavailable")
                                      : formatCurrency(amount, locale)}
                                  </td>
                                  <td className="px-4 py-3">
                                    <CategoryBadge>
                                      {getPaymentLabel(receipt.payment_method)}
                                    </CategoryBadge>
                                  </td>
                                  <td className="px-4 py-3">
                                    <StatusBadge status={status}>
                                      {statusKey
                                        ? cashier(statusKey)
                                        : status || sales("table.unavailable")}
                                    </StatusBadge>
                                  </td>
                                  <td data-column-align="actions" className="px-2 py-2">
                                    <div className="flex justify-end">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={sales("table.viewNamed", {
                                          reference: receipt.receiptNumber,
                                        })}
                                        title={sales("table.view")}
                                        onClick={() => {
                                          setSelectedReceipt(receipt);
                                          void loadReceiptDetails(receipt);
                                        }}
                                      >
                                        <Eye aria-hidden="true" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                            {receipts.data.length === 0 && (
                              <tr>
                                <td
                                  colSpan={9}
                                  className="px-5 py-10 text-center text-muted-foreground"
                                >
                                  {t("clientDetails.empty")}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </CardContent>
                      {receipts.meta.totalDoc > 0 && (
                        <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                          <p
                            className="text-sm text-muted-foreground"
                            aria-live="polite"
                          >
                            {t("pagination.range", {
                              start: firstItem,
                              end: lastItem,
                              total: receipts.meta.totalDoc,
                            })}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={receipts.meta.currentPage <= 1}
                              onClick={() => setPage((current) => current - 1)}
                            >
                              {t("pagination.previous")}
                            </Button>
                            <span className="min-w-16 text-center text-sm text-muted-foreground">
                              {t("pagination.page", {
                                page: receipts.meta.currentPage,
                                pages: totalPages,
                              })}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={receipts.meta.currentPage >= totalPages}
                              onClick={() => setPage((current) => current + 1)}
                            >
                              {t("pagination.next")}
                            </Button>
                          </div>
                        </footer>
                      )}
                    </>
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
        receipt={selectedReceipt}
        details={receiptDetails}
        state={detailsState}
        error={detailsError}
        locale={locale}
        canEdit={false}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            detailsRequestId.current += 1;
            setSelectedReceipt(null);
            setReceiptDetails(null);
          }
        }}
        onRetry={() => {
          if (selectedReceipt) void loadReceiptDetails(selectedReceipt);
        }}
        onEdit={() => {}}
      />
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
  dir?: "ltr";
}) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd dir={dir} className="break-words text-sm font-medium">
        {value}
      </dd>
    </div>
  );
}
