import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ValueTone = "success" | "warning" | "danger" | "info" | "neutral";

const toneClasses: Record<ValueTone, string> = {
  success:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  warning:
    "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  danger:
    "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  info: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  neutral: "border-border bg-muted/40 text-muted-foreground",
};

const statusTones: Record<string, ValueTone> = {
  active: "success",
  available: "success",
  complete: "success",
  completed: "success",
  confirmed: "success",
  delivered: "success",
  "in-stock": "success",
  open: "success",
  paid: "success",
  ready: "success",
  pending: "warning",
  processing: "warning",
  concluding: "warning",
  "in-progress": "warning",
  "on-hold": "warning",
  refunded: "warning",
  sent: "info",
  transferred: "info",
  cancelled: "danger",
  canceled: "danger",
  failed: "danger",
  rejected: "danger",
  "out-of-stock": "danger",
  voided: "danger",
};

type ListValueBadgeProps = {
  children: ReactNode;
  className?: string;
  tone?: ValueTone;
};

export function ListValueBadge({
  children,
  className,
  tone = "neutral",
}: ListValueBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-xs font-medium",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  children,
  className,
}: {
  status: string;
  children: ReactNode;
  className?: string;
}) {
  const normalizedStatus = status.trim().toLowerCase().replaceAll("_", "-");
  return (
    <ListValueBadge
      tone={statusTones[normalizedStatus] ?? "neutral"}
      className={className}
    >
      {children}
    </ListValueBadge>
  );
}

export function CategoryBadge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ListValueBadge className={className}>
      {children}
    </ListValueBadge>
  );
}
