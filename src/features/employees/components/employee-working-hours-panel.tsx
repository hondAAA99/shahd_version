"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  getEmployeeWorkingHours,
  updateEmployeeWorkingHours,
} from "../services/employees-api-service";
import type { EmployeeWorkingHours } from "../types/employee";

type LoadState = "loading" | "ready" | "error";

export function EmployeeWorkingHoursPanel() {
  const t = useTranslations("employees.workingHours");
  const router = useRouter();
  const { token } = useAuth();
  const [workingHours, setWorkingHours] =
    useState<EmployeeWorkingHours | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadWorkingHours() {
      if (!token) {
        setLoadState("error");
        setError(t("loadError"));
        return;
      }

      setLoadState("loading");
      setError("");
      try {
        const settings = await getEmployeeWorkingHours(token);
        if (!active) return;
        setWorkingHours(settings);
        setLoadState("ready");
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
          return;
        }
        setError(t("loadError"));
        setLoadState("error");
      }
    }

    void loadWorkingHours();
    return () => {
      active = false;
    };
  }, [retryCount, router, t, token]);

  async function saveWorkingHours(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !workingHours || workingHours.startTime >= workingHours.endTime) {
      return;
    }

    setIsSaving(true);
    setError("");
    setFeedback("");
    try {
      const saved = await updateEmployeeWorkingHours(token, workingHours);
      setWorkingHours(saved);
      setFeedback(t("saved"));
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");
      } else {
        setError(t("saveError"));
      }
    } finally {
      setIsSaving(false);
    }
  }

  const hasValidRange =
    workingHours !== null && workingHours.startTime < workingHours.endTime;

  return (
    <Card className="gap-5 p-5 sm:p-6">
      <header>
        <h2 className="type-section-title">{t("title")}</h2>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>
      {feedback && (
        <p role="status" className="text-sm text-success">
          {feedback}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loadState === "loading" ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("loading")}
        </p>
      ) : loadState === "error" ? (
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={() => setRetryCount((count) => count + 1)}
        >
          {t("retry")}
        </Button>
      ) : workingHours ? (
        <form onSubmit={(event) => void saveWorkingHours(event)} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">
              {t("startTime")}
              <Input
                type="time"
                required
                value={workingHours.startTime}
                disabled={isSaving}
                onChange={(event) => {
                  const startTime = event.currentTarget.value;
                  setWorkingHours((current) =>
                    current
                      ? { ...current, startTime }
                      : current,
                  );
                }}
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              {t("endTime")}
              <Input
                type="time"
                required
                value={workingHours.endTime}
                disabled={isSaving}
                onChange={(event) => {
                  const endTime = event.currentTarget.value;
                  setWorkingHours((current) =>
                    current
                      ? { ...current, endTime }
                      : current,
                  );
                }}
              />
            </label>
          </div>
          {!hasValidRange && (
            <p role="alert" className="text-sm text-destructive">
              {t("invalidRange")}
            </p>
          )}
          <Button type="submit" disabled={isSaving || !hasValidRange}>
            {isSaving ? t("saving") : t("save")}
          </Button>
        </form>
      ) : null}
    </Card>
  );
}
