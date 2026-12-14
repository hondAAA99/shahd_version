"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/list-value-badge";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import type { Locale } from "@/i18n/routing";
import {
  closeOwnEmployeeSession,
  getOwnEmployeeSession,
  openOwnEmployeeSession,
} from "../services/employees-api-service";
import type { OwnEmployeeSession } from "../types/employee-session";
import { formatDate } from "@/lib/format";
import type {
  EmployeeSessionBranchReference,
  EmployeeSessionHistoryRecord,
  EmployeeSessionRecord,
} from "../types/employee-session";
import {
  getEmployeeSessionEmployeeName,
  getEmployeeSessionHistoryEmployeeName,
} from "../types/employee-session";

function formatTimeOnly(value: string | undefined, locale: Locale): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(date)
    : "";
}

function formatSessionDate(value: string | null | undefined, locale: Locale): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? formatDate(date, locale, { dateStyle: "medium", timeStyle: "short" })
    : "—";
}

function getBranchName(
  branch: EmployeeSessionBranchReference | null | undefined,
): string {
  if (!branch) return "—";
  return typeof branch === "string" ? branch : branch.name || branch._id || "—";
}

export function EmployeeSessionsList({
  sessions,
}: {
  sessions: EmployeeSessionRecord[];
}) {
  const t = useTranslations("employees.sessions");
  const locale = useLocale() as Locale;

  return (
    <Card className="gap-0 overflow-hidden p-0">
      {sessions.length > 0 ? (
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-start text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.employee")}
                </th>
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.branch")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.status")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.timestamp")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sessions.map((session) => (
                <tr
                  key={session._id}
                  className="transition-colors hover:bg-muted/30"
                >
                  <th scope="row" className="px-5 py-4 text-start font-medium">
                    {getEmployeeSessionEmployeeName(session.employeeId)}
                  </th>
                  <td className="px-5 py-4">
                    {typeof session.employeeId === "string"
                      ? "—"
                      : getBranchName(session.employeeId.branchId)}
                  </td>
                  <td data-column-align="center" className="px-5 py-4">
                    <StatusBadge status={session.status ?? "unknown"}>
                      {session.status === "open" || session.status === "close"
                        ? t(`status.${session.status}`)
                        : t("unknownStatus")}
                    </StatusBadge>
                  </td>
                  <td
                    data-column-align="center"
                    className="px-5 py-4 tabular-nums"
                  >
                    {formatTimeOnly(session.timestamp, locale) ||
                      t("notStartedYet")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      ) : (
        <div className="p-8 text-center">
          <p className="font-medium">{t("empty")}</p>
        </div>
      )}
    </Card>
  );
}

export function EmployeeSessionHistoryList({
  history,
  onEdit,
  onDelete,
}: {
  history: EmployeeSessionHistoryRecord[];
  onEdit: (record: EmployeeSessionHistoryRecord) => void;
  onDelete: (record: EmployeeSessionHistoryRecord) => void;
}) {
  const t = useTranslations("employees.sessionHistory");
  const commonT = useTranslations("employees");
  const locale = useLocale() as Locale;

  return (
    <Card className="gap-0 overflow-hidden p-0">
      {history.length > 0 ? (
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] text-start text-sm">
            <thead className="bg-muted/40">
              <tr className="border-b border-border">
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.employee")}
                </th>
                <th scope="col" className="px-5 py-3.5 text-start font-medium">
                  {t("table.branch")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.start")}
                </th>
                <th
                  scope="col"
                  data-column-align="center"
                  className="px-5 py-3.5 font-medium"
                >
                  {t("table.end")}
                </th>
                <th
                  scope="col"
                  data-column-align="actions"
                  className="px-4 py-3.5 font-medium"
                >
                  {commonT("table.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((record) => (
                <tr
                  key={record._id}
                  className="transition-colors hover:bg-muted/30"
                >
                  <th scope="row" className="px-5 py-4 text-start font-medium">
                    {getEmployeeSessionHistoryEmployeeName(record.employeeId)}
                  </th>
                  <td className="px-5 py-4">
                    {getBranchName(record.branchId)}
                  </td>
                  <td
                    data-column-align="center"
                    className="px-5 py-4 tabular-nums"
                  >
                    {formatSessionDate(record.start, locale)}
                  </td>
                  <td
                    data-column-align="center"
                    className="px-5 py-4 tabular-nums"
                  >
                    {formatSessionDate(record.end, locale)}
                  </td>
                  <td data-column-align="actions" className="px-4 py-3">
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("actions.updateNamed", {
                          name: getEmployeeSessionHistoryEmployeeName(
                            record.employeeId,
                          ),
                        })}
                        title={t("actions.update")}
                        onClick={() => onEdit(record)}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("actions.deleteNamed", {
                          name: getEmployeeSessionHistoryEmployeeName(
                            record.employeeId,
                          ),
                        })}
                        title={t("actions.delete")}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => onDelete(record)}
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
      ) : (
        <div className="p-8 text-center">
          <p className="font-medium">{t("empty")}</p>
        </div>
      )}
    </Card>
  );
}

