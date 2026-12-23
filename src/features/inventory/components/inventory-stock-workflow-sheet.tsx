"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { Plus, X } from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import {
  createProductSubType,
  createProductTypeForSubType,
  listProductSubTypes,
  listProductTypes,
} from "@/features/product-types/services/product-types-service";
import type {
  ProductSubType,
  ProductType,
} from "@/features/product-types/types/product-type";
import {
  createProduct,
  listProducts,
} from "@/features/products/services/products-service";
import type { ProductDetail } from "@/features/products/types/product";
import { listSupplierOptionsFromApi } from "@/features/suppliers/services/suppliers-service";
import type { SupplierListItem } from "@/features/suppliers/types/supplier";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import type { AddStockDto } from "../types/stock";

const CREATE_SUB_TYPE_OPTION = "__create_product_sub_type__";

type RecentStockAddition = {
  id: number;
  productName: string;
  serialNumber: string;
  supplierName: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
  wholesalePrice: number;
};

async function listAllProductsForType(
  token: string,
  productType: string,
): Promise<ProductDetail[]> {
  const firstPage = await listProducts(token, {
    page: 1,
    limit: 100,
    productType,
  });
  const products = [...firstPage.items];
  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const nextPage = await listProducts(token, {
      page,
      limit: 100,
      productType,
    });
    products.push(...nextPage.items);
  }
  return products;
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  required = false,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        type={type}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "any" : undefined}
        required={required}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}

