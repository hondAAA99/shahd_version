"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Branch } from "@/features/branches/types/branch";
import type { Spare } from "../types/spare";
import {
  maintenanceOrderStatuses,
  type MaintenanceOrder,
  type MaintenanceOrderFormValues,
  type MaintenanceOrderSubmitValues,
  type MaintenanceOrderStatus,
} from "../types/maintenance-order";

type MaintenanceOrderFormSheetProps = {
  open: boolean;
  order: MaintenanceOrder | null;
  spares: Spare[];
  branches: Branch[];
  isLoadingOptions: boolean;
  isSaving: boolean;
  submitError?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: MaintenanceOrderSubmitValues) => Promise<boolean>;
};

function getInitialValues(
  order: MaintenanceOrder | null,
): MaintenanceOrderFormValues {
  return {
    spareId: order?.spareId ?? "",
    branchSpareId: order?.branchSpareId ?? order?.spareId ?? "",
    branchId: order?.branchId ?? "",
    cost: order?.cost ?? 0,
    workerCost: order?.workerCost ?? 0,
    workerId: order?.workerId ?? "",
    workerName: order?.workerName ?? "",
    clientName: order?.clientName ?? "",
    clientPhoneNumber: order?.clientPhoneNumber ?? "",
    phoneName: order?.phoneName ?? "",
    status: order?.status ?? "pending",
    comments: order?.comments ?? "",
  };
}

