"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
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
import type { InventoryRecord } from "@/features/inventory/types/inventory";
import type { InventorySpare } from "../types/inventory-spare";
import type { Spare } from "../types/spare";

export type InventorySpareFormValues =
  | {
      mode: "restock";
      spareId: string;
      inventoryId: string;
      quantity: number;
    }
  | {
      mode: "edit";
      quantity: number;
    };

type InventorySpareFormSheetProps = {
  open: boolean;
  mode: "restock" | "edit";
  assignment: InventorySpare | null;
  spares: Spare[];
  inventories: InventoryRecord[];
  isLoadingOptions: boolean;
  isSaving: boolean;
  errorMessage: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: InventorySpareFormValues) => Promise<boolean>;
};

export function InventorySpareFormSheet({
  open,
  mode,
  assignment,
  spares,
  inventories,
  isLoadingOptions,
  isSaving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: InventorySpareFormSheetProps) {
  const t = useTranslations("maintenanceInventorySpares");
  const inventoryT = useTranslations("inventory");
  const locale = useLocale();
  const [spareId, setSpareId] = useState("");
  const [inventoryId, setInventoryId] = useState("");
  const [quantity, setQuantity] = useState(
    assignment ? String(assignment.quantity) : "1",
  );
  const [validationError, setValidationError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedQuantity = Number(quantity);

    if (
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < (mode === "restock" ? 1 : 0)
    ) {
      setValidationError(t("form.validation.quantityInvalid"));
      return;
    }

    if (mode === "restock" && !spareId) {
      setValidationError(t("form.validation.spareRequired"));
      return;
    }

    if (mode === "restock" && !inventoryId) {
      setValidationError(t("form.validation.inventoryRequired"));
      return;
    }

    setValidationError("");
    const values: InventorySpareFormValues =
      mode === "restock"
        ? { mode, spareId, inventoryId, quantity: parsedQuantity }
        : { mode, quantity: parsedQuantity };

    if (await onSubmit(values)) {
      onOpenChange(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>
              {mode === "restock"
                ? t("form.restockTitle")
                : t("form.editTitle")}
            </SheetTitle>
            <SheetDescription>
              {mode === "restock"
                ? t("form.restockDescription")
                : t("form.editDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            {mode === "restock" ? (
              <>
                <div className="space-y-2">
                  <label htmlFor="inventory-spare-choice" className="text-sm font-medium">
                    {t("form.spare")}
                  </label>
                  <select
                    id="inventory-spare-choice"
                    value={spareId}
                    onChange={(event) => {
                      setSpareId(event.currentTarget.value);
                      setValidationError("");
                    }}
                    disabled={isLoadingOptions || spares.length === 0 || isSaving}
                    aria-required="true"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">
                      {isLoadingOptions
                        ? t("form.loadingOptions")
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
                <div className="space-y-2">
                  <label htmlFor="inventory-spare-inventory" className="text-sm font-medium">
                    {t("form.inventory")}
                  </label>
                  <select
                    id="inventory-spare-inventory"
                    value={inventoryId}
                    onChange={(event) => {
                      setInventoryId(event.currentTarget.value);
                      setValidationError("");
                    }}
                    disabled={
                      isLoadingOptions || inventories.length === 0 || isSaving
                    }
                    aria-required="true"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">
                      {isLoadingOptions
                        ? t("form.loadingOptions")
                        : t("form.selectInventory")}
                    </option>
                    {inventories.map((inventory) => (
                      <option key={inventory._id} value={inventory._id}>
                        {inventory.name}
                      </option>
                    ))}
                  </select>
                  {!isLoadingOptions && inventories.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      {t("form.noInventoriesAvailable")}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t("table.spare")}</p>
                  <p className="text-sm text-muted-foreground">
                    {assignment?.spareName || t("missingSpare")}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t("table.inventory")}</p>
                  <p className="text-sm text-muted-foreground">
                    {assignment?.inventoryName}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t("table.status")}</p>
                  <p className="text-sm text-muted-foreground">
                    {assignment
                      ? inventoryT(`status.${assignment.status}`)
                      : ""}
                  </p>
                </div>
              </>
            )}
            <div className="space-y-2">
              <label htmlFor="inventory-spare-quantity" className="text-sm font-medium">
                {t("form.quantity")}
              </label>
              <Input
                id="inventory-spare-quantity"
                type="number"
                min={mode === "restock" ? 1 : 0}
                step="1"
                value={quantity}
                onChange={(event) => {
                  setQuantity(event.currentTarget.value);
                  setValidationError("");
                }}
                aria-required="true"
                disabled={isSaving}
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
              disabled={isSaving}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                isSaving ||
                (mode === "restock" &&
                  (isLoadingOptions ||
                    spares.length === 0 ||
                    inventories.length === 0))
              }
            >
              {isSaving
                ? t("actions.saving")
                : mode === "restock"
                  ? t("actions.restock")
                  : t("actions.saveChanges")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
