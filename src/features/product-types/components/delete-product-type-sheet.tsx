"use client";

import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ProductSubType } from "../types/product-type";

type DeleteProductTypeSheetProps = {
  productType: ProductSubType | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function DeleteProductTypeSheet({
  productType,
  onOpenChange,
  onConfirm,
}: DeleteProductTypeSheetProps) {
  const t = useTranslations("productTypes.subTypeDelete");
  const actions = useTranslations("productTypes.actions");
  const locale = useLocale();

  return (
    <Sheet
      open={productType !== null}
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
    >
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="relative border-b border-border p-6 pe-14">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={actions("close")}
            title={actions("close")}
            onClick={() => onOpenChange(false)}
            className="absolute end-3 top-3"
          >
            <X aria-hidden="true" />
          </Button>
          <SheetTitle>{t("title")}</SheetTitle>
          <SheetDescription>
            {t("description", { name: productType?.name ?? "" })}
          </SheetDescription>
        </SheetHeader>
        <SheetFooter className="flex-row justify-end p-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {actions("cancel")}
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm}>
            {actions("delete")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
