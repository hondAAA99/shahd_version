"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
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
import type {
  ProductSubType,
  ProductType,
} from "@/features/product-types/types/product-type";
import type { ProductDetail, ProductFormValues } from "../types/product";

type ProductFormSheetProps = {
  open: boolean;
  product: ProductDetail | null;
  productSubTypes: ProductSubType[];
  productTypes: ProductType[];
  onLoadProductTypes: (subTypeId: string) => Promise<ProductType[]>;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ProductFormValues) => void;
};

export function ProductFormSheet({
  open,
  product,
  productSubTypes,
  productTypes,
  onLoadProductTypes,
  onOpenChange,
  onSubmit,
}: ProductFormSheetProps) {
  const t = useTranslations("products");
  const locale = useLocale();
  const [productName, setProductName] = useState(product?.productName ?? "");
  const [productType, setProductType] = useState(product?.productType?._id ?? "");
  const [productSubType, setProductSubType] = useState("");
  const [loadedProductTypes, setLoadedProductTypes] = useState<{
    subTypeId: string;
    items: ProductType[];
  } | null>(null);
  const [isLoadingNestedTypes, setIsLoadingNestedTypes] = useState(false);
  const [nestedTypeLoadError, setNestedTypeLoadError] = useState(false);
  const [serialNumber, setSerialNumber] = useState(product?.serialNumber ?? "");
  const [error, setError] = useState("");
  const typeLoadRequestId = useRef(0);

  const originalProductType = productTypes.find(
    (item) => item._id === product?.productType?._id,
  );
  const originalSubTypeId =
    typeof originalProductType?.sub === "string"
      ? originalProductType.sub
      : originalProductType?.sub?._id ?? "";
  const selectedSubType =
    productSubType ||
    (productType === product?.productType?._id ? originalSubTypeId : "");
  const nestedProductTypes =
    loadedProductTypes?.subTypeId === selectedSubType
      ? loadedProductTypes.items
      : productSubType === "" &&
          productType === product?.productType?._id
        ? productTypes.filter((item) => {
            const subTypeId =
              typeof item.sub === "string" ? item.sub : item.sub?._id;
            return subTypeId === selectedSubType;
          })
        : [];

  async function handleSubTypeChange(subTypeId: string) {
    const requestId = ++typeLoadRequestId.current;
    setProductSubType(subTypeId);
    setProductType("");
    setLoadedProductTypes(null);
    setNestedTypeLoadError(false);
    setError("");

    if (!subTypeId) {
      setIsLoadingNestedTypes(false);
      return;
    }

    setIsLoadingNestedTypes(true);
    try {
      const items = await onLoadProductTypes(subTypeId);
      if (requestId === typeLoadRequestId.current) {
        setLoadedProductTypes({ subTypeId, items });
      }
    } catch {
      if (requestId === typeLoadRequestId.current) {
        setNestedTypeLoadError(true);
      }
    } finally {
      if (requestId === typeLoadRequestId.current) {
        setIsLoadingNestedTypes(false);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = productName.trim();

    if (!normalizedName) {
      setError(t("form.validation.nameRequired"));
      return;
    }

    const normalizedSerialNumber = serialNumber.trim();
    if (!normalizedSerialNumber) {
      setError(t("form.validation.serialNumberRequired"));
      return;
    }

    if (
      !selectedSubType ||
      !nestedProductTypes.some((item) => item._id === productType)
    ) {
      setError(t("form.validation.typeRequired"));
      return;
    }

    if (
      product &&
      normalizedName === product.productName.trim() &&
      productType === (product.productType?._id ?? "") &&
      normalizedSerialNumber === product.serialNumber.trim()
    ) {
      setError(t("form.validation.noChanges"));
      return;
    }

    setError("");
    onSubmit({
      productName: normalizedName,
      productType,
      serialNumber: normalizedSerialNumber,
    });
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
              {product ? t("form.editTitle") : t("form.addTitle")}
            </SheetTitle>
            <SheetDescription>
              {product ? t("form.editDescription") : t("form.createDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            <div className="space-y-2">
              <label htmlFor="product-name" className="text-sm font-medium">
                {t("form.nameLabel")}
              </label>
              <Input
                id="product-name"
                name="productName"
                autoFocus
                value={productName}
                onChange={(event) => {
                  setProductName(event.currentTarget.value);
                  if (error) setError("");
                }}
                aria-invalid={Boolean(error)}
                aria-required="true"
                placeholder={t("form.namePlaceholder")}
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="product-sub-type"
                className="text-sm font-medium"
              >
                {t("form.subTypeLabel")}
              </label>
              <select
                id="product-sub-type"
                value={selectedSubType}
                onChange={(event) =>
                  void handleSubTypeChange(event.currentTarget.value)
                }
                aria-invalid={Boolean(error)}
                aria-required="true"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive"
              >
                <option value="">{t("form.subTypePlaceholder")}</option>
                {productSubTypes.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="product-type" className="text-sm font-medium">
                {t("form.nestedTypeLabel")}
              </label>
              <select
                id="product-type"
                name="productType"
                value={productType}
                disabled={!selectedSubType || isLoadingNestedTypes}
                onChange={(event) => {
                  setProductType(event.currentTarget.value);
                  if (error) setError("");
                }}
                aria-invalid={Boolean(error)}
                aria-required="true"
                className="min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive"
              >
                <option value="">
                  {t("form.nestedTypePlaceholder")}
                </option>
                {nestedProductTypes.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {isLoadingNestedTypes && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t("form.loadingNestedTypes")}
                </p>
              )}
              {nestedTypeLoadError && (
                <p role="alert" className="text-sm text-destructive">
                  {t("form.nestedTypeLoadError")}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="product-serial-number" className="text-sm font-medium">
                {t("form.serialNumberLabel")}
              </label>
              <Input
                id="product-serial-number"
                name="serialNumber"
                value={serialNumber}
                onChange={(event) => {
                  setSerialNumber(event.currentTarget.value);
                  if (error) setError("");
                }}
                aria-invalid={Boolean(error)}
                aria-required="true"
                placeholder={t("form.serialNumberPlaceholder")}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <SheetFooter className="mt-auto flex-row justify-end border-t border-border p-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("actions.cancel")}
            </Button>
            <Button type="submit">
              {product ? t("actions.saveChanges") : t("actions.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