export function EmployeeOwnSessionPanel() {
  const t = useTranslations("employees.ownSession");
  const locale = useLocale();
  const router = useRouter();
  const { token, user } = useAuth();
  const [session, setSession] = useState<OwnEmployeeSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const loadSession = useCallback(async () => {
    if (!token) {
      setError(t("serverActionsUnavailable"));
      setIsLoading(false);
      return;
    }

    try {
      setError("");
      setSession(await getOwnEmployeeSession(token));
      setNow(Date.now());
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      } else {
        setError(caught instanceof Error ? caught.message : t("loadError"));
      }
    } finally {
      setIsLoading(false);
    }
  }, [router, t, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (session?.status !== "open") return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [session?.start, session?.status, session?.timestamp]);

  async function changeSession(action: "open" | "close") {
    if (!token || !user?.id || isSubmitting) return;
    setIsSubmitting(true);
    setError("");
    try {
      if (action === "open") {
        const openedSession = await openOwnEmployeeSession(token, user.id);
        setSession(openedSession);
        setNow(Date.now());
      } else {
        await closeOwnEmployeeSession(token, user.id);
        await loadSession();
      }
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      } else {
        setError(caught instanceof Error ? caught.message : t("operationError"));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const sessionStart = session?.start ?? session?.timestamp;
  const startedAt = sessionStart ? new Date(sessionStart) : null;
  const startTime = startedAt?.getTime() ?? Number.NaN;
  const isSessionOpen = session?.status === "open";
  const hasRunningSession = isSessionOpen && Number.isFinite(startTime);
  const elapsedSeconds = hasRunningSession
    ? Math.max(0, Math.floor((now - startTime) / 1_000))
    : 0;
  const elapsedClock = [
    Math.floor(elapsedSeconds / 3_600),
    Math.floor((elapsedSeconds % 3_600) / 60),
    elapsedSeconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  const formattedStart = hasRunningSession && startedAt
    ? formatDate(startedAt, locale as Locale, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,1fr)]">
      <Card className="gap-5 p-5 sm:p-6">
        <div>
          <h2 className="type-card-title">{t("title")}</h2>
          <p className="type-secondary mt-2">{t("description")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={isLoading || isSubmitting || isSessionOpen || !token}
            onClick={() => void changeSession("open")}
          >
            {t("actions.open")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isLoading || isSubmitting || !isSessionOpen}
            onClick={() => void changeSession("close")}
          >
            {t("actions.close")}
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </Card>
      <Card className="gap-4 p-5 sm:p-6">
        <div>
          <h2 className="type-card-title">{t("elapsedTime")}</h2>
          <p className="mt-3 text-4xl font-semibold tabular-nums tracking-tight">
            {isLoading ? "--:--" : elapsedClock}
          </p>
        </div>
        <div
          role="status"
          className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm"
        >
          {isLoading
            ? t("loading")
            : hasRunningSession
              ? t("yourSessionStartedAt", { start: formattedStart })
              : t("noRunningSession")}
        </div>
        {!hasRunningSession && (
          <p className="text-xs text-muted-foreground">
            {t("scheduleErrorsReturnedByServer")}
          </p>
        )}
      </Card>
    </div>
  );
}