export function MaintenanceOrderFormSheet({
  open,
  order,
  spares,
  branches,
  isLoadingOptions,
  isSaving,
  submitError = "",
  onOpenChange,
  onSubmit,
}: MaintenanceOrderFormSheetProps) {
  const t = useTranslations("maintenanceOrders");
  const locale = useLocale();
  const isLocalForm = !order || order.isLocal;
  const [values, setValues] = useState(() => getInitialValues(order));
  const [validationError, setValidationError] = useState("");

  function update<K extends keyof MaintenanceOrderFormValues>(
    key: K,
    value: MaintenanceOrderFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setValidationError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (order && !order.isLocal) {
      if (
        !values.branchSpareId ||
        !values.workerId ||
        !Number.isFinite(values.cost) ||
        values.cost < 0 ||
        !Number.isFinite(values.workerCost) ||
        values.workerCost < 0
      ) {
        setValidationError(t("form.validation.invalidNumbers"));
        return;
      }

      if (
        !values.clientPhoneNumber.trim() ||
        !values.phoneName.trim()
      ) {
        setValidationError(t("form.validation.requiredFields"));
        return;
      }

      if (
        await onSubmit({
          ...values,
          clientPhoneNumber: values.clientPhoneNumber.trim(),
          phoneName: values.phoneName.trim(),
        })
      ) {
        onOpenChange(false);
      }
      return;
    }

    if (!values.spareId || !values.branchId) {
      setValidationError(t("form.validation.selectOptions"));
      return;
    }

    if (
      !Number.isFinite(values.cost) ||
      values.cost < 0 ||
      !Number.isFinite(values.workerCost) ||
      values.workerCost < 0
    ) {
      setValidationError(t("form.validation.invalidNumbers"));
      return;
    }

    if (
      !values.workerName.trim() ||
      !values.clientPhoneNumber.trim() ||
      !values.phoneName.trim()
    ) {
      setValidationError(t("form.validation.requiredFields"));
      return;
    }

    if (
      await onSubmit({
        ...values,
        workerName: values.workerName.trim(),
        clientPhoneNumber: values.clientPhoneNumber.trim(),
        phoneName: values.phoneName.trim(),
      })
    ) {
      onOpenChange(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <SheetHeader className="border-b border-border p-6 pe-14">
            <SheetTitle>
              {!isLocalForm
                ? t("form.updateQuantityTitle")
                : order
                  ? t("form.editTitle")
                  : t("form.createTitle")}
            </SheetTitle>
            <SheetDescription>
              {!isLocalForm
                ? t("form.updateQuantityDescription")
                : order
                  ? t("form.editDescription")
                  : t("form.createDescription")}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-5 p-6">
            {isLocalForm && (
              <>
                <div className="space-y-2">
                  <label htmlFor="maintenance-order-spare" className="text-sm font-medium">
                    {t("fields.spare")}
                  </label>
                  <select
                    id="maintenance-order-spare"
                    required
                    value={values.spareId}
                    onChange={(event) => update("spareId", event.currentTarget.value)}
                    disabled={isLoadingOptions || isSaving}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">{t("form.selectSpare")}</option>
                    {spares.map((spare) => (
                      <option key={spare.id} value={spare.id}>
                        {spare.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="maintenance-order-branch" className="text-sm font-medium">
                    {t("fields.branch")}
                  </label>
                  <select
                    id="maintenance-order-branch"
                    required
                    value={values.branchId}
                    onChange={(event) => update("branchId", event.currentTarget.value)}
                    disabled={isLoadingOptions || isSaving}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="">{t("form.selectBranch")}</option>
                    {branches.map((branch) => (
                      <option key={branch._id} value={branch._id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            {!isLocalForm && order && (
              <dl className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted-foreground">{t("fields.spare")}</dt>
                  <dd className="mt-1 text-sm font-medium">{order.spareName}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">{t("fields.branch")}</dt>
                  <dd className="mt-1 text-sm font-medium">{order.branchName}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">{t("fields.workerName")}</dt>
                  <dd className="mt-1 text-sm font-medium">{order.workerName}</dd>
                </div>
              </dl>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="maintenance-order-cost"
                label={t("fields.cost")}
                type="number"
                min="0"
                step="0.01"
                value={values.cost}
                onChange={(value) => update("cost", Number(value))}
                disabled={isSaving}
              />
              <Field
                id="maintenance-order-worker-cost"
                label={t("fields.workerCost")}
                type="number"
                min="0"
                step="0.01"
                value={values.workerCost}
                onChange={(value) => update("workerCost", Number(value))}
                disabled={isSaving}
              />
              {isLocalForm && (
                <>
                  <Field
                    id="maintenance-order-worker-name"
                    label={t("fields.workerName")}
                    value={values.workerName}
                    onChange={(value) => update("workerName", value)}
                    disabled={isSaving}
                  />
                </>
              )}
              <Field
                id="maintenance-order-client-phone"
                label={t("fields.clientPhoneNumber")}
                type="tel"
                value={values.clientPhoneNumber}
                onChange={(value) => update("clientPhoneNumber", value)}
                disabled={isSaving}
              />
              <Field
                id="maintenance-order-phone-name"
                label={t("fields.phoneName")}
                value={values.phoneName}
                onChange={(value) => update("phoneName", value)}
                disabled={isSaving}
              />
            </div>
            {isLocalForm && (
              <div className="space-y-2">
                <label htmlFor="maintenance-order-status" className="text-sm font-medium">
                  {t("fields.status")}
                </label>
                <select
                  id="maintenance-order-status"
                  value={values.status}
                  onChange={(event) =>
                    update(
                      "status",
                      event.currentTarget.value as MaintenanceOrderStatus,
                    )
                  }
                  disabled={isSaving}
                  className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  {maintenanceOrderStatuses.map((status) => (
                    <option key={status} value={status}>
                      {t(`status.${status}`)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {submitError && (
              <p role="alert" className="text-sm text-destructive">
                {submitError}
              </p>
            )}
            {validationError && (
              <p role="alert" className="text-sm text-destructive">
                {validationError}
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
              {isSaving
                ? t("actions.saving")
                : order
                  ? t("actions.saveChanges")
                  : t("actions.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

type FieldProps = {
  id: string;
  label: string;
  type?: "number" | "tel" | "text";
  min?: string;
  step?: string;
  value: string | number;
  onChange: (value: string) => void;
  disabled?: boolean;
};

function Field({
  id,
  label,
  type = "text",
  min,
  step,
  value,
  onChange,
  disabled,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        type={type}
        min={min}
        step={step}
        required
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  );
}
