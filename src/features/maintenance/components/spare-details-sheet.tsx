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
import { formatCurrency } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type { Spare } from "../types/spare";

type SpareDetailsSheetProps = {
  open: boolean;
  spare: Spare | null;
  isLoading: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (spare: Spare) => void;
  onDelete: (spare: Spare) => void;
};

export function SpareDetailsSheet({
  open,
  spare,
  isLoading,
  onOpenChange,
  onEdit,
  onDelete,
}: SpareDetailsSheetProps) {
  const t = useTranslations("maintenanceSpares");
  const locale = useLocale() as Locale;

  function close() {
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        {isLoading && !spare ? (
          <p role="status" className="p-6 text-sm text-muted-foreground">
            {t("feedback.loadingDetails")}
          </p>
        ) : spare ? (
          <>
            <SheetHeader className="relative border-b border-border p-6 pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("actions.close")}
                title={t("actions.close")}
                onClick={close}
                className="absolute end-3 top-3"
              >
                <X aria-hidden="true" />
              </Button>
              <SheetTitle>{spare.name}</SheetTitle>
              <SheetDescription>{t("details.description")}</SheetDescription>
            </SheetHeader>
            <dl className="grid gap-5 p-6">
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  {t("table.name")}
                </dt>
                <dd className="text-sm">{spare.name}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  {t("table.price")}
                </dt>
                <dd className="text-sm tabular-nums">
                  {formatCurrency(spare.price, locale)}
                </dd>
              </div>
            </dl>
            <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
              <Button
                type="button"
                variant="destructive"
                onClick={() => onDelete(spare)}
              >
                <Trash2 aria-hidden="true" />
                {t("actions.delete")}
              </Button>
              <Button type="button" onClick={() => onEdit(spare)}>
                <Pencil aria-hidden="true" />
                {t("actions.edit")}
              </Button>
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
