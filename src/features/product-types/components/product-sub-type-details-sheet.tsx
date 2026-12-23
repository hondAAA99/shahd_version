"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  ChevronLeft,
  FolderTree,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  createProductTypeForSubType,
  deleteProductType,
  getProductSubType,
  listProductTypes,
  updateProductTypeForSubType,
} from "../services/product-types-service";
import type { ProductSubType, ProductType } from "../types/product-type";
import { ProductTypeAssociationDeleteSheet } from "./product-type-association-delete-sheet";
import { ProductTypeAssociationFormSheet } from "./product-type-association-form-sheet";

export function ProductSubTypeDetailsSheet({
  productSubType,
  onOpenChange,
}: {
  productSubType: ProductSubType | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("productTypes");
  const locale = useLocale();
  const router = useRouter();
  const { token, user } = useAuth();
  const [productTypes, setProductTypes] = useState<ProductType[]>([]);
  const [productTypePath, setProductTypePath] = useState<ProductType[]>([]);
  const [subTypeDetails, setSubTypeDetails] = useState<ProductSubType | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [editingProductType, setEditingProductType] =
    useState<ProductType | null>(null);
  const [deletingProductType, setDeletingProductType] =
    useState<ProductType | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const loadRequestId = useRef(0);
  const canCreate = user?.role === "admin" || user?.role === "inventory-man";
  const canManage = user?.role === "admin";
  const currentParentProductType = productTypePath.at(-1) ?? null;
  const currentParentId =
    currentParentProductType?._id ?? productSubType?._id;
  const currentParentName =
    currentParentProductType?.name ??
    subTypeDetails?.name ??
    productSubType?.name ??
    "";

  const loadProductTypes = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    if (!token || !productSubType || !currentParentId) {
      setProductTypes([]);
      setSubTypeDetails(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const [details, associatedTypes] = await Promise.all([
        currentParentProductType
          ? Promise.resolve(null)
          : getProductSubType(token, productSubType._id),
        listProductTypes(token, currentParentId),
      ]);
      if (requestId !== loadRequestId.current) return;
      if (details) setSubTypeDetails(details);
      setProductTypes(associatedTypes);
    } catch (error) {
      if (requestId !== loadRequestId.current) return;
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : currentParentProductType
            ? t("association.nestedLoadError")
            : t("association.loadError"),
      );
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    } finally {
      if (requestId === loadRequestId.current) setIsLoading(false);
    }
  }, [
    currentParentId,
    currentParentProductType,
    productSubType,
    router,
    t,
    token,
  ]);

  useEffect(() => {
    if (!productSubType) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFeedback("");
    void loadProductTypes();
  }, [loadProductTypes, productSubType]);

  function openCreate() {
    setEditingProductType(null);
    setFormOpen(true);
    setFeedback("");
  }

  function openNestedTypes(productType: ProductType) {
    setProductTypePath((currentPath) => [...currentPath, productType]);
    setFeedback("");
  }

  function goToParentTypes() {
    setProductTypePath((currentPath) => currentPath.slice(0, -1));
    setFeedback("");
  }

  async function saveProductType(name: string) {
    if (!token || !currentParentId || (editingProductType && !canManage))
      return;
    try {
      if (editingProductType) {
        await updateProductTypeForSubType(token, editingProductType._id, {
          name,
          sub: currentParentId,
        });
        setFeedback(t("association.updated"));
      } else {
        await createProductTypeForSubType(token, name, currentParentId);
        setFeedback(t("association.created"));
      }
      setFormOpen(false);
      setEditingProductType(null);
      await loadProductTypes();
    } catch (error) {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : t("association.saveError"),
      );
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  async function removeProductType() {
    if (!token || !deletingProductType || !canManage) return;
    try {
      await deleteProductType(token, deletingProductType._id);
      setDeletingProductType(null);
      setFeedback(t("association.deleted"));
      await loadProductTypes();
    } catch (error) {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : t("association.deleteError"),
      );
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    }
  }

  return (
    <>
      <Dialog.Root
        open={productSubType !== null}
        onOpenChange={(open) => {
          if (!open) onOpenChange(false);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <Dialog.Popup
            dir={locale === "ar" ? "rtl" : "ltr"}
            className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
          >
            <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("actions.close")}
                onClick={() => onOpenChange(false)}
                className="absolute end-3 top-3"
              >
                <X aria-hidden="true" />
              </Button>
              <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
                {currentParentProductType
                  ? t("details.nestedTitle", { name: currentParentName })
                  : t("details.title", { name: currentParentName })}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {currentParentProductType
                  ? t("details.nestedDescription")
                  : t("details.description")}
              </Dialog.Description>
            </header>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              {currentParentProductType && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={goToParentTypes}
                >
                  <ChevronLeft aria-hidden="true" />
                  {t("actions.backTo", {
                    name:
                      productTypePath.at(-2)?.name ??
                      subTypeDetails?.name ??
                      productSubType?.name ??
                      "",
                  })}
                </Button>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-semibold">
                  {currentParentProductType
                    ? t("details.nestedTypes")
                    : t("details.associatedTypes")}
                </h2>
                {canCreate && (
                  <Button
                    type="button"
                    onClick={openCreate}
                    disabled={!productSubType}
                  >
                    <Plus aria-hidden="true" />
                    {currentParentProductType
                      ? t("association.addNested")
                      : t("association.add")}
                  </Button>
                )}
              </div>
              {feedback && (
                <p role="status" className="text-sm text-muted-foreground">
                  {feedback}
                </p>
              )}
              {isLoading ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                  {currentParentProductType
                    ? t("association.nestedLoading")
                    : t("association.loading")}
                </p>
              ) : productTypes.length ? (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[32rem] text-start text-sm">
                    <thead className="bg-muted/40">
                      <tr className="border-b border-border">
                        <th
                          scope="col"
                          className="px-5 py-3.5 text-start font-medium"
                        >
                          {t("table.name")}
                        </th>
                        <th
                          scope="col"
                          className="px-5 py-3.5 text-start font-medium"
                        >
                          {t("table.createdAt")}
                        </th>
                        <th
                          scope="col"
                          className="px-5 py-3.5 text-end font-medium"
                        >
                          {t("table.actions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {productTypes.map((productType) => (
                        <tr key={productType._id} className="hover:bg-muted/30">
                          <th
                            scope="row"
                            className="px-5 py-4 text-start font-medium"
                          >
                            {productType.name}
                          </th>
                          <td className="px-5 py-4 text-muted-foreground">
                            {productType.createdAt
                              ? new Date(
                                  productType.createdAt,
                                ).toLocaleDateString(locale)
                              : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.nestedTypesNamed", {
                                  name: productType.name,
                                })}
                                onClick={() => openNestedTypes(productType)}
                              >
                                <FolderTree aria-hidden="true" />
                              </Button>
                              {canManage && (
                                <>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("actions.editNamed", {
                                      name: productType.name,
                                    })}
                                    onClick={() => {
                                      setEditingProductType(productType);
                                      setFormOpen(true);
                                    }}
                                  >
                                    <Pencil aria-hidden="true" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("actions.deleteNamed", {
                                      name: productType.name,
                                    })}
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    onClick={() =>
                                      setDeletingProductType(productType)
                                    }
                                  >
                                    <Trash2 aria-hidden="true" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
                  <h3 className="font-semibold">
                    {currentParentProductType
                      ? t("association.nestedEmptyTitle")
                      : t("association.emptyTitle")}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {currentParentProductType
                      ? t("association.nestedEmptyDescription")
                      : t("association.emptyDescription")}
                  </p>
                  {canCreate && (
                    <Button type="button" onClick={openCreate} className="mt-5">
                      <Plus aria-hidden="true" />
                      {currentParentProductType
                        ? t("association.addNested")
                        : t("association.add")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <ProductTypeAssociationFormSheet
        key={`${formOpen}:${editingProductType?._id ?? "new"}`}
        open={formOpen}
        productType={editingProductType}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingProductType(null);
        }}
        onSubmit={(name) => void saveProductType(name)}
      />
      <ProductTypeAssociationDeleteSheet
        productType={deletingProductType}
        onOpenChange={(open) => {
          if (!open) setDeletingProductType(null);
        }}
        onConfirm={() => void removeProductType()}
      />
    </>
  );
}
