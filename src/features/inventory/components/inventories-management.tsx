"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  createInventory,
  deleteInventory,
  listInventories,
  updateInventory,
} from "../services/inventory-record-service";
import type { InventoryRecord } from "../types/inventory";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const pageSize = 10;

export function InventoriesManagement() {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const router = useRouter();
  const { token, logout } = useAuth();
  const [records, setRecords] = useState<InventoryRecord[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryRecord | null>(null);
  const [deleting, setDeleting] = useState<InventoryRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleError = useCallback(
    (error: unknown, fallback: string) => {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : fallback,
      );
      if (error instanceof ApiClientError && error.status === 401) {
        logout();
        router.replace("/login");
      }
    },
    [logout, router, t],
  );

  const loadPage = useCallback(async (nextPage: number) => {
    if (!token) {
      setRecords([]);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setLoadError(false);
      const result = await listInventories(token, {
        page: nextPage,
        limit: pageSize,
      });
      setRecords(result.items);
      setPage(result.page);
      setTotalPages(result.totalPages);
    } catch (error) {
      setLoadError(true);
      handleError(error, t("sections.inventories.feedback.loadError"));
    } finally {
      setIsLoading(false);
    }
  }, [handleError, t, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadPage(page);
  }, [loadPage, page]);

  async function saveRecord(name: string): Promise<boolean> {
    if (!token) return false;
    try {
      setIsSaving(true);
      if (editing) {
        await updateInventory(token, editing._id, name);
        setFeedback(t("sections.inventories.feedback.updated"));
      } else {
        await createInventory(token, name);
        setFeedback(t("sections.inventories.feedback.created"));
      }
      setEditorOpen(false);
      setEditing(null);
      await loadPage(editing ? page : 1);
      return true;
    } catch (error) {
      handleError(error, t("sections.inventories.feedback.saveError"));
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function removeRecord() {
    if (!token || !deleting) return;
    try {
      await deleteInventory(token, deleting._id);
      setFeedback(t("sections.inventories.feedback.deleted"));
      setDeleting(null);
      await loadPage(page);
    } catch (error) {
      handleError(error, t("sections.inventories.feedback.deleteError"));
    }
  }

  return (
    <section className="space-y-5" aria-labelledby="inventories-heading">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 id="inventories-heading" className="text-xl font-semibold">
            {t("sections.inventories.title")}
          </h2>
          <p className="type-secondary mt-2">
            {t("sections.inventories.description")}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setEditing(null);
            setFeedback("");
            setEditorOpen(true);
          }}
          className="w-full sm:w-auto"
        >
          <Plus aria-hidden="true" />
          {t("sections.inventories.actions.add")}
        </Button>
      </header>

      {feedback && (
        <p
          role={
            feedback === t("sections.inventories.feedback.created") ||
            feedback === t("sections.inventories.feedback.updated") ||
            feedback === t("sections.inventories.feedback.deleted")
              ? "status"
              : "alert"
          }
          className={
            feedback === t("sections.inventories.feedback.created") ||
            feedback === t("sections.inventories.feedback.updated") ||
            feedback === t("sections.inventories.feedback.deleted")
              ? "text-sm text-success"
              : "text-sm text-destructive"
          }
        >
          {feedback}
        </p>
      )}

      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("sections.inventories.feedback.loading")}
        </p>
      ) : loadError ? (
        <Button type="button" variant="outline" onClick={() => void loadPage(page)}>
          {t("actions.retry")}
        </Button>
      ) : (
        <Card className="gap-0 overflow-hidden p-0">
          <CardContent className="p-0">
            {records.length > 0 ? (
              <table className="w-full text-start text-sm">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <th scope="col" className="px-4 py-3 text-start font-medium">
                      {t("sections.inventories.table.branchName")}
                    </th>
                    <th
                      scope="col"
                      data-column-align="actions"
                      className="w-28 px-4 py-3 font-medium"
                    >
                      {t("table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {records.map((record) => (
                    <tr key={record._id} className="hover:bg-muted/30">
                      <th scope="row" className="px-4 py-3 text-start font-medium">
                        {record.name}
                      </th>
                      <td data-column-align="actions" className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("sections.inventories.actions.editNamed", {
                              name: record.name,
                            })}
                            onClick={() => {
                              setEditing(record);
                              setFeedback("");
                              setEditorOpen(true);
                            }}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            aria-label={t("sections.inventories.actions.deleteNamed", {
                              name: record.name,
                            })}
                            onClick={() => setDeleting(record)}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-8 text-center">
                <h3 className="font-medium">
                  {t("sections.inventories.empty.title")}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("sections.inventories.empty.description")}
                </p>
              </div>
            )}
          </CardContent>
          {totalPages > 1 && (
            <footer className="flex items-center justify-between border-t border-border p-3">
              <span className="text-sm text-muted-foreground">
                {t("pagination.page", { page, total: totalPages })}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  {t("pagination.previous")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  {t("pagination.next")}
                </Button>
              </div>
            </footer>
          )}
        </Card>
      )}

      <InventoryEditorSheet
        key={`${editorOpen}:${editing?._id ?? "new"}`}
        open={editorOpen}
        inventory={editing}
        isSaving={isSaving}
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) setEditing(null);
        }}
        onSave={saveRecord}
      />
      <Sheet open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <SheetContent
          side={locale === "ar" ? "left" : "right"}
          className="w-full gap-0 p-0 sm:max-w-md"
        >
          <SheetHeader className="border-b border-border p-6">
            <SheetTitle>{t("sections.inventories.delete.title")}</SheetTitle>
            <SheetDescription>
              {t("sections.inventories.delete.description", {
                name: deleting?.name ?? "",
              })}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className="flex-row justify-end border-t border-border p-6">
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {t("actions.cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void removeRecord()}>
              {t("actions.delete")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </section>
  );
}

function InventoryEditorSheet({
  open,
  inventory,
  isSaving,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  inventory: InventoryRecord | null;
  isSaving: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (name: string) => Promise<boolean>;
}) {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const [name, setName] = useState(inventory?.name ?? "");
  const [hasError, setHasError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName) {
      setHasError(true);
      return;
    }
    setHasError(false);
    if (await onSave(normalizedName)) onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 p-0 sm:max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>
              {inventory
                ? t("sections.inventories.form.editTitle")
                : t("sections.inventories.form.addTitle")}
            </SheetTitle>
            <SheetDescription>
              {t("sections.inventories.form.description")}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-2 p-6">
            <label htmlFor="inventory-name" className="text-sm font-medium">
              {t("sections.inventories.form.branchName")}
            </label>
            <Input
              id="inventory-name"
              autoFocus
              value={name}
              onChange={(event) => {
                setName(event.currentTarget.value);
                setHasError(false);
              }}
              aria-invalid={hasError}
              aria-required="true"
            />
            {hasError && (
              <p role="alert" className="text-sm text-destructive">
                {t("sections.inventories.form.required")}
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
            <Button type="submit" disabled={isSaving}>
              {inventory
                ? t("actions.saveChanges")
                : t("sections.inventories.actions.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
