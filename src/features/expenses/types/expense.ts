export interface Expense {
  _id: string;
  expenseName: string;
  expenseDetail?: string;
  price: number;
  createdAt: string;
  deferredDate?: string;
}

export type ExpenseInput = Pick<Expense, "expenseName" | "price"> & {
  expenseDetail?: string;
  timestamp: string;
};

export type ExpensePage = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: Expense[];
};

export type ExpenseListParams = {
  page: number;
  limit: number;
  dateFrom?: string;
  dateTo?: string;
};

export type DeferredExpenseStatus = "pending" | "paid";

export type DeferredExpense = {
  _id: string;
  deferredDate: string;
  price: number;
  name: string;
  comments?: string;
  status?: DeferredExpenseStatus;
};

export type DeferredExpenseInput = Pick<
  DeferredExpense,
  "deferredDate" | "price" | "name"
> & {
  comments?: string;
};
