export type ClientRecord = {
  _id: string;
  name: string;
  phone_number: string;
};

export type ClientPage = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: ClientRecord[];
};

export type ClientListFilters = {
  page: number;
  limit: number;
};

export type DeferredClientRecord = {
  _id: string;
  clientId: {
    _id: string;
    name: string;
    phone_number: string;
  };
  deferredAmount: number;
};

export type DeferredSaleReceiptReference = {
  _id: string;
  receiptNumber?: string;
  receiptPrice?: number;
  price_after_sale?: number;
  status?: string;
  timestamp?: string;
  branchId?: string | { _id: string; name?: string } | null;
};

export type DeferredSaleClientReference = {
  _id: string;
  name?: string;
  phone_number?: string;
};

export type DeferredSaleAccountReference = {
  _id: string;
  clientId?: DeferredSaleClientReference | string | null;
};

export type DeferredSaleRecord = {
  _id: string;
  RemainingDeferredAmount: number;
  receiptId: DeferredSaleReceiptReference | string | null;
  clientDeferredAccountId?: DeferredSaleAccountReference | string | null;
  createdAt?: string;
};

export type DeferredSalePage = {
  meta: ClientPage["meta"];
  data: DeferredSaleRecord[];
};

export type DeferredPaymentHistoryRecord = {
  _id: string;
  paidAmount: number;
  createdAt: string;
  safeId?: string;
  receiptId: DeferredSaleReceiptReference | string | null;
  clientDeferredAccountId?: DeferredSaleAccountReference | string | null;
};

export type DeferredPaymentHistoryPage = {
  meta: ClientPage["meta"];
  data: DeferredPaymentHistoryRecord[];
};
