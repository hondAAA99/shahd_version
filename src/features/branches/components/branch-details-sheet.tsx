"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useLocale, useTranslations } from "next-intl";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatNumber } from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import type { Branch, BranchSupply } from "../types/branch";
import { BranchSafesPanel } from "./branch-safes-panel";

type BranchDetailsSheetProps = {
  branch: Branch | null;
  supply: BranchSupply | null;
  loadState: "loading" | "ready" | "error";
  error: string;
  canManage: boolean;
  isSupplying: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
  onEdit: (branch: Branch) => void;
  onDelete: (branch: Branch) => void;
  onSupply: () => void;
};

export function BranchDetailsSheet({
  branch,
  supply,
  loadState,
  error,
  canManage,
  isSupplying,
  onOpenChange,
  onRetry,
  onEdit,
  onDelete,
  onSupply,
}: BranchDetailsSheetProps) {
  const t = useTranslations("branchManagement");
  const locale = useLocale();
  const numberLocale = locale === "ar" ? "ar" : "en";
  const timestamp = supply ? new Date(supply.timestamp) : null;
  const formattedTimestamp =
    timestamp && !Number.isNaN(timestamp.getTime())
      ? formatDate(timestamp, locale as Locale, {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : supply?.timestamp;

  return (
    <Dialog.Root
      open={branch !== null}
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
          {branch && (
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
                <Dialog.Title className="text-lg font-semibold leading-none tracking-tight">
                  {branch.name}
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                  {t("details.description")}
                </Dialog.Description>
              </header>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
                <section className="grid gap-4 md:grid-cols-[minmax(14rem,0.8fr)_minmax(0,1.2fr)]">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">{t("table.name")}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <Detail label={t("table.name")} value={branch.name} />
                      <Detail label={t("details.id")} value={branch._id} mono />
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">{t("details.supply.title")}</CardTitle>
                      <CardDescription>{t("details.supply.description")}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {loadState === "loading" ? (
                        <p role="status" className="text-sm text-muted-foreground">
                          {t("details.supply.loading")}
                        </p>
                      ) : loadState === "error" ? (
                        <div className="space-y-3">
                          <p role="alert" className="text-sm text-destructive">{error}</p>
                          <Button type="button" variant="outline" onClick={onRetry}>
                            {t("actions.retry")}
                          </Button>
                        </div>
                      ) : supply ? (
                        <>
                          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                            <Detail label={t("details.supply.receiptsTotal")} value={formatNumber(supply.receiptsTotal, numberLocale)} />
                            <Detail label={t("details.supply.salesTotal")} value={formatNumber(supply.salesTotal, numberLocale)} />
                            <Detail label={t("details.supply.maintenanceSum")} value={formatNumber(supply.maintenanceSum, numberLocale)} />
                            <Detail label={t("details.supply.maintenanceTotal")} value={formatNumber(supply.maintenanceTotal, numberLocale)} />
                          </div>
                          <div className="mt-4 border-t border-border pt-4">
                            <Detail
                              label={t("details.supply.timestamp")}
                              value={formattedTimestamp || t("details.supply.missingTimestamp")}
                            />
                          </div>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">{t("details.supply.unavailable")}</p>
                      )}
                    </CardContent>
                  </Card>
                </section>

                <BranchSafesPanel branchId={branch._id} />
              </div>

              {canManage && (
                <footer className="flex shrink-0 flex-row flex-wrap justify-end gap-2 border-t border-border p-4 sm:p-5">
                  <Button type="button" variant="destructive" onClick={() => onDelete(branch)}>
                    <Trash2 aria-hidden="true" />{t("actions.delete")}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => onEdit(branch)}>
                    <Pencil aria-hidden="true" />{t("actions.edit")}
                  </Button>
                  <Button
                    type="button"
                    disabled={isSupplying}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={onSupply}
                  >
                    <Plus aria-hidden="true" />
                    {isSupplying ? t("actions.supplying") : t("actions.supply")}
                  </Button>
                </footer>
              )}
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd dir={mono ? "ltr" : "auto"} className={mono ? "break-all font-mono text-xs" : "text-sm tabular-nums"}>
        {value}
      </dd>
    </div>
  );
}
