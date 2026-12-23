"use client";

import { Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/providers/auth-provider";
import {
  listProductSubTypes,
  listProductTypes,
} from "@/features/product-types/services/product-types-service";
import { ApiClientError } from "@/lib/api-client";
import { useRouter } from "@/i18n/navigation";
import type {
  ProductSubType,
  ProductType,
} from "@/features/product-types/types/product-type";
import {
  createProduct,
  deleteProduct,
  filterProducts,
  listProducts,
  updateProduct,
} from "../services/products-service";
import type {
  ProductDetail,
  ProductFormValues,
  ProductPage,
} from "../types/product";
import { DeleteProductSheet } from "./delete-product-sheet";
import { ProductDetailsSheet } from "./product-details-sheet";
import { ProductTypesManagement } from "@/features/product-types/components/product-types-management";
import { ProductFormSheet } from "./product-form-sheet";
import { ProductsTable } from "./products-table";

const pageSizes = [50] as const;

type ProductsManagementProps = {
  hideSectionNavigation?: boolean;
};

export function ProductsManagement({
  hideSectionNavigation = false,
}: ProductsManagementProps = {}) {
  const t = useTranslations("products");
  const locale = useLocale();
  const router = useRouter();
  const [section, setSection] = useState<"products" | "types">("products");
  const { token, user } = useAuth();
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [productSubTypes, setProductSubTypes] = useState<ProductSubType[]>([]);
  const [products, setProducts] = useState<ProductPage>({
    items: [],
    page: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 0,
  });
  const [query, setQuery] = useState("");
  const [productSubTypeId, setProductSubTypeId] = useState("all");
  const [productTypeId, setProductTypeId] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDetail | null>(
    null,
  );
  const [viewingProduct, setViewingProduct] = useState<ProductDetail | null>(
    null,
  );
  const [deletingProduct, setDeletingProduct] = useState<ProductDetail | null>(
    null,
  );
  const [feedback, setFeedback] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingProductTypes, setIsLoadingProductTypes] = useState(true);

  const canCreate = user
    ? ["admin", "inventory-man"].includes(user.role)
    : false;
  const canEdit = user ? user.role === "admin" : false;
  const canDelete = user ? user.role === "admin" : false;

  const loadProductTypes = useCallback(async () => {
    if (!token) {
      setProductTypes([]);
      setProductSubTypes([]);
      setIsLoadingProductTypes(false);
      return;
    }

    setIsLoadingProductTypes(true);
    const reportLoadError = (error: unknown) => {
      const message =
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.loadError");
      setFeedback(message);

      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    };

    try {
      const nextProductSubTypes = await listProductSubTypes(token);
      setProductSubTypes(nextProductSubTypes);

      const typeResults = await Promise.allSettled(
        nextProductSubTypes.map((subType) =>
          listProductTypes(token, subType._id),
        ),
      );
      const nextProductTypes: ProductType[] = [];
      for (const result of typeResults) {
        if (result.status === "fulfilled") {
          nextProductTypes.push(...result.value);
        } else {
          reportLoadError(result.reason);
        }
      }
      setProductTypes(nextProductTypes);
    } catch (error) {
      reportLoadError(error);
    } finally {
      setIsLoadingProductTypes(false);
    }
  }, [router, t, token]);

  const loadProductTypesForSubType = useCallback(
    async (subTypeId: string) => {
      if (!token) throw new Error("Cannot load product types without a session.");
      try {
        return await listProductTypes(token, subTypeId);
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        throw error;
      }
    },
    [router, token],
  );

  const loadProducts = useCallback(
    async (
      nextPage = page,
      nextPageSize = pageSize,
      nextProductSubTypeId = productSubTypeId,
      nextProductTypeId = productTypeId,
    ) => {
      if (!token) {
        setProducts({
          items: [],
          page: 1,
          pageSize: nextPageSize,
          totalItems: 0,
          totalPages: 0,
        });
        return;
      }

      try {
        setIsLoading(true);
        const nextPageData = await listProducts(token, {
          page: nextPage,
          limit: nextPageSize,
          ...(nextProductSubTypeId !== "all"
            ? { sub: nextProductSubTypeId }
            : {}),
          ...(nextProductTypeId !== "all"
            ? { productType: nextProductTypeId }
            : {}),
        });
        setProducts(nextPageData);
      } catch (error) {
        const message =
          error instanceof ApiClientError && error.status === 401
            ? t("feedback.unauthorized")
            : t("feedback.loadError");
        setFeedback(message);

        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
      } finally {
        setIsLoading(false);
      }
    },
    [page, pageSize, productSubTypeId, productTypeId, router, t, token],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProductTypes();
  }, [loadProductTypes]);

  useEffect(() => {
    if (token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadProducts(page, pageSize, productSubTypeId, productTypeId);
    }
  }, [loadProducts, page, pageSize, productSubTypeId, productTypeId, token]);

  const visibleProducts = useMemo(() => {
    const filteredItems = filterProducts(products.items, query);
    const totalItems = filteredItems.length;
    const totalPages = Math.max(
      1,
      Math.ceil(totalItems / products.pageSize || 1),
    );

    return {
      ...products,
      items: filteredItems,
      page: Math.min(products.page, totalPages),
      totalItems,
      totalPages,
    };
  }, [products, query]);

  function openCreateForm() {
    setEditingProduct(null);
    setEditorOpen(true);
    setFeedback("");
  }

  function openEditForm(product: ProductDetail) {
    setViewingProduct(null);
    setEditingProduct(product);
    setEditorOpen(true);
    setFeedback("");
  }

  function closeEditor(open: boolean) {
    setEditorOpen(open);
    if (!open) setEditingProduct(null);
  }

  async function handleSave(values: ProductFormValues) {
    if (!token) return;

    try {
      if (editingProduct) {
        const productName = values.productName.trim();
        const serialNumber = values.serialNumber.trim();
        const update = {
          ...(productName !== editingProduct.productName.trim()
            ? { productName }
            : {}),
          ...(values.productType !== (editingProduct.productType?._id ?? "")
            ? { productType: values.productType }
            : {}),
          ...(serialNumber !== editingProduct.serialNumber.trim()
            ? { serialNumber }
            : {}),
        };
        if (Object.keys(update).length === 0) return;

        await updateProduct(token, editingProduct._id, update);
        setFeedback(t("feedback.updated"));
      } else {
        const response = await createProduct(token, {
          productName: values.productName,
          productType: values.productType,
          serialNumber: values.serialNumber,
        });
        setFeedback(
          t("feedback.createdSerial", { serialNumber: response.serialNumber }),
        );
      }

      setPage(1);
      setProductSubTypeId("all");
      setProductTypeId("all");
      await loadProducts(1, pageSize, "all", "all");
      closeEditor(false);
    } catch (error) {
      const message =
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.saveError");
      setFeedback(message);

      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  async function handleDelete() {
    if (!deletingProduct || !token) return;

    try {
      await deleteProduct(token, deletingProduct._id);
      setFeedback(t("feedback.deleted"));
      setDeletingProduct(null);
      setViewingProduct(null);
      await loadProducts(
        Math.max(1, page),
        pageSize,
        productSubTypeId,
        productTypeId,
      );
    } catch (error) {
      const message =
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : t("feedback.deleteError");
      setFeedback(message);

      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  function clearFilters() {
    setQuery("");
    setProductSubTypeId("all");
    setProductTypeId("all");
    setPage(1);
  }

  const sections = ["products", "types"] as const;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="type-page-title">{t("title")}</h1>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        {section === "products" && canCreate && (
          <Button
            type="button"
            onClick={openCreateForm}
            className="w-full sm:w-auto"
          >
            <Plus aria-hidden="true" />
            {t("actions.add")}
          </Button>
        )}
      </header>

      {!hideSectionNavigation && (
        <div
          role="tablist"
          aria-label={t("sections.label")}
          className="flex gap-1 overflow-x-auto border-b border-border"
        >
          {sections.map((item, index) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={section === item}
              id={`products-tab-${item}`}
              onClick={() => setSection(item)}
              onKeyDown={(event) => {
                const isNextKey =
                  event.key === (locale === "ar" ? "ArrowLeft" : "ArrowRight");
                const isPreviousKey =
                  event.key === (locale === "ar" ? "ArrowRight" : "ArrowLeft");
                const nextIndex = isNextKey
                  ? (index + 1) % sections.length
                  : isPreviousKey
                    ? (index - 1 + sections.length) % sections.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? sections.length - 1
                        : null;
                if (nextIndex !== null) {
                  event.preventDefault();
                  setSection(sections[nextIndex]);
                  event.currentTarget.parentElement
                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                    [nextIndex]?.focus();
                }
              }}
              className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                section === item
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {item === "products"
                ? t("sections.products")
                : t("sections.subTypes")}
            </button>
          ))}
        </div>
      )}

      {section === "products" ? (
        <section
          role={hideSectionNavigation ? undefined : "tabpanel"}
          id="products-panel-products"
          aria-labelledby={
            hideSectionNavigation ? undefined : "products-tab-products"
          }
          tabIndex={0}
          className="space-y-4"
        >
          {feedback && (
            <p role="status" className="text-sm text-success">
              {feedback}
            </p>
          )}

          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              {t("feedback.loading")}
            </p>
          ) : (
            <ProductsTable
              products={visibleProducts}
              productSubTypes={productSubTypes}
              productTypes={productTypes}
              isLoadingProductTypes={isLoadingProductTypes}
              query={query}
              productSubTypeId={productSubTypeId}
              productTypeId={productTypeId}
              hasProducts={products.totalItems > 0}
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              onQueryChange={(value) => {
                setQuery(value);
                setPage(1);
                setFeedback("");
              }}
              onProductSubTypeChange={(id) => {
                setProductSubTypeId(id);
                setPage(1);
                setFeedback("");
              }}
              onProductTypeChange={(id) => {
                setProductTypeId(id);
                setPage(1);
                setFeedback("");
              }}
              onClearFilters={clearFilters}
              onPageChange={setPage}
              onPageSizeChange={(value) => {
                const nextPageSize = pageSizes.find((size) => size === value);
                if (nextPageSize !== undefined) {
                  setPageSize(nextPageSize);
                  setPage(1);
                }
              }}
              onAdd={openCreateForm}
              onView={(product) => {
                setViewingProduct(product);
                setFeedback("");
              }}
              onEdit={openEditForm}
              onDelete={(product) => {
                setDeletingProduct(product);
                setFeedback("");
              }}
            />
          )}

          <ProductFormSheet
            key={`${editorOpen}:${editingProduct?._id ?? "new"}`}
            open={editorOpen}
            product={editingProduct}
            productSubTypes={productSubTypes}
            productTypes={productTypes}
            onLoadProductTypes={loadProductTypesForSubType}
            onOpenChange={closeEditor}
            onSubmit={handleSave}
          />
          <ProductDetailsSheet
            product={viewingProduct}
            canEdit={canEdit}
            canDelete={canDelete}
            onOpenChange={(open) => {
              if (!open) setViewingProduct(null);
            }}
            onEdit={openEditForm}
            onDelete={(product) => {
              setDeletingProduct(product);
              setViewingProduct(null);
            }}
          />
          <DeleteProductSheet
            product={deletingProduct}
            onOpenChange={(open) => {
              if (!open) setDeletingProduct(null);
            }}
            onConfirm={handleDelete}
          />
        </section>
      ) : (
        <section
          role={hideSectionNavigation ? undefined : "tabpanel"}
          id="products-panel-types"
          aria-labelledby={
            hideSectionNavigation ? undefined : "products-tab-types"
          }
          tabIndex={0}
        >
          <ProductTypesManagement hideHeader />
        </section>
      )}
    </div>
  );
}
