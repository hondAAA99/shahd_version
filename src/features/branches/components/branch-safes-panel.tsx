"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { formatNumber } from "@/lib/format";
import {
  createBranchSafeOnApi,
  deleteBranchSafeFromApi,
  listBranchSafesFromApi,
  updateBranchSafeOnApi,
} from "../services/branches-api-service";
import type { BranchSafe } from "../types/branch";

type BranchSafesPanelProps = {
  branchId: string;
};

export function BranchSafesPanel({ branchId }: BranchSafesPanelProps) {
  const t = useTranslations("branchManagement.safes");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token } = useAuth();
  const [safes, setSafes] = useState<BranchSafe[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [formSafe, setFormSafe] = useState<BranchSafe | "create" | null>(null);
  const [name, setName] = useState("");
  const [moneyAmount, setMoneyAmount] = useState("0");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingSafe, setDeletingSafe] = useState<BranchSafe | null>(null);

  const loadSafes = useCallback(async () => {
    if (!token) {
      setError(t("unauthorized"));
      setLoadState("error");
      return;
    }
    setLoadState("loading");
    setError("");
    try {
      const result = await listBranchSafesFromApi(token, branchId);
      setSafes(result);
      setLoadState("ready");
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
      setError(t("loadError"));
      setLoadState("error");
    }
  }, [branchId, router, t, token]);

  useEffect(() => {
    void loadSafes();
  }, [loadSafes, retryCount]);

  function openCreateForm() {
    setName("");
    setMoneyAmount("0");
    setFormSafe("create");
    setError("");
  }

  function openEditForm(safe: BranchSafe) {
    setName(safe.name);
    setMoneyAmount(String(safe.money_amount));
    setFormSafe(safe);
    setError("");
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !name.trim()) return;
    const amount = Number(moneyAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setError(t("invalidAmount"));
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      if (formSafe === "create") {
        await createBranchSafeOnApi(token, {
          branchId,
          name: name.trim(),
          money_amount: amount,
        });
      } else if (formSafe) {
        await updateBranchSafeOnApi(token, formSafe._id, {
          name: name.trim(),
          money_amount: amount,
        });
      }
      setFormSafe(null);
      await loadSafes();
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
      setError(t("saveError"));
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteSafe(safe: BranchSafe) {
    if (!token) return;
    setError("");
    try {
      await deleteBranchSafeFromApi(token, safe._id);
      setDeletingSafe(null);
      setSafes((current) => current.filter((item) => item._id !== safe._id));
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      }
      setError(t("deleteError"));
    }
  }

  return (
    <Card className="gap-0 overflow-hidden">
      <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
        <div>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription className="mt-1">{t("description")}</CardDescription>
        </div>
        <Button type="button" size="sm" onClick={openCreateForm}>
          <Plus aria-hidden="true" />
          {t("actions.add")}
        </Button>
      </CardHeader>

      {error && <p role="alert" className="px-5 pt-4 text-sm text-destructive">{error}</p>}

      {formSafe && (
        <form onSubmit={(event) => void submitForm(event)} className="grid gap-3 border-b border-border bg-muted/20 p-5 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
          <div className="space-y-2">
            <label htmlFor="branch-safe-name" className="text-sm font-medium">{t("name")}</label>
            <Input id="branch-safe-name" value={name} onChange={(event) => setName(event.currentTarget.value)} required maxLength={100} disabled={isSaving} />
          </div>
          <div className="space-y-2">
            <label htmlFor="branch-safe-money-amount" className="text-sm font-medium">{t("moneyAmount")}</label>
            <Input id="branch-safe-money-amount" type="number" min="0" step="any" inputMode="decimal" value={moneyAmount} onChange={(event) => setMoneyAmount(event.currentTarget.value)} required disabled={isSaving} />
          </div>
          <Button type="submit" disabled={isSaving || !name.trim()}>{isSaving ? t("actions.saving") : formSafe === "create" ? t("actions.create") : t("actions.save")}</Button>
          <Button type="button" variant="outline" onClick={() => setFormSafe(null)} disabled={isSaving}>
            <X aria-hidden="true" />{t("actions.cancel")}
          </Button>
        </form>
      )}

      {loadState === "loading" ? (
        <p role="status" className="p-5 text-sm text-muted-foreground">{t("loading")}</p>
      ) : loadState === "error" ? (
        <div className="p-5"><Button type="button" variant="outline" onClick={() => setRetryCount((current) => current + 1)}>{t("actions.retry")}</Button></div>
      ) : safes.length === 0 ? (
        <p className="p-5 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <>
          <CardContent className="hidden overflow-x-auto p-0 sm:block">
            <table className="w-full text-start text-sm">
              <thead className="bg-muted/40"><tr className="border-b border-border">
                <th scope="col" className="px-5 py-3 text-start font-medium">{t("name")}</th>
                <th scope="col" data-column-align="center" className="px-5 py-3 font-medium">{t("moneyAmount")}</th>
                <th scope="col" data-column-align="actions" className="px-5 py-3 font-medium">{t("actions.label")}</th>
              </tr></thead>
              <tbody className="divide-y divide-border">{safes.map((safe) => (
                <tr key={safe._id}>
                  <th scope="row" className="px-5 py-3 text-start font-medium">{safe.name}</th>
                  <td dir="ltr" data-column-align="center" className="px-5 py-3 tabular-nums">{formatNumber(safe.money_amount, locale)}</td>
                  <td data-column-align="actions" className="px-5 py-2">
                    {deletingSafe?._id === safe._id ? (
                      <div className="flex justify-end gap-2"><Button type="button" size="sm" variant="destructive" onClick={() => void deleteSafe(safe)}>{t("actions.confirmDelete")}</Button><Button type="button" size="sm" variant="outline" onClick={() => setDeletingSafe(null)}>{t("actions.cancel")}</Button></div>
                    ) : (
                      <div className="flex justify-end gap-1"><Button type="button" variant="ghost" size="icon" aria-label={t("actions.editNamed", { name: safe.name })} onClick={() => openEditForm(safe)}><Pencil aria-hidden="true" /></Button><Button type="button" variant="ghost" size="icon" className="text-destructive" aria-label={t("actions.deleteNamed", { name: safe.name })} onClick={() => setDeletingSafe(safe)}><Trash2 aria-hidden="true" /></Button></div>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </CardContent>
          <div className="grid gap-3 p-4 sm:hidden">{safes.map((safe) => (
            <article key={safe._id} className="rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3"><h3 className="font-medium">{safe.name}</h3><div className="flex gap-1"><Button type="button" size="icon" variant="ghost" aria-label={t("actions.editNamed", { name: safe.name })} onClick={() => openEditForm(safe)}><Pencil aria-hidden="true" /></Button><Button type="button" size="icon" variant="ghost" className="text-destructive" aria-label={t("actions.deleteNamed", { name: safe.name })} onClick={() => setDeletingSafe(safe)}><Trash2 aria-hidden="true" /></Button></div></div>
              <dl className="mt-3 grid gap-1 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("moneyAmount")}</dt><dd dir="ltr" className="tabular-nums">{formatNumber(safe.money_amount, locale)}</dd></div></dl>
              {deletingSafe?._id === safe._id && <div className="mt-3 flex justify-end gap-2"><Button type="button" size="sm" variant="destructive" onClick={() => void deleteSafe(safe)}>{t("actions.confirmDelete")}</Button><Button type="button" size="sm" variant="outline" onClick={() => setDeletingSafe(null)}>{t("actions.cancel")}</Button></div>}
            </article>
          ))}</div>
        </>
      )}
    </Card>
  );
}
