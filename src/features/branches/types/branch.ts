export type Branch = {
  _id: string;
  name: string;
  supply?: BranchSupply | null;
};

export type BranchSupply = {
  id?: string;
  receiptsTotal: number;
  salesTotal: number;
  maintenanceSum: number;
  maintenanceTotal: number;
  branchId: string;
  timestamp: string;
};

export type BranchSupplyHistoryRecord = {
  _id: string;
  receiptsTotal: number;
  salesTotal: number;
  maintenanceSum: number;
  maintenanceTotal: number;
  branchId: Pick<Branch, "_id" | "name">;
  timestamp: string;
};

export type BranchSupplyInput = Omit<BranchSupplyHistoryRecord, "_id">;

export type BranchDetails = {
  branch: Branch;
  supply: BranchSupply | null;
};

export type BranchSafe = {
  _id: string;
  branchId: string;
  name: string;
  money_amount: number;
};
