'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/providers/auth-provider'
import {
  createExpense,
  deleteExpense,
  ExpenseServiceError,
  getExpenseById,
  listExpenses,
  updateExpense,
} from '../services/expenses-service'
import type {
  Expense,
  ExpenseInput,
  ExpensePage,
} from '../types/expense'
import { DeleteExpenseSheet } from './delete-expense-sheet'
import { DeferredExpensesSection } from './deferred-expenses-section'
import { ExpenseDetailsSheet } from './expense-details-sheet'
import { ExpenseFormSheet } from './expense-form-sheet'
import { ExpenseStatisticsPanel } from './expense-statistics-panel'
import { ExpensesTable } from './expenses-table'
import type { Locale } from '@/i18n/routing'
import { printExpenseRecord, type ExpensePrintRecord } from '../services/expense-print'

const EMPTY_PAGE: ExpensePage = {
  meta: { totalDoc: 0, currentPage: 1, totalPages: 1, limit: 50 },
  data: [],
}

export function ExpensesManagement() {
  const t = useTranslations('expenses')
  const commonT = useTranslations('common')
  const locale = useLocale() as Locale
  const { user, token } = useAuth()
  const canManage = user?.role === 'admin'
  const sections = canManage
    ? (['expenses', 'deferred', 'statistics'] as const)
    : (['expenses', 'deferred'] as const)
  const [section, setSection] = useState<
    'expenses' | 'deferred' | 'statistics'
  >('expenses')
  const [expenses, setExpenses] = useState(EMPTY_PAGE)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [reloadCounter, setReloadCounter] = useState(0)
  const [loadedRequestKey, setLoadedRequestKey] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null)
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)
  const requestKey = `${page}:${limit}:${dateFrom}:${dateTo}:${reloadCounter}`
  const isLoading = canManage && loadedRequestKey !== requestKey

  useEffect(() => {
    if (!canManage || !token) return

    let cancelled = false

    void listExpenses(token, {
      page,
      limit,
      dateFrom: dateFrom.trim() || undefined,
      dateTo: dateTo.trim() || undefined,
    })
      .then(result => {
        if (!cancelled) {
          setExpenses(result)
          setLoadError('')
          setLoadedRequestKey(requestKey)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(t('feedback.loadError'))
          setLoadedRequestKey(requestKey)
        }
      })

    return () => {
      cancelled = true
    }
  }, [canManage, dateFrom, dateTo, limit, page, requestKey, t, token])
  function openCreate() {
    if (!canManage) return
    setFeedback(null)
    setEditingExpense(null)
    setFormOpen(true)
  }

  async function openView(expense: Expense) {
    if (!canManage || !token) return
    try {
      setFeedback(null)
      setViewingExpense(await getExpenseById(token!, expense._id))
    } catch {
      setFeedback({ kind: 'error', message: t('feedback.loadOneError') })
    }
  }

  async function openEdit(expense: Expense) {
    if (!canManage || !token) return
    try {
      setFeedback(null)
      const current = await getExpenseById(token!, expense._id)
      setViewingExpense(null)
      setEditingExpense(current)
      setFormOpen(true)
    } catch {
      setFeedback({ kind: 'error', message: t('feedback.loadOneError') })
    }
  }

  function openDelete(expense: Expense) {
    if (!canManage) return
    setViewingExpense(null)
    setDeletingExpense(expense)
    setFeedback(null)
  }

  async function handleSave(input: ExpenseInput) {
    if (!canManage || !token || isSubmitting) return
    setIsSubmitting(true)
    setFeedback(null)
    try {
      if (editingExpense) {
        await updateExpense(token!, editingExpense._id, input)
        setFeedback({ kind: 'success', message: t('feedback.updated') })
      } else {
        await createExpense(token!, input)
        setFeedback({ kind: 'success', message: t('feedback.created') })
      }
      setFormOpen(false)
      setEditingExpense(null)
      setPage(1)
      setReloadCounter(current => current + 1)
    } catch (error) {
      setFeedback({
        kind: 'error',
        message:
          error instanceof ExpenseServiceError &&
          error.code === 'expense-invalid'
            ? t('feedback.invalid')
            : t('feedback.saveError'),
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = useCallback(async () => {
    if (!canManage || !token || !deletingExpense || isDeleting) return
    setIsDeleting(true)
    setFeedback(null)
    try {
      await deleteExpense(token, deletingExpense._id)
      setDeletingExpense(null)
      setFeedback({ kind: 'success', message: t('feedback.deleted') })
      if (expenses.data.length === 1 && page > 1) {
        setPage(current => current - 1)
      } else {
        setReloadCounter(current => current + 1)
      }
    } catch {
      setFeedback({ kind: 'error', message: t('feedback.deleteError') })
    } finally {
      setIsDeleting(false)
    }
  }, [
    canManage,
    token,
    deletingExpense,
    expenses.data.length,
    isDeleting,
    page,
    t,
  ])

  function handlePrint(record: ExpensePrintRecord) {
    const opened = printExpenseRecord(record, locale, {
      appTitle: commonT('appTitle'),
      title: t('print.title'),
      name: t('table.name'),
      detail: t('table.detail'),
      amount: t('table.price'),
      date: t('table.timestamp'),
      status: t('deferred.table.status'),
      unavailable: t('states.notAvailable'),
    })
    if (!opened) {
      setFeedback({ kind: 'error', message: t('feedback.printPopupBlocked') })
    }
  }

  return (
    <section className='space-y-6'>
      <header className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          <h1 className='text-2xl font-semibold tracking-tight'>
            {t('title')}
          </h1>
          <p className='mt-1 max-w-3xl text-sm text-muted-foreground'>
            {t('description')}
          </p>
        </div>
      </header>

      <nav
        role='tablist'
        aria-label={t('sections.label')}
        className='flex gap-1 overflow-x-auto border-b border-border'
      >
        {sections.map((item, index) => (
          <button
            key={item}
            id={`expenses-tab-${item}`}
            type='button'
            role='tab'
            aria-selected={section === item}
            aria-controls={`expenses-panel-${item}`}
            onClick={() => setSection(item)}
            onKeyDown={(event) => {
              const nextKey =
                event.key === (locale === 'ar' ? 'ArrowLeft' : 'ArrowRight')
              const previousKey =
                event.key === (locale === 'ar' ? 'ArrowRight' : 'ArrowLeft')
              const nextIndex = nextKey
                ? (index + 1) % sections.length
                : previousKey
                  ? (index - 1 + sections.length) % sections.length
                  : event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? sections.length - 1
                      : null
              if (nextIndex !== null) {
                event.preventDefault()
                setSection(sections[nextIndex])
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

      <div
        id='expenses-panel-expenses'
        role='tabpanel'
        aria-labelledby='expenses-tab-expenses'
        hidden={section !== 'expenses'}
      >
      {feedback &&
        !(formOpen && feedback.kind === 'error') &&
        !deletingExpense && (
          <p
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-md border px-4 py-3 text-sm ${
              feedback.kind === 'error'
                ? 'border-destructive/40 bg-destructive/5 text-destructive'
                : 'border-border bg-muted/40 text-foreground'
            }`}
          >
            {feedback.message}
          </p>
        )}
      {loadError && (
        <div
          className='flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive'
          role='alert'
        >
          <span>{loadError}</span>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => setReloadCounter(current => current + 1)}
          >
            {t('actions.retry')}
          </Button>
        </div>
      )}

      <ExpensesTable
        expenses={expenses}
        dateFrom={dateFrom}
        dateTo={dateTo}
        isLoading={isLoading}
        canManage={canManage}
        onDateFromChange={value => {
          setDateFrom(value)
          setPage(1)
        }}
        onDateToChange={value => {
          setDateTo(value)
          setPage(1)
        }}
        onClearFilter={() => {
          setDateFrom('')
          setDateTo('')
          setPage(1)
        }}
        onPageChange={setPage}
        onPageSizeChange={value => {
          setLimit(value)
          setPage(1)
        }}
        onAdd={openCreate}
        onView={expense => void openView(expense)}
        onPrint={expense => handlePrint({ name: expense.expenseName, detail: expense.expenseDetail, amount: expense.price, date: expense.deferredDate ?? expense.createdAt })}
        onEdit={expense => void openEdit(expense)}
        onDelete={openDelete}
      />
      </div>

      {canManage ? (
      <div
        id='expenses-panel-statistics'
        role='tabpanel'
        aria-labelledby='expenses-tab-statistics'
        hidden={section !== 'statistics'}
      >
        {section === 'statistics' ? <ExpenseStatisticsPanel /> : null}
      </div>
      ) : null}

      <div
        id='expenses-panel-deferred'
        role='tabpanel'
        aria-labelledby='expenses-tab-deferred'
        hidden={section !== 'deferred'}
      >
        <DeferredExpensesSection
          canManage={canManage}
          onPrint={handlePrint}
        />
      </div>

      <ExpenseFormSheet
        key={`${formOpen}-${editingExpense?._id ?? 'new'}`}
        open={formOpen}
        expense={editingExpense}
        isSubmitting={isSubmitting}
        submissionError={feedback?.kind === 'error' ? feedback.message : ''}
        onOpenChange={open => {
          if (!open && !isSubmitting) {
            setFormOpen(false)
            setEditingExpense(null)
          }
        }}
        onSubmit={handleSave}
      />
      <ExpenseDetailsSheet
        expense={viewingExpense}
        canManage={canManage}
        onOpenChange={open => {
          if (!open) setViewingExpense(null)
        }}
        onEdit={expense => void openEdit(expense)}
        onDelete={openDelete}
      />
      <DeleteExpenseSheet
        expense={deletingExpense}
        isDeleting={isDeleting}
        error={feedback?.kind === 'error' ? feedback.message : ''}
        onOpenChange={open => {
          if (!open && !isDeleting) setDeletingExpense(null)
        }}
        onConfirm={() => void handleDelete()}
      />
    </section>
  )
}
