"use client";

import { X } from "lucide-react";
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
import type { Spare, SpareFormValues } from "../types/spare";

type SpareFormSheetProps = {
  open: boolean;
  spare: Spare | null;
  submitError: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: SpareFormValues) => Promise<void>;
};

export function SpareFormSheet({
  open,
  spare,
  submitError,
  onOpenChange,
  onSubmit,
}: SpareFormSheetProps) {
  const t = useTranslations("maintenanceSpares");
  const locale = useLocale();
  const [name, setName] = useState(spare?.name ?? "");
  const [price, setPrice] = useState(spare ? String(spare.price) : "");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = name.trim();
    const normalizedPrice = Number(price);

    if (!normalizedName) {
      setError(t("form.validation.nameRequired"));
      return;
    }

    if (price.trim() === "" || !Number.isFinite(normalizedPrice) || normalizedPrice < 0) {
      setError(t("form.validation.priceInvalid"));
      return;
    }

    if (
      spare &&
      normalizedName === spare.name &&
      normalizedPrice === spare.price
    ) {
      setError(t("form.validation.noChanges"));
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      await onSubmit({ name: normalizedName, price: normalizedPrice });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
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
              {spare ? t("form.editTitle") : t("form.createTitle")}
            </SheetTitle>
            <SheetDescription>
              {spare ? t("form.editDescription") : t("form.createDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            <div className="space-y-2">
              <label htmlFor="spare-name" className="text-sm font-medium">
                {t("form.nameLabel")}
              </label>
              <Input
                id="spare-name"
                name="name"
                autoFocus
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  if (error) setError("");
                }}
                disabled={isSubmitting}
                aria-invalid={Boolean(error || submitError)}
                aria-required="true"
                placeholder={t("form.namePlaceholder")}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="spare-price" className="text-sm font-medium">
                {t("form.priceLabel")}
              </label>
              <Input
                id="spare-price"
                name="price"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={price}
                onChange={(event) => {
                  setPrice(event.currentTarget.value);
                  if (error) setError("");
                }}
                disabled={isSubmitting}
                aria-invalid={Boolean(error || submitError)}
                aria-required="true"
                placeholder={t("form.pricePlaceholder")}
              />
            </div>
            {(error || submitError) && (
              <p role="alert" className="text-sm text-destructive">
                {error || submitError}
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
              {isSubmitting
                ? t("actions.saving")
                : spare
                  ? t("actions.saveChanges")
                  : t("actions.createSpare")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
