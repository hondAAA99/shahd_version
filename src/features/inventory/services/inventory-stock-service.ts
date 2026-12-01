import { apiClient } from "@/lib/api-client";
import type { StockStatus } from "../types/stock";
import type {
  InventoryStockPage,
  InventoryStockRecord,
} from "../types/inventory-stock";

type PopulatedProduct = {
  _id: string;
  productName?: string | null;
  name?: string | null;
  serialNumber?: string | null;
  productSerialNumber?: string | null;
};

type PopulatedStock = {
  _id: string;
  product_id?: PopulatedProduct | null;
  productId?: PopulatedProduct | null;
  total_quantity?: number;
  inventoryQuantity?: number;
  quantity?: number;
};

type InventoryStockApiItem = {
  _id: string;
  stockId?: string | PopulatedStock | null;
  stock?: string | PopulatedStock | null;
  productId?: string | PopulatedProduct | null;
  inventoryQuantity?: number;
  quantity?: number;
  status: StockStatus;
};

type InventoryStockListApiResponse = {
  meta: {
    totalDoc: number;
    currentPage: number;
    totalPages: number;
    limit: number;
  };
  data: InventoryStockApiItem[];
};

function isPopulatedStock(
  stock: string | PopulatedStock | null | undefined,
): stock is PopulatedStock {
  return Boolean(stock && typeof stock !== "string");
}

function getProduct(
  assignment: InventoryStockApiItem,
  stock: PopulatedStock | null,
): PopulatedProduct | null {
  if (stock?.product_id) return stock.product_id;
  if (stock?.productId) return stock.productId;
  const product = assignment.productId;
  return product && typeof product !== "string" ? product : null;
}

function mapInventoryStock(
  assignment: InventoryStockApiItem,
): InventoryStockRecord {
  const relatedStock = isPopulatedStock(assignment.stockId)
    ? assignment.stockId
    : isPopulatedStock(assignment.stock)
      ? assignment.stock
      : null;
  const stockId =
    typeof assignment.stockId === "string"
      ? assignment.stockId
      : assignment.stockId?._id ??
        (typeof assignment.stock === "string"
          ? assignment.stock
          : assignment.stock?._id) ??
        "";
  const product = getProduct(assignment, relatedStock);

  return {
    _id: assignment._id,
    stockId,
    status: assignment.status,
    quantity:
      assignment.inventoryQuantity ??
      assignment.quantity ??
      relatedStock?.inventoryQuantity ??
      relatedStock?.quantity ??
      relatedStock?.total_quantity,
    productName: product?.productName ?? product?.name ?? undefined,
    serialNumber:
      product?.serialNumber ?? product?.productSerialNumber ?? undefined,
  };
}

export async function listInventoryStocks(
  token: string,
  inventoryId: string,
  params: { page: number; limit: number; status?: StockStatus },
): Promise<InventoryStockPage> {
  const response = await apiClient.get<InventoryStockListApiResponse>(
    `/inventory/${inventoryId}/stock/`,
    {
      token,
      params: {
        page: params.page,
        limit: params.limit,
        ...(params.status ? { status: params.status } : {}),
      },
    },
  );

  return {
    items: response.data.map(mapInventoryStock),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  };
}

export async function getAllInventoryStocks(
  token: string,
  inventoryId: string,
  status?: StockStatus,
): Promise<InventoryStockRecord[]> {
  const firstPage = await listInventoryStocks(token, inventoryId, {
    page: 1,
    limit: 100,
    ...(status ? { status } : {}),
  });
  const records = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listInventoryStocks(token, inventoryId, {
      page,
      limit: 100,
      ...(status ? { status } : {}),
    });
    records.push(...result.items);
  }

  return records;
}

export async function addInventoryStock(
  token: string,
  inventoryId: string,
  stockId: string,
  inventoryQuantity: number,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/inventory/${inventoryId}/stock/${stockId}`,
    { inventoryQuantity },
    { token },
  );
}

export async function updateInventoryStockAssignment(
  token: string,
  inventoryId: string,
  assignmentId: string,
  status: StockStatus,
): Promise<InventoryStockRecord> {
  return apiClient.patch<InventoryStockRecord>(
    `/inventory/${inventoryId}/stock/${assignmentId}`,
    { status },
    { token },
  );
}

export async function deleteInventoryStockAssignment(
  token: string,
  inventoryId: string,
  assignmentId: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/inventory/${inventoryId}/stock/${assignmentId}`,
    { token },
  );
}
