"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Locale } from "@/i18n/routing";
import { formatNumber } from "@/lib/format";
import type { Branch } from "@/features/branches/types/branch";
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import type { Spare } from "../types/spare";

export type BranchSpareTransferValues = {
  sourceBranchId: string;
  targetType: "inventory" | "branch";
  targetId: string;
  spareId: string;
  quantity: number;
};

type BranchSpareTransferSheetProps = {
  open: boolean;
  branches: Branch[];
  inventories: InventoryRecord[];
  spares: Spare[];
  isLoadingOptions: boolean;
  isTransferring: boolean;
  onLoadAvailableQuantity: (
    branchId: string,
    spareId: string,
  ) => Promise<number>;
  errorMessage: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: BranchSpareTransferValues) => Promise<boolean>;
};

export function BranchSpareTransferSheet({
  open,
  branches,
  inventories,
  spares,
  isLoadingOptions,
  isTransferring,
  onLoadAvailableQuantity,
  errorMessage,
  onOpenChange,
  onSubmit,
}: BranchSpareTransferSheetProps) {
  const t = useTranslations("maintenanceBranchSpares");
  const locale = useLocale() as Locale;
  const [targetType, setTargetType] = useState<"inventory" | "branch" | "">("");
  const [sourceBranchId, setSourceBranchId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [spareId, setSpareId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [validationError, setValidationError] = useState("");
  const [availableQuantity, setAvailableQuantity] = useState<number | null>(
    null,
  );
  const [isLoadingAvailableQuantity, setIsLoadingAvailableQuantity] =
    useState(false);
  const [availableQuantityError, setAvailableQuantityError] = useState(false);
  const targetOptions =
    targetType === "branch"
      ? branches.filter((branch) => branch._id !== sourceBranchId)
      : targetType === "inventory"
        ? inventories
        : [];

  useEffect(() => {
    if (!sourceBranchId || !spareId) return;

    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoadingAvailableQuantity(true);
    setAvailableQuantity(null);
    setAvailableQuantityError(false);
    void onLoadAvailableQuantity(sourceBranchId, spareId)
      .then((nextQuantity) => {
        if (active) setAvailableQuantity(nextQuantity);
      })
      .catch(() => {
        if (active) setAvailableQuantityError(true);
      })
      .finally(() => {
        if (active) setIsLoadingAvailableQuantity(false);
      });

    return () => {
      active = false;
    };
  }, [onLoadAvailableQuantity, sourceBranchId, spareId]);

  function changeTargetType(nextType: "inventory" | "branch") {
    setTargetType(nextType);
    setTargetId("");
    setValidationError("");
    setAvailableQuantity(null);
    setIsLoadingAvailableQuantity(false);
    setAvailableQuantityError(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedQuantity = Number(quantity);

    if (!targetType) {
      setValidationError(t("transfer.validation.targetTypeRequired"));
      return;
    }
    if (!sourceBranchId) {
      setValidationError(t("transfer.validation.sourceRequired"));
      return;
    }
    if (!targetId) {
      setValidationError(t("transfer.validation.targetRequired"));
      return;
    }
    if (!spareId) {
      setValidationError(t("transfer.validation.spareRequired"));
      return;
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setValidationError(t("transfer.validation.quantityInvalid"));
      return;
    }

    setValidationError("");
    const transferred = await onSubmit({
      sourceBranchId,
      targetType,
      targetId,
      spareId,
      quantity: parsedQuantity,
    });
    if (transferred) onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>{t("transfer.title")}</SheetTitle>
            <SheetDescription>{t("transfer.description")}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            <fieldset className="space-y-3" aria-required="true">
              <legend className="text-sm font-medium">
                {t("transfer.targetType")}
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
                      name="branch-spare-transfer-target-type"
                      value={type}
                      checked={targetType === type}
                      onChange={() => changeTargetType(type)}
                      disabled={isTransferring}
                      required
                      className="size-4 accent-primary"
                    />
                    {t(`transfer.targetTypes.${type}`)}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2">
              <label
                htmlFor="branch-spare-transfer-source"
                className="text-sm font-medium"
              >
                {t("transfer.sourceBranch")}
              </label>
              <select
                id="branch-spare-transfer-source"
                value={sourceBranchId}
                onChange={(event) => {
                  setSourceBranchId(event.currentTarget.value);
                  setTargetId("");
                  setValidationError("");
                  setAvailableQuantity(null);
                  setAvailableQuantityError(false);
                }}
                disabled={
                  isLoadingOptions || branches.length === 0 || isTransferring
                }
                aria-required="true"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">
                  {isLoadingOptions
                    ? t("transfer.loadingOptions")
                    : t("transfer.selectSourceBranch")}
                </option>
                {branches.map((branch) => (
                  <option key={branch._id} value={branch._id}>
                    {branch.name}
                  </option>
                ))}
              </select>
              {!isLoadingOptions && branches.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("transfer.noBranchesAvailable")}
                </p>
              )}
            </div>

            {targetType && (
              <div className="space-y-2">
                <label
                  htmlFor="branch-spare-transfer-target"
                  className="text-sm font-medium"
                >
                  {t(`transfer.target.${targetType}`)}
                </label>
                <select
                  id="branch-spare-transfer-target"
                  value={targetId}
                  onChange={(event) => {
                    setTargetId(event.currentTarget.value);
                    setValidationError("");
                  }}
                  disabled={
                    isLoadingOptions ||
                    targetOptions.length === 0 ||
                    isTransferring
                  }
                  aria-required="true"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">
                    {isLoadingOptions
                      ? t("transfer.loadingOptions")
                      : t(`transfer.selectTarget.${targetType}`)}
                  </option>
                  {targetOptions.map((option) => (
                    <option key={option._id} value={option._id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                {!isLoadingOptions && targetOptions.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {t(`transfer.noTargetsAvailable.${targetType}`)}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="branch-spare-transfer-spare"
                className="text-sm font-medium"
              >
                {t("form.spare")}
              </label>
              <select
                id="branch-spare-transfer-spare"
                value={spareId}
                onChange={(event) => {
                  setSpareId(event.currentTarget.value);
                  setValidationError("");
                  setAvailableQuantity(null);
                  setIsLoadingAvailableQuantity(false);
                  setAvailableQuantityError(false);
                  setAvailableQuantity(null);
                  setAvailableQuantityError(false);
                }}
                disabled={
                  isLoadingOptions || spares.length === 0 || isTransferring
                }
                aria-required="true"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">
                  {isLoadingOptions
                    ? t("transfer.loadingOptions")
                    : t("form.selectSpare")}
                </option>
                {spares.map((spare) => (
                  <option key={spare.id} value={spare.id}>
                    {spare.name}
                  </option>
                ))}
              </select>
              {!isLoadingOptions && spares.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {t("form.noSparesAvailable")}
                </p>
              )}
            </div>

            {isLoadingAvailableQuantity && (
              <section
                aria-live="polite"
                className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm"
              >
                {t("transfer.loadingAvailableQuantity")}
              </section>
            )}
            {availableQuantityError && (
              <p role="alert" className="text-sm text-destructive">
                {t("transfer.availableQuantityError")}
              </p>
            )}
            {availableQuantity !== null && !isLoadingAvailableQuantity && (
              <section
                aria-live="polite"
                className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm"
              >
                {t("transfer.availableQuantity", {
                  quantity: formatNumber(availableQuantity, locale),
                })}
              </section>
            )}

            <div className="space-y-2">
              <label
                htmlFor="branch-spare-transfer-quantity"
                className="text-sm font-medium"
              >
                {t("form.quantity")}
              </label>
              <Input
                id="branch-spare-transfer-quantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(event) => {
                  setQuantity(event.currentTarget.value);
                  setValidationError("");
                }}
                disabled={isTransferring}
                aria-required="true"
              />
            </div>

            {(validationError || errorMessage) && (
              <p role="alert" className="text-sm text-destructive">
                {validationError || errorMessage}
              </p>
            )}
          </div>
          <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isTransferring}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                isTransferring ||
                isLoadingOptions ||
                !targetType ||
                !sourceBranchId ||
                !targetId ||
                !spareId
              }
            >
              {isTransferring
                ? t("transfer.transferring")
                : t("actions.transfer")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
