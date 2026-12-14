"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import { ReceiptPresentation } from "@/features/sales/components/receipt-presentation";
import type { CashierReceipt } from "../types/cashier-dashboard";

type CashierReceiptDetailsSheetProps = {
  receipt: CashierReceipt | null;
  branchName?: string;
  cashierName?: string;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
};

export function CashierReceiptDetailsSheet({
  receipt,
  branchName,
  cashierName,
  locale,
  onOpenChange,
}: CashierReceiptDetailsSheetProps) {
  const t = useTranslations("cashierDashboard");

  return (
    <Dialog.Root
      open={receipt !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          {receipt && (
            <>
              <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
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
              <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
                {receipt.referenceNumber}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("receipts.detailsDescription")}
              </Dialog.Description>
              </header>
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              <ReceiptPresentation
                receipt={{ ...receipt, branchName, cashierName }}
                locale={locale}
              />
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
