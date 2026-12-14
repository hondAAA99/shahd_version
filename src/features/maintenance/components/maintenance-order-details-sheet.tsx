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
import {
  maintenanceOrderStatuses,
  type MaintenanceOrder,
} from "../types/maintenance-order";

type MaintenanceOrderDetailsSheetProps = {
  order: MaintenanceOrder | null;
  isLoading: boolean;
  errorMessage: string;
  canManage?: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (order: MaintenanceOrder) => void;
  onDelete: (order: MaintenanceOrder) => void;
};

export function MaintenanceOrderDetailsSheet({
  order,
  isLoading,
  errorMessage,
  canManage = true,
  onOpenChange,
  onEdit,
  onDelete,
}: MaintenanceOrderDetailsSheetProps) {
  const t = useTranslations("maintenanceOrders");
  const locale = useLocale() as Locale;
  const knownStatus = order
    ? maintenanceOrderStatuses.find((status) => status === order.status)
    : undefined;

  function detail(label: string, value: string | number) {
    return (
      <div className="space-y-1">
        <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
        <dd className="text-sm">{value}</dd>
      </div>
    );
  }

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
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        {order && (
          <>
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
              <SheetTitle>{order.repairNumber}</SheetTitle>
              <SheetDescription>{t("details.description")}</SheetDescription>
            </SheetHeader>
            {isLoading && (
              <p className="px-6 pt-5 text-sm text-muted-foreground">
                {t("feedback.loadingDetails")}
              </p>
            )}
            {errorMessage && (
              <p role="alert" className="px-6 pt-5 text-sm text-destructive">
                {errorMessage}
              </p>
            )}
            <dl className="grid gap-5 p-6 sm:grid-cols-2">
              {detail(t("fields.spare"), order.spareName)}
              {detail(t("fields.branch"), order.branchName)}
              {detail(
                t("fields.status"),
                knownStatus ? t(`status.${knownStatus}`) : order.status,
              )}
              {detail(t("fields.cost"), formatCurrency(order.cost, locale))}
              {order.clientName &&
                detail(t("fields.clientName"), order.clientName)}
              {detail(
                t("fields.workerCost"),
                formatCurrency(order.workerCost, locale),
              )}
              {detail(t("fields.workerName"), order.workerName)}
              {detail(t("fields.clientPhoneNumber"), order.clientPhoneNumber)}
              {detail(t("fields.phoneName"), order.phoneName)}
              {detail(
                t("fields.date"),
                new Date(order.createdAt).toLocaleDateString(locale),
              )}
            </dl>
            {canManage && (
              <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => onDelete(order)}
                >
                  <Trash2 aria-hidden="true" />
                  {t("actions.delete")}
                </Button>
                <Button type="button" onClick={() => onEdit(order)}>
                  <Pencil aria-hidden="true" />
                  {t("actions.update")}
                </Button>
              </SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
