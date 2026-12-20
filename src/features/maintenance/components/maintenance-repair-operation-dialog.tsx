"use client";

import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClientOnApi } from "@/features/clients/services/clients-api-service";
import { useAuth } from "@/features/auth/providers/auth-provider";
import type { Branch } from "@/features/branches/types/branch";
import type { BranchSalesman } from "@/features/employees/types/employee";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { formatCurrency } from "@/lib/format";
import type { BranchSpare } from "../types/branch-spare";
import {
  createMaintenanceRepair,
  type CreateMaintenanceRepairResponse,
} from "../services/maintenance-orders-service";

type MaintenanceRepairOperationDialogProps = {
  open: boolean;
  isLoadingOptions: boolean;
  optionsError: string;
  spares: BranchSpare[];
  workers: BranchSalesman[];
  branches: Branch[];
  selectedBranchId: string;
  showBranchSelect: boolean;
  onBranchChange: (branchId: string) => void;
  onRetryWorkers: () => void;
  onOpenChange: (open: boolean) => void;
  onRepairCreated: (repairNumber: number) => void;
};

type OperationValues = {
  spareId: string;
  workerCost: string;
  workerId: string;
  clientPhoneNumber: string;
  phoneName: string;
  comments: string;
};

const initialValues: OperationValues = {
  spareId: "",
  workerCost: "",
  workerId: "",
  clientPhoneNumber: "",
  phoneName: "",
  comments: "",
};

