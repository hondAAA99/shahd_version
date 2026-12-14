"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { getBranchSupplyStatus } from "@/features/branches/services/branch-dashboard-api-service";
import type { BranchSupply } from "@/features/branches/types/branch";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import { formatDate, formatNumber } from "@/lib/format";

export function EmployeeBranchSupplyStatusPanel({
  branchId,
}: {
  branchId: string;
}) {
  const t = useTranslations("employees.employeeDashboard.branchSupply.status");
  const branchT = useTranslations("cashierDashboard.branchCard");
  const commonT = useTranslations("branchManagement");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { token } = useAuth();
  const [supply, setSupply] = useState<BranchSupply | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoadState("loading");
      setError("");
      setSupply(null);

      if (!token) {
        setError(t("unauthorized"));
        setLoadState("error");
        return;
      }

      try {
        const result = await getBranchSupplyStatus(token, branchId);
        if (!active) return;
        setSupply(result);
        setLoadState("ready");
      } catch (caught) {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace("/access-denied");
        }
        setError(t("loadError"));
        setLoadState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [branchId, retryCount, router, t, token]);

  const timestamp = supply?.timestamp ? new Date(supply.timestamp) : null;
  const updatedAt =
    timestamp && Number.isFinite(timestamp.getTime())
      ? formatDate(timestamp, locale, { dateStyle: "medium", timeStyle: "short" })
      : "—";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {loadState === "loading" ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("loading")}
          </p>
        ) : loadState === "error" ? (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRetryCount((current) => current + 1)}
            >
              {commonT("actions.retry")}
            </Button>
          </div>
        ) : supply ? (
          <>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatusValue
                label={branchT("receiptsTotal")}
                value={formatNumber(supply.receiptsTotal, locale)}
              />
              <StatusValue
                label={branchT("salesTotal")}
                value={formatNumber(supply.salesTotal, locale)}
              />
              <StatusValue
                label={branchT("maintenanceSum")}
                value={formatNumber(supply.maintenanceSum, locale)}
              />
              <StatusValue
                label={branchT("maintenanceTotal")}
                value={formatNumber(supply.maintenanceTotal, locale)}
              />
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              {t("updatedAt", { date: updatedAt })}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("unavailable")}</p>
        )}
      </CardContent>
    </Card>
  );
}

function StatusValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd dir="ltr" className="mt-2 text-lg font-semibold tabular-nums">
        {value}
      </dd>
    </div>
  );
}
