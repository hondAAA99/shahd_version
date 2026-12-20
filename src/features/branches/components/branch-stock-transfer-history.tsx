'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CategoryBadge } from '@/components/ui/list-value-badge'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useRouter } from '@/i18n/navigation'
import { ApiClientError } from '@/lib/api-client'
import { formatDate, formatNumber } from '@/lib/format'
import { listAllInventories } from '@/features/inventory/services/inventory-record-service'
import type { InventoryRecord } from '@/features/inventory/types/inventory'
import { listBranchesFromApi } from '../services/branches-api-service'
import {
  createBranchTransfer,
  deleteBranchTransfer,
  listBranchTransferHistory,
  updateBranchTransfer,
  type BranchTransferApiRecord,
} from '../services/branch-dashboard-api-service'
import { listBranchInventory } from '../services/branch-inventory-service'
import type { Branch } from '../types/branch'
import type {
  BranchInventoryRecord,
  BranchStockTransfer,
  BranchStockTransferTargetType,
} from '../types/branch-inventory'

const lookupPageSize = 100
const pageSizes = [50] as const

function toDateBoundary(date: string, endOfDay: boolean) {
  return new Date(
    `${date}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}`,
  ).toISOString()
}

type TransferEditor = {
  targetType: BranchStockTransferTargetType | ''
  transfer: BranchStockTransfer | null
}

type TransferFormValues = {
  sourceBranchId: string
  targetType: BranchStockTransferTargetType
  targetId: string
  stockId: string
  quantity: number
}

function mapTransferRecord(
  record: BranchTransferApiRecord,
  parties: Array<{ _id: string; name: string }>,
  stocks: BranchInventoryRecord[],
): BranchStockTransfer {
  const getId = (value: string | { _id?: string; name?: string }) =>
    typeof value === 'string' ? value : value._id ?? ''
  const getPartyName = (value: string | { _id?: string; name?: string }) => {
    if (typeof value !== 'string' && value.name) return value.name
    const id = getId(value)
    return parties.find(party => party._id === id)?.name ?? id
  }
  const stockId =
    typeof record.stockId === 'string'
      ? record.stockId
      : record.stockId?._id ?? ''
  const populatedProduct =
    !record.stockId || typeof record.stockId === 'string'
      ? undefined
      : 'productId' in record.stockId &&
          record.stockId.productId &&
          typeof record.stockId.productId === 'object'
        ? record.stockId.productId
        : record.stockId
  const stock = stocks.find(item => item._id === stockId)?.productId ??
    populatedProduct ??
    (typeof record.stockId === 'string'
      ? stocks.find(item => item.productId?._id === stockId)?.productId
      : undefined)
  const stockProductId =
    stocks.find(item => item._id === stockId)?.productId?._id ??
    (typeof record.stockId === 'string' ? stockId : undefined)

  return {
    _id: record._id,
    source: { _id: getId(record.source), name: getPartyName(record.source) },
    target: { _id: getId(record.target), name: getPartyName(record.target) },
    targetType: record.targetType,
    stockId: stock
      ? {
          _id: ('_id' in stock ? stock._id : undefined) ?? stockId,
          productName: stock.productName,
          productNumber: stock.productNumber,
          serialNumber: stock.serialNumber,
        }
      : { _id: stockId },
    quantity: record.quantity,
    createdAt: record.createdAt,
    stockProductId,
  }
}

async function listAllBranchInventory(
  token: string,
  branchId: string,
): Promise<BranchInventoryRecord[]> {
  const firstPage = await listBranchInventory(token, {
    page: 1,
    limit: lookupPageSize,
    branchId,
  })
  const records = [...firstPage.items]

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const result = await listBranchInventory(token, {
      page,
      limit: lookupPageSize,
      branchId,
    })
    records.push(...result.items)
  }

  return records
}

async function listInventoryForBranches(
  token: string,
  branches: Branch[],
): Promise<BranchInventoryRecord[]> {
  const inventories = await Promise.all(
    branches.map(branch => listAllBranchInventory(token, branch._id)),
  )

  return inventories.flat()
}

