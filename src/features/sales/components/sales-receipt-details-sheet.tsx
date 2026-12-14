"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Pencil, Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import type { ReceiptPrintData } from "../services/receipt-adapter";
import type { ReceiptApiDocument } from "../services/sales-api-service";
import { ReceiptPrintDocument } from "./receipt-print-document";
import { ReceiptPresentation } from "./receipt-presentation";

type SalesReceiptDetailsSheetProps = {
  open: boolean;
  receipt: ReceiptApiDocument | null;
  details: ReceiptPrintData | null;
  state: "loading" | "ready" | "error";
  error?: string;
  locale: Locale;
  canEdit: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
  onEdit: () => void;
};

export function SalesReceiptDetailsSheet({
  open,
  receipt,
  details,
  state,
  error,
  locale,
  canEdit,
  onOpenChange,
  onRetry,
  onEdit,
}: SalesReceiptDetailsSheetProps) {
  const t = useTranslations("salesManagement");
  const cashier = useTranslations("cashierDashboard");
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (!isPrinting || !details) return;

    function handleAfterPrint() {
      setIsPrinting(false);
    }

    window.addEventListener("afterprint", handleAfterPrint);
    const timer = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [details, isPrinting]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          {receipt && (
            <>
              <header className="relative shrink-0 border-b border-border p-5 pe-28 sm:p-6 sm:pe-28">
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
                {canEdit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onEdit}
                    className="absolute end-14 top-3"
                  >
                    <Pencil aria-hidden="true" />
                    {t("table.edit")}
                  </Button>
                )}
                <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
                  {receipt.receiptNumber}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                  {cashier("receipts.detailsDescription")}
                </Dialog.Description>
              </header>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
                {state === "loading" && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {t("states.detailsLoading")}
                  </p>
                )}
                {state === "error" && (
                  <div className="space-y-3">
                    <p role="alert" className="text-sm text-destructive">
                      {error || t("states.detailsError")}
                    </p>
                    <Button type="button" variant="outline" onClick={onRetry}>
                      {t("actions.retry")}
                    </Button>
                  </div>
                )}
                {state === "ready" && details && (
                  <>
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsPrinting(true)}
                      >
                        <Printer aria-hidden="true" />
                        {cashier("receipts.print")}
                      </Button>
                    </div>
                    <ReceiptPresentation
                      receipt={{
                        referenceNumber: details.referenceNumber,
                        timestamp: details.timestamp,
                        status: details.status,
                        salesmanName: details.salesmanName,
                        cashierName: details.cashierName,
                        branchName: details.branchName,
                        paymentMethod: details.paymentMethod,
                        confirmed: details.confirmed,
                        comments: details.comments,
                        items: details.items,
                        subtotal: details.subtotal,
                        discount: details.discount,
                        salePercentage: details.salePercentage,
                        allowedSalePercentage: details.allowedSalePercentage,
                        totalAmount: details.totalAmount,
                      }}
                      locale={locale}
                    />
                  </>
                )}
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
      {isPrinting && details && (
        <ReceiptPrintDocument
          receipt={{
            referenceNumber: details.referenceNumber,
            timestamp: details.timestamp,
            status: details.status,
            salesmanName: details.salesmanName,
            cashierName: details.cashierName,
            branchName: details.branchName,
            paymentMethod: details.paymentMethod,
            comments: details.comments,
            subtotal: details.subtotal,
            discount: details.discount,
            totalAmount: details.totalAmount,
            items: details.items,
          }}
          locale={locale}
        />
      )}
    </Dialog.Root>
  );
}
