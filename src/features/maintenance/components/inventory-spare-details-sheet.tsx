"use client";

import { Pencil, Trash2, X } from "lucide-react";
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
import { formatCurrency, formatNumber } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type { InventorySpare } from "../types/inventory-spare";

type InventorySpareDetailsSheetProps = {
  assignment: InventorySpare | null;
  onOpenChange: (open: boolean) => void;
  onEdit: (assignment: InventorySpare) => void;
  onDelete: (assignment: InventorySpare) => void;
};

export function InventorySpareDetailsSheet({
  assignment,
  onOpenChange,
  onEdit,
  onDelete,
}: InventorySpareDetailsSheetProps) {
  const t = useTranslations("maintenanceInventorySpares");
  const inventoryT = useTranslations("inventory");
  const locale = useLocale() as Locale;
  const spareName = assignment?.spareName || t("missingSpare");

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
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        {assignment && (
          <>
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
              <SheetTitle>{spareName}</SheetTitle>
              <SheetDescription>{t("details.description")}</SheetDescription>
            </SheetHeader>
            <dl className="grid gap-5 p-6">
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  {t("table.spare")}
                </dt>
                <dd className="text-sm">{spareName}</dd>
              </div>
              {assignment.sparePrice !== undefined && (
                <div className="space-y-1">
                  <dt className="text-sm font-medium text-muted-foreground">
                    {t("details.sparePrice")}
                  </dt>
                  <dd className="text-sm tabular-nums">
                    {formatCurrency(assignment.sparePrice, locale)}
                  </dd>
                </div>
              )}
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  {t("table.quantity")}
                </dt>
                <dd dir="ltr" className="text-sm tabular-nums">
                  {formatNumber(assignment.quantity, locale)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  {t("table.status")}
                </dt>
                <dd className="text-sm">
                  {inventoryT(`status.${assignment.status}`)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  {t("table.inventory")}
                </dt>
                <dd className="text-sm">{assignment.inventoryName}</dd>
              </div>
            </dl>
            <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
              <Button
                type="button"
                variant="destructive"
                onClick={() => onDelete(assignment)}
              >
                <Trash2 aria-hidden="true" />
                {t("actions.delete")}
              </Button>
              <Button type="button" onClick={() => onEdit(assignment)}>
                <Pencil aria-hidden="true" />
                {t("actions.edit")}
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
