"use client";

import { useCallback, useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { LoaderCircle, RotateCcw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import { getReceiptDetails, refundReceipt, type ReceiptApiDocument, type ReceiptDetailsApiResponse } from "../services/sales-api-service";

type Props = {
  receipt: ReceiptApiDocument | null;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onRefundComplete: () => void;
};

export function SalesReceiptRefundSheet({ receipt, locale, onOpenChange, onRefundComplete }: Props) {
  const t = useTranslations("salesManagement.refund");
  const currentLocale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token } = useAuth();
  const [details, setDetails] = useState<ReceiptDetailsApiResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!receipt || !token) return;
    setLoading(true);
    setLoadError("");
    try {
      const result = await getReceiptDetails(token, receipt._id);
      setDetails(result);
      const alreadyRefunded = new Set(result.receipt.refundedLineItemIds ?? []);
      setSelectedIds(result.lineItems.filter((item) => !alreadyRefunded.has(item._id)).map((item) => item._id));
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace("/access-denied");
      setLoadError(t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [receipt, router, t, token]);

  useEffect(() => {
    setDetails(null);
    setSelectedIds([]);
    setError("");
    setLoadError("");
    if (receipt) void load();
  }, [load, receipt]);

  const alreadyRefunded = new Set(details?.receipt.refundedLineItemIds ?? []);
  const selectedTotal = details?.lineItems.reduce((sum, item) => {
    if (!selectedIds.includes(item._id)) return sum;
    return sum + item.lineTotal * (1 - Number(details.receipt.sale_perc ?? 0) / 100);
  }, 0) ?? 0;

  async function submitRefund() {
    if (!token || !receipt || selectedIds.length === 0) return;
    setSubmitting(true);
    setError("");
    try {
      await refundReceipt(token, receipt._id, selectedIds);
      onRefundComplete();
      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) router.replace("/access-denied");
      setError(t("operationError"));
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
              {loading ? <p role="status" className="text-muted-foreground">{t("loading")}</p> : loadError ? <div className="space-y-3"><p role="alert" className="text-destructive">{loadError}</p><Button type="button" variant="outline" onClick={() => void load()}>{t("retry")}</Button></div> : details && <>
                {details.receipt.receiptType === "deferred" && details.receipt.status === "pending" && <p className="text-sm text-muted-foreground">{t("pendingDeferredFullOnly")}</p>}
                <Card className="gap-0 overflow-hidden p-0"><CardContent className="overflow-x-auto p-0"><table className="w-full text-start text-sm"><thead className="bg-muted/40"><tr className="border-b border-border"><th className="px-4 py-3 text-start">{t("select")}</th><th className="px-4 py-3 text-start">{t("product")}</th><th className="px-4 py-3 text-center">{t("quantity")}</th><th className="px-4 py-3 text-end">{t("amount")}</th></tr></thead><tbody className="divide-y divide-border">{details.lineItems.map((item) => { const refunded = alreadyRefunded.has(item._id); const checked = selectedIds.includes(item._id); const amount = item.lineTotal * (1 - Number(details.receipt.sale_perc ?? 0) / 100); const pendingDeferred = details.receipt.receiptType === "deferred" && details.receipt.status === "pending"; return <tr key={item._id}><td className="px-4 py-3"><input type="checkbox" checked={checked} disabled={refunded || submitting || pendingDeferred} aria-label={t("selectProduct", { name: item.productName ?? t("unknownProduct") })} onChange={(event) => setSelectedIds((current) => event.currentTarget.checked ? [...current, item._id] : current.filter((id) => id !== item._id))} /></td><th className="px-4 py-3 text-start font-medium">{item.productName ?? t("unknownProduct")}{refunded && <span className="ms-2 text-xs text-muted-foreground">{t("alreadyRefunded")}</span>}</th><td dir="ltr" className="px-4 py-3 text-center tabular-nums">{item.quantity}</td><td dir="ltr" className="px-4 py-3 text-end tabular-nums">{formatCurrency(amount, currentLocale)}</td></tr>; })}</tbody></table></CardContent></Card>
                <p className="text-sm font-semibold">{t("selectedTotal", { amount: formatCurrency(selectedTotal, currentLocale) })}</p>
              </>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </div>
            <footer className="flex shrink-0 justify-end gap-2 border-t border-border p-4 sm:p-5"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>{t("cancel")}</Button><Button type="button" variant="destructive" onClick={() => void submitRefund()} disabled={loading || !details || selectedIds.length === 0 || submitting}>{submitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}{submitting ? t("processing") : t("confirm")}</Button></footer>
          </>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
