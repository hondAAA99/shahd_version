export const maintenanceOrderStatuses = [
  "pending",
  "in_progress",
  "completed",
  "cancelled",
  "delivered",
] as const;

export type MaintenanceOrderStatus =
  string;

export type MaintenanceOrderFormValues = {
  spareId: string;
  branchSpareId: string;
  branchId: string;
  cost: number;
  workerCost: number;
  workerId: string;
  workerName: string;
  clientName: string;
  clientPhoneNumber: string;
  phoneName: string;
  status: MaintenanceOrderStatus;
  comments: string;
};

export type MaintenanceOrder = MaintenanceOrderFormValues & {
  id: string;
  repairNumber: string;
  spareName: string;
  branchName: string;
  createdAt: string;
  isLocal: boolean;
};

export type MaintenanceOrderSubmitValues = MaintenanceOrderFormValues;
