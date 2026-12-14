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
import type { BranchSpare } from "../types/branch-spare";

export type BranchSpareFormValues = {
  quantity: number;
};

type BranchSpareFormSheetProps = {
  open: boolean;
  assignment: BranchSpare | null;
  isSaving: boolean;
  errorMessage: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: BranchSpareFormValues) => Promise<boolean>;
};

export function BranchSpareFormSheet({
  open,
  assignment,
  isSaving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: BranchSpareFormSheetProps) {
  const t = useTranslations("maintenanceBranchSpares");
  const inventoryT = useTranslations("inventory");
  const locale = useLocale();
  const [quantity, setQuantity] = useState(
    assignment ? String(assignment.quantity) : "1",
  );
  const [validationError, setValidationError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedQuantity = Number(quantity);

    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
      setValidationError(t("form.validation.quantityInvalid"));
      return;
    }

    setValidationError("");
    if (await onSubmit({ quantity: parsedQuantity })) onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>{t("form.editTitle")}</SheetTitle>
            <SheetDescription>{t("form.editDescription")}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            <div className="space-y-1">
              <p className="text-sm font-medium">{t("table.spare")}</p>
              <p className="text-sm text-muted-foreground">
                {assignment?.spareName}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">{t("table.branch")}</p>
              <p className="text-sm text-muted-foreground">
                {assignment?.branchName}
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
            <div className="space-y-2">
              <label
                htmlFor="branch-spare-quantity"
                className="text-sm font-medium"
              >
                {t("form.quantity")}
              </label>
              <Input
                id="branch-spare-quantity"
                type="number"
                min="0"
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
              disabled={isSaving}
            >
              {isSaving
                ? t("actions.saving")
                : t("actions.saveChanges")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
