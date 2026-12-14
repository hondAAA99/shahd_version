"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  createSpare,
  deleteSpare,
  getSpare,
  listSpares,
  updateSpare,
} from "../services/spares-service";
import type { Spare, SpareFormValues, SparePage } from "../types/spare";
import { DeleteSpareSheet } from "./delete-spare-sheet";
import { SpareDetailsSheet } from "./spare-details-sheet";
import { SpareFormSheet } from "./spare-form-sheet";
import { SparesTable } from "./spares-table";

const pageSizes = [50] as const;

const emptyPage: SparePage = {
  items: [],
  page: 1,
  pageSize: 50,
  totalItems: 0,
  totalPages: 0,
};

export function SparesManagement() {
  const t = useTranslations("maintenanceSpares");
  const router = useRouter();
  const { token } = useAuth();
  const [sparePage, setSparePage] = useState<SparePage>(emptyPage);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSpare, setEditingSpare] = useState<Spare | null>(null);
  const [viewingSpare, setViewingSpare] = useState<Spare | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);
  const [deletingSpare, setDeletingSpare] = useState<Spare | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<"success" | "error" | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const detailRequestId = useRef(0);
  const listRequestId = useRef(0);

  const handleApiError = useCallback(
    (error: unknown, fallbackMessage: string) => {
      if (error instanceof ApiClientError && error.status === 401) {
        setFeedback(t("feedback.unauthorized"));
        setFeedbackStatus("error");
        router.replace("/access-denied");
        return;
      }

      setFeedback(fallbackMessage);
      setFeedbackStatus("error");
    },
    [router, t],
  );

  const loadSpares = useCallback(async () => {
    const requestId = listRequestId.current + 1;
    listRequestId.current = requestId;

    if (!token) {
      setSparePage({ ...emptyPage, pageSize });
      setHasLoaded(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await listSpares(token, {
        ...(query.trim() ? { name: query.trim() } : {}),
        page,
        limit: pageSize,
      });
      if (listRequestId.current !== requestId) return;
      setSparePage(response);
      setPage(response.page);
    } catch (error) {
      if (listRequestId.current === requestId) {
        handleApiError(error, t("feedback.loadError"));
      }
    } finally {
      if (listRequestId.current === requestId) {
        setIsLoading(false);
        setHasLoaded(true);
      }
    }
  }, [handleApiError, page, pageSize, query, t, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSpares();
  }, [loadSpares, reloadVersion]);

  function openCreateForm() {
    setEditingSpare(null);
    setEditorOpen(true);
    clearFeedback();
  }

  function openEditForm(spare: Spare) {
    setDetailsOpen(false);
    setViewingSpare(null);
    setEditingSpare(spare);
    setEditorOpen(true);
    clearFeedback();
  }

  function clearFeedback() {
    setFeedback("");
    setFeedbackStatus(null);
  }

  function closeEditor(open: boolean) {
    setEditorOpen(open);
    if (!open) setEditingSpare(null);
  }

  function closeDetails(open: boolean) {
    if (open) return;
    detailRequestId.current += 1;
    setDetailsOpen(false);
    setViewingSpare(null);
    setIsDetailsLoading(false);
  }

  async function handleView(spare: Spare) {
    if (!token) {
      setFeedback(t("feedback.unauthorized"));
      setFeedbackStatus("error");
      router.replace("/login");
      return;
    }

    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setViewingSpare(null);
    setDetailsOpen(true);
    setIsDetailsLoading(true);
    clearFeedback();

    try {
      const details = await getSpare(token, spare.id);
      if (detailRequestId.current === requestId) {
        setViewingSpare(details);
      }
    } catch (error) {
      if (detailRequestId.current === requestId) {
        setDetailsOpen(false);
        handleApiError(error, t("feedback.detailsError"));
      }
    } finally {
      if (detailRequestId.current === requestId) {
        setIsDetailsLoading(false);
      }
    }
  }

  async function handleSave(values: SpareFormValues) {
    if (!token) {
      setFeedback(t("feedback.unauthorized"));
      setFeedbackStatus("error");
      router.replace("/login");
      return;
    }

    try {
      if (editingSpare) {
        await updateSpare(token, editingSpare.id, values);
        setFeedback(t("feedback.updated"));
      } else {
        await createSpare(token, values);
        setFeedback(t("feedback.created"));
        setQuery("");
      }
      setFeedbackStatus("success");

      closeEditor(false);
      setPage(1);
      setReloadVersion((current) => current + 1);
    } catch (error) {
      handleApiError(error, t("feedback.saveError"));
    }
  }

  async function handleDelete() {
    if (!deletingSpare || !token) {
      if (!token) {
        setFeedback(t("feedback.unauthorized"));
        setFeedbackStatus("error");
        router.replace("/login");
      }
      return;
    }

    try {
      await deleteSpare(token, deletingSpare.id);
      setFeedback(t("feedback.deleted"));
      setFeedbackStatus("success");
      setDeletingSpare(null);
      closeDetails(false);

      const nextPage =
        page > 1 && sparePage.items.length === 1 ? page - 1 : page;
      setPage(nextPage);
      setReloadVersion((current) => current + 1);
    } catch (error) {
      handleApiError(error, t("feedback.deleteError"));
    }
  }

  function changeQuery(value: string) {
    clearFeedback();
    setQuery(value);
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="type-page-title">{t("title")}</h1>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        <Button
          type="button"
          onClick={openCreateForm}
          className="w-full sm:w-auto"
        >
          <Plus aria-hidden="true" />
          {t("actions.createSpare")}
        </Button>
      </header>

      {feedback && (
        <p
          role={feedbackStatus === "error" ? "alert" : "status"}
          className={`text-sm ${
            feedbackStatus === "error" ? "text-destructive" : "text-success"
          }`}
        >
          {feedback}
        </p>
      )}

      {isLoading && !hasLoaded ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loading")}
        </p>
      ) : (
        <div aria-busy={isLoading}>
          {isLoading && (
            <p role="status" className="mb-3 text-sm text-muted-foreground">
              {t("feedback.loading")}
            </p>
          )}
          <SparesTable
            spares={sparePage.items}
            page={sparePage.page}
            pageSize={sparePage.pageSize}
            totalItems={sparePage.totalItems}
            totalPages={Math.max(1, sparePage.totalPages)}
            query={query}
            onQueryChange={changeQuery}
            onPageChange={(nextPage) => {
              clearFeedback();
              setPage(nextPage);
            }}
            onPageSizeChange={(value) => {
              const nextPageSize = pageSizes.find((size) => size === value);
              if (nextPageSize !== undefined) {
                clearFeedback();
                setPageSize(nextPageSize);
                setPage(1);
              }
            }}
            onAdd={openCreateForm}
            onView={handleView}
            onEdit={openEditForm}
            onDelete={(spare) => {
              setDeletingSpare(spare);
              clearFeedback();
            }}
          />
        </div>
      )}

      <SpareFormSheet
        key={`${editorOpen}:${editingSpare?.id ?? "new"}`}
        open={editorOpen}
        spare={editingSpare}
        submitError={
          editorOpen && feedbackStatus === "error" ? feedback : ""
        }
        onOpenChange={closeEditor}
        onSubmit={handleSave}
      />
      <SpareDetailsSheet
        open={detailsOpen}
        spare={viewingSpare}
        isLoading={isDetailsLoading}
        onOpenChange={closeDetails}
        onEdit={openEditForm}
        onDelete={(spare) => {
          setDeletingSpare(spare);
          closeDetails(false);
        }}
      />
      <DeleteSpareSheet
        spare={deletingSpare}
        errorMessage={
          deletingSpare && feedbackStatus === "error" ? feedback : ""
        }
        onOpenChange={(open) => {
          if (!open) setDeletingSpare(null);
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
}
