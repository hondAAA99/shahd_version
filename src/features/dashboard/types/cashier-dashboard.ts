export type ReceiptPaymentMethod =
  | "cash"
  | "card"
  | "mobileWallet"
  | "wallet"
  | "e-payment"
  | (string & {});
export type ReceiptSaleStatus =
  | "pending"
  | "paid"
  | "canceled"
  | "completed"
  | "rejected"
  | "refunded"
  | "voided"
  | (string & {});

export type CashierReceipt = {
  _id: string;
  referenceNumber: string;
  timestamp: string;
  totalAmount: number;
  paymentMethod: ReceiptPaymentMethod;
  status: ReceiptSaleStatus;
  salesmanName?: string;
  clientName?: string;
  clientPhoneNumber?: string;
  employeeId?: string;
  clientId?: string;
  branchId?: string;
  confirmed?: boolean;
  comments?: string;
  subtotal?: number;
  discount?: number;
  salePercentage?: number;
  allowedSalePercentage?: number;
  items?: Array<{
    productId: string;
    productName: string;
    productNumber?: number;
    serialNumber: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
};

export type CashierReceiptFilters = {
  receiptNumber: string;
  dateFrom: string;
  dateTo: string;
  status: string;
  paymentMethod: string;
  employeeId: string;
};

export type CashierDashboardData = {
  cashierName: string;
  receipts: CashierReceipt[];
  totalSales: number;
  receiptCount: number;
  completedSales: number;
  averageReceipt: number;
};
