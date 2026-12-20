'use client'

import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { StatusBadge } from '@/components/ui/list-value-badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useAuth } from '@/features/auth/providers/auth-provider'
import { useRouter } from '@/i18n/navigation'
import { ApiClientError } from '@/lib/api-client'
import { formatNumber } from '@/lib/format'
import { listBranchesFromApi } from '../services/branches-api-service'
import {
  deleteBranchInventoryItem,
  listBranchInventory,
  searchBranchInventoryBySerialNumber,
  updateBranchInventoryItem,
} from '../services/branch-inventory-service'
import type { Branch } from '../types/branch'
import {
  branchStockStatusValues,
  type BranchStockTransfer,
  type BranchInventoryPage,
  type BranchInventoryRecord,
  type BranchStockStatus,
} from '../types/branch-inventory'
import { BranchStockTransferHistory } from './branch-stock-transfer-history'
const pageSizes = [50] as const

function getBranchId(record: BranchInventoryRecord): string | undefined {
  return typeof record.branchId === 'string'
    ? record.branchId
    : record.branchId?._id
}

function getBranchName(
  record: BranchInventoryRecord,
  fallback: string,
): string {
  return typeof record.branchId === 'string'
    ? record.branchId
    : record.branchId?.name ?? fallback
}

export function BranchInventoryManagement({
  initialSection = 'inventory',
  hideSectionNavigation = false,
}: {
  initialSection?: 'inventory' | 'transferHistory'
  hideSectionNavigation?: boolean
} = {}) {
  const t = useTranslations('branchInventory')
  const commonT = useTranslations('common')
  const branchT = useTranslations('branchManagement')
  const locale = useLocale() === 'ar' ? 'ar' : 'en'
  const router = useRouter()
  const { token, user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const canManage = Boolean(isAdmin)
  const [branches, setBranches] = useState<Branch[]>([])
  const [selectedBranchId, setSelectedBranchId] = useState('')
  const [section, setSection] = useState<'inventory' | 'transferHistory'>(initialSection)
  const [transferCreateRequest, setTransferCreateRequest] = useState(0)
  const [transferHistory, setTransferHistory] = useState<BranchStockTransfer[]>(
    [],
  )
  const [status, setStatus] = useState<BranchStockStatus | 'all'>('all')
  const [query, setQuery] = useState('')
  const [searchResult, setSearchResult] =
    useState<BranchInventoryRecord | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [inventory, setInventory] = useState<BranchInventoryPage>({
    items: [],
    page: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 0,
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50)
  const [viewingRecord, setViewingRecord] =
    useState<BranchInventoryRecord | null>(null)
  const [editingRecord, setEditingRecord] =
    useState<BranchInventoryRecord | null>(null)
  const [deletingRecord, setDeletingRecord] =
    useState<BranchInventoryRecord | null>(null)
  const [quantity, setQuantity] = useState('')
  const [formError, setFormError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [branchesError, setBranchesError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isBranchesLoading, setIsBranchesLoading] = useState(Boolean(isAdmin))
  const [branchesLoadFailed, setBranchesLoadFailed] = useState(false)

  const handleApiError = useCallback(
    (caught: unknown, fallback: string) => {
      setError(
        caught instanceof ApiClientError && caught.status === 401
          ? t('feedback.unauthorized')
          : fallback,
      )
      if (caught instanceof ApiClientError && caught.status === 401) {
        router.replace("/access-denied");}
    },
    [router, t],
  )

  const loadBranchOptions = useCallback(async () => {
    if (!token || !isAdmin) {
      setBranches([])
      setIsBranchesLoading(false)
      return
    }

    try {
      setIsBranchesLoading(true)
      setBranchesLoadFailed(false)
      setBranchesError('')
      const nextBranches = await listBranchesFromApi(token)
      setBranches(nextBranches)
      setSelectedBranchId(current =>
        nextBranches.some(branch => branch._id === current) ? current : '',
      )
    } catch (caught) {
      setBranchesLoadFailed(true)
      setBranches([])
      setSelectedBranchId('')
      setBranchesError(
        caught instanceof ApiClientError && caught.status === 401
          ? t('feedback.unauthorized')
          : t('feedback.branchesError'),
      )
      handleApiError(caught, t('feedback.branchesError'))
    } finally {
      setIsBranchesLoading(false)
    }
  }, [handleApiError, isAdmin, t, token])

  const loadInventory = useCallback(
    async (
      nextPage = page,
      nextPageSize = pageSize,
      nextBranchId = selectedBranchId,
      nextStatus = status,
    ) => {
      if (!token) {
        setInventory({
          items: [],
          page: 1,
          pageSize: nextPageSize,
          totalItems: 0,
          totalPages: 0,
        })
        setIsLoading(false)
        return
      }

      const requestedBranchId = isAdmin
        ? nextBranchId
          ? branches.find(branch => branch._id === nextBranchId)?._id
          : undefined
        : user?.branchId
      if ((!requestedBranchId && !isAdmin) || requestedBranchId === 'admin') {
        setInventory({
          items: [],
          page: 1,
          pageSize: nextPageSize,
          totalItems: 0,
          totalPages: 0,
        })
        setError('')
        setIsLoading(false)
        return
      }

      try {
        setIsLoading(true)
        setError('')
        const result = await listBranchInventory(token, {
          page: nextPage,
          limit: nextPageSize,
          ...(requestedBranchId ? { branchId: requestedBranchId } : {}),
          ...(nextStatus !== 'all' ? { status: nextStatus } : {}),
        })
        setInventory(result)
        const lastPage = Math.max(1, result.totalPages)
        if (nextPage > lastPage) setPage(lastPage)
      } catch (caught) {
        handleApiError(caught, t('feedback.loadError'))
      } finally {
        setIsLoading(false)
      }
    },
    [
      branches,
      handleApiError,
      isAdmin,
      page,
      pageSize,
      selectedBranchId,
      status,
      t,
      token,
      user?.branchId,
    ],
  )

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadBranchOptions()
  }, [loadBranchOptions])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInventory(page, pageSize, selectedBranchId, status)
  }, [loadInventory, page, pageSize, selectedBranchId, status])

  useEffect(() => {
    const serialNumber = query.trim()
    if (!serialNumber || !token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchResult(null)
      setIsSearching(false)
      return
    }

    let active = true
    setSearchResult(null)
    const timeout = window.setTimeout(() => {
      setIsSearching(true)
      const branchId = isAdmin
        ? selectedBranchId || undefined
        : user?.branchId
      void searchBranchInventoryBySerialNumber(token, serialNumber, branchId)
        .then(result => {
          if (!active) return
          if (!result) {
            setSearchResult(null)
            return
          }
          setSearchResult(result)
        })
        .catch(caught => {
          if (active) {
            handleApiError(caught, t('feedback.searchError'))
          }
        })
        .finally(() => {
          if (active) setIsSearching(false)
        })
    }, 300)

    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [handleApiError, isAdmin, query, selectedBranchId, t, token, user?.branchId])

  function handleView(record: BranchInventoryRecord) {
    setError('')
    setViewingRecord(record)
  }

  function openEdit(record: BranchInventoryRecord) {
    if (!canManage) return
    setEditingRecord(record)
    setQuantity(String(record.branchQuantity))
    setFormError('')
  }

  async function saveQuantity() {
    if (!editingRecord || !token || !canManage) return
    const branchId = getBranchId(editingRecord) ?? selectedBranchId
    if (!branchId) {
      setFormError(t('feedback.recordBranchUnavailable'))
      return
    }
    const parsedQuantity = Number(quantity)
    if (
      !quantity.trim() ||
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 0
    ) {
      setFormError(t('form.validation.quantity'))
      return
    }

    try {
      await updateBranchInventoryItem(
        token,
        editingRecord._id,
        branchId,
        parsedQuantity,
      )
      setFeedback(t('feedback.updated'))
      setEditingRecord(null)
      setFormError('')
      await loadInventory(page, pageSize, selectedBranchId)
      if (viewingRecord?._id === editingRecord._id) {
        setViewingRecord({ ...editingRecord, branchQuantity: parsedQuantity })
      }
    } catch (caught) {
      handleApiError(caught, t('feedback.updateError'))
    }
  }

  async function confirmDelete() {
    if (!deletingRecord || !token || !canManage) return
    const branchId = getBranchId(deletingRecord) ?? selectedBranchId
    if (!branchId) {
      setError(t('feedback.recordBranchUnavailable'))
      return
    }
    try {
      await deleteBranchInventoryItem(token, deletingRecord._id, branchId)
      setFeedback(t('feedback.deleted'))
      setDeletingRecord(null)
      setViewingRecord(null)
      await loadInventory(page, pageSize, selectedBranchId)
    } catch (caught) {
      handleApiError(caught, t('feedback.deleteError'))
    }
  }

  const visibleInventory = query.trim()
    ? searchResult
      ? [searchResult]
      : []
    : inventory.items
  const filteredInventory = visibleInventory.filter(
    record => status === 'all' || record.status === status,
  )

  const start =
    inventory.totalItems === 0
      ? 0
      : (inventory.page - 1) * inventory.pageSize + 1
  const end = Math.min(
    inventory.page * inventory.pageSize,
    inventory.totalItems,
  )
  const sourceBranchId = isAdmin ? undefined : user?.branchId

  if (section === 'transferHistory') {
    return (
      <div
        id='branch-inventory-panel-transferHistory'
        className='mx-auto w-full max-w-6xl space-y-6'
      >
        <header>
          <h1 className='type-page-title'>{t('title')}</h1>
          <p className='type-secondary mt-2'>{t('description')}</p>
        </header>
        {!hideSectionNavigation && <BranchInventorySections section={section} onChange={setSection} />}
        <BranchStockTransferHistory
          token={token}
          sourceBranchId={sourceBranchId}
          branches={branches}
          records={transferHistory}
          canCreate={user?.role === 'admin' || user?.role === 'inventory-man'}
          canManage={canManage}
          onRecordsChange={setTransferHistory}
          createRequest={transferCreateRequest}
          showCreateButton={false}
        />
      </div>
    )
  }

  return (
    <div
      id='branch-inventory-panel-inventory'
      className='mx-auto w-full max-w-6xl space-y-6'
    >
      <header>
        <h1 className='type-page-title'>{t('title')}</h1>
        <p className='type-secondary mt-2'>{t('description')}</p>
        {(user?.role === 'admin' || user?.role === 'inventory-man') && (
          <Button type='button' variant='outline' className='mt-4' onClick={() => { setSection('transferHistory'); setTransferCreateRequest(value => value + 1) }}>
            <Plus aria-hidden='true' />
            {t('transferHistory.actions.create')}
          </Button>
        )}
      </header>

      {!hideSectionNavigation && <BranchInventorySections section={section} onChange={setSection} />}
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
      {branchesError && (
        <p role='alert' className='text-sm text-destructive'>
          {branchesError}
        </p>
      )}
      {error && inventory.items.length > 0 && !isLoading && (
        <Button
          type='button'
          variant='outline'
          onClick={() => void loadInventory(page, pageSize, selectedBranchId)}
        >
          {t('actions.retry')}
        </Button>
      )}

      {isLoading ? (
        <p role='status' className='text-sm text-muted-foreground'>
          {t('feedback.loading')}
        </p>
      ) : error && inventory.items.length === 0 ? (
        <Button
          type='button'
          variant='outline'
          onClick={() => void loadInventory(page, pageSize, selectedBranchId)}
        >
          {t('actions.retry')}
        </Button>
      ) : (
        <Card className='gap-0 overflow-hidden p-0'>
          <div className='flex flex-col gap-3 border-b border-border p-4 sm:p-5'>
            <div className='flex flex-col gap-3 md:flex-row md:items-center'>
              <label className='relative block w-full md:max-w-sm md:flex-1'>
                <span className='sr-only'>{t('search.label')}</span>
                <Search
                  aria-hidden='true'
                  className='pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
                />
                <Input
                  type='search'
                  value={query}
                  onChange={event => {
                    setQuery(event.currentTarget.value)
                    setPage(1)
                  }}
                  placeholder={t('search.placeholder')}
                  className='ps-9'
                />
              </label>
              <label className='flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 md:w-auto md:min-w-56'>
                <span className='shrink-0 text-sm text-muted-foreground'>
                  {t('filter.status')}
                </span>
                <select
                  value={status}
                  onChange={event => {
                    setStatus(
                      event.currentTarget.value === 'all'
                        ? 'all'
                        : (event.currentTarget.value as BranchStockStatus),
                    )
                    setPage(1)
                  }}
                  aria-label={t('filter.status')}
                  className='min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none'
                >
                  <option value='all'>{t('filter.allStatuses')}</option>
                  {branchStockStatusValues.map(stockStatus => (
                    <option key={stockStatus} value={stockStatus}>
                      {t(`status.${stockStatus}`)}
                    </option>
                  ))}
                </select>
              </label>
              <BranchSelector
                isAdmin={isAdmin}
                branches={branches}
                selectedBranchId={selectedBranchId}
                isLoading={isBranchesLoading}
                loadFailed={branchesLoadFailed}
                onChange={branchId => {
                  setSelectedBranchId(branchId)
                  setPage(1)
                }}
                onRetry={() => void loadBranchOptions()}
              />
            </div>
            {isSearching && (
              <p role='status' className='text-sm text-muted-foreground'>
                {t('feedback.searching')}
              </p>
            )}
            <p className='text-sm text-muted-foreground' aria-live='polite'>
              {t('resultsCount', {
                count: query.trim()
                  ? filteredInventory.length
                  : inventory.totalItems,
              })}
            </p>
          </div>
          {filteredInventory.length ? (
            <>
              <CardContent className='hidden p-0 sm:block'>
                <table className='w-full text-start text-sm'>
                  <thead className='bg-muted/40'>
                    <tr className='border-b border-border'>
                      <th className='px-5 py-3.5 text-start font-medium'>
                        {t('table.branch')}
                      </th>
                      <th className='px-5 py-3.5 text-start font-medium'>
                        {t('table.product')}
                      </th>
                      <th data-column-align='center' className='px-5 py-3.5 font-medium'>
                        {commonT('productNumber')}
                      </th>
                      <th data-column-align='center' className='px-5 py-3.5 font-medium'>
                        {t('table.serialNumber')}
                      </th>
                      <th data-column-align='center' className='px-5 py-3.5 font-medium'>
                        {t('table.quantity')}
                      </th>
                      <th data-column-align='center' className='px-5 py-3.5 font-medium'>
                        {t('table.status')}
                      </th>
                      <th data-column-align='center' className='px-5 py-3.5 font-medium'>
                        {t('table.view')}
                      </th>
                      <th data-column-align='actions' className='px-5 py-3.5 font-medium'>
                        {t('table.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-border'>
                    {filteredInventory.map(record => (
                      <tr key={record._id} className='hover:bg-muted/30'>
                        <td className='px-5 py-4'>
                          {getBranchName(record, t('details.notAvailable'))}
                        </td>
                        <th className='px-5 py-4 text-start font-medium'>
                          {record.productId?.productName ??
                            t('details.notAvailable')}
                        </th>
                        <td dir='ltr' data-column-align='center' className='px-5 py-4 font-mono'>
                          {record.productId?.productNumber ?? t('details.notAvailable')}
                        </td>
                        <td dir='auto' data-column-align='center' className='px-5 py-4 font-mono'>
                          {record.productId?.serialNumber ?? t('details.notAvailable')}
                        </td>
                        <td
                          dir='ltr'
                          data-column-align='center'
                          className='px-5 py-4 tabular-nums'
                        >
                          {formatNumber(record.branchQuantity, locale)}
                        </td>
                        <td data-column-align='center' className='px-5 py-4'>
                          <BranchStatusBadge record={record} />
                        </td>
                        <td data-column-align='center' className='px-5 py-3'>
                          <RecordViewAction
                            record={record}
                            onView={handleView}
                          />
                        </td>
                        <td data-column-align='actions' className='px-5 py-3'>
                          <RecordActions
                            record={record}
                            canManage={canManage}
                            onEdit={openEdit}
                            onDelete={setDeletingRecord}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
              <div className='grid gap-3 p-4 sm:hidden'>
                {filteredInventory.map(record => (
                  <article
                    key={record._id}
                    className='rounded-lg border border-border p-4'
                  >
                    <div className='flex items-start justify-between gap-3'>
                      <h2 className='break-words text-sm font-semibold'>
                        {record.productId?.productName ??
                          t('details.notAvailable')}
                      </h2>
                      <RecordActions
                        record={record}
                        canManage={canManage}
                        onEdit={openEdit}
                        onDelete={setDeletingRecord}
                      />
                    </div>
                    <dl className='mt-3 grid gap-2 text-sm'>
                      <MobileDetail
                        label={commonT('productNumber')}
                        value={record.productId?.productNumber?.toString() ?? t('details.notAvailable')}
                      />
                      <MobileDetail
                        label={t('table.branch')}
                        value={getBranchName(record, t('details.notAvailable'))}
                      />
                      <MobileDetail
                        label={t('table.serialNumber')}
                        value={record.productId?.serialNumber ?? t('details.notAvailable')}
                      />
                      <MobileDetail
                        label={t('table.quantity')}
                        value={formatNumber(record.branchQuantity, locale)}
                      />
                      <div className='flex justify-between gap-3'>
                        <dt className='text-muted-foreground'>{t('table.status')}</dt>
                        <dd><BranchStatusBadge record={record} /></dd>
                      </div>
                    </dl>
                    <div className='mt-4 flex justify-end'>
                      <RecordViewAction record={record} onView={handleView} />
                    </div>
                  </article>
                ))}
              </div>
              <footer className='flex flex-col gap-4 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between'>
                <div className='flex flex-wrap items-center gap-3 text-sm text-muted-foreground'>
                  <span>
                    {t('pagination.showing', {
                      start,
                      end,
                      total: inventory.totalItems,
                    })}
                  </span>
                  <label className='flex items-center gap-2'>
                    <span>{t('pagination.pageSize')}</span>
                    <select
                      value={inventory.pageSize}
                      onChange={event => {
                        const nextSize = pageSizes.find(
                          size => size === Number(event.currentTarget.value),
                        )
                        if (nextSize !== undefined) {
                          setPageSize(nextSize)
                          setPage(1)
                        }
                      }}
                      aria-label={t('pagination.pageSize')}
                      className='h-8 rounded-md border border-input bg-background px-2'
                    >
                      {pageSizes.map(size => (
                        <option key={size} value={size}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className='flex items-center justify-between gap-3 sm:justify-end'>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={inventory.page <= 1}
                    onClick={() => setPage(inventory.page - 1)}
                  >
                    {t('pagination.previous')}
                  </Button>
                  <span className='min-w-24 text-center text-sm text-muted-foreground'>
                    {t('pagination.page', {
                      page: inventory.page,
                      total: Math.max(1, inventory.totalPages),
                    })}
                  </span>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={inventory.page >= inventory.totalPages}
                    onClick={() => setPage(inventory.page + 1)}
                  >
                    {t('pagination.next')}
                  </Button>
                </div>
              </footer>
            </>
          ) : (
            <div className='flex min-h-64 flex-col items-center justify-center px-6 py-10 text-center'>
              <h2 className='text-base font-semibold'>{t('empty.title')}</h2>
              <p className='mt-1 max-w-md text-sm text-muted-foreground'>
                {t('empty.description')}
              </p>
            </div>
          )}
        </Card>
      )}

      <BranchInventoryDetailsSheet
        record={viewingRecord}
        canManage={canManage}
        locale={locale}
        onClose={() => setViewingRecord(null)}
        onEdit={openEdit}
        onDelete={setDeletingRecord}
      />
      <Sheet
        open={editingRecord !== null}
        onOpenChange={open => {
          if (!open) setEditingRecord(null)
        }}
      >
        <SheetContent
          side={locale === 'ar' ? 'left' : 'right'}
          className='w-full sm:max-w-md'
        >
          <SheetHeader>
            <SheetTitle>{t('form.title')}</SheetTitle>
            <SheetDescription>
              {editingRecord?.productId?.productName ?? t('details.notAvailable')}
              {' · '}{commonT('productNumber')}: {editingRecord?.productId?.productNumber ?? t('details.notAvailable')}
            </SheetDescription>
          </SheetHeader>
          <div className='space-y-2 px-4'>
            <label
              htmlFor='branch-inventory-quantity'
              className='text-sm font-medium'
            >
              {t('table.quantity')}
            </label>
            <Input
              id='branch-inventory-quantity'
              type='number'
              min='0'
              step='1'
              inputMode='numeric'
              value={quantity}
              onChange={event => {
                setQuantity(event.currentTarget.value)
                setFormError('')
              }}
              aria-invalid={Boolean(formError)}
            />
            {formError && (
              <p role='alert' className='text-sm text-destructive'>
                {formError}
              </p>
            )}
          </div>
          <SheetFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => setEditingRecord(null)}
            >
              {t('actions.cancel')}
            </Button>
            <Button type='button' onClick={() => void saveQuantity()}>
              {t('actions.save')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <Sheet
        open={deletingRecord !== null}
        onOpenChange={open => {
          if (!open) setDeletingRecord(null)
        }}
      >
        <SheetContent
          side={locale === 'ar' ? 'left' : 'right'}
          className='w-full sm:max-w-md'
        >
          <SheetHeader>
            <SheetTitle>{t('delete.title')}</SheetTitle>
            <SheetDescription>
              {t('delete.description', {
                name:
                  deletingRecord?.productId?.productName ??
                  t('details.notAvailable'),
              })}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter>
            <Button
              type='button'
              variant='outline'
              onClick={() => setDeletingRecord(null)}
            >
              {t('actions.cancel')}
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={() => void confirmDelete()}
            >
              {t('actions.delete')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      {isBranchesLoading && (
        <p role='status' className='text-sm text-muted-foreground'>
          {branchT('states.loading')}
        </p>
      )}
    </div>
  )
}

function BranchInventorySections({
  section,
  onChange,
}: {
  section: 'inventory' | 'transferHistory'
  onChange: (section: 'inventory' | 'transferHistory') => void
}) {
  const t = useTranslations('branchInventory')
  const locale = useLocale() === 'ar' ? 'ar' : 'en'
  const sections = ['inventory', 'transferHistory'] as const

  return (
    <nav
      role='tablist'
      aria-label={t('sections.label')}
      className='flex gap-1 overflow-x-auto border-b border-border'
    >
      {sections.map((item, index) => (
        <button
          key={item}
          type='button'
          role='tab'
          aria-selected={section === item}
          aria-controls={`branch-inventory-panel-${item}`}
          id={`branch-inventory-tab-${item}`}
          onClick={() => onChange(item)}
          onKeyDown={event => {
            const isNextKey = event.key === (locale === 'ar' ? 'ArrowLeft' : 'ArrowRight')
            const isPreviousKey = event.key === (locale === 'ar' ? 'ArrowRight' : 'ArrowLeft')
            const nextIndex = isNextKey
              ? (index + 1) % sections.length
              : isPreviousKey
                ? (index - 1 + sections.length) % sections.length
                : event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? sections.length - 1
                    : null
            if (nextIndex !== null) {
              event.preventDefault()
              onChange(sections[nextIndex])
              event.currentTarget.parentElement
                ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]
                ?.focus()
            }
          }}
          className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
            section === item
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          {t(`sections.${item}`)}
        </button>
      ))}
    </nav>
  )
}

function BranchSelector({
  isAdmin,
  branches,
  selectedBranchId,
  isLoading,
  loadFailed,
  onChange,
  onRetry,
}: {
  isAdmin: boolean
  branches: Branch[]
  selectedBranchId: string
  isLoading: boolean
  loadFailed: boolean
  onChange: (branchId: string) => void
  onRetry: () => void
}) {
  const t = useTranslations('branchInventory')
  if (!isAdmin) return null

  return (
    <div className='flex flex-col items-start gap-2 sm:flex-row sm:items-center'>
      <label className='flex min-h-10 w-full items-center gap-2 rounded-lg border border-input bg-background px-3 sm:w-fit sm:min-w-72'>
        <span className='shrink-0 text-sm text-muted-foreground'>
          {t('filter.branch')}
        </span>
        <select
          value={selectedBranchId}
          onChange={event => onChange(event.currentTarget.value)}
          aria-label={t('filter.branch')}
          disabled={isLoading || loadFailed}
          className='min-w-0 flex-1 bg-transparent py-2 text-sm font-medium text-foreground outline-none'
        >
          <option value=''>{t('filter.allBranches')}</option>
          {branches.map(branch => (
            <option key={branch._id} value={branch._id}>
              {branch.name}
            </option>
          ))}
        </select>
      </label>
      {loadFailed && (
        <Button type='button' variant='outline' onClick={onRetry}>
          {t('actions.retry')}
        </Button>
      )}
    </div>
  )
}

function BranchStatusBadge({
  record,
}: {
  record: BranchInventoryRecord
}) {
  const t = useTranslations('branchInventory')

  if (!record.status) {
    return (
      <span className='text-muted-foreground'>
        {t('details.notAvailable')}
      </span>
    )
  }

  return (
    <StatusBadge status={record.status}>
      {t(`status.${record.status}`)}
    </StatusBadge>
  )
}

function RecordViewAction({
  record,
  onView,
}: {
  record: BranchInventoryRecord
  onView: (record: BranchInventoryRecord) => void
}) {
  const t = useTranslations('branchInventory')
  const productName = record.productId?.productName ?? t('details.notAvailable')
  return (
    <Button
      type='button'
      variant='outline'
      size='sm'
      aria-label={t('actions.viewNamed', { name: productName })}
      onClick={() => onView(record)}
    >
      <Eye aria-hidden='true' />
      {t('actions.view')}
    </Button>
  )
}

function MobileDetail({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd dir='auto' className='break-words text-end tabular-nums'>{value}</dd>
    </div>
  )
}

function RecordActions({
  record,
  canManage,
  onEdit,
  onDelete,
}: {
  record: BranchInventoryRecord
  canManage: boolean
  onEdit: (record: BranchInventoryRecord) => void
  onDelete: (record: BranchInventoryRecord) => void
}) {
  const t = useTranslations('branchInventory')
  const productName = record.productId?.productName ?? t('details.notAvailable')

  return (
    <div className='flex shrink-0 justify-end gap-1'>
      {canManage && (
        <>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label={t('actions.editNamed', { name: productName })}
            onClick={() => onEdit(record)}
          >
            <Pencil aria-hidden='true' />
          </Button>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label={t('actions.deleteNamed', { name: productName })}
            className='text-destructive hover:bg-destructive/10 hover:text-destructive'
            onClick={() => onDelete(record)}
          >
            <Trash2 aria-hidden='true' />
          </Button>
        </>
      )}
    </div>
  )
}

function BranchInventoryDetailsSheet({
  record,
  canManage,
  locale,
  onClose,
  onEdit,
  onDelete,
}: {
  record: BranchInventoryRecord | null
  canManage: boolean
  locale: 'en' | 'ar'
  onClose: () => void
  onEdit: (record: BranchInventoryRecord) => void
  onDelete: (record: BranchInventoryRecord) => void
}) {
  const t = useTranslations('branchInventory')
  const commonT = useTranslations('common')

  return (
    <Sheet
      open={record !== null}
      onOpenChange={open => {
        if (!open) onClose()
      }}
    >
      <SheetContent
        side={locale === 'ar' ? 'left' : 'right'}
        className='w-full gap-0 overflow-y-auto p-0 sm:max-w-lg'
      >
        {record && (
          <>
            <SheetHeader className='relative border-b border-border p-6 pe-14'>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                aria-label={t('actions.close')}
                onClick={onClose}
                className='absolute end-3 top-3'
              >
                <X aria-hidden='true' />
              </Button>
              <SheetTitle>
                {record.productId?.productName ?? t('details.notAvailable')}
              </SheetTitle>
              <SheetDescription>{t('details.description')}</SheetDescription>
            </SheetHeader>
            <dl className='grid gap-5 p-6'>
              <Detail
                label={commonT('productNumber')}
                value={record.productId?.productNumber?.toString() ?? t('details.notAvailable')}
              />
              <Detail
                label={t('table.branch')}
                value={getBranchName(record, t('details.notAvailable'))}
              />
              <Detail
                label={t('table.product')}
                value={
                  record.productId?.productName ?? t('details.notAvailable')
                }
              />
              <Detail
                label={t('details.productType')}
                value={
                  record.productId?.productType?.name ??
                  t('details.notAvailable')
                }
              />
              <Detail
                label={t('table.quantity')}
                value={formatNumber(record.branchQuantity, locale)}
              />
              <div className='space-y-1'>
                <dt className='text-sm font-medium text-muted-foreground'>
                  {t('table.status')}
                </dt>
                <dd><BranchStatusBadge record={record} /></dd>
              </div>
            </dl>
            {canManage && (
              <SheetFooter className='mt-auto flex-row justify-end border-t border-border p-6'>
                <Button
                  type='button'
                  variant='destructive'
                  onClick={() => onDelete(record)}
                >
                  <Trash2 aria-hidden='true' />
                  {t('actions.delete')}
                </Button>
                <Button type='button' onClick={() => onEdit(record)}>
                  <Pencil aria-hidden='true' />
                  {t('actions.edit')}
                </Button>
              </SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className='space-y-1'>
      <dt className='text-sm font-medium text-muted-foreground'>{label}</dt>
      <dd className='break-words text-sm'>{value}</dd>
    </div>
  )
}
