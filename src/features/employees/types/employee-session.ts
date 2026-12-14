export type EmployeeSessionStatus = "open" | "close";

export type EmployeeSessionBranchReference =
  | string
  | { _id?: string; name?: string };
export type EmployeeReference =
  | string
  | {
      _id?: string;
      name?: string;
      branchId?: EmployeeSessionBranchReference | null;
    };

export type EmployeeSessionRecord = {
  _id: string;
  employeeId: EmployeeReference;
  status?: EmployeeSessionStatus;
  timestamp?: string;
};

export type OwnEmployeeSession = {
  _id?: string;
  employeeId?: EmployeeReference;
  status: EmployeeSessionStatus;
  start?: string;
  timestamp?: string;
};

export type EmployeeSessionHistoryRecord = {
  _id: string;
  employeeId: EmployeeReference;
  start: string;
  end?: string | null;
  branchId?: EmployeeSessionBranchReference | null;
};

export function getEmployeeSessionHistoryEmployeeName(
  employeeId: EmployeeSessionHistoryRecord["employeeId"],
): string {
  if (typeof employeeId === "string") return employeeId;
  return employeeId.name?.trim() || employeeId._id || "—";
}

export function getEmployeeSessionEmployeeName(
  employeeId: EmployeeSessionRecord["employeeId"],
): string {
  if (typeof employeeId === "string") return employeeId;
  return employeeId.name?.trim() || employeeId._id || "—";
}
