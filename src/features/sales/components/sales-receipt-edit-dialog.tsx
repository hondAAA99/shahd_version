"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Branch } from "@/features/branches/types/branch";
import {
  getReceiptRelationshipId,
} from "../services/receipt-adapter";
import type {
  ReceiptApiDocument,
  ReceiptUpdateRequest,
} from "../services/sales-api-service";

type ReceiptEditForm = {
  branchId: string;
  employeeId: string;
  clientId: string;
  receiptPrice: string;
  salePercentage: string;
  allowedSalePercentage: string;
  finalPrice: string;
  paymentMethod: string;
  confirmed: string;
  comments: string;
  timestamp: string;
};

type SalesReceiptEditDialogProps = {
  open: boolean;
  receipt: ReceiptApiDocument | null;
  branches: Branch[];
  onOpenChange: (open: boolean) => void;
  onSave: (request: ReceiptUpdateRequest) => Promise<void>;
};

const objectIdPattern = /^[a-f\d]{24}$/i;

function toLocalDateTime(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function toForm(receipt: ReceiptApiDocument): ReceiptEditForm {
  return {
    branchId: getReceiptRelationshipId(receipt.branchId) ?? "",
    employeeId: getReceiptRelationshipId(receipt.employeeId) ?? "",
    clientId: getReceiptRelationshipId(receipt.clientId) ?? "",
    receiptPrice:
      receipt.receiptPrice === undefined ? "" : String(receipt.receiptPrice),
    salePercentage:
      receipt.sale_perc === undefined ? "" : String(receipt.sale_perc),
    allowedSalePercentage:
      receipt.allowed_sale_perc === undefined
        ? ""
        : String(receipt.allowed_sale_perc),
    finalPrice:
      receipt.price_after_sale === undefined
        ? ""
        : String(receipt.price_after_sale),
    paymentMethod: receipt.payment_method ?? "",
    confirmed:
      receipt.confirm === undefined ? "" : String(receipt.confirm),
    comments: receipt.comments ?? "",
    timestamp: toLocalDateTime(receipt.timestamp),
  };
}

function addChangedNumber(
  request: ReceiptUpdateRequest,
  key:
    | "receiptPrice"
    | "sale_perc"
    | "allowed_sale_perc"
    | "price_after_sale",
  value: string,
  initialValue: string,
  setError: (message: string) => void,
  validationMessage: string,
): "unchanged" | "changed" | "invalid" {
  if (value === initialValue) return "unchanged";
  if (!value.trim()) {
    setError(validationMessage);
    return "invalid";
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    setError(validationMessage);
    return "invalid";
  }
  request[key] = number;
  return "changed";
}

export function SalesReceiptEditDialog({
  open,
  receipt,
  branches,
  onOpenChange,
  onSave,
}: SalesReceiptEditDialogProps) {
  const t = useTranslations("salesManagement");
  const locale = useLocale();
  const [form, setForm] = useState<ReceiptEditForm | null>(() =>
    receipt ? toForm(receipt) : null,
  );
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function updateForm<K extends keyof ReceiptEditForm>(
    key: K,
    value: ReceiptEditForm[K],
  ) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
    setFormError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!receipt || !form) return;

    const initial = toForm(receipt);
    if (!objectIdPattern.test(form.branchId)) {
      setFormError(t("edit.validation.branchRequired"));
      return;
    }

    const request: ReceiptUpdateRequest = { branchId: form.branchId };
    const changedKeys = new Set<string>();

    if (form.branchId !== initial.branchId) changedKeys.add("branchId");

    for (const [key, value, initialValue] of [
      ["employeeId", form.employeeId.trim(), initial.employeeId],
      ["clientId", form.clientId.trim(), initial.clientId],
    ] as const) {
      if (value === initialValue) continue;
      if (!objectIdPattern.test(value)) {
        setFormError(t("edit.validation.invalidId"));
        return;
      }
      request[key] = value;
      changedKeys.add(key);
    }

    const numberFields = [
      [
        form.receiptPrice,
        initial.receiptPrice,
        "receiptPrice",
      ],
      [form.salePercentage, initial.salePercentage, "sale_perc"],
      [
        form.allowedSalePercentage,
        initial.allowedSalePercentage,
        "allowed_sale_perc",
      ],
      [form.finalPrice, initial.finalPrice, "price_after_sale"],
    ] as const;

    for (const [value, initialValue, requestKey] of numberFields) {
      const result = addChangedNumber(
        request,
        requestKey,
        value,
        initialValue,
        setFormError,
        t("edit.validation.invalidNumber"),
      );
      if (result === "invalid") return;
      if (result === "changed") changedKeys.add(requestKey);
    }

    if (form.paymentMethod !== initial.paymentMethod) {
      if (
        form.paymentMethod !== "CASH" &&
        form.paymentMethod !== "E-PAYMENT"
      ) {
        setFormError(t("edit.validation.invalidPaymentMethod"));
        return;
      }
      request.payment_method = form.paymentMethod;
      changedKeys.add("payment_method");
    }

    if (form.confirmed !== initial.confirmed) {
      if (form.confirmed !== "true" && form.confirmed !== "false") {
        setFormError(t("edit.validation.invalidNumber"));
        return;
      }
      request.confirm = form.confirmed === "true";
      changedKeys.add("confirm");
    }

    if (form.comments !== initial.comments) {
      request.comments = form.comments;
      changedKeys.add("comments");
    }

    if (form.timestamp !== initial.timestamp) {
      const timestamp = new Date(form.timestamp);
      if (!form.timestamp || Number.isNaN(timestamp.getTime())) {
        setFormError(t("edit.validation.invalidTimestamp"));
        return;
      }
      request.timestamp = timestamp.toISOString();
      changedKeys.add("timestamp");
    }

    if (changedKeys.size === 0) {
      setFormError(t("edit.validation.noChanges"));
      return;
    }

    setIsSaving(true);
    try {
      await onSave(request);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : t("states.updateError"),
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSaving) onOpenChange(nextOpen);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl outline-none sm:p-6"
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <header>
              <Dialog.Title className="text-lg font-semibold">
                {t("edit.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("edit.description")}
              </Dialog.Description>
            </header>

            {form && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.branch")}</span>
                  <select
                    value={form.branchId}
                    onChange={(event) =>
                      updateForm("branchId", event.currentTarget.value)
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                    required
                  >
                    <option value="" disabled>
                      {t("filters.allBranches")}
                    </option>
                    {branches.map((branch) => (
                      <option key={branch._id} value={branch._id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.employeeId")}</span>
                  <Input
                    value={form.employeeId}
                    onChange={(event) =>
                      updateForm("employeeId", event.currentTarget.value)
                    }
                    aria-invalid={Boolean(formError)}
                    autoComplete="off"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.clientId")}</span>
                  <Input
                    value={form.clientId}
                    onChange={(event) =>
                      updateForm("clientId", event.currentTarget.value)
                    }
                    aria-invalid={Boolean(formError)}
                    autoComplete="off"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.receiptPrice")}</span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={form.receiptPrice}
                    onChange={(event) =>
                      updateForm("receiptPrice", event.currentTarget.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.salePercentage")}</span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={form.salePercentage}
                    onChange={(event) =>
                      updateForm("salePercentage", event.currentTarget.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.allowedSalePercentage")}</span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={form.allowedSalePercentage}
                    onChange={(event) =>
                      updateForm(
                        "allowedSalePercentage",
                        event.currentTarget.value,
                      )
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.finalPrice")}</span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={form.finalPrice}
                    onChange={(event) =>
                      updateForm("finalPrice", event.currentTarget.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.paymentMethod")}</span>
                  <select
                    value={form.paymentMethod}
                    onChange={(event) =>
                      updateForm("paymentMethod", event.currentTarget.value)
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  >
                    <option value="">{t("table.unavailable")}</option>
                    <option value="CASH">{t("edit.cash")}</option>
                    <option value="E-PAYMENT">{t("edit.ePayment")}</option>
                  </select>
                </label>
                <label className="space-y-1.5 text-sm">
                  <span>{t("edit.confirmed")}</span>
                  <select
                    value={form.confirmed}
                    onChange={(event) =>
                      updateForm("confirmed", event.currentTarget.value)
                    }
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  >
                    <option value="">{t("table.unavailable")}</option>
                    <option value="true">{t("edit.yes")}</option>
                    <option value="false">{t("edit.no")}</option>
                  </select>
                </label>
                <label className="space-y-1.5 text-sm sm:col-span-2">
                  <span>{t("edit.timestamp")}</span>
                  <Input
                    type="datetime-local"
                    value={form.timestamp}
                    onChange={(event) =>
                      updateForm("timestamp", event.currentTarget.value)
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm sm:col-span-2">
                  <span>{t("edit.comments")}</span>
                  <textarea
                    value={form.comments}
                    onChange={(event) =>
                      updateForm("comments", event.currentTarget.value)
                    }
                    className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  />
                </label>
              </div>
            )}

            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}

            <footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => onOpenChange(false)}
              >
                {t("edit.cancel")}
              </Button>
              <Button type="submit" disabled={isSaving || !form}>
                {isSaving ? t("states.saving") : t("edit.save")}
              </Button>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
