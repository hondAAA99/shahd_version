"use client";

import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { MaintenanceOrder } from "../types/maintenance-order";

type DeleteMaintenanceOrderSheetProps = {
  order: MaintenanceOrder | null;
  errorMessage: string;
  isDeleting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function DeleteMaintenanceOrderSheet({
  order,
  errorMessage,
  isDeleting,
  onOpenChange,
  onConfirm,
}: DeleteMaintenanceOrderSheetProps) {
  const t = useTranslations("maintenanceOrders");
  const locale = useLocale();

  return (
    <Sheet
      open={order !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="relative border-b border-border p-6 pe-14">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("actions.close")}
            onClick={() => onOpenChange(false)}
            className="absolute end-3 top-3"
          >
            <X aria-hidden="true" />
          </Button>
          <SheetTitle>{t("delete.title")}</SheetTitle>
          <SheetDescription>
            {t("delete.description", {
              repairNumber: order?.repairNumber ?? "",
            })}
          </SheetDescription>
        </SheetHeader>
          {errorMessage && (
            <p role="alert" className="px-6 pt-4 text-sm text-destructive">
              {errorMessage}
            </p>
          )}
        <SheetFooter className="flex-row justify-end p-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isDeleting}
            >
            {t("actions.cancel")}
          </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={onConfirm}
              disabled={isDeleting}
            >
              {isDeleting ? t("actions.deleting") : t("actions.delete")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
