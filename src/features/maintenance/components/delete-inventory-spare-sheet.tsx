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
import type { InventorySpare } from "../types/inventory-spare";

type DeleteInventorySpareSheetProps = {
  assignment: InventorySpare | null;
  errorMessage: string;
  isDeleting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void>;
};

export function DeleteInventorySpareSheet({
  assignment,
  errorMessage,
  isDeleting,
  onOpenChange,
  onConfirm,
}: DeleteInventorySpareSheetProps) {
  const t = useTranslations("maintenanceInventorySpares");
  const locale = useLocale();

  return (
    <Sheet
      open={assignment !== null}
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
            title={t("actions.close")}
            onClick={() => onOpenChange(false)}
            className="absolute end-3 top-3"
          >
            <X aria-hidden="true" />
          </Button>
          <SheetTitle>{t("delete.title")}</SheetTitle>
          <SheetDescription>
            {t("delete.description", {
              spare: assignment?.spareName || t("missingSpare"),
              inventory: assignment?.inventoryName ?? "",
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
            onClick={() => void onConfirm()}
            disabled={isDeleting}
          >
            {isDeleting ? t("actions.deleting") : t("actions.delete")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