export function MaintenanceRepairOperationDialog({
  open,
  isLoadingOptions,
  optionsError,
  spares,
  workers,
  branches,
  selectedBranchId,
  showBranchSelect,
  onBranchChange,
  onRetryWorkers,
  onOpenChange,
  onRepairCreated,
}: MaintenanceRepairOperationDialogProps) {
  const t = useTranslations("maintenanceCashier");
  const cashier = useTranslations("cashierDashboard");
  const locale = useLocale();
  const router = useRouter();
  const { token, user } = useAuth();
  const [values, setValues] = useState(initialValues);
  const [validationError, setValidationError] = useState("");
  const [operationError, setOperationError] = useState("");
  const [clientError, setClientError] = useState("");
  const [repairResult, setRepairResult] =
    useState<CreateMaintenanceRepairResponse | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientNameInput, setClientNameInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const requestInFlight = useRef(false);

  const selectedSpare = spares.find((spare) => spare.id === values.spareId);
  const selectedWorker = workers.find((worker) => worker._id === values.workerId);
  const responseClient = repairResult?.client;
  const clientPhone =
    responseClient?.phoneNumber ??
    responseClient?.phone_number ??
    values.clientPhoneNumber;
  const resolvedClientName = clientName || responseClient?.name?.trim() || "";

  function update<K extends keyof OperationValues>(
    key: K,
    value: OperationValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setValidationError("");
    setOperationError("");
  }

  function reset() {
    setValues(initialValues);
    setValidationError("");
    setOperationError("");
    setClientError("");
    setRepairResult(null);
    setClientName("");
    setClientNameInput("");
  }

  function handleOpenChange(nextOpen: boolean) {
    if (requestInFlight.current) return;
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  }

  function showRequestError(error: unknown, fallback: string) {
    if (error instanceof ApiClientError && error.status === 401) {
      router.replace("/access-denied");
      return t("sessionExpired");
    }

    return error instanceof ApiClientError && error.message
      ? error.message
      : fallback;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestInFlight.current) return;

    const workerCost = Number(values.workerCost);
    const branchId =
      user?.role === "admin" && showBranchSelect
        ? selectedBranchId
        : user?.branchId;
    const canPerformRepair =
      user?.role === "cashier" ||
      (showBranchSelect && user?.role === "admin");
    if (!token || !canPerformRepair || !branchId) {
      setOperationError(t("sessionExpired"));
      return;
    }
    if (!selectedSpare || !selectedWorker) {
      setValidationError(t("validation.selectOptions"));
      return;
    }
    if (
      selectedSpare.sparePrice === undefined ||
      !Number.isFinite(selectedSpare.sparePrice) ||
      selectedSpare.sparePrice < 0
    ) {
      setValidationError(t("validation.sparePriceUnavailable"));
      return;
    }
    if (
      values.workerCost.trim() === "" ||
      !Number.isFinite(workerCost) ||
      workerCost < 0
    ) {
      setValidationError(t("validation.invalidWorkerCost"));
      return;
    }
    if (!values.clientPhoneNumber.trim() || !values.phoneName.trim()) {
      setValidationError(t("validation.requiredFields"));
      return;
    }

    requestInFlight.current = true;
    setIsSubmitting(true);
    setValidationError("");
    setOperationError("");
    try {
      const result = await createMaintenanceRepair(token, {
        spareId: selectedSpare.id,
        ...(user?.role === "admin" ? { branchId } : {}),
        worker_cost: workerCost,
        workerId: selectedWorker._id,
        clientPhoneNumber: values.clientPhoneNumber.trim(),
        phoneName: values.phoneName.trim(),
        ...(values.comments.trim()
          ? { comments: values.comments.trim() }
          : {}),
      });
      setRepairResult(result);
      setClientName(result.client?.name?.trim() ?? "");
      onRepairCreated(result.repair.repairNumber);
    } catch (error) {
      setOperationError(showRequestError(error, t("repairCreateError")));
    } finally {
      requestInFlight.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleCreateClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestInFlight.current || !token) return;
    const name = clientNameInput.trim();
    if (!name) {
      setClientError(t("validation.clientNameRequired"));
      return;
    }

    requestInFlight.current = true;
    setIsCreatingClient(true);
    setClientError("");
    try {
      await createClientOnApi(token, {
        name,
        phone_number: clientPhone,
      });
      setClientName(name);
      setClientNameInput("");
    } catch (error) {
      setClientError(showRequestError(error, t("clientCreateError")));
    } finally {
      requestInFlight.current = false;
      setIsCreatingClient(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={cashier("actions.close")}
              title={cashier("actions.close")}
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting || isCreatingClient}
              className="absolute end-3 top-3"
            >
              <X aria-hidden="true" />
            </Button>
            <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
              {repairResult ? t("successTitle") : t("dialogTitle")}
            </Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-muted-foreground">
              {repairResult ? t("repairAdded", {
                repairNumber: String(repairResult.repair.repairNumber),
              }) : t("dialogDescription")}
            </Dialog.Description>
          </header>

          {repairResult ? (
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
              <div className="flex items-start gap-4 rounded-lg border border-success/30 bg-success/5 p-4">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 size-6 shrink-0 text-success"
                />
                <div>
                  <p className="font-semibold">{t("successTitle")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("repairAdded", {
                      repairNumber: String(repairResult.repair.repairNumber),
                    })}
                  </p>
                </div>
              </div>

              <section className="space-y-3 rounded-lg border border-border p-4">
                <div>
                  <h3 className="font-semibold">{t("clientDetailsTitle")}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {resolvedClientName
                      ? t("clientDataComplete")
                      : t("clientDataIncomplete")}
                  </p>
                </div>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-muted-foreground">
                      {t("fields.clientName")}
                    </dt>
                    <dd className="mt-1 font-medium">
                      {resolvedClientName || t("clientNameMissing")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">
                      {t("fields.clientPhoneNumber")}
                    </dt>
                    <dd dir="ltr" className="mt-1 font-medium">
                      {clientPhone}
                    </dd>
                  </div>
                </dl>

                {!resolvedClientName && (
                  <form
                    onSubmit={handleCreateClient}
                    className="space-y-3 border-t border-border pt-4"
                  >
                    <div className="space-y-2">
                      <label
                        htmlFor="maintenance-client-name"
                        className="text-sm font-medium"
                      >
                        {t("fields.clientName")}
                      </label>
                      <Input
                        id="maintenance-client-name"
                        required
                        autoComplete="name"
                        value={clientNameInput}
                        onChange={(event) => {
                          setClientNameInput(event.currentTarget.value);
                          setClientError("");
                        }}
                        disabled={isCreatingClient}
                      />
                    </div>
                    {clientError && (
                      <p role="alert" className="text-sm text-destructive">
                        {clientError}
                      </p>
                    )}
                    <Button type="submit" disabled={isCreatingClient}>
                      {isCreatingClient ? (
                        <>
                          <LoaderCircle aria-hidden="true" className="animate-spin" />
                          {t("actions.savingClient")}
                        </>
                      ) : (
                        t("actions.createClient")
                      )}
                    </Button>
                  </form>
                )}
              </section>

              <footer className="flex justify-end border-t border-border pt-4">
                <Button type="button" onClick={() => handleOpenChange(false)}>
                  {t("actions.done")}
                </Button>
              </footer>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
                {isLoadingOptions && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {t("optionsLoading")}
                  </p>
                )}
                {optionsError && (
                  <div className="flex flex-wrap items-center gap-3">
                    <p role="alert" className="text-sm text-destructive">
                      {optionsError}
                    </p>
                    <Button type="button" variant="outline" onClick={onRetryWorkers}>
                      {t("actions.retry")}
                    </Button>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  {showBranchSelect && (
                    <SelectField
                      id="maintenance-repair-branch"
                      label={t("fields.branch")}
                      placeholder={t("selectBranch")}
                      value={selectedBranchId}
                      disabled={isLoadingOptions || branches.length === 0}
                      onChange={(branchId) => {
                        update("spareId", "");
                        update("workerId", "");
                        onBranchChange(branchId);
                      }}
                    >
                      {branches.map((branch) => (
                        <option key={branch._id} value={branch._id}>
                          {branch.name}
                        </option>
                      ))}
                    </SelectField>
                  )}
                  <SelectField
                    id="maintenance-repair-spare"
                    label={t("fields.spareName")}
                    placeholder={t("selectSpare")}
                    value={values.spareId}
                    disabled={isLoadingOptions || spares.length === 0}
                    onChange={(value) => update("spareId", value)}
                  >
                    {spares.map((spare) => (
                      <option key={spare.id} value={spare.id}>
                        {spare.spareName}
                      </option>
                    ))}
                  </SelectField>
                  <Field
                    id="maintenance-repair-cost"
                    label={t("fields.cost")}
                    value={
                      selectedSpare?.sparePrice !== undefined
                        ? formatCurrency(selectedSpare.sparePrice, locale)
                        : ""
                    }
                    readOnly
                  />
                  <Field
                    id="maintenance-repair-worker-cost"
                    label={t("fields.workerCost")}
                    type="number"
                    min="0"
                    step="0.01"
                    value={values.workerCost}
                    onChange={(value) => update("workerCost", value)}
                  />
                  <SelectField
                    id="maintenance-repair-worker"
                    label={t("fields.workerName")}
                    placeholder={t("selectWorker")}
                    value={values.workerId}
                    disabled={isLoadingOptions || workers.length === 0}
                    onChange={(value) => update("workerId", value)}
                  >
                    {workers.map((worker) => (
                      <option key={worker._id} value={worker._id}>
                        {worker.name}
                      </option>
                    ))}
                  </SelectField>
                  <Field
                    id="maintenance-repair-client-phone"
                    label={t("fields.clientPhoneNumber")}
                    type="tel"
                    value={values.clientPhoneNumber}
                    onChange={(value) => update("clientPhoneNumber", value)}
                  />
                  <Field
                    id="maintenance-repair-phone-name"
                    label={t("fields.phoneName")}
                    value={values.phoneName}
                    onChange={(value) => update("phoneName", value)}
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="maintenance-repair-comments"
                    className="text-sm font-medium"
                  >
                    {t("fields.comments")}
                  </label>
                  <textarea
                    id="maintenance-repair-comments"
                    rows={3}
                    value={values.comments}
                    disabled={isSubmitting}
                    onChange={(event) =>
                      update("comments", event.currentTarget.value)
                    }
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>
                {spares.length === 0 && !isLoadingOptions && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {t("sparesUnavailable")}
                  </p>
                )}
                {workers.length === 0 && !isLoadingOptions && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {t("workersUnavailable")}
                  </p>
                )}
                {validationError && (
                  <p role="alert" className="text-sm text-destructive">
                    {validationError}
                  </p>
                )}
                {operationError && (
                  <p role="alert" className="text-sm text-destructive">
                    {operationError}
                  </p>
                )}
              </div>
              <footer className="flex flex-col-reverse gap-2 border-t border-border p-5 sm:flex-row sm:justify-end sm:p-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={isSubmitting}
                >
                  {t("actions.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    isLoadingOptions ||
                    Boolean(optionsError) ||
                    spares.length === 0 ||
                    workers.length === 0
                  }
                >
                  {isSubmitting ? (
                    <>
                      <LoaderCircle aria-hidden="true" className="animate-spin" />
                      {t("actions.creatingRepair")}
                    </>
                  ) : (
                    t("actions.confirm")
                  )}
                </Button>
              </footer>
            </form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type FieldProps = {
  id: string;
  label: string;
  type?: "text" | "tel" | "number";
  min?: string;
  step?: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
};

function Field({
  id,
  label,
  type = "text",
  min,
  step,
  value,
  onChange,
  readOnly = false,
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
        readOnly={readOnly}
        aria-readonly={readOnly}
        className={readOnly ? "cursor-not-allowed bg-muted text-muted-foreground" : undefined}
        onChange={(event) => onChange?.(event.currentTarget.value)}
      />
    </div>
  );
}

type SelectFieldProps = {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  children: React.ReactNode;
};

function SelectField({
  id,
  label,
  placeholder,
  value,
  disabled,
  onChange,
  children,
}: SelectFieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        required
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
    </div>
  );
}
