"use client";

import { useTranslations } from "next-intl";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";
import type { CashierReceipt } from "../types/cashier-dashboard";

type CashierReceiptCancellationDialogProps = {
  receipt: CashierReceipt | null;
  error: string;
  isSubmitting: boolean;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function CashierReceiptCancellationDialog({
  receipt,
  error,
  isSubmitting,
  locale,
  onOpenChange,
  onConfirm,
}: CashierReceiptCancellationDialogProps) {
  const t = useTranslations("cashierDashboard");

  return (
    <Dialog.Root
      open={receipt !== null}
      onOpenChange={(open) => {
        if (!isSubmitting) onOpenChange(open);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-[60] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-5 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl outline-none sm:p-6"
        >
          <header>
            <Dialog.Title className="text-lg font-semibold">
              {t("cancelDialog.title")}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted-foreground">
              {receipt &&
                t("cancelDialog.description", {
                  reference: receipt.referenceNumber,
                })}
            </Dialog.Description>
          </header>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {t("cancelDialog.keep")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!receipt || isSubmitting}
              onClick={onConfirm}
            >
              {isSubmitting
                ? t("cancelDialog.submitting")
                : t("cancelDialog.confirm")}
            </Button>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
