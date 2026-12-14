import { apiClient } from '@/lib/api-client'
import type { StockStatus } from '@/features/inventory/types/stock'
import type {
  BranchSpare,
  BranchSparePage,
  BranchSpareTransferRequest,
  CreateBranchSpareRequest,
  UpdateBranchSpareRequest,
} from '../types/branch-spare'

type PopulatedSpare = {
  _id?: string
  name?: string
  price?: number
}

type BranchSpareRelation = PopulatedSpare | string | null

type PopulatedBranch = {
  _id?: string
  name: string
}

type BranchSpareListApiRecord = {
  _id: string
  spareId: BranchSpareRelation
  branchId: PopulatedBranch
  quantity: number
  status: StockStatus
}

type BranchSpareDetailApiRecord = BranchSpareListApiRecord

type BranchSpareListApiResponse = {
  meta: {
    totalDoc: number
    currentPage: number
    totalPages: number
    limit: number
  }
  data: BranchSpareListApiRecord[]
}

function mapListRecord(record: BranchSpareListApiRecord): BranchSpare {
  const spare =
    typeof record.spareId === 'object' ? record.spareId : null

  return {
    id: record._id,
    spareId:
      typeof record.spareId === 'string'
        ? record.spareId
        : record.spareId?._id ?? '',
    spareName: spare?.name ?? '',
    ...(spare?.price !== undefined
      ? { sparePrice: Number(spare.price) }
      : {}),
    branchId: record.branchId._id ?? '',
    branchName: record.branchId.name,
    quantity: Number(record.quantity),
    status: record.status,
  }
}

function mapDetailRecord(record: BranchSpareDetailApiRecord): BranchSpare {
  return mapListRecord(record)
}

export async function listBranchSpares(
  token: string,
  params: {
    name?: string;
    branchId?: string;
    page: number;
    limit: number;
  },
): Promise<BranchSparePage> {
  const response = await apiClient.get<BranchSpareListApiResponse>(
    '/branch/spares',
    {
      token,
      cache: 'no-store',
      params: {
        ...(params.name ? { name: params.name } : {}),
        ...(params.branchId ? { branchId: params.branchId } : {}),
        page: params.page,
        limit: params.limit,
      },
    },
  )

  return {
    items: response.data.map(mapListRecord),
    page: response.meta.currentPage,
    pageSize: response.meta.limit,
    totalItems: response.meta.totalDoc,
    totalPages: response.meta.totalPages,
  }
}

export async function listAllBranchSpares(
  token: string,
  params: { name?: string; branchId?: string },
): Promise<BranchSpare[]> {
  const firstPage = await listBranchSpares(token, {
    ...params,
    page: 1,
    limit: 100,
  })
  const records = [...firstPage.items]

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listBranchSpares(token, {
      ...params,
      page,
      limit: 100,
    })
    records.push(...result.items)
  }

  return records
}

export async function getBranchSpare(
  token: string,
  id: string,
): Promise<BranchSpare> {
  const response = await apiClient.get<BranchSpareDetailApiRecord>(
    `/branch/spares/${encodeURIComponent(id)}`,
    { token, cache: 'no-store' },
  )

  return mapDetailRecord(response)
}

export async function createBranchSpare(
  token: string,
  request: CreateBranchSpareRequest,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>('/branch/spares', request, {
    token,
  })
}

export async function updateBranchSpare(
  token: string,
  id: string,
  request: UpdateBranchSpareRequest,
): Promise<{ message: string }> {
  return apiClient.patch<{ message: string }>(
    `/branch/spares/${encodeURIComponent(id)}`,
    { quantity: request.quantity },
    { token },
  )
}

export async function deleteBranchSpare(
  token: string,
  id: string,
): Promise<{ message: string }> {
  return apiClient.del<{ message: string }>(
    `/branch/spares/${encodeURIComponent(id)}`,
    { token },
  )
}

export async function transferBranchSpare(
  token: string,
  sourceBranchId: string,
  targetType: 'inventory' | 'branch',
  request: BranchSpareTransferRequest,
): Promise<{ message: string }> {
  return apiClient.post<{ message: string }>(
    `/branch/${encodeURIComponent(sourceBranchId)}/transfers/spares/${targetType}`,
    request,
    { token },
  )
}
