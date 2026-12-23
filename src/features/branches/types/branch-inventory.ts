export type BranchInventoryProduct = {
  _id: string
  productName: string
  productNumber?: number
  serialNumber: string
  cost?: number
  productType?: {
    _id: string
    name: string
  } | null
} | null

export type BranchStockStatus = 'in-stock' | 'out-of-stock' | 'concluding'

export const branchStockStatusValues: readonly BranchStockStatus[] = [
  'in-stock',
  'out-of-stock',
  'concluding',
]

export type BranchInventoryRecord = {
  _id: string
  productId: BranchInventoryProduct
  branchId?: string | { _id?: string; name?: string } | null
  branchQuantity: number
  cost?: number
  status?: BranchStockStatus
}

export type BranchInventoryPage = {
  items: BranchInventoryRecord[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

export type BranchStockTransferTargetType = 'branch' | 'inventory'

export type BranchStockTransfer = {
  _id: string
  source: { _id: string; name: string }
  target: { _id: string; name: string }
  targetType: BranchStockTransferTargetType
  stockId: {
    _id: string
    productName?: string
    productNumber?: number
    serialNumber?: string
  }
  quantity: number
  createdAt?: string
  stockProductId?: string
}