export function InventoryStockWorkflowSheet({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (values: AddStockDto) => Promise<boolean>;
}) {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const router = useRouter();
  const { token } = useAuth();
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [productSubTypes, setProductSubTypes] = useState<ProductSubType[]>([]);
  const [products, setProducts] = useState<ProductDetail[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierListItem[]>([]);
  const [productTypeId, setProductTypeId] = useState("");
  const [productSubTypeId, setProductSubTypeId] = useState("");
  const [newSubTypeName, setNewSubTypeName] = useState("");
  const [productId, setProductId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [newTypeName, setNewTypeName] = useState("");
  const [newProductName, setNewProductName] = useState("");
  const [newSerialNumber, setNewSerialNumber] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [comments, setComments] = useState("");
  const [recentAdditions, setRecentAdditions] = useState<RecentStockAddition[]>(
    [],
  );
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingTypes, setIsLoadingTypes] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const recentAdditionId = useRef(0);

  useEffect(() => {
    if (!open || !token) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoading(true);
    setError("");
    void Promise.all([
      listProductSubTypes(token),
      listSupplierOptionsFromApi(token),
    ])
      .then(([nextSubTypes, nextSuppliers]) => {
        if (!active) return;
        setProductSubTypes(nextSubTypes);
        setSuppliers(nextSuppliers);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setError(t("stockWorkflow.feedback.optionsError"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, router, t, token]);

  useEffect(() => {
    if (
      !open ||
      !token ||
      !productSubTypeId ||
      productSubTypeId === CREATE_SUB_TYPE_OPTION
    ) {
      return;
    }
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoadingTypes(true);
    void listProductTypes(token, productSubTypeId)
      .then((nextTypes) => {
        if (active) setProductTypes(nextTypes);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setProductTypes([]);
        setError(t("stockWorkflow.feedback.typesError"));
      })
      .finally(() => {
        if (active) setIsLoadingTypes(false);
      });
    return () => {
      active = false;
    };
  }, [open, productSubTypeId, router, t, token]);

  useEffect(() => {
    if (!open || !token || !productTypeId) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoading(true);
    setError("");
    void listAllProductsForType(token, productTypeId)
      .then((nextProducts) => {
        if (!active) return;
        setProducts(nextProducts);
        setProductId((current) =>
          nextProducts.some((product) => product._id === current)
            ? current
            : "",
        );
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setProducts([]);
        setError(t("stockWorkflow.feedback.productsError"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, productTypeId, router, t, token]);

  const selectedProduct = useMemo(
    () => products.find((product) => product._id === productId),
    [productId, products],
  );
  const selectedType = productTypes.find((type) => type._id === productTypeId);
  const selectedSupplier = suppliers.find(
    (supplier) => supplier._id === supplierId,
  );
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  async function handleCreateType() {
    const name = newTypeName.trim();
    const isCreatingSubType = productSubTypeId === CREATE_SUB_TYPE_OPTION;
    const subTypeName = newSubTypeName.trim();
    if (
      !token ||
      !name ||
      (!productSubTypeId) ||
      (isCreatingSubType && !subTypeName) ||
      isLoadingTypes
    ) {
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      let targetSubTypeId = productSubTypeId;
      if (isCreatingSubType) {
        const existingSubTypeIds = new Set(
          productSubTypes.map((subType) => subType._id),
        );
        await createProductSubType(token, subTypeName);
        const nextSubTypes = await listProductSubTypes(token);
        setProductSubTypes(nextSubTypes);
        const createdSubType = nextSubTypes.find(
          (subType) =>
            !existingSubTypeIds.has(subType._id) &&
            subType.name.trim().toLocaleLowerCase() ===
              subTypeName.toLocaleLowerCase(),
        );
        if (!createdSubType) {
          setError(t("stockWorkflow.feedback.createdSubTypeUnavailable"));
          return;
        }
        targetSubTypeId = createdSubType._id;
        setProductSubTypeId(targetSubTypeId);
        setNewSubTypeName("");
      }

      const existingTypes = await listProductTypes(token, targetSubTypeId);
      const existingTypeIds = new Set(
        existingTypes.map((productType) => productType._id),
      );
      await createProductTypeForSubType(token, name, targetSubTypeId);
      const nextTypes = await listProductTypes(token, targetSubTypeId);
      setProductTypes(nextTypes);
      const created = nextTypes.find(
        (item) =>
          !existingTypeIds.has(item._id) &&
          item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
      );
      if (created) {
        setProductTypeId(created._id);
      } else {
        setError(t("stockWorkflow.feedback.createdTypeUnavailable"));
      }
      setNewTypeName("");
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401)
        router.replace("/access-denied");
      setError(t("stockWorkflow.feedback.createError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateProduct() {
    const name = newProductName.trim();
    const serialNumber = newSerialNumber.trim();
    if (!token || !productTypeId || !name || !serialNumber) return;
    setIsSaving(true);
    setError("");
    try {
      await createProduct(token, {
        productName: name,
        productType: productTypeId,
        serialNumber,
      });
      const nextProducts = await listAllProductsForType(token, productTypeId);
      setProducts(nextProducts);
      const created = nextProducts.find(
        (item) => item.serialNumber === serialNumber,
      );
      if (created) {
        setProductId(created._id);
      } else {
        setError(t("stockWorkflow.feedback.createdProductUnavailable"));
      }
      setNewProductName("");
      setNewSerialNumber("");
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401)
        router.replace("/access-denied");
      setError(t("stockWorkflow.feedback.createError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedType || !selectedProduct || !selectedSupplier) {
      setError(t("stockWorkflow.feedback.required"));
      return;
    }
    const parsedQuantity = Number(quantity);
    const parsedPurchase = Number(purchasePrice);
    const parsedSelling = Number(sellingPrice);
    const parsedWholesale = Number(wholesalePrice);
    if (
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 0 ||
      !Number.isFinite(parsedPurchase) ||
      parsedPurchase < 0 ||
      !Number.isFinite(parsedSelling) ||
      parsedSelling < 0 ||
      !Number.isFinite(parsedWholesale) ||
      parsedWholesale < 0
    ) {
      setError(t("stockWorkflow.feedback.invalidStockData"));
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      const values: AddStockDto = {
        serialNumber: selectedProduct.serialNumber,
        supplierId: selectedSupplier._id,
        batch_purchase_price: parsedPurchase,
        batch_selling_price_per_piece: parsedSelling,
        batch_wholesale_price_per_piece: parsedWholesale,
        total_quantity: parsedQuantity,
        ...(comments.trim() ? { comments: comments.trim() } : {}),
      };
      const created = await onCreate(values);
      if (!created) {
        setError(t("stockWorkflow.feedback.createError"));
        return;
      }
      recentAdditionId.current += 1;
      const addition: RecentStockAddition = {
        id: recentAdditionId.current,
        productName: selectedProduct.productName,
        serialNumber: selectedProduct.serialNumber,
        supplierName: selectedSupplier.name,
        quantity: parsedQuantity,
        purchasePrice: parsedPurchase,
        sellingPrice: parsedSelling,
        wholesalePrice: parsedWholesale,
      };
      setRecentAdditions((currentAdditions) => [addition, ...currentAdditions]);
      setSupplierId("");
      setPurchasePrice("");
      setSellingPrice("");
      setWholesalePrice("");
      setQuantity("1");
      setComments("");
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401)
        router.replace("/access-denied");
      setError(t("stockWorkflow.feedback.createError"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("actions.close")}
                onClick={() => onOpenChange(false)}
                className="absolute end-3 top-3"
                disabled={isSaving}
              >
                <X aria-hidden="true" />
              </Button>
              <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
                {t("stockWorkflow.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("stockWorkflow.description")}
              </Dialog.Description>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              {isLoading && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t("stockWorkflow.loading")}
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}

              <div className="space-y-8">
                <section
                  className="space-y-4"
                  aria-labelledby="inventory-stock-workflow-type"
                >
                  <h3
                    id="inventory-stock-workflow-type"
                    className="font-semibold"
                  >
                    {t("stockWorkflow.productType")}
                  </h3>
                  <Select
                    label={t("stockWorkflow.productSubType")}
                    value={productSubTypeId}
                    disabled={isLoading || isSaving}
                    onChange={(value) => {
                      setProductSubTypeId(value);
                      setNewSubTypeName("");
                      setProductTypeId("");
                      setProductTypes([]);
                      setProducts([]);
                      setProductId("");
                      setError("");
                    }}
                  >
                    <option value="">
                      {t("stockWorkflow.selectProductSubType")}
                    </option>
                    {productSubTypes.map((subType) => (
                      <option key={subType._id} value={subType._id}>
                        {subType.name}
                      </option>
                    ))}
                    <option value={CREATE_SUB_TYPE_OPTION}>
                      {t("stockWorkflow.createProductSubTypeOption")}
                    </option>
                  </Select>
                  {productSubTypeId === CREATE_SUB_TYPE_OPTION && (
                    <Field
                      id="inventory-stock-new-sub-type-name"
                      label={t("stockWorkflow.productSubTypeName")}
                      value={newSubTypeName}
                      onChange={setNewSubTypeName}
                      required
                    />
                  )}
                  <Select
                    label={t("stockWorkflow.productType")}
                    value={productTypeId}
                    disabled={
                      isLoading ||
                      isLoadingTypes ||
                      isSaving ||
                      !productSubTypeId ||
                      productSubTypeId === CREATE_SUB_TYPE_OPTION
                    }
                    onChange={(value) => {
                      setProductTypeId(value);
                      setProducts([]);
                      setProductId("");
                      setError("");
                    }}
                  >
                    <option value="">
                      {t("stockWorkflow.selectProductType")}
                    </option>
                    {productTypes.map((type) => (
                      <option key={type._id} value={type._id}>
                        {type.name}
                      </option>
                    ))}
                  </Select>
                  {isLoadingTypes && (
                    <p role="status" className="text-sm text-muted-foreground">
                      {t("stockWorkflow.loadingProductTypes")}
                    </p>
                  )}
                  <div className="rounded-lg border border-border p-4">
                    <p className="mb-3 text-sm font-medium">
                      {t("stockWorkflow.addNestedProductType")}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={newTypeName}
                        onChange={(event) =>
                          setNewTypeName(event.currentTarget.value)
                        }
                        placeholder={t("stockWorkflow.productTypeName")}
                        aria-label={t("stockWorkflow.productTypeName")}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={
                          isSaving ||
                          isLoadingTypes ||
                          !newTypeName.trim() ||
                          !productSubTypeId ||
                          (productSubTypeId === CREATE_SUB_TYPE_OPTION &&
                            !newSubTypeName.trim())
                        }
                        onClick={() => void handleCreateType()}
                      >
                        <Plus aria-hidden="true" />
                        {t("stockWorkflow.createProductType")}
                      </Button>
                    </div>
                  </div>
                </section>

                <section
                  className="space-y-4"
                  aria-labelledby="inventory-stock-workflow-product"
                >
                  <h3
                    id="inventory-stock-workflow-product"
                    className="font-semibold"
                  >
                    {t("stockWorkflow.product")}
                  </h3>
                  <Select
                    label={t("stockWorkflow.product")}
                    value={productId}
                    disabled={isLoading || isSaving || !productTypeId}
                    onChange={(value) => {
                      setProductId(value);
                      setError("");
                    }}
                  >
                    <option value="">{t("stockWorkflow.selectProduct")}</option>
                    {products.map((product) => (
                      <option key={product._id} value={product._id}>
                        {product.productName} — {product.serialNumber}
                      </option>
                    ))}
                  </Select>
                  <div className="rounded-lg border border-border p-4">
                    <p className="mb-3 text-sm font-medium">
                      {t("stockWorkflow.addProduct")}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        id="inventory-stock-new-product-name"
                        label={t("stockWorkflow.productName")}
                        value={newProductName}
                        onChange={setNewProductName}
                      />
                      <Field
                        id="inventory-stock-new-product-serial"
                        label={t("stockWorkflow.serialNumber")}
                        value={newSerialNumber}
                        onChange={setNewSerialNumber}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="mt-3"
                      disabled={
                        isSaving ||
                        !productTypeId ||
                        !newProductName.trim() ||
                        !newSerialNumber.trim()
                      }
                      onClick={() => void handleCreateProduct()}
                    >
                      <Plus aria-hidden="true" />
                      {t("stockWorkflow.createProduct")}
                    </Button>
                  </div>
                </section>

                <section
                  className="space-y-4"
                  aria-labelledby="inventory-stock-workflow-stock"
                >
                  <h3
                    id="inventory-stock-workflow-stock"
                    className="font-semibold"
                  >
                    {t("stockWorkflow.stockDetails")}
                  </h3>
                  {selectedProduct && (
                    <p className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                      <span className="font-medium">
                        {selectedProduct.productName}
                      </span>
                      <span className="ms-2 text-muted-foreground">
                        {selectedProduct.serialNumber}
                      </span>
                    </p>
                  )}
                  <Select
                    label={t("form.supplier")}
                    value={supplierId}
                    disabled={isLoading || isSaving}
                    onChange={setSupplierId}
                  >
                    <option value="">{t("form.selectSupplier")}</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier._id} value={supplier._id}>
                        {supplier.name}
                      </option>
                    ))}
                  </Select>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      id="inventory-stock-purchase-price"
                      label={t("form.purchasePrice")}
                      type="number"
                      value={purchasePrice}
                      onChange={setPurchasePrice}
                      required
                    />
                    <Field
                      id="inventory-stock-selling-price"
                      label={t("form.sellingPrice")}
                      type="number"
                      value={sellingPrice}
                      onChange={setSellingPrice}
                      required
                    />
                    <Field
                      id="inventory-stock-wholesale-price"
                      label={t("form.wholesalePrice")}
                      type="number"
                      value={wholesalePrice}
                      onChange={setWholesalePrice}
                      required
                    />
                    <Field
                      id="inventory-stock-workflow-quantity"
                      label={t("form.quantity")}
                      type="number"
                      value={quantity}
                      onChange={setQuantity}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="inventory-stock-workflow-comments"
                      className="text-sm font-medium"
                    >
                      {t("form.comments")}
                    </label>
                    <textarea
                      id="inventory-stock-workflow-comments"
                      rows={3}
                      value={comments}
                      onChange={(event) =>
                        setComments(event.currentTarget.value)
                      }
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:opacity-50"
                    />
                  </div>
                </section>
              </div>

              {recentAdditions.length > 0 && (
                <section
                  aria-labelledby="inventory-stock-recent-additions"
                  aria-live="polite"
                  className="space-y-3 border-t border-border pt-5"
                >
                  <h3
                    id="inventory-stock-recent-additions"
                    className="font-semibold"
                  >
                    {t("stockWorkflow.recentAdditions")}
                  </h3>
                  <ul className="space-y-2">
                    {recentAdditions.map((addition) => (
                      <li
                        key={addition.id}
                        className="rounded-lg border border-border px-4 py-3"
                      >
                        <p className="font-medium">{addition.productName}</p>
                        <p className="text-sm text-muted-foreground">
                          {addition.serialNumber}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {t("stockWorkflow.recentAdditionDetails", {
                            quantity: numberFormat.format(addition.quantity),
                            supplier: addition.supplierName,
                          })}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t("stockWorkflow.recentAdditionPrices", {
                            purchase: numberFormat.format(
                              addition.purchasePrice,
                            ),
                            selling: numberFormat.format(addition.sellingPrice),
                            wholesale: numberFormat.format(
                              addition.wholesalePrice,
                            ),
                          })}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <footer className="flex shrink-0 flex-row justify-between border-t border-border p-5 sm:p-6">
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
                  isLoading ||
                  isSaving ||
                  !selectedType ||
                  !selectedProduct ||
                  !supplierId
                }
              >
                {isSaving
                  ? t("stockWorkflow.saving")
                  : t("stockWorkflow.createStock")}
              </Button>
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Select({
  label,
  value,
  disabled,
  onChange,
  children,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">
        <span className="mb-2 block">{label}</span>
        <select
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.currentTarget.value)}
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          {children}
        </select>
      </label>
    </div>
  );
}
