"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { ReceiptApiDocument } from "../services/sales-api-service";

type SalesReceiptDeleteDialogProps = {
  receipt: ReceiptApiDocument | null;
  isDeleting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function SalesReceiptDeleteDialog({
  receipt,
  isDeleting,
  onOpenChange,
  onConfirm,
}: SalesReceiptDeleteDialogProps) {
  const t = useTranslations("salesManagement");
  const locale = useLocale();

  return (
    <Dialog.Root
      open={receipt !== null}
      onOpenChange={(open) => {
        if (!isDeleting) onOpenChange(open);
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
              {t("deleteDialog.title")}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted-foreground">
              {receipt &&
                t("deleteDialog.description", {
                  reference: receipt.receiptNumber,
                })}
            </Dialog.Description>
          </header>
          <footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => onOpenChange(false)}
            >
              {t("deleteDialog.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!receipt || isDeleting}
              onClick={onConfirm}
            >
              {isDeleting ? t("states.saving") : t("deleteDialog.confirm")}
            </Button>
          </footer>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
