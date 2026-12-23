import { apiClient } from '@/lib/api-client'
import type {
  AddStockDto,
  StockPage,
  StockRecord,
  StockStatus,
  UpdateStockDto,
} from '../types/stock'

type StockApiItem = {
  _id: string
  product_id: {
    _id: string
    productName?: string | null
    productNumber?: number | null
    name?: string | null
    serialNumber?: string | null
    productSerialNumber?: string | null
  } | null
  status?: StockStatus
  total_quantity: number
  current_selling_price_per_piece: number
  current_wholesale_price_per_piece: number
  current_purchase_price_per_piece: number
}

type StockListApiResponse = {
  meta: {
    totalDoc: number
    currentPage: number
    totalPages: number
    limit: number
  }
  data: StockApiItem[]
}

type InventoryProductStockApiResponse = {
  stockId?: {
    current_selling_price_per_piece?: number | string
  } | null
}

function mapStock(item: StockApiItem): StockRecord {
  return {
    _id: item._id,
    product_id: item.product_id
      ? {
          _id: item.product_id._id,
          ...(item.product_id.productName || item.product_id.name
            ? {
                productName:
                  item.product_id.productName ?? item.product_id.name ?? '',
              }
            : {}),
          ...(item.product_id.serialNumber ||
          item.product_id.productSerialNumber
            ? {
                serialNumber:
                  item.product_id.serialNumber ??
                  item.product_id.productSerialNumber ??
                  '',
              }
            : {}),
          ...(item.product_id.productNumber != null
            ? { productNumber: item.product_id.productNumber }
            : {}),
        }
      : null,
    ...(item.status ? { status: item.status } : {}),
    total_quantity: item.total_quantity,
    current_selling_price_per_piece: item.current_selling_price_per_piece,
    current_wholesale_price_per_piece: item.current_wholesale_price_per_piece,
    current_purchase_price_per_piece: item.current_purchase_price_per_piece,
  }
}

export async function getInventoryProductSellingPrice(
  token: string,
  productId: string,
): Promise<number> {
  const normalizedProductId = productId.trim()
  if (!normalizedProductId) {
    throw new Error('Getting an inventory selling price requires a product ID.')
  }

  const response = await apiClient.get<InventoryProductStockApiResponse>(
    `/inventory/stock/product/${encodeURIComponent(normalizedProductId)}`,
    { token, cache: 'no-store' },
  )
  const rawPrice = response.stockId?.current_selling_price_per_piece
  const price = rawPrice == null ? Number.NaN : Number(rawPrice)
  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Inventory stock response contains an invalid selling price.')
  }

  return price
}

export async function listInventory(
  token: string,
  params: { page: number; limit: number; status?: StockStatus },
): Promise<StockPage> {
  const response = await apiClient.get<StockListApiResponse>(
    'inventory/stocks/all',
    {
      token,
      params: {
        page: params.page,
        limit: params.limit,
        ...(params.status ? { status: params.status } : {}),
      },
    },
  )

  return {
    items: response.data.map(mapStock),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  }
}

export async function listAllInStockInventory(
  token: string,
): Promise<StockRecord[]> {
  const firstPage = await listInventory(token, {
    page: 1,
    limit: 100,
    status: "in-stock",
  });
  const stocks = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listInventory(token, {
      page,
      limit: 100,
      status: "in-stock",
    });
    stocks.push(...result.items);
  }

  return stocks;
}

export async function searchInventoryBySerialNumber(
  token: string,
  serialNumber: string,
): Promise<StockRecord> {
  const response = await apiClient.get<StockApiItem>(
    'inventory/stocks/all/search',
    {
      token,
      params: { serialNumber },
    },
  )

  return mapStock(response)
}

export async function getInventoryItem(
  token: string,
  id: string,
): Promise<StockRecord> {
  const response = await apiClient.get<StockApiItem>(
    `inventory/stocks/all/${id}`,
    {
      token,
    },
  )

  return mapStock(response)
}

export async function createInventoryStock(
  token: string,
  request: AddStockDto,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>('inventory/stocks', request, {
    token,
  })
}

export async function updateInventoryStock(
  token: string,
  id: string,
  request: UpdateStockDto,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `inventory/stocks/all/${id}`,
    request,
    { token },
  )
}

export async function deleteInventoryStock(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(`inventory/stocks/all/${id}`, {
    token,
  })
}
