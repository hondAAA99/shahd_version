"use client";

import { Pencil, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Locale } from "@/i18n/routing";
import type { ReceiptPrintData } from "../services/receipt-adapter";
import type { ReceiptApiDocument } from "../services/sales-api-service";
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
  const currentLocale = useLocale();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={currentLocale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-3xl"
      >
        {receipt && (
          <>
            <SheetHeader className="relative border-b border-border p-6 pe-28">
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
              <SheetTitle dir="ltr" className="text-start">
                {receipt.receiptNumber}
              </SheetTitle>
              <SheetDescription>
                {cashier("receipts.detailsDescription")}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-5 p-6">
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
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
