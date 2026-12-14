"use client";

import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { formatNumber } from "@/lib/format";
import { ClientDetailsSheet } from "./client-details-sheet";
import { DeferredClientDetailsDialog } from "./deferred-client-details-dialog";
import { DeferredRecordHistory } from "./deferred-record-history";
import {
  createDeferredClientOnApi,
  createClientOnApi,
  deleteClientFromApi,
  listAllDeferredClientsFromApi,
  listClientsFromApi,
  updateClientOnApi,
} from "../services/clients-api-service";
import type {
  ClientListFilters,
  ClientPage,
  ClientRecord,
  DeferredClientRecord,
} from "../types/client";

type ListState = "loading" | "ready" | "error";
type DashboardSection = "clients" | "deferred";
type DeferredClientSection = "clients" | "history";

const pageSizes = [50] as const;

function emptyPage(limit: number): ClientPage {
  return {
    meta: { totalDoc: 0, currentPage: 1, totalPages: 0, limit },
    data: [],
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function ClientsManagement() {
  const t = useTranslations("clientsDashboard");
  const router = useRouter();
  const { token, user, isLoading: authLoading } = useAuth();
  const [section, setSection] = useState<DashboardSection>("clients");
  const [filters, setFilters] = useState<ClientListFilters>({
    page: 1,
    limit: 50,
  });
  const [clients, setClients] = useState<ClientPage>(() => emptyPage(50));
  const [listState, setListState] = useState<ListState>("loading");
  const [listError, setListError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [editingClient, setEditingClient] = useState<
    ClientPage["data"][number] | null
  >(null);
  const [viewingClient, setViewingClient] = useState<ClientRecord | null>(null);
  const [deletingClient, setDeletingClient] = useState<
    ClientPage["data"][number] | null
  >(null);
  const [isCreateClientOpen, setIsCreateClientOpen] = useState(false);
  const [clientCreationType, setClientCreationType] = useState<
    "client" | "deferred"
  >("client");
  const [clientName, setClientName] = useState("");
  const [clientPhoneNumber, setClientPhoneNumber] = useState("");
  const [clientOperationError, setClientOperationError] = useState("");
  const [clientFeedback, setClientFeedback] = useState("");
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [isSavingClient, setIsSavingClient] = useState(false);
  const [isDeletingClient, setIsDeletingClient] = useState(false);
  const [deferredClients, setDeferredClients] = useState<
    DeferredClientRecord[]
  >([]);
  const [deferredLoading, setDeferredLoading] = useState(false);
  const [deferredError, setDeferredError] = useState("");
  const [deferredRetry, setDeferredRetry] = useState(0);
  const [deferredFeedback, setDeferredFeedback] = useState("");
  const [deferredClientPhoneSearch, setDeferredClientPhoneSearch] =
    useState("");
  const [deferredClientSection, setDeferredClientSection] =
    useState<DeferredClientSection>("clients");
  const [viewingDeferred, setViewingDeferred] =
    useState<DeferredClientRecord | null>(null);

  const isAdmin = user?.role === "admin";
  const isCashier = user?.role === "cashier";
  const activeSection = isCashier ? "deferred" : section;
  const visibleSections: DashboardSection[] = isCashier
    ? ["deferred"]
    : ["clients", "deferred"];
  const visibleDeferredClients = useMemo(() => {
    const search = deferredClientPhoneSearch.trim().toLocaleLowerCase();
    if (!search) return deferredClients;
    return deferredClients.filter((record) =>
      record.clientId.phone_number.toLocaleLowerCase().includes(search),
    );
  }, [deferredClientPhoneSearch, deferredClients]);

  const handleUnauthorized = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiClientError) || error.status !== 401) {
        return false;
      }

      router.replace("/access-denied");
      return true;
    },
    [router],
  );

  useEffect(() => {
    if (authLoading || section !== "clients" || !isAdmin) return;
    let active = true;

    async function loadClients() {
      if (!token || !isAdmin) {
        setListState("error");
        setListError(t("states.unauthorized"));
        return;
      }

      setListState("loading");
      setListError("");
      try {
        const result = await listClientsFromApi(token, filters);
        if (!active) return;
        setClients(result);
        setListState("ready");
      } catch (error) {
        if (!active) return;
        if (handleUnauthorized(error)) {
          setDeferredError(t("states.unauthorized"));
          return;
        }
        setListState("error");
        setListError(getErrorMessage(error, t("states.loadError")));
      }
    }

    void loadClients();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    filters,
    handleUnauthorized,
    isAdmin,
    retryCount,
    section,
    t,
    token,
  ]);

  useEffect(() => {
    if (authLoading || activeSection !== "deferred") return;
    let active = true;

    async function loadDeferredClients() {
      if (!token || (!isAdmin && !isCashier)) {
        setDeferredError(t("states.unauthorized"));
        setDeferredLoading(false);
        return;
      }

      setDeferredLoading(true);
      setDeferredError("");
      try {
        const result = await listAllDeferredClientsFromApi(token);
        if (active) setDeferredClients(result);
      } catch (error) {
        if (!active) return;
        if (handleUnauthorized(error)) return;
        setDeferredError(getErrorMessage(error, t("states.loadError")));
      } finally {
        if (active) setDeferredLoading(false);
      }
    }

    void loadDeferredClients();
    return () => {
      active = false;
    };
  }, [
    authLoading,
    deferredRetry,
    handleUnauthorized,
    activeSection,
    isAdmin,
    isCashier,
    t,
    token,
  ]);

  function updateFilters(update: Partial<ClientListFilters>) {
    setFilters((current) => ({ ...current, ...update, page: 1 }));
  }

  function updateDeferredClientBalance(
    accountId: string,
    deferredAmount: number,
  ) {
    setDeferredClients((current) =>
      current.map((record) =>
        record._id === accountId ? { ...record, deferredAmount } : record,
      ),
    );
    setViewingDeferred((current) =>
      current?._id === accountId ? { ...current, deferredAmount } : current,
    );
  }

  function openClientEditor(client: ClientPage["data"][number]) {
    setClientOperationError("");
    setClientFeedback("");
    setClientName(client.name);
    setClientPhoneNumber(client.phone_number);
    setEditingClient(client);
  }

  function openClientCreator() {
    setClientCreationType("client");
    setClientOperationError("");
    setClientFeedback("");
    setClientName("");
    setClientPhoneNumber("");
    setIsCreateClientOpen(true);
  }

  function openDeferredClientCreator() {
    setClientCreationType("deferred");
    setClientOperationError("");
    setDeferredFeedback("");
    setClientName("");
    setClientPhoneNumber("");
    setIsCreateClientOpen(true);
  }

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !isAdmin) return;

    const name = clientName.trim();
    const phoneNumber = clientPhoneNumber.trim();
    if (!name || !phoneNumber) {
      setClientOperationError(t("validation.clientRequired"));
      return;
    }

    setIsCreatingClient(true);
    setClientOperationError("");
    try {
      if (clientCreationType === "deferred") {
        await createDeferredClientOnApi(token, {
          name,
          phone_number: phoneNumber,
        });
        setDeferredFeedback(t("feedback.deferredClientCreated"));
        setDeferredRetry((count) => count + 1);
      } else {
        await createClientOnApi(token, { name, phone_number: phoneNumber });
        setClientFeedback(t("feedback.clientCreated"));
        setRetryCount((count) => count + 1);
      }
      setIsCreateClientOpen(false);
      setClientName("");
      setClientPhoneNumber("");
    } catch (error) {
      if (handleUnauthorized(error)) return;
      setClientOperationError(getErrorMessage(error, t("states.createError")));
    } finally {
      setIsCreatingClient(false);
    }
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingClient || !token || !isAdmin) return;

    const name = clientName.trim();
    const phoneNumber = clientPhoneNumber.trim();
    if (!name || !phoneNumber) {
      setClientOperationError(t("validation.clientRequired"));
      return;
    }

    setIsSavingClient(true);
    setClientOperationError("");
    try {
      await updateClientOnApi(token, editingClient._id, {
        name,
        phone_number: phoneNumber,
      });
      setClients((current) => ({
        ...current,
        data: current.data.map((client) =>
          client._id === editingClient._id
            ? { ...client, name, phone_number: phoneNumber }
            : client,
        ),
      }));
      setEditingClient(null);
      setClientFeedback(t("feedback.clientUpdated"));
    } catch (error) {
      if (handleUnauthorized(error)) return;
      setClientOperationError(getErrorMessage(error, t("states.updateError")));
    } finally {
      setIsSavingClient(false);
    }
  }

  async function confirmDeleteClient() {
    if (!deletingClient || !token || !isAdmin) return;

    setIsDeletingClient(true);
    setClientOperationError("");
    try {
      await deleteClientFromApi(token, deletingClient._id);
      setClients((current) => {
        const data = current.data.filter(
          (client) => client._id !== deletingClient._id,
        );
        return {
          ...current,
          data,
          meta: {
            ...current.meta,
            totalDoc: Math.max(0, current.meta.totalDoc - 1),
          },
        };
      });
      setDeletingClient(null);
      setClientFeedback(t("feedback.clientDeleted"));
    } catch (error) {
      if (handleUnauthorized(error)) {
        setDeletingClient(null);
        return;
      }
      setClientOperationError(getErrorMessage(error, t("states.deleteError")));
    } finally {
      setIsDeletingClient(false);
    }
  }

  const totalPages = Math.max(1, clients.meta.totalPages);
  const firstItem =
    clients.meta.totalDoc === 0
      ? 0
      : (clients.meta.currentPage - 1) * clients.meta.limit + 1;
  const lastItem = Math.min(
    clients.meta.currentPage * clients.meta.limit,
    clients.meta.totalDoc,
  );

  return (
    <div className="w-full space-y-6">
      <header>
        <h1 className="type-page-title">{t("title")}</h1>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>

      <div
        role="tablist"
        aria-label={t("tabs.label")}
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {visibleSections.map((item) => (
          <button
            key={item}
            id={`clients-tab-${item}`}
            type="button"
            role="tab"
            aria-selected={activeSection === item}
            aria-controls={`clients-panel-${item}`}
            onClick={() => setSection(item)}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeSection === item
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(`tabs.${item}`)}
          </button>
        ))}
      </div>

      {activeSection === "clients" ? (
        <section
          id="clients-panel-clients"
          role="tabpanel"
          aria-labelledby="clients-tab-clients"
          className="space-y-4"
        >
          {clientFeedback && (
            <p role="status" className="text-sm text-success">
              {clientFeedback}
            </p>
          )}
          {clientOperationError &&
            !editingClient &&
            !deletingClient &&
            !isCreateClientOpen && (
              <p role="alert" className="text-sm text-destructive">
                {clientOperationError}
              </p>
            )}

          <Card className="gap-0 overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
              <Button type="button" onClick={openClientCreator}>
                <Plus aria-hidden="true" />
                {t("actions.createClient")}
              </Button>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {t("resultsCount", { count: clients.meta.totalDoc })}
              </p>
            </div>

            {listState === "loading" ? (
              <p
                role="status"
                className="p-8 text-center text-sm text-muted-foreground"
              >
                {t("states.loading")}
              </p>
            ) : listState === "error" ? (
              <div className="flex flex-col items-center gap-4 p-8 text-center">
                <p role="alert" className="text-sm text-destructive">
                  {listError || t("states.loadError")}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  {t("actions.retry")}
                </Button>
              </div>
            ) : (
              <>
                <CardContent className="hidden overflow-x-auto p-0 md:block">
                  <table className="w-full min-w-[560px] text-start text-sm">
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
                          data-column-align="center"
                          className="px-5 py-3.5 font-medium"
                        >
                          {t("table.phoneNumber")}
                        </th>
                        <th
                          scope="col"
                          data-column-align="actions"
                          className="px-4 py-3.5 font-medium"
                        >
                          {t("table.actions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {clients.data.map((client) => (
                        <tr
                          key={client._id}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <th
                            scope="row"
                            dir="auto"
                            className="px-5 py-4 text-start font-medium"
                          >
                            {client.name}
                          </th>
                          <td
                            dir="ltr"
                            data-column-align="center"
                            className="px-5 py-4 tabular-nums"
                          >
                            {client.phone_number}
                          </td>
                          <td data-column-align="actions" className="px-4 py-3">
                            <div className="flex gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.viewClientNamed", {
                                  name: client.name,
                                })}
                                title={t("actions.view")}
                                onClick={() => setViewingClient(client)}
                              >
                                <Eye aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.updateClientNamed", {
                                  name: client.name,
                                })}
                                title={t("actions.update")}
                                onClick={() => openClientEditor(client)}
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.deleteClientNamed", {
                                  name: client.name,
                                })}
                                title={t("deferred.mutationsUnavailable")}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => {
                                  setClientOperationError("");
                                  setClientFeedback("");
                                  setDeletingClient(client);
                                }}
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {clients.data.length === 0 && (
                        <tr>
                          <td
                            colSpan={3}
                            className="px-5 py-10 text-center text-muted-foreground"
                          >
                            {t("states.noClients")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </CardContent>
                <div className="grid gap-3 p-4 md:hidden">
                  {clients.data.map((client) => (
                    <article
                      key={client._id}
                      className="min-w-0 rounded-lg border border-border p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h2
                          dir="auto"
                          className="break-words text-sm font-semibold"
                        >
                          {client.name}
                        </h2>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.viewClientNamed", {
                              name: client.name,
                            })}
                            title={t("actions.view")}
                            onClick={() => setViewingClient(client)}
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.updateClientNamed", {
                              name: client.name,
                            })}
                            title={t("actions.update")}
                            onClick={() => openClientEditor(client)}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t("actions.deleteClientNamed", {
                              name: client.name,
                            })}
                            title={t("deferred.mutationsUnavailable")}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => {
                              setClientOperationError("");
                              setClientFeedback("");
                              setDeletingClient(client);
                            }}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      <dl className="mt-3 space-y-2 text-sm">
                        <div className="flex justify-between gap-3">
                          <dt className="text-muted-foreground">
                            {t("table.phoneNumber")}
                          </dt>
                          <dd dir="ltr" className="tabular-nums">
                            {client.phone_number}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                  {clients.data.length === 0 && (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      {t("states.noClients")}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <p
                    className="text-sm text-muted-foreground"
                    aria-live="polite"
                  >
                    {t("pagination.range", {
                      start: firstItem,
                      end: lastItem,
                      total: clients.meta.totalDoc,
                    })}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      {t("pagination.rows")}
                      <select
                        value={filters.limit}
                        onChange={(event) =>
                          updateFilters({
                            limit: Number(event.currentTarget.value),
                          })
                        }
                        aria-label={t("pagination.pageSize")}
                        className="h-9 rounded-md border border-input bg-background px-2 text-foreground"
                      >
                        {pageSizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={clients.meta.currentPage <= 1}
                      onClick={() =>
                        setFilters((current) => ({
                          ...current,
                          page: current.page - 1,
                        }))
                      }
                    >
                      {t("pagination.previous")}
                    </Button>
                    <span className="min-w-16 text-center text-sm text-muted-foreground">
                      {t("pagination.page", {
                        page: clients.meta.currentPage,
                        pages: totalPages,
                      })}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={clients.meta.currentPage >= totalPages}
                      onClick={() =>
                        setFilters((current) => ({
                          ...current,
                          page: current.page + 1,
                        }))
                      }
                    >
                      {t("pagination.next")}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>
        </section>
      ) : (
        <section
          id="clients-panel-deferred"
          role="tabpanel"
          aria-labelledby="clients-tab-deferred"
          className="space-y-4"
        >
          {isAdmin && (
            <div
              role="tablist"
              aria-label={t("deferred.sections.label")}
              className="flex gap-1 overflow-x-auto border-b border-border"
            >
              {(["clients", "history"] as const).map((item) => (
                <button
                  key={item}
                  id={`deferred-clients-tab-${item}`}
                  type="button"
                  role="tab"
                  aria-selected={deferredClientSection === item}
                  aria-controls={`deferred-clients-panel-${item}`}
                  onClick={() => setDeferredClientSection(item)}
                  className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    deferredClientSection === item
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t(`deferred.sections.${item}`)}
                </button>
              ))}
            </div>
          )}
          {!isAdmin || deferredClientSection === "clients" ? (
            <section
              id={isAdmin ? "deferred-clients-panel-clients" : undefined}
              role={isAdmin ? "tabpanel" : undefined}
              aria-labelledby={
                isAdmin ? "deferred-clients-tab-clients" : undefined
              }
              className="space-y-4"
            >
              {deferredFeedback && (
                <p role="status" className="text-sm text-success">
                  {deferredFeedback}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {isAdmin && (
                  <Button type="button" onClick={openDeferredClientCreator}>
                    <Plus aria-hidden="true" />
                    {t("actions.createDeferredClient")}
                  </Button>
                )}
                <label className="relative min-w-64 flex-1 sm:max-w-sm">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    type="search"
                    value={deferredClientPhoneSearch}
                    onChange={(event) =>
                      setDeferredClientPhoneSearch(event.currentTarget.value)
                    }
                    aria-label={t("deferred.search.phoneNumber")}
                    placeholder={t("deferred.search.phoneNumber")}
                    className="ps-9"
                  />
                </label>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {t("deferred.resultsCount", {
                    count: visibleDeferredClients.length,
                  })}
                </p>
              </div>
              {deferredError && (
                <div className="flex flex-wrap items-center gap-3">
                  <p role="alert" className="text-sm text-destructive">
                    {deferredError}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeferredRetry((count) => count + 1)}
                  >
                    {t("actions.retry")}
                  </Button>
                </div>
              )}
              <Card className="gap-0 overflow-hidden p-0">
                {deferredLoading ? (
                  <p
                    role="status"
                    className="p-8 text-center text-sm text-muted-foreground"
                  >
                    {t("states.loading")}
                  </p>
                ) : visibleDeferredClients.length > 0 ? (
                  <>
                    <CardContent className="hidden overflow-x-auto p-0 md:block">
                      <table className="w-full min-w-[760px] text-start text-sm">
                        <thead className="bg-muted/40">
                          <tr className="border-b border-border">
                            <th
                              scope="col"
                              className="px-5 py-3.5 text-start font-medium"
                            >
                              {t("deferred.table.client")}
                            </th>
                            <th
                              scope="col"
                              data-column-align="center"
                              className="px-5 py-3.5 font-medium"
                            >
                              {t("deferred.table.phoneNumber")}
                            </th>
                            <th
                              scope="col"
                              data-column-align="center"
                              className="px-5 py-3.5 font-medium"
                            >
                              {t("deferred.table.amount")}
                            </th>
                            <th
                              scope="col"
                              data-column-align="actions"
                              className="px-4 py-3.5 font-medium"
                            >
                              {t("deferred.table.actions")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {visibleDeferredClients.map((record) => (
                            <tr
                              key={record._id}
                              className="transition-colors hover:bg-muted/30"
                            >
                              <th
                                scope="row"
                                className="px-5 py-4 text-start font-medium"
                              >
                                {record.clientId.name}
                              </th>
                              <td
                                dir="ltr"
                                data-column-align="center"
                                className="px-5 py-4 tabular-nums"
                              >
                                {record.clientId.phone_number}
                              </td>
                              <td
                                dir="ltr"
                                data-column-align="center"
                                className="px-5 py-4 tabular-nums"
                              >
                                {formatNumber(record.deferredAmount)}
                              </td>
                              <td
                                data-column-align="actions"
                                className="px-4 py-3"
                              >
                                <div className="flex gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label={t("actions.viewNamed", {
                                      name: record.clientId.name,
                                    })}
                                    title={t("actions.view")}
                                    onClick={() => setViewingDeferred(record)}
                                  >
                                    <Eye aria-hidden="true" />
                                    {t("actions.view")}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("actions.updateNamed", {
                                      name: record.clientId.name,
                                    })}
                                    title={t(
                                      "deferred.actionsPendingIntegration",
                                    )}
                                    disabled
                                  >
                                    <Pencil aria-hidden="true" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t("actions.deleteNamed", {
                                      name: record.clientId.name,
                                    })}
                                    title={t(
                                      "deferred.actionsPendingIntegration",
                                    )}
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                    disabled
                                  >
                                    <Trash2 aria-hidden="true" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                    <div className="grid gap-3 p-4 md:hidden">
                      {visibleDeferredClients.map((record) => (
                        <article
                          key={record._id}
                          className="min-w-0 rounded-lg border border-border p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h2
                              dir="auto"
                              className="break-words text-sm font-semibold"
                            >
                              {record.clientId.name}
                            </h2>
                            <div className="flex shrink-0 gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={t("actions.viewNamed", {
                                  name: record.clientId.name,
                                })}
                                title={t("actions.view")}
                                onClick={() => setViewingDeferred(record)}
                              >
                                <Eye aria-hidden="true" />
                                {t("actions.view")}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.updateNamed", {
                                  name: record.clientId.name,
                                })}
                                title={t("deferred.actionsPendingIntegration")}
                                disabled
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("actions.deleteNamed", {
                                  name: record.clientId.name,
                                })}
                                title={t("deferred.actionsPendingIntegration")}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                disabled
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                          <dl className="mt-3 space-y-2 text-sm">
                            <div className="flex justify-between gap-3">
                              <dt className="text-muted-foreground">
                                {t("deferred.table.phoneNumber")}
                              </dt>
                              <dd dir="ltr" className="tabular-nums">
                                {record.clientId.phone_number}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-muted-foreground">
                                {t("deferred.table.amount")}
                              </dt>
                              <dd dir="ltr" className="tabular-nums">
                                {formatNumber(record.deferredAmount)}
                              </dd>
                            </div>
                          </dl>
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="p-8 text-center">
                    <p className="font-medium">
                      {deferredClients.length > 0
                        ? t("deferred.noSearchResults")
                        : t("deferred.empty")}
                    </p>
                  </div>
                )}
              </Card>
            </section>
          ) : (
            <div
              id="deferred-clients-panel-history"
              role="tabpanel"
              aria-labelledby="deferred-clients-tab-history"
            >
              <DeferredRecordHistory />
            </div>
          )}
        </section>
      )}

      <Sheet
        open={isCreateClientOpen}
        onOpenChange={(open) => {
          if (!open && !isCreatingClient) {
            setIsCreateClientOpen(false);
            setClientOperationError("");
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-md">
          <form onSubmit={createClient} className="flex min-h-full flex-col">
            <SheetHeader className="border-b border-border p-6">
              <SheetTitle>
                {clientCreationType === "deferred"
                  ? t("deferred.clientCreate.title")
                  : t("clientCreate.title")}
              </SheetTitle>
              <SheetDescription>
                {clientCreationType === "deferred"
                  ? t("deferred.clientCreate.description")
                  : t("clientCreate.description")}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-5 p-6">
              <div className="space-y-2">
                <label
                  htmlFor="new-client-name"
                  className="text-sm font-medium"
                >
                  {t("table.name")}
                </label>
                <Input
                  id="new-client-name"
                  autoFocus
                  required
                  value={clientName}
                  disabled={isCreatingClient}
                  onChange={(event) => {
                    setClientName(event.currentTarget.value);
                    setClientOperationError("");
                  }}
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="new-client-phone-number"
                  className="text-sm font-medium"
                >
                  {t("table.phoneNumber")}
                </label>
                <Input
                  id="new-client-phone-number"
                  type="tel"
                  dir="ltr"
                  required
                  value={clientPhoneNumber}
                  disabled={isCreatingClient}
                  onChange={(event) => {
                    setClientPhoneNumber(event.currentTarget.value);
                    setClientOperationError("");
                  }}
                />
              </div>
              {clientOperationError && (
                <p role="alert" className="text-sm text-destructive">
                  {clientOperationError}
                </p>
              )}
            </div>
            <SheetFooter className="flex-row justify-end border-t border-border p-6">
              <Button
                type="button"
                variant="outline"
                disabled={isCreatingClient}
                onClick={() => setIsCreateClientOpen(false)}
              >
                {t("actions.cancel")}
              </Button>
              <Button type="submit" disabled={isCreatingClient}>
                {isCreatingClient
                  ? clientCreationType === "deferred"
                    ? t("actions.creatingDeferredClient")
                    : t("actions.creatingClient")
                  : clientCreationType === "deferred"
                    ? t("actions.createDeferredClient")
                    : t("actions.createClient")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={editingClient !== null}
        onOpenChange={(open) => {
          if (!open && !isSavingClient) {
            setEditingClient(null);
            setClientOperationError("");
          }
        }}
      >
        <SheetContent
          side="right"
          className="w-full overflow-y-auto sm:max-w-md"
        >
          <form onSubmit={saveClient} className="flex min-h-full flex-col">
            <SheetHeader className="border-b border-border p-6">
              <SheetTitle>{t("clientEdit.title")}</SheetTitle>
              <SheetDescription>
                {t("clientEdit.description", {
                  name: editingClient?.name ?? "",
                })}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-5 p-6">
              <div className="space-y-2">
                <label htmlFor="client-name" className="text-sm font-medium">
                  {t("table.name")}
                </label>
                <Input
                  id="client-name"
                  autoFocus
                  required
                  value={clientName}
                  disabled={isSavingClient}
                  onChange={(event) => {
                    setClientName(event.currentTarget.value);
                    setClientOperationError("");
                  }}
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="client-phone-number"
                  className="text-sm font-medium"
                >
                  {t("table.phoneNumber")}
                </label>
                <Input
                  id="client-phone-number"
                  type="tel"
                  dir="ltr"
                  required
                  value={clientPhoneNumber}
                  disabled={isSavingClient}
                  onChange={(event) => {
                    setClientPhoneNumber(event.currentTarget.value);
                    setClientOperationError("");
                  }}
                />
              </div>
              {clientOperationError && (
                <p role="alert" className="text-sm text-destructive">
                  {clientOperationError}
                </p>
              )}
            </div>
            <SheetFooter className="flex-row justify-end border-t border-border p-6">
              <Button
                type="button"
                variant="outline"
                disabled={isSavingClient}
                onClick={() => setEditingClient(null)}
              >
                {t("actions.cancel")}
              </Button>
              <Button type="submit" disabled={isSavingClient}>
                {isSavingClient ? t("actions.saving") : t("actions.save")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={deletingClient !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingClient) {
            setDeletingClient(null);
            setClientOperationError("");
          }
        }}
      >
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader className="border-b border-border p-6">
            <SheetTitle>{t("clientDelete.title")}</SheetTitle>
            <SheetDescription>
              {t("clientDelete.description", {
                name: deletingClient?.name ?? "",
              })}
            </SheetDescription>
          </SheetHeader>
          {clientOperationError && (
            <p role="alert" className="px-6 pt-5 text-sm text-destructive">
              {clientOperationError}
            </p>
          )}
          <SheetFooter className="mt-6 flex-row justify-end p-6">
            <Button
              type="button"
              variant="outline"
              disabled={isDeletingClient}
              onClick={() => setDeletingClient(null)}
            >
              {t("actions.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingClient}
              onClick={() => void confirmDeleteClient()}
            >
              {isDeletingClient ? t("actions.deleting") : t("actions.delete")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ClientDetailsSheet
        key={viewingClient?._id ?? "client-details-closed"}
        client={viewingClient}
        open={viewingClient !== null}
        onOpenChange={(open) => {
          if (!open) setViewingClient(null);
        }}
      />
      <DeferredClientDetailsDialog
        key={viewingDeferred?._id ?? "deferred-details-closed"}
        deferredClient={viewingDeferred}
        open={viewingDeferred !== null}
        onOpenChange={(open) => {
          if (!open) setViewingDeferred(null);
        }}
        onBalanceUpdated={updateDeferredClientBalance}
      />
    </div>
  );
}
