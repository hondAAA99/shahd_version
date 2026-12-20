"use client";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchSafesFromApi } from "@/features/branches/services/branches-api-service";
import type { BranchSafe } from "@/features/branches/types/branch";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import type { Locale } from "@/i18n/routing";
import type { CashierReceipt } from "../types/cashier-dashboard";
import type { SalePaymentChoice } from "@/features/sales/services/sales-api-service";

export type ReceiptConfirmationValues = {
  clientName: string;
  clientPhoneNumber: string;
  discountPercentage: string;
  safeId: string;
  paymentMethod: SalePaymentChoice;
  comments: string;
};

type CashierReceiptConfirmationDialogProps = {
  receipt: CashierReceipt | null;
  error: string;
  isSubmitting: boolean;
  locale: Locale;
  onOpenChange: (open: boolean) => void;
  onConfirm: (values: ReceiptConfirmationValues) => void;
};

export function CashierReceiptConfirmationDialog({
  receipt,
  error,
  isSubmitting,
  locale,
  onOpenChange,
  onConfirm,
}: CashierReceiptConfirmationDialogProps) {
  const t = useTranslations("cashierDashboard");
  const router = useRouter();
  const { token } = useAuth();
  const [clientName, setClientName] = useState(receipt?.clientName ?? "");
  const [clientPhoneNumber, setClientPhoneNumber] = useState(
    receipt?.clientPhoneNumber ?? "",
  );
  const [discountPercentage, setDiscountPercentage] = useState(
    String(receipt?.salePercentage ?? 0),
  );
  const [paymentMethod, setPaymentMethod] =
    useState<SalePaymentChoice>("cash");
  const [comments, setComments] = useState(receipt?.comments ?? "");
  const [branchSafes, setBranchSafes] = useState<BranchSafe[]>([]);
  const [safeId, setSafeId] = useState("");
  const [safesLoadState, setSafesLoadState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [safesLoadError, setSafesLoadError] = useState("");
  const [safesRetry, setSafesRetry] = useState(0);
  const activeReceiptId = receipt?._id;

  useEffect(() => {
    if (!activeReceiptId) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setSafeId("");
      setBranchSafes([]);
      setSafesLoadError("");
      if (!token) {
        setSafesLoadState("error");
        setSafesLoadError(t("confirmDialog.safesLoadError"));
        return;
      }

      setSafesLoadState("loading");
      try {
        const safes = await listBranchSafesFromApi(token);
        if (!active) return;
        setBranchSafes(safes);
        setSafesLoadState("ready");
      } catch (error: unknown) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setSafesLoadError(t("confirmDialog.safesLoadError"));
        setSafesLoadState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [activeReceiptId, router, safesRetry, t, token]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!receipt || !safeId || safesLoadState !== "ready") return;
    onConfirm({
      clientName: clientName.trim(),
      clientPhoneNumber: clientPhoneNumber.trim(),
      discountPercentage: discountPercentage.trim(),
      safeId,
      paymentMethod,
      comments: comments.trim(),
    });
  }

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
          className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl outline-none sm:p-6"
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <header>
              <Dialog.Title className="text-lg font-semibold">
                {t("confirmDialog.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                {receipt &&
                  t("confirmDialog.description", {
                    reference: receipt.referenceNumber,
                    percentage: receipt.allowedSalePercentage ?? 0,
                  })}
              </Dialog.Description>
            </header>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="cashier-receipt-client-name" className="text-sm font-medium">
                  {t("confirmDialog.clientName")}
                </label>
                <Input
                  id="cashier-receipt-client-name"
                  required
                  autoComplete="name"
                  value={clientName}
                  disabled={isSubmitting}
                  onChange={(event) => setClientName(event.currentTarget.value)}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="cashier-receipt-client-phone" className="text-sm font-medium">
                  {t("confirmDialog.clientPhone")}
                </label>
                <Input
                  id="cashier-receipt-client-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={clientPhoneNumber}
                  disabled={isSubmitting}
                  onChange={(event) =>
                    setClientPhoneNumber(event.currentTarget.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="cashier-receipt-discount" className="text-sm font-medium">
                  {t("confirmDialog.discount")}
                </label>
                <Input
                  id="cashier-receipt-discount"
                  type="number"
                  min="0"
                  max={receipt?.allowedSalePercentage ?? 0}
                  step="any"
                  required
                  value={discountPercentage}
                  disabled={isSubmitting}
                  onChange={(event) =>
                    setDiscountPercentage(event.currentTarget.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="cashier-receipt-payment" className="text-sm font-medium">
                  {t("confirmDialog.paymentMethod")}
                </label>
                <select
                  id="cashier-receipt-payment"
                  value={paymentMethod}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setPaymentMethod(value === "wallet" ? "wallet" : "cash");
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                >
                  <option value="cash">{t("paymentMethods.cash")}</option>
                  <option value="wallet">{t("paymentMethods.wallet")}</option>
                </select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label htmlFor="cashier-receipt-safe" className="text-sm font-medium">
                  {t("confirmDialog.safe")}
                </label>
                <select
                  id="cashier-receipt-safe"
                  required
                  value={safeId}
                  disabled={
                    isSubmitting ||
                    safesLoadState !== "ready" ||
                    branchSafes.length === 0
                  }
                  onChange={(event) => setSafeId(event.currentTarget.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                >
                  <option value="">{t("confirmDialog.selectSafe")}</option>
                  {branchSafes.map((safe) => (
                    <option key={safe._id} value={safe._id}>
                      {safe.name}
                    </option>
                  ))}
                </select>
                {safesLoadState === "loading" && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {t("confirmDialog.safesLoading")}
                  </p>
                )}
                {safesLoadState === "error" && (
                  <div className="flex items-center justify-between gap-3">
                    <p role="alert" className="text-sm text-destructive">
                      {safesLoadError}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() => setSafesRetry((count) => count + 1)}
                    >
                      {t("confirmDialog.retrySafes")}
                    </Button>
                  </div>
                )}
                {safesLoadState === "ready" && branchSafes.length === 0 && (
                  <p role="alert" className="text-sm text-destructive">
                    {t("confirmDialog.safesEmpty")}
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label htmlFor="cashier-receipt-comments" className="text-sm font-medium">
                  {t("confirmDialog.comments")}
                </label>
                <textarea
                  id="cashier-receipt-comments"
                  rows={3}
                  value={comments}
                  disabled={isSubmitting}
                  onChange={(event) => setComments(event.currentTarget.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                />
              </div>
            </div>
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
                {t("confirmDialog.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={
                  !receipt ||
                  isSubmitting ||
                  safesLoadState !== "ready" ||
                  branchSafes.length === 0 ||
                  !safeId
                }
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                    {t("confirmDialog.submitting")}
                  </>
                ) : (
                  t("confirmDialog.confirm")
                )}
              </Button>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