export function BranchStockTransferHistory({
  token,
  sourceBranchId,
  branches: initialBranches,
  records,
  canCreate,
  canManage,
  onRecordsChange,
  createRequest = 0,
  showCreateButton = true,
}: {
  token: string | null
  sourceBranchId?: string
  branches: Branch[]
  records: BranchStockTransfer[]
  canCreate: boolean
  canManage: boolean
  onRecordsChange: (records: BranchStockTransfer[]) => void
  createRequest?: number
  showCreateButton?: boolean
}) {
  const t = useTranslations('branchInventory.transferHistory')
  const commonT = useTranslations('branchInventory')
  const commonLabelT = useTranslations('common')
  const locale = useLocale() === 'ar' ? 'ar' : 'en'
  const router = useRouter()
  const [branches, setBranches] = useState(initialBranches)
  const [inventories, setInventories] = useState<InventoryRecord[]>([])
  const [stocks, setStocks] = useState<BranchInventoryRecord[]>([])
  const [isLoadingOptions, setIsLoadingOptions] = useState(true)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [optionsError, setOptionsError] = useState('')
  const [editor, setEditor] = useState<TransferEditor | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingTransfer, setDeletingTransfer] =
    useState<BranchStockTransfer | null>(null)
  const [isDeletingTransfer, setIsDeletingTransfer] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [targetTypeFilter, setTargetTypeFilter] = useState<
    BranchStockTransferTargetType | 'all'
  >('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [targetFilter, setTargetFilter] = useState('all')
  const [stockFilter, setStockFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50)
  const historyRequestId = useRef(0)

  const handleLookupError = useCallback(
    (caught: unknown) => {
      const unauthorized =
        caught instanceof ApiClientError && caught.status === 401
      setOptionsError(
        unauthorized ? t('feedback.unauthorized') : t('feedback.optionsError'),
      )
      if (unauthorized) {
        router.replace("/access-denied");}
    },
    [router, t],
  )

  const loadOptions = useCallback(async () => {
    if (!token) {
      setOptionsError(t('feedback.unauthorized'))
      setIsLoadingOptions(false)
      return
    }

    try {
      setIsLoadingOptions(true)
      setOptionsError('')
      setStocks([])
      const [nextBranches, nextInventories] = await Promise.all([
        listBranchesFromApi(token),
        listAllInventories(token),
      ])
      const nextStocks = sourceBranchId
        ? await listAllBranchInventory(token, sourceBranchId)
        : await listInventoryForBranches(token, nextBranches)
      setBranches(nextBranches)
      setInventories(nextInventories)
      setStocks(nextStocks)
    } catch (caught) {
      handleLookupError(caught)
    } finally {
      setIsLoadingOptions(false)
    }
  }, [handleLookupError, sourceBranchId, t, token])

  const loadHistory = useCallback(async () => {
    const requestId = ++historyRequestId.current
    if (!token) {
      onRecordsChange([])
      setHistoryError('')
      setIsLoadingHistory(false)
      return false
    }

    try {
      setIsLoadingHistory(true)
      setHistoryError('')
      const transferRecords = await listBranchTransferHistory(
        token,
        sourceBranchId,
        {
          ...(targetTypeFilter !== 'all' ? { targetType: targetTypeFilter } : {}),
          ...(sourceBranchId && stockFilter !== 'all'
            ? { stockId: stockFilter }
            : {}),
          ...(dateFrom ? { DateFrom: toDateBoundary(dateFrom, false) } : {}),
          ...(dateTo ? { DateTo: toDateBoundary(dateTo, true) } : {}),
        },
      )
      if (requestId !== historyRequestId.current) return
      const partyOptions = [
        ...branches.map(branch => ({ _id: branch._id, name: branch.name })),
        ...inventories.map(inventory => ({
          _id: inventory._id,
          name: inventory.name,
        })),
      ]
      onRecordsChange(
        transferRecords.map(record =>
          mapTransferRecord(record, partyOptions, stocks),
        ),
      )
      return true
    } catch (caught) {
      if (requestId !== historyRequestId.current) return false
      const unauthorized =
        caught instanceof ApiClientError && caught.status === 401
      setHistoryError(
        unauthorized
          ? t('feedback.unauthorized')
          : t('feedback.historyError'),
      )
      if (unauthorized) {
        router.replace("/access-denied");}
      return false
    } finally {
      if (requestId === historyRequestId.current) setIsLoadingHistory(false)
    }
  }, [
    branches,
    dateFrom,
    dateTo,
    inventories,
    onRecordsChange,
    router,
    sourceBranchId,
    stockFilter,
    stocks,
    t,
    targetTypeFilter,
    token,
  ])

  useEffect(
    () => () => {
      historyRequestId.current += 1
    },
    [],
  )

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadOptions()
  }, [loadOptions])

  useEffect(() => {
    if (isLoadingOptions || optionsError) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadHistory()
  }, [isLoadingOptions, loadHistory, optionsError])

  const filteredRecords = useMemo(
    () =>
      records.filter(
        record =>
          (targetTypeFilter === 'all' ||
            record.targetType === targetTypeFilter) &&
          (sourceFilter === 'all' || record.source.name === sourceFilter) &&
          (targetFilter === 'all' || record.target.name === targetFilter) &&
          (stockFilter === 'all' ||
            record.stockProductId === stockFilter ||
            record.stockId._id === stockFilter) &&
          (!dateFrom ||
            (record.createdAt &&
              new Date(record.createdAt) >= new Date(toDateBoundary(dateFrom, false)))) &&
          (!dateTo ||
            (record.createdAt &&
              new Date(record.createdAt) <= new Date(toDateBoundary(dateTo, true)))),
      ),
    [dateFrom, dateTo, records, sourceFilter, stockFilter, targetFilter, targetTypeFilter],
  )
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize))
  const pageRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize)
  const start = filteredRecords.length === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, filteredRecords.length)
  const sourceNames = Array.from(
    new Set([...branches.map(branch => branch.name), ...records.map(item => item.source.name)]),
  ).sort((left, right) => left.localeCompare(right, locale))
  const targetNames = Array.from(
    new Set([
      ...branches.map(branch => branch.name),
      ...inventories.map(inventory => inventory.name),
      ...records.map(item => item.target.name),
    ]),
  ).sort((left, right) => left.localeCompare(right, locale))
  const stockOptions = Array.from(
    new Map(
      [
        ...stocks.flatMap(record =>
          record.productId ? [[record.productId._id, record.productId] as const] : [],
        ),
        ...records.map(record => [
          record.stockProductId ?? record.stockId._id,
          record.stockId,
        ] as const),
      ],
    ).values(),
  )

  function clearFilters() {
    setTargetTypeFilter('all')
    setSourceFilter('all')
    setTargetFilter('all')
    setStockFilter('all')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const openCreate = useCallback(() => {
    if (!canCreate || isLoadingOptions || optionsError || (!sourceBranchId && !canManage) || branches.length === 0) return
    setEditor({ targetType: '', transfer: null })
    setFeedback('')
    setError('')
  }, [branches.length, canCreate, canManage, isLoadingOptions, optionsError, sourceBranchId])

  const lastCreateRequest = useRef(0)
  useEffect(() => {
    if (
      createRequest > 0 &&
      createRequest !== lastCreateRequest.current &&
      canCreate &&
      !isLoadingOptions &&
      !optionsError &&
      (sourceBranchId || canManage) &&
      branches.length > 0
    ) {
      lastCreateRequest.current = createRequest
      openCreate()
    }
  }, [branches.length, canCreate, canManage, createRequest, isLoadingOptions, openCreate, optionsError, sourceBranchId])

  function openEdit(transfer: BranchStockTransfer) {
    if (!canManage) return
    setEditor({ targetType: transfer.targetType, transfer })
    setFeedback('')
    setError('')
  }

  async function saveTransfer(values: TransferFormValues) {
    if (!editor) return
    const sourceBranch = branches.find(
      branch => branch._id === values.sourceBranchId,
    )
    const targetExists =
      values.targetType === 'branch'
        ? branches.some(
            branch =>
              branch._id === values.targetId &&
              branch._id !== values.sourceBranchId,
          )
        : inventories.some(
            inventory => inventory._id === values.targetId,
          )
    if (!sourceBranch || !targetExists || !token) {
      setError(t('feedback.invalidOptions'))
      return
    }

    try {
      if (editor.transfer) {
        await updateBranchTransfer(token, editor.transfer._id, {
          sourceBranchId: values.sourceBranchId,
          targetType: values.targetType,
          targetId: values.targetId,
          stockId: values.stockId,
          quantity: values.quantity,
        })
      } else {
        await createBranchTransfer(token, values.sourceBranchId, values.targetType, {
          target: values.targetId,
          stockId: values.stockId,
          quantity: values.quantity,
        })
      }
    } catch (caught) {
      const unauthorized =
        caught instanceof ApiClientError && caught.status === 401
      setError(
        unauthorized
          ? t('feedback.unauthorized')
          : t(editor.transfer ? 'feedback.updateError' : 'feedback.createError'),
      )
      if (unauthorized) router.replace('/access-denied')
      return
    }

    const historyLoaded = await loadHistory()
    setFeedback(
      historyLoaded
        ? t(editor.transfer ? 'feedback.updated' : 'feedback.created')
        : '',
    )
    setError('')
    setEditor(null)
  }

  async function removeTransfer() {
    if (!token || !deletingTransfer || !canManage) return
    try {
      setIsDeletingTransfer(true)
      setError('')
      await deleteBranchTransfer(token, deletingTransfer._id)
      const historyLoaded = await loadHistory()
      setFeedback(historyLoaded ? t('feedback.deleted') : '')
      setDeletingTransfer(null)
    } catch (caught) {
      const unauthorized =
        caught instanceof ApiClientError && caught.status === 401
      setError(
        unauthorized ? t('feedback.unauthorized') : t('feedback.deleteError'),
      )
      if (unauthorized) router.replace('/access-denied')
    } finally {
      setIsDeletingTransfer(false)
    }
  }

  return (
    <section className='space-y-5' aria-labelledby='branch-transfers-heading'>
      <header className='flex flex-col justify-between gap-4 sm:flex-row sm:items-end'>
        <div>
          <h2 id='branch-transfers-heading' className='text-xl font-semibold'>
            {t('title')}
          </h2>
          <p className='type-secondary mt-2'>{t('description')}</p>
        </div>
        {showCreateButton && canCreate && (
          <Button
            type='button'
            disabled={
              isLoadingOptions ||
              Boolean(optionsError) ||
              (!sourceBranchId && !canManage) ||
              branches.length === 0
            }
            onClick={openCreate}
          >
            <Plus aria-hidden='true' />
            {t('actions.create')}
          </Button>
        )}
      </header>

      {feedback && (
        <p role='status' className='text-sm text-success'>
          {feedback}
        </p>
      )}
      {error && (
        <p role='alert' className='text-sm text-destructive'>
          {error}
        </p>
      )}
      {historyError && (
        <div className='flex flex-wrap items-center gap-3'>
          <p role='alert' className='text-sm text-destructive'>
            {historyError}
          </p>
          <Button
            type='button'
            variant='outline'
            onClick={() => void loadHistory()}
          >
            {commonT('actions.retry')}
          </Button>
        </div>
      )}
      {isLoadingOptions && (
        <p role='status' className='text-sm text-muted-foreground'>
          {t('feedback.loadingOptions')}
        </p>
      )}
      {isLoadingHistory && !isLoadingOptions && (
        <p role='status' className='text-sm text-muted-foreground'>
          {t('feedback.loadingHistory')}
        </p>
      )}
      {optionsError && (
        <div className='flex flex-wrap items-center gap-3'>
          <p role='alert' className='text-sm text-destructive'>
            {optionsError}
          </p>
          <Button
            type='button'
            variant='outline'
            onClick={() => void loadOptions()}
          >
            {commonT('actions.retry')}
          </Button>
        </div>
      )}
      <Card className='gap-0 overflow-hidden p-0'>
        <div className='flex flex-col gap-3 border-b border-border p-4 sm:p-5'>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
            <FilterSelect
              label={t('filter.targetType')}
              value={targetTypeFilter}
              onChange={value => {
                setTargetTypeFilter(value as BranchStockTransferTargetType | 'all')
                setPage(1)
              }}
            >
              <option value='all'>{t('filter.allTargetTypes')}</option>
              <option value='branch'>{t('targetType.branch')}</option>
              <option value='inventory'>{t('targetType.inventory')}</option>
            </FilterSelect>
            <FilterSelect
              label={t('filter.source')}
              value={sourceFilter}
              onChange={value => {
                setSourceFilter(value)
                setPage(1)
              }}
            >
              <option value='all'>{t('filter.allSources')}</option>
              {sourceNames.map(name => <option key={name} value={name}>{name}</option>)}
            </FilterSelect>
            <FilterSelect
              label={t('filter.target')}
              value={targetFilter}
              onChange={value => {
                setTargetFilter(value)
                setPage(1)
              }}
            >
              <option value='all'>{t('filter.allTargets')}</option>
              {targetNames.map(name => <option key={name} value={name}>{name}</option>)}
            </FilterSelect>
            <FilterSelect
              label={t('filter.stock')}
              value={stockFilter}
              onChange={value => {
                setStockFilter(value)
                setPage(1)
              }}
            >
              <option value='all'>{t('filter.allStocks')}</option>
              {stockOptions.map(stock => (
                <option key={stock._id} value={stock._id}>
                  {stock.productName}
                </option>
              ))}
            </FilterSelect>
            <label className='flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3'>
              <span className='shrink-0 text-sm text-muted-foreground'>{t('filter.dateFrom')}</span>
              <Input
                type='date'
                value={dateFrom}
                max={dateTo || undefined}
                onChange={event => {
                  setDateFrom(event.currentTarget.value)
                  setPage(1)
                }}
              />
            </label>
            <label className='flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3'>
              <span className='shrink-0 text-sm text-muted-foreground'>{t('filter.dateTo')}</span>
              <Input
                type='date'
                value={dateTo}
                min={dateFrom || undefined}
                onChange={event => {
                  setDateTo(event.currentTarget.value)
                  setPage(1)
                }}
              />
            </label>
          </div>
          {(targetTypeFilter !== 'all' ||
            sourceFilter !== 'all' ||
            targetFilter !== 'all' ||
            stockFilter !== 'all' ||
            dateFrom !== '' ||
            dateTo !== '') && (
            <Button
              type='button'
              variant='ghost'
              className='self-start'
              onClick={clearFilters}
            >
              {t('actions.clearFilters')}
            </Button>
          )}
          <p className='text-sm text-muted-foreground' aria-live='polite'>
            {t('resultsCount', { count: filteredRecords.length })}
          </p>
        </div>
        {pageRecords.length > 0 ? (
          <>
            <CardContent className='hidden overflow-x-auto p-0 md:block'>
              <table className='w-full min-w-[1040px] text-start text-sm'>
                <thead className='bg-muted/40'>
                  <tr className='border-b border-border'>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{t('table.source')}</th>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{t('table.target')}</th>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{t('table.targetType')}</th>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{t('table.product')}</th>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{commonLabelT('productNumber')}</th>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{t('table.serialNumber')}</th>
                    <th scope='col' data-column-align='center' className='px-5 py-3.5 font-medium'>{t('table.quantity')}</th>
                    <th scope='col' className='px-5 py-3.5 text-start font-medium'>{t('table.timestamp')}</th>
                    <th scope='col' data-column-align='actions' className='px-5 py-3.5 font-medium'>{commonT('table.actions')}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  {pageRecords.map(record => (
                    <tr key={record._id} className='hover:bg-muted/30'>
                      <td className='px-5 py-4'>{record.source.name}</td>
                      <td className='px-5 py-4'>{record.target.name}</td>
                      <td className='px-5 py-4'>
                        <CategoryBadge>
                          {t(`targetType.${record.targetType}`)}
                        </CategoryBadge>
                      </td>
                      <td className='px-5 py-4 font-medium'>{record.stockId.productName ?? '—'}</td>
                      <td dir='ltr' className='px-5 py-4 font-mono'>{record.stockId.productNumber ?? '—'}</td>
                      <td className='px-5 py-4 text-muted-foreground'>{record.stockId.serialNumber ?? '—'}</td>
                      <td dir='ltr' data-column-align='center' className='px-5 py-4 tabular-nums'>
                        {formatNumber(record.quantity, locale)}
                      </td>
                      <td dir='ltr' className='px-5 py-4'>
                        {record.createdAt
                          ? formatDate(new Date(record.createdAt), locale, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : '—'}
                      </td>
                      <td data-column-align='actions' className='px-4 py-3'>
                        <TransferActions
                          record={record}
                          canManage={canManage}
                          onEdit={openEdit}
                          onDelete={setDeletingTransfer}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
            <div className='grid gap-3 p-4 md:hidden'>
              {pageRecords.map(record => (
                <article key={record._id} className='rounded-lg border border-border p-4'>
                  <div className='flex items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <h3 className='break-words font-semibold'>{record.stockId.productName ?? '—'}</h3>
                      <p className='mt-1 text-sm text-muted-foreground'>
                        <CategoryBadge>
                          {t(`targetType.${record.targetType}`)}
                        </CategoryBadge>
                      </p>
                    </div>
                    <TransferActions
                      record={record}
                      canManage={canManage}
                      onEdit={openEdit}
                      onDelete={setDeletingTransfer}
                    />
                  </div>
                  <dl className='mt-3 grid gap-2 text-sm'>
                    <MobileDetail label={t('table.source')} value={record.source.name} />
                    <MobileDetail label={t('table.target')} value={record.target.name} />
                    <MobileDetail label={t('table.product')} value={record.stockId.productName ?? '—'} />
                    <MobileDetail label={commonLabelT('productNumber')} value={record.stockId.productNumber?.toString() ?? '—'} />
                    <MobileDetail label={t('table.serialNumber')} value={record.stockId.serialNumber ?? '—'} />
                    <MobileDetail label={t('table.quantity')} value={formatNumber(record.quantity, locale)} />
                    <MobileDetail
                      label={t('table.timestamp')}
                      value={record.createdAt
                        ? formatDate(new Date(record.createdAt), locale, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : '—'}
                    />
                  </dl>
                </article>
              ))}
            </div>
            <footer className='flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between'>
              <div className='flex flex-wrap items-center gap-3 text-sm text-muted-foreground'>
                <span>{t('pagination.showing', { start, end, total: filteredRecords.length })}</span>
                <label className='flex items-center gap-2'>
                  <span>{t('pagination.pageSize')}</span>
                  <select
                    value={pageSize}
                    onChange={event => {
                      const nextSize = pageSizes.find(size => size === Number(event.currentTarget.value))
                      if (nextSize) {
                        setPageSize(nextSize)
                        setPage(1)
                      }
                    }}
                    className='h-8 rounded-md border border-input bg-background px-2'
                  >
                    {pageSizes.map(size => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
              </div>
              <div className='flex items-center justify-between gap-3 sm:justify-end'>
                <Button type='button' variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(current => current - 1)}>
                  {t('pagination.previous')}
                </Button>
                <span className='min-w-24 text-center text-sm text-muted-foreground'>
                  {t('pagination.page', { page, total: totalPages })}
                </span>
                <Button type='button' variant='outline' size='sm' disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>
                  {t('pagination.next')}
                </Button>
              </div>
            </footer>
          </>
        ) : (
          <div className='flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center'>
            <h3 className='text-base font-semibold'>{t('empty.title')}</h3>
            <p className='mt-1 max-w-md text-sm text-muted-foreground'>
              {records.length > 0 ? t('empty.filteredDescription') : t('empty.description')}
            </p>
          </div>
        )}
      </Card>

      <BranchStockTransferFormSheet
        key={`${editor?.targetType ?? 'closed'}:${editor?.transfer?._id ?? 'new'}`}
        editor={editor}
        branches={branches}
        inventories={inventories}
        token={token}
        fixedSourceBranchId={sourceBranchId}
        canSelectSource={canManage}
        locale={locale}
        isSubmitting={isSubmitting}
        onOpenChange={open => {
          if (!open) setEditor(null)
        }}
        onSubmit={async values => {
          setIsSubmitting(true)
          try {
            await saveTransfer(values)
          } catch (caught) {
            handleLookupError(caught)
            setError(t('feedback.createError'))
          } finally {
            setIsSubmitting(false)
          }
        }}
      />
      <Sheet
        open={deletingTransfer !== null}
        onOpenChange={open => {
          if (!open && !isDeletingTransfer) setDeletingTransfer(null)
        }}
      >
        <SheetContent
          side={locale === 'ar' ? 'left' : 'right'}
          showCloseButton={false}
          className='w-full gap-0 p-0 sm:max-w-md'
        >
          <SheetHeader className='border-b border-border p-6'>
            <SheetTitle>{t('delete.title')}</SheetTitle>
            <SheetDescription>
              {t('delete.description', {
                stock: deletingTransfer?.stockId.productName ?? '',
                target: deletingTransfer?.target.name ?? '',
              })}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className='flex-row justify-end p-6'>
            <Button
              type='button'
              variant='outline'
              disabled={isDeletingTransfer}
              onClick={() => setDeletingTransfer(null)}
            >
              {commonT('actions.cancel')}
            </Button>
            <Button
              type='button'
              variant='destructive'
              disabled={isDeletingTransfer}
              onClick={() => void removeTransfer()}
            >
              {isDeletingTransfer ? t('actions.deleting') : commonT('actions.delete')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </section>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className='flex min-h-10 items-center gap-2 rounded-lg border border-input bg-background px-3'>
      <span className='shrink-0 text-sm text-muted-foreground'>{label}</span>
      <select
        value={value}
        onChange={event => onChange(event.currentTarget.value)}
        aria-label={label}
        className='min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none'
      >
        {children}
      </select>
    </label>
  )
}

function TransferActions({
  record,
  canManage,
  onEdit,
  onDelete,
}: {
  record: BranchStockTransfer
  canManage: boolean
  onEdit: (record: BranchStockTransfer) => void
  onDelete: (record: BranchStockTransfer) => void
}) {
  const t = useTranslations('branchInventory.transferHistory')
  if (!canManage) return null

  return (
    <div className='flex shrink-0 justify-end gap-1'>
      <Button
        type='button'
        variant='ghost'
        size='icon'
        aria-label={t('actions.editNamed', { name: record.stockId.productName ?? '' })}
        onClick={() => onEdit(record)}
      >
        <Pencil aria-hidden='true' />
      </Button>
      <Button
        type='button'
        variant='ghost'
        size='icon'
        aria-label={t('actions.deleteNamed', { name: record.stockId.productName ?? '' })}
        className='text-destructive hover:bg-destructive/10 hover:text-destructive'
        onClick={() => onDelete(record)}
      >
        <Trash2 aria-hidden='true' />
      </Button>
    </div>
  )
}

function MobileDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd dir='auto' className='break-words text-end tabular-nums'>{value}</dd>
    </div>
  )
}

function BranchStockTransferFormSheet({
  editor,
  branches,
  inventories,
  token,
  fixedSourceBranchId,
  canSelectSource,
  locale,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: {
  editor: TransferEditor | null
  branches: Branch[]
  inventories: InventoryRecord[]
  token: string | null
  fixedSourceBranchId?: string
  canSelectSource: boolean
  locale: 'en' | 'ar'
  isSubmitting: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: TransferFormValues) => Promise<void>
}) {
  const t = useTranslations('branchInventory.transferHistory')
  const commonT = useTranslations('branchInventory')
  const [targetType, setTargetType] = useState<
    BranchStockTransferTargetType | ''
  >('')
  const [sourceBranchId, setSourceBranchId] = useState(
    fixedSourceBranchId ?? '',
  )
  const [stocks, setStocks] = useState<BranchInventoryRecord[]>([])
  const [isLoadingStocks, setIsLoadingStocks] = useState(false)
  const [stockLoadError, setStockLoadError] = useState('')
  const [stockLoadRetry, setStockLoadRetry] = useState(0)
  const [targetId, setTargetId] = useState('')
  const [stockId, setStockId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [validationError, setValidationError] = useState('')
  const targetOptions =
    targetType === 'branch'
      ? branches.filter(branch => branch._id !== sourceBranchId)
      : targetType === 'inventory'
        ? inventories
        : []
  const selectedStock = stocks.find(stock => stock.productId?._id === stockId)
  const availableQuantity =
    (selectedStock?.branchQuantity ?? 0) +
    (editor?.transfer &&
    editor.transfer.source._id === sourceBranchId &&
    editor.transfer.stockId._id === selectedStock?.productId?._id
      ? editor.transfer.quantity
      : 0)
  const sourceName =
    branches.find(branch => branch._id === sourceBranchId)?.name ??
    commonT('details.notAvailable')

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSourceBranchId(editor?.transfer?.source._id ?? fixedSourceBranchId ?? '')
    setTargetType(editor?.targetType ?? '')
    setTargetId(editor?.transfer?.target._id ?? '')
    setStockId(editor?.transfer?.stockId._id ?? '')
    setQuantity(editor?.transfer ? String(editor.transfer.quantity) : '')
    setValidationError('')
  }, [branches, editor, fixedSourceBranchId, inventories])

  useEffect(() => {
    let active = true
    if (!editor || !sourceBranchId || !token) {
      void Promise.resolve().then(() => {
        if (!active) return
        setStocks([])
        setStockLoadError('')
        setIsLoadingStocks(false)
      })
      return () => {
        active = false
      }
    }

    void Promise.resolve().then(async () => {
      setIsLoadingStocks(true)
      setStockLoadError('')
      try {
        const nextStocks = await listAllBranchInventory(token, sourceBranchId)
        if (active) setStocks(nextStocks)
      } catch {
        if (active) setStockLoadError(t('feedback.stockLoadError'))
      } finally {
        if (active) setIsLoadingStocks(false)
      }
    })

    return () => {
      active = false
    }
  }, [editor, sourceBranchId, stockLoadRetry, t, token])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsedQuantity = Number(quantity)
    if (!sourceBranchId) {
      setValidationError(t('form.validation.sourceBranchRequired'))
      return
    }
    if (!targetType) {
      setValidationError(t('form.validation.targetTypeRequired'))
      return
    }
    const targetExists = targetOptions.some(option => option._id === targetId)
    const stockExists = stocks.some(stock => stock.productId?._id === stockId)

    if (!targetExists) {
      setValidationError(t('form.validation.targetRequired'))
      return
    }
    if (!stockExists) {
      setValidationError(t('form.validation.stockRequired'))
      return
    }
    if (!quantity.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setValidationError(t('form.validation.quantityInvalid'))
      return
    }
    if (parsedQuantity > availableQuantity) {
      setValidationError(t('form.validation.quantityExceedsAvailable', {
        quantity: formatNumber(availableQuantity, locale),
      }))
      return
    }

    setValidationError('')
    await onSubmit({
      sourceBranchId,
      targetType,
      targetId,
      stockId: selectedStock?._id ?? '',
      quantity: parsedQuantity,
    })
  }

  return (
    <Sheet
      open={editor !== null}
      onOpenChange={open => {
        if (!open) onOpenChange(false)
      }}
    >
      <SheetContent
        side={locale === 'ar' ? 'left' : 'right'}
        showCloseButton={false}
        className='w-full gap-0 overflow-y-auto p-0 sm:max-w-lg'
      >
        {editor && (
          <form noValidate onSubmit={event => void handleSubmit(event)} className='flex min-h-full flex-col'>
            <SheetHeader className='border-b border-border p-6'>
              <SheetTitle>
                {editor.transfer
                  ? t('form.editTitle')
                  : t('form.createTitle')}
              </SheetTitle>
              <SheetDescription>
                {editor.transfer
                  ? t('form.editDescription')
                  : t('form.createDescription')}
              </SheetDescription>
            </SheetHeader>
            <div className='space-y-5 p-6'>
              {canSelectSource && (
                <div className='space-y-2'>
                  <label htmlFor='branch-transfer-source' className='text-sm font-medium'>
                    {t('form.sourceBranch')}
                  </label>
                  <select
                    id='branch-transfer-source'
                    value={sourceBranchId}
                    disabled={isSubmitting}
                    onChange={event => {
                      const nextSourceBranchId = event.currentTarget.value
                      setSourceBranchId(nextSourceBranchId)
                      setStocks([])
                      setIsLoadingStocks(Boolean(nextSourceBranchId))
                      setStockLoadError('')
                      setTargetId('')
                      setStockId('')
                      setValidationError('')
                    }}
                    aria-required='true'
                    className='min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20'
                  >
                    <option value=''>{t('form.selectSourceBranch')}</option>
                    {branches.map(branch => (
                      <option key={branch._id} value={branch._id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <fieldset className='space-y-3' aria-required='true'>
                  <legend className='text-sm font-medium'>
                    {t('form.targetType')}
                  </legend>
                  <div className='grid gap-3 sm:grid-cols-2'>
                    {(['inventory', 'branch'] as const).map(type => (
                      <label
                        key={type}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors ${
                          targetType === type
                            ? 'border-primary bg-primary/5'
                            : 'border-input'
                        }`}
                      >
                        <input
                          type='radio'
                          name='branch-stock-transfer-target-type'
                          value={type}
                          checked={targetType === type}
                          onChange={() => {
                            setTargetType(type)
                            setTargetId('')
                            setValidationError('')
                          }}
                          disabled={isSubmitting}
                          required
                          className='size-4 accent-primary'
                        />
                        {t(`form.targetTypes.${type}`)}
                      </label>
                    ))}
                  </div>
              </fieldset>
              {targetType && (
                <div className='space-y-2'>
                  <label htmlFor='branch-transfer-target' className='text-sm font-medium'>
                    {t('form.userTarget')}
                  </label>
                  <select
                    id='branch-transfer-target'
                    value={targetId}
                    disabled={isSubmitting || targetOptions.length === 0}
                    onChange={event => {
                      setTargetId(event.currentTarget.value)
                      setValidationError('')
                    }}
                    aria-invalid={Boolean(validationError && !targetId)}
                    aria-required='true'
                    className='min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive'
                  >
                    <option value='' disabled>
                      {t(`form.selectTarget.${targetType}`)}
                    </option>
                    {targetOptions.map(target => (
                      <option key={target._id} value={target._id}>
                        {target.name}
                      </option>
                    ))}
                  </select>
                  {targetOptions.length === 0 && (
                    <p className='text-sm text-muted-foreground'>
                      {t(`form.noTargetsAvailable.${targetType}`)}
                    </p>
                  )}
                </div>
              )}
              <div className='space-y-2'>
                <label htmlFor='branch-transfer-stock' className='text-sm font-medium'>
                  {t('form.stock')}
                </label>
                <select
                  id='branch-transfer-stock'
                  value={stockId}
                  disabled={
                    isSubmitting ||
                    isLoadingStocks ||
                    !sourceBranchId ||
                    stocks.length === 0
                  }
                  onChange={event => {
                    setStockId(event.currentTarget.value)
                    setValidationError('')
                  }}
                  aria-invalid={Boolean(validationError && !stockId)}
                  aria-required='true'
                  className='min-h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive'
                >
                  <option value='' disabled>{t('form.selectStock')}</option>
                  {stocks.flatMap(stock =>
                    stock.productId
                      ? [(
                          <option key={stock.productId._id} value={stock.productId._id}>
                            {stock.productId.productName} · {stock.productId.productNumber ?? '—'} · {stock.productId.serialNumber}
                          </option>
                        )]
                      : [],
                  )}
                </select>
              </div>
              {isLoadingStocks && (
                <p role='status' className='text-sm text-muted-foreground'>
                  {t('feedback.loadingSourceStock')}
                </p>
              )}
              {stockLoadError && (
                <div className='flex flex-wrap items-center gap-3'>
                  <p role='alert' className='text-sm text-destructive'>
                    {stockLoadError}
                  </p>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() => setStockLoadRetry(current => current + 1)}
                  >
                    {commonT('actions.retry')}
                  </Button>
                </div>
              )}
              <section aria-live='polite' className='rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm'>
                {selectedStock ? (
                  <p>
                    {t('form.availableQuantity', {
                      quantity: formatNumber(availableQuantity, locale),
                    })}
                  </p>
                ) : (
                  <p className='text-muted-foreground'>{t('form.selectStockForQuantity')}</p>
                )}
              </section>
              <div className='space-y-2'>
                <label htmlFor='branch-transfer-quantity' className='text-sm font-medium'>
                  {t('form.quantity')}
                </label>
                <Input
                  id='branch-transfer-quantity'
                  type='number'
                  min={1}
                  max={availableQuantity}
                  step={1}
                  inputMode='numeric'
                  value={quantity}
                  disabled={isSubmitting}
                  onChange={event => {
                    setQuantity(event.currentTarget.value)
                    setValidationError('')
                  }}
                  aria-invalid={Boolean(validationError)}
                  aria-required='true'
                  placeholder={t('form.quantityPlaceholder')}
                />
              </div>
              {validationError && (
                <p role='alert' className='text-sm text-destructive'>
                  {validationError}
                </p>
              )}
              <dl className='rounded-lg border border-border bg-muted/30 p-4 text-sm'>
                <MobileDetail label={t('table.source')} value={sourceName || commonT('details.notAvailable')} />
                {targetType && (
                  <MobileDetail
                    label={t('table.targetType')}
                    value={t(`targetType.${targetType}`)}
                  />
                )}
              </dl>
            </div>
            <SheetFooter className='mt-auto border-t border-border p-6'>
              <Button type='button' variant='outline' disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                {commonT('actions.cancel')}
              </Button>
              <Button
                type='submit'
                disabled={isSubmitting || isLoadingStocks || Boolean(stockLoadError)}
              >
                {editor.transfer ? commonT('actions.save') : t('actions.create')}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  )
}
