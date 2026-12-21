"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { LoaderCircle, RotateCcw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchSafesFromApi } from "@/features/branches/services/branches-api-service";
import type { BranchSafe } from "@/features/branches/types/branch";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import {
  getReceiptDetails,
  refundReceipt,
  type ReceiptApiDocument,
  type ReceiptDetailsApiResponse,
} from "../services/sales-api-service";
import { getReceiptRelationshipId } from "../services/receipt-adapter";

type Props = {
  receipt: ReceiptApiDocument | null;
  deferredRemainingAmount?: number;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onRefundComplete: () => void;
};

export function SalesReceiptRefundSheet({ receipt, deferredRemainingAmount, locale, onOpenChange, onRefundComplete }: Props) {
  const t = useTranslations("salesManagement.refund");
  const currentLocale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token } = useAuth();
  const [details, setDetails] = useState<ReceiptDetailsApiResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [loadRetry, setLoadRetry] = useState(0);
  const [branchSafes, setBranchSafes] = useState<BranchSafe[]>([]);
  const [safeId, setSafeId] = useState("");
  const [safesLoadState, setSafesLoadState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [safesLoadError, setSafesLoadError] = useState("");
  const [safesRetry, setSafesRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const currentDetails =
    details?.receipt._id === receipt?._id ? details : null;
  const branchId = getReceiptRelationshipId(currentDetails?.receipt.branchId);
  const pendingDeferred =
    currentDetails?.receipt.receiptType === "deferred" &&
    currentDetails.receipt.status === "pending";

  useEffect(() => {
    if (!receipt || !token) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setDetails(null);
      setSelectedIds([]);
      setSafeId("");
      setBranchSafes([]);
      setError("");
      setLoadError("");
      try {
        const result = await getReceiptDetails(token, receipt._id);
        if (!active) return;
        setDetails(result);
        const alreadyRefunded = new Set(
          result.receipt.refundedLineItemIds ?? [],
        );
        setSelectedIds(
          result.lineItems
            .filter((item) => !alreadyRefunded.has(item._id))
            .map((item) => item._id),
        );
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setLoadError(t("loadError"));
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [loadRetry, receipt, router, t, token]);

  useEffect(() => {
    if (!currentDetails) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setSafesLoadError("");
      if (!token || !branchId) {
        setSafesLoadState("error");
        setSafesLoadError(t("safesLoadError"));
        return;
      }

      setSafesLoadState("loading");
      try {
        const safes = await listBranchSafesFromApi(token, branchId);
        if (!active) return;
        setBranchSafes(safes);
        setSafesLoadState("ready");
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setSafesLoadError(t("safesLoadError"));
        setSafesLoadState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [branchId, currentDetails, router, safesRetry, t, token]);

  const alreadyRefunded = new Set(
    currentDetails?.receipt.refundedLineItemIds ?? [],
  );
  const receiptTotal = Number(
    currentDetails?.receipt.price_after_sale ??
      Number(currentDetails?.receipt.receiptPrice ?? 0) *
        (1 - Number(currentDetails?.receipt.sale_perc ?? 0) / 100),
  );
  const selectedTotal = pendingDeferred
    ? Math.max(
        0,
        Number(
          (
            receiptTotal -
            Number(deferredRemainingAmount ?? receiptTotal)
          ).toFixed(2),
        ),
      )
    : currentDetails?.lineItems.reduce((sum, item) => {
        if (!selectedIds.includes(item._id)) return sum;
        return (
          sum +
          item.lineTotal *
            (1 - Number(currentDetails.receipt.sale_perc ?? 0) / 100)
        );
      }, 0) ?? 0;

  async function submitRefund() {
    if (
      !token ||
      !receipt ||
      !currentDetails ||
      selectedIds.length === 0 ||
      !safeId ||
      safesLoadState !== "ready"
    ) {
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await refundReceipt(
        token,
        receipt._id,
        selectedIds,
        safeId,
      );
      onRefundComplete();
      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace("/access-denied");
      setError(
        caught instanceof ApiClientError &&
          caught.message ===
            "branch safe does not have enough money to cover this refund"
          ? t("insufficientSafeBalance")
          : t("operationError"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog.Root open={receipt !== null} onOpenChange={(open) => { if (!open) onOpenChange(false); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup dir={locale === "ar" ? "rtl" : "ltr"} className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]">
          {receipt && <>
            <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
              <Button type="button" variant="ghost" size="icon" aria-label={t("close")} className="absolute end-3 top-3" onClick={() => onOpenChange(false)}><X aria-hidden="true" /></Button>
              <Dialog.Title className="text-lg font-semibold">{t("title", { reference: receipt.receiptNumber })}</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">{t("description")}</Dialog.Description>
            </header>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {loading ? <p role="status" className="text-muted-foreground">{t("loading")}</p> : loadError ? <div className="space-y-3"><p role="alert" className="text-destructive">{loadError}</p><Button type="button" variant="outline" onClick={() => setLoadRetry((count) => count + 1)}>{t("retry")}</Button></div> : currentDetails && <>
                {pendingDeferred && <p className="text-sm text-muted-foreground">{t("pendingDeferredFullOnly")}</p>}
                <Card className="gap-0 overflow-hidden p-0"><CardContent className="overflow-x-auto p-0"><table className="w-full text-start text-sm"><thead className="bg-muted/40"><tr className="border-b border-border"><th className="px-4 py-3 text-start">{t("select")}</th><th className="px-4 py-3 text-start">{t("product")}</th><th className="px-4 py-3 text-center">{t("quantity")}</th><th className="px-4 py-3 text-end">{t("amount")}</th></tr></thead><tbody className="divide-y divide-border">{currentDetails.lineItems.map((item) => { const refunded = alreadyRefunded.has(item._id); const checked = selectedIds.includes(item._id); const amount = item.lineTotal * (1 - Number(currentDetails.receipt.sale_perc ?? 0) / 100); return <tr key={item._id}><td className="px-4 py-3"><input type="checkbox" checked={checked} disabled={refunded || submitting || pendingDeferred} aria-label={t("selectProduct", { name: item.productName ?? t("unknownProduct") })} onChange={(event) => setSelectedIds((current) => event.currentTarget.checked ? [...current, item._id] : current.filter((id) => id !== item._id))} /></td><th className="px-4 py-3 text-start font-medium">{item.productName ?? t("unknownProduct")}{refunded && <span className="ms-2 text-xs text-muted-foreground">{t("alreadyRefunded")}</span>}</th><td dir="ltr" className="px-4 py-3 text-center tabular-nums">{item.quantity}</td><td dir="ltr" className="px-4 py-3 text-end tabular-nums">{formatCurrency(amount, currentLocale)}</td></tr>; })}</tbody></table></CardContent></Card>
                <div className="space-y-2">
                  <label htmlFor="refund-branch-safe" className="text-sm font-medium">
                    {t("safe")}
                  </label>
                  <select
                    id="refund-branch-safe"
                    value={safeId}
                    disabled={safesLoadState !== "ready" || submitting}
                    onChange={(event) => setSafeId(event.currentTarget.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  >
                    <option value="">{t("selectSafe")}</option>
                    {branchSafes.map((safe) => (
                      <option key={safe._id} value={safe._id}>
                        {safe.name} — {formatCurrency(safe.money_amount, currentLocale)}
                      </option>
                    ))}
                  </select>
                  {safesLoadState === "loading" && (
                    <p role="status" className="text-xs text-muted-foreground">
                      {t("safesLoading")}
                    </p>
                  )}
                  {safesLoadState === "error" && (
                    <div className="flex items-center justify-between gap-2">
                      <p role="alert" className="text-xs text-destructive">
                        {safesLoadError}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSafesRetry((count) => count + 1)}
                      >
                        {t("retrySafes")}
                      </Button>
                    </div>
                  )}
                  {safesLoadState === "ready" && branchSafes.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      {t("safesEmpty")}
                    </p>
                  )}
                </div>
                <p className="text-sm font-semibold">{t("selectedTotal", { amount: formatCurrency(selectedTotal, currentLocale) })}</p>
              </>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </div>
            <footer className="flex shrink-0 justify-end gap-2 border-t border-border p-4 sm:p-5"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>{t("cancel")}</Button><Button type="button" variant="destructive" onClick={() => void submitRefund()} disabled={loading || !currentDetails || selectedIds.length === 0 || !safeId || safesLoadState !== "ready" || submitting}>{submitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}{submitting ? t("processing") : t("confirm")}</Button></footer>
          </>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
