export interface Expense {
  _id: string;
  expenseName: string;
  expenseDetail: string;
  price: number;
  timestamp: string;
}

export type ExpenseInput = Omit<Expense, "_id">;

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
  timestamp?: string;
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
