import { apiClient } from '@/lib/api-client'
import type {
  BranchInventoryProduct,
  BranchInventoryPage,
  BranchInventoryRecord,
  BranchStockStatus,
} from '../types/branch-inventory'

type BranchInventoryApiProduct = Omit<
  NonNullable<BranchInventoryProduct>,
  'cost'
> & {
  cost?: number | string | null
}
type BranchInventoryApiCost = number | string | null

type BranchInventoryApiRecord = {
  _id: string
  productId: BranchInventoryApiProduct | null
  branchId?: string | { _id?: string; name?: string } | null
  branchQuantity: number
  cost?: BranchInventoryApiCost
  status?: BranchStockStatus
}

type BranchInventoryListApiItem =
  | BranchInventoryApiRecord
  | { product: BranchInventoryApiRecord }

type BranchInventorySwaggerDetailApiItem = {
  product: BranchInventoryApiRecord
  productPrices?: {
    current_selling_price_per_piece: number
    current_wholesale_price_per_piece: number
    current_purchase_price_per_piece: number
  }
}

type BranchInventoryListApiResponse = {
  meta: {
    totalDoc: number
    currentPage: number
    totalPages: number
    limit: number
  }
  data: BranchInventoryListApiItem[]
}

function mapRecord(record: BranchInventoryApiRecord): BranchInventoryRecord {
  const productCost =
    record.productId?.cost == null ? undefined : Number(record.productId.cost)
  const cost =
    record.cost == null ? productCost : Number(record.cost)

  return {
    _id: record._id,
    productId: record.productId
      ? {
          ...record.productId,
          cost: productCost,
        }
      : null,
    ...(record.branchId ? { branchId: record.branchId } : {}),
    branchQuantity: record.branchQuantity,
    ...(cost !== undefined ? { cost } : {}),
    ...(record.status ? { status: record.status } : {}),
  }
}

function mapListItem(item: BranchInventoryListApiItem): BranchInventoryRecord {
  return mapRecord('product' in item ? item.product : item)
}

function isSwaggerDetail(
  response:
    | BranchInventoryApiRecord
    | BranchInventorySwaggerDetailApiItem,
): response is BranchInventorySwaggerDetailApiItem {
  return 'product' in response
}

function mapDetail(
  response:
    | BranchInventoryApiRecord
    | BranchInventorySwaggerDetailApiItem,
): BranchInventoryRecord {
  if (isSwaggerDetail(response)) {
    return mapRecord(response.product)
  }

  return mapRecord(response)
}

export async function listBranchInventory(
  token: string,
  params: {
    page: number
    limit: number
    branchId?: string
    status?: BranchStockStatus
  },
): Promise<BranchInventoryPage> {
  const branchId = params.branchId?.trim()
  if (branchId === 'admin') {
    throw new Error('Branch inventory requires a real branch ID.')
  }

  const response = await apiClient.get<BranchInventoryListApiResponse>(
    '/branch/inventory',
    {
      token,
      params: {
        page: params.page,
        limit: params.limit,
        ...(branchId ? { branchId } : {}),
        ...(params.status ? { status: params.status } : {}),
      },
    },
  )

  return {
    items: response.data.map(mapListItem),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  }
}

export async function listAllBranchInventory(
  token: string,
  branchId: string,
): Promise<BranchInventoryRecord[]> {
  const normalizedBranchId = branchId.trim()
  if (!normalizedBranchId || normalizedBranchId === 'admin') {
    throw new Error('Listing branch inventory requires a real branch ID.')
  }

  const firstPage = await listBranchInventory(token, {
    page: 1,
    limit: 100,
    branchId: normalizedBranchId,
  })
  const records = [...firstPage.items]

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listBranchInventory(token, {
      page,
      limit: 100,
      branchId: normalizedBranchId,
    })
    records.push(...result.items)
  }

  return records
}

export async function searchBranchInventoryBySerialNumber(
  token: string,
  serialNumber: string,
  branchId?: string,
): Promise<BranchInventoryRecord | null> {
  const response = await apiClient.get<
    | BranchInventoryApiRecord
    | BranchInventorySwaggerDetailApiItem
    | { branchInventory?: BranchInventoryApiRecord }
  >('/branch/inventory/search', {
    token,
    params: { serialNumber, ...(branchId ? { branchId } : {}) },
  })

  if ('branchInventory' in response && response.branchInventory) {
    return mapRecord(response.branchInventory)
  }
  if ('product' in response) return mapDetail(response)
  if ('_id' in response) return mapRecord(response)
  return null
}

export async function getBranchInventoryItem(
  token: string,
  branchId: string,
  productId: string,
): Promise<BranchInventoryRecord> {
  const normalizedBranchId = branchId.trim()
  const normalizedProductId = productId.trim()
  if (
    !normalizedBranchId ||
    normalizedBranchId === 'admin' ||
    !normalizedProductId
  ) {
    throw new Error(
      'Branch inventory details require a branch ID and product ID.',
    )
  }

  const path = `/branch/${normalizedBranchId}/invnetory/${normalizedProductId}`
  const response = await apiClient.get<
    BranchInventoryApiRecord | BranchInventorySwaggerDetailApiItem
  >(path, {
    token,
    params: {
      branchId: normalizedBranchId,
      productId: normalizedProductId,
    },
  })
  return mapDetail(response)
}

export async function updateBranchInventoryItem(
  token: string,
  recordId: string,
  branchId: string,
  branchQuantity: number,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/branch/invnetory/${encodeURIComponent(recordId)}`,
    { productQuantity: branchQuantity },
    { token, params: { branchId } },
  )
}

export async function deleteBranchInventoryItem(
  token: string,
  recordId: string,
  branchId: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/branch/${encodeURIComponent(branchId)}/invnetory/${encodeURIComponent(recordId)}`,
    {
    token,
    },
  )
}
