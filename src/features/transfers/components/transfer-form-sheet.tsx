"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatNumber } from "@/lib/format";
import type {
  TransferBranchReference,
  TransferFormValues,
  TransferItem,
  TransferProductReference,
} from "../types/transfer";

type TransferFormSheetProps = {
  open: boolean;
  transfer: TransferItem | null;
  branches: TransferBranchReference[];
  inventories: InventoryRecord[];
  products: TransferProductReference[];
  inventoryQuantities: Record<string, number>;
  isInventoryLoading: boolean;
  inventoryLoadError: boolean;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: TransferFormValues) => Promise<void>;
};

export function TransferFormSheet({
  open,
  transfer,
  branches,
  inventories,
  products,
  inventoryQuantities,
  isInventoryLoading,
  inventoryLoadError,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: TransferFormSheetProps) {
  const t = useTranslations("transfers");
  const commonT = useTranslations("common");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const [sourceInventoryId, setSourceInventoryId] = useState("");
  const [targetType, setTargetType] = useState<"inventory" | "branch" | "">(
    transfer ? "branch" : "",
  );
  const [targetId, setTargetId] = useState(transfer?.branchId?._id ?? "");
  const [productId, setProductId] = useState(transfer?.productId?._id ?? "");
  const [quantity, setQuantity] = useState(
    transfer ? String(transfer.quantity) : "",
  );
  const [error, setError] = useState<
    | "sourceInventoryRequired"
    | "targetTypeRequired"
    | "targetRequired"
    | "productRequired"
    | "quantityRequired"
    | "quantityInvalid"
    | "insufficientQuantity"
    | ""
  >("");

  const selectedInventory = inventories.find(
    (inventory) => inventory._id === sourceInventoryId,
  );
  const targetOptions =
    targetType === "branch"
      ? branches
      : targetType === "inventory"
        ? inventories.filter((inventory) => inventory._id !== sourceInventoryId)
        : [];
  const selectedTarget = targetOptions.find(
    (option) => option._id === targetId,
  );
  const selectedProduct = products.find((product) => product._id === productId);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedQuantity = Number(quantity);

    if (
      !transfer &&
      (!sourceInventoryId ||
        !inventories.some((inventory) => inventory._id === sourceInventoryId))
    ) {
      setError("sourceInventoryRequired");
      return;
    }

    if (!targetType) {
      setError("targetTypeRequired");
      return;
    }

    if (!targetId || !targetOptions.some((option) => option._id === targetId)) {
      setError("targetRequired");
      return;
    }

    if (!productId || !products.some((product) => product._id === productId)) {
      setError("productRequired");
      return;
    }

    if (!quantity.trim()) {
      setError("quantityRequired");
      return;
    }

    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError("quantityInvalid");
      return;
    }

    if (
      !transfer &&
      sourceInventoryId &&
      selectedProduct &&
      parsedQuantity >
        (inventoryQuantities[
          `${sourceInventoryId}:${selectedProduct._id}`
        ] ?? 0)
    ) {
      setError("insufficientQuantity");
      return;
    }

    setError("");
    void onSubmit({
      ...(transfer ? {} : { sourceInventoryId }),
      targetType,
      targetId,
      productId,
      quantity: parsedQuantity,
    });
  }

  function clearError() {
    if (error) setError("");
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form noValidate onSubmit={handleSubmit} className="flex min-h-full flex-col">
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
            <SheetTitle>
              {transfer ? t("form.editTitle") : t("form.createTitle")}
            </SheetTitle>
            <SheetDescription>
              {transfer ? t("form.editDescription") : t("form.createDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            {!transfer && (
              <div className="space-y-2">
                <label
                  htmlFor="transfer-source-inventory"
                  className="text-sm font-medium"
                >
                  {t("form.sourceInventory")}
                </label>
                <select
                  id="transfer-source-inventory"
                  value={sourceInventoryId}
                  disabled={isSubmitting || inventories.length === 0}
                  onChange={(event) => {
                    setSourceInventoryId(event.currentTarget.value);
                    setTargetId("");
                    clearError();
                  }}
                  aria-invalid={error === "sourceInventoryRequired"}
                  aria-required="true"
                  className="min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive"
                >
                  <option value="" disabled>
                    {t("form.selectSourceInventory")}
                  </option>
                  {inventories.map((inventory) => (
                    <option key={inventory._id} value={inventory._id}>
                      {inventory.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {!transfer && (
              <fieldset className="space-y-3" aria-required="true">
                <legend className="text-sm font-medium">
                  {t("form.targetType")}
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["inventory", "branch"] as const).map((type) => (
                    <label
                      key={type}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                        targetType === type
                          ? "border-primary bg-primary/5"
                          : "border-input"
                      }`}
                    >
                      <input
                        type="radio"
                        name="stock-transfer-target-type"
                        value={type}
                        checked={targetType === type}
                        onChange={() => {
                          setTargetType(type);
                          setTargetId("");
                          clearError();
                        }}
                        disabled={isSubmitting}
                        required
                        className="size-4 accent-primary"
                      />
                      {t(`form.targetTypes.${type}`)}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {targetType && (
              <div className="space-y-2">
                <label
                  htmlFor="transfer-target"
                  className="text-sm font-medium"
                >
                  {transfer ? t("form.branch") : t(`form.target.${targetType}`)}
                </label>
                <select
                  id="transfer-target"
                  value={targetId}
                  disabled={isSubmitting || targetOptions.length === 0}
                  onChange={(event) => {
                    setTargetId(event.currentTarget.value);
                    clearError();
                  }}
                  aria-invalid={error === "targetRequired"}
                  aria-required="true"
                  className="min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive"
                >
                  <option value="" disabled>
                    {t(`form.selectTarget.${targetType}`)}
                  </option>
                  {targetOptions.map((option) => (
                    <option key={option._id} value={option._id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                {targetOptions.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {t(`form.noTargetsAvailable.${targetType}`)}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="transfer-product" className="text-sm font-medium">
                {t("form.product")}
              </label>
              <select
                id="transfer-product"
                value={productId}
                disabled={isSubmitting || products.length === 0}
                onChange={(event) => {
                  setProductId(event.currentTarget.value);
                  clearError();
                }}
                aria-invalid={error === "productRequired"}
                aria-required="true"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive"
              >
                <option value="" disabled>
                  {t("form.selectProduct")}
                </option>
                {products.map((product) => (
                  <option key={product._id} value={product._id}>
                    {product.productName} · {product.productNumber ?? "—"}
                  </option>
                ))}
              </select>
            </div>
            {!transfer && sourceInventoryId && selectedProduct && (
              <section
                aria-live="polite"
                className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm"
              >
                {isInventoryLoading ? (
                  <p role="status" className="text-muted-foreground">
                    {t("form.loadingAvailableQuantity")}
                  </p>
                ) : inventoryLoadError ? (
                  <p role="alert" className="text-destructive">
                    {t("form.availableQuantityError")}
                  </p>
                ) : (
                  <p>
                    {t("form.availableQuantity", {
                      quantity: formatNumber(
                        inventoryQuantities[
                          `${sourceInventoryId}:${selectedProduct._id}`
                        ] ?? 0,
                        locale,
                      ),
                    })}
                  </p>
                )}
              </section>
            )}
            <div className="space-y-2">
              <label htmlFor="transfer-quantity" className="text-sm font-medium">
                {t("form.quantity")}
              </label>
              <Input
                id="transfer-quantity"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={quantity}
                disabled={isSubmitting}
                onChange={(event) => {
                  setQuantity(event.currentTarget.value);
                  clearError();
                }}
                aria-invalid={
                  error === "quantityRequired" ||
                  error === "quantityInvalid" ||
                  error === "insufficientQuantity"
                }
                aria-required="true"
                placeholder={t("form.quantityPlaceholder")}
              />
            </div>
            {(selectedInventory || selectedTarget || selectedProduct || quantity) && (
              <section className="rounded-lg border border-border bg-muted/30 p-4">
                <h3 className="text-sm font-semibold">{t("form.summaryTitle")}</h3>
                <dl className="mt-3 grid gap-2 text-sm">
                  {!transfer && (
                    <SummaryRow
                      label={t("form.sourceInventory")}
                      value={
                        selectedInventory?.name ??
                        t("details.notAvailable")
                      }
                    />
                  )}
                  <SummaryRow
                    label={t(
                      targetType ? `form.target.${targetType}` : "form.targetType",
                    )}
                    value={selectedTarget?.name ?? t("details.notAvailable")}
                  />
                  <SummaryRow
                    label={t("form.product")}
                    value={selectedProduct?.productName ?? t("details.notAvailable")}
                  />
                  <SummaryRow
                    label={commonT("productNumber")}
                    value={selectedProduct?.productNumber?.toString() ?? t("details.notAvailable")}
                  />
                  <SummaryRow
                    label={t("form.quantity")}
                    value={
                      quantity && Number.isFinite(Number(quantity))
                        ? formatNumber(Number(quantity), locale)
                        : t("details.notAvailable")
                    }
                  />
                </dl>
              </section>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(`form.validation.${error}`)}
              </p>
            )}
          </div>
          <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {t("actions.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {transfer ? t("actions.saveChanges") : t("actions.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd dir="auto" className="break-words text-end">
        {value}
      </dd>
    </div>
  );
}
