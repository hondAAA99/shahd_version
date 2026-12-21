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
  productNumber?: number | null;
};

type PopulatedStock = {
  _id: string;
  product_id?: PopulatedProduct | null;
  productId?: PopulatedProduct | null;
  total_quantity?: number;
  inventoryQuantity?: number;
  quantity?: number;
};

type PopulatedInventory = {
  _id: string;
  name?: string | null;
};

type InventoryStockApiItem = {
  _id: string;
  stockId?: string | PopulatedStock | null;
  stock?: string | PopulatedStock | null;
  inventoryId?: string | PopulatedInventory | null;
  inventory?: string | PopulatedInventory | null;
  inventoryName?: string | null;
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
  const relatedInventory =
    assignment.inventoryId &&
    typeof assignment.inventoryId !== "string"
      ? assignment.inventoryId
      : assignment.inventory &&
            typeof assignment.inventory !== "string"
          ? assignment.inventory
          : null;
  const inventoryId =
    typeof assignment.inventoryId === "string"
      ? assignment.inventoryId
      : assignment.inventoryId?._id ??
          (typeof assignment.inventory === "string"
            ? assignment.inventory
            : assignment.inventory?._id);
  const product = getProduct(assignment, relatedStock);

  return {
    _id: assignment._id,
    stockId,
    inventoryId,
    inventoryName: assignment.inventoryName ?? relatedInventory?.name ?? undefined,
    status: assignment.status,
    quantity:
      assignment.inventoryQuantity ??
      assignment.quantity ??
      relatedStock?.inventoryQuantity ??
      relatedStock?.quantity ??
      relatedStock?.total_quantity,
    productId: product?._id,
    productName: product?.productName ?? product?.name ?? undefined,
    serialNumber:
      product?.serialNumber ?? product?.productSerialNumber ?? undefined,
    productNumber: product?.productNumber ?? undefined,
  };
}

export async function listInventoryStocks(
  token: string,
  params: {
    page: number;
    limit: number;
    inventoryId?: string;
    status?: StockStatus;
    stockId?: string;
  },
): Promise<InventoryStockPage> {
  const response = await apiClient.get<InventoryStockListApiResponse>(
    "/inventory/stock",
    {
      token,
      params: {
        page: params.page,
        limit: params.limit,
        ...(params.inventoryId ? { inventoryId: params.inventoryId } : {}),
        ...(params.status ? { status: params.status } : {}),
        ...(params.stockId ? { stockId: params.stockId } : {}),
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

export async function getInventoryStock(
  token: string,
  id: string,
): Promise<InventoryStockRecord> {
  const response = await apiClient.get<InventoryStockApiItem>(
    `/inventory/stock/${id}`,
    { token },
  );
  return mapInventoryStock(response);
}

export async function addInventoryStock(
  token: string,
  request: { stockId: string; inventoryId: string; quantity: number },
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    "/inventory/stock",
    request,
    { token },
  );
}

export async function updateInventoryStockAssignment(
  token: string,
  assignmentId: string,
  request: { status: StockStatus; quantity: number },
): Promise<InventoryStockRecord> {
  return apiClient.patch<InventoryStockRecord>(
    `/inventory/stock/${assignmentId}`,
    request,
    { token },
  );
}

export async function deleteInventoryStockAssignment(
  token: string,
  assignmentId: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/inventory/stock/${assignmentId}`,
    { token },
  );
}
