import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type { ApplicationData, Branch } from '../types/entities'
import { dateInTashkent } from '../lib/date'

export type ReportCategory = 'daily' | 'weekly' | 'monthly' | 'annual' | 'payments' | 'balances' | 'expenses' | 'members' | 'attendance' | 'subscriptions'
export type ExportFormat = 'pdf' | 'xlsx' | 'csv'

const reportNames: Record<ReportCategory, string> = {
  daily: 'Daily_Report',
  weekly: 'Weekly_Report',
  monthly: 'Monthly_Report',
  annual: 'Annual_Report',
  payments: 'Payments_Report',
  balances: 'Outstanding_Balances',
  expenses: 'Expenses_Report',
  members: 'Members_Report',
  attendance: 'Attendance_Report',
  subscriptions: 'Subscriptions_Report',
}
const money = (value: number) => new Intl.NumberFormat('uz-UZ').format(value)
const dateLabel = (value: string) => value || 'All dates'
const inRange = (value: string, start: string, end: string) => {
  const date = dateInTashkent(value)
  return date >= start && date <= end
}
const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`

export function downloadReport(
  state: ApplicationData,
  category: ReportCategory,
  startDate: string,
  endDate: string,
  branchId: string,
  format: ExportFormat,
) {
  if (startDate > endDate) throw new Error('Boshlanish sanasi tugash sanasidan keyin bo‘lishi mumkin emas.')
  const branch = state.branches.find((item) => item.id === branchId)
  const details = reportDetails(state, category, startDate, endDate, branchId)
  const filename = `FITPAY_${reportNames[category]}_${startDate}_${endDate}`
  const metadata = [
    ['FITPAY Report', reportNames[category].replaceAll('_', ' ')],
    ['Gym', state.gymName],
    ['Branch', branch?.name ?? 'All branches'],
    ['Date range', `${dateLabel(startDate)} - ${dateLabel(endDate)}`],
    ['Generated', new Date().toLocaleString('uz-UZ')],
    ['Currency', 'UZS'],
    ['Collected revenue', money(details.collected)],
    ['Expenses', money(details.expenses)],
    ['Net profit', money(details.collected - details.expenses)],
    ['Outstanding balance', money(details.outstanding)],
    [],
  ]

  if (format === 'csv') {
    const records = details.rows.length ? details.rows : [{ Result: 'No records for selected filters' }]
    const columns = Object.keys(records[0])
    const content = [...metadata.map((row) => row.map(csvCell).join(',')), columns.map(csvCell).join(','), ...records.map((row) => columns.map((column) => csvCell(row[column as keyof typeof row])).join(','))].join('\r\n')
    downloadBlob(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`)
    return
  }

  if (format === 'xlsx') {
    const workbook = XLSX.utils.book_new()
    const header = details.rows.length ? Object.keys(details.rows[0]) : ['Result']
    const detailRows = details.rows.length ? details.rows.map((row) => header.map((key) => row[key as keyof typeof row])) : [['No records for selected filters']]
    const sheet = XLSX.utils.aoa_to_sheet([...metadata, header, ...detailRows])
    XLSX.utils.book_append_sheet(workbook, sheet, 'FITPAY Report')
    XLSX.writeFile(workbook, `${filename}.xlsx`)
    return
  }

  const document = new jsPDF({ orientation: 'landscape' })
  document.setFontSize(16)
  document.text(`FITPAY ${reportNames[category].replaceAll('_', ' ')}`, 14, 16)
  document.setFontSize(9)
  document.text(`${state.gymName} | ${branch?.name ?? 'All branches'} | ${startDate} - ${endDate} | Generated: ${new Date().toLocaleString('uz-UZ')} | UZS`, 14, 23)
  document.text(`Collected: ${money(details.collected)} UZS   Expenses: ${money(details.expenses)} UZS   Net profit: ${money(details.collected - details.expenses)} UZS   Outstanding: ${money(details.outstanding)} UZS`, 14, 29)
  const headers = details.rows.length ? Object.keys(details.rows[0]) : ['Result']
  const body = details.rows.length
    ? details.rows.map((row) => headers.map((header) => String(row[header as keyof typeof row] ?? '')))
    : [['No records for selected filters']]
  autoTable(document, {
    startY: 35,
    head: [headers],
    body,
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: [30, 112, 82] },
  })
  document.save(`${filename}.pdf`)
}

function reportDetails(state: ApplicationData, category: ReportCategory, start: string, end: string, branchId: string) {
  const branchMatches = (id: string) => !branchId || id === branchId
  const payments = state.payments.filter((item) => inRange(item.date, start, end) && branchMatches(state.members.find((member) => member.id === item.memberId)?.branchId ?? ''))
  const successful = payments.filter((item) => item.status === 'successful' || item.status === 'refunded')
  const collected = successful.reduce((sum, item) => sum + item.amount - item.refundedAmount, 0)
  const expenses = state.expenses.filter((item) => inRange(item.date, start, end) && branchMatches(item.branchId))
  const expenseTotal = expenses.reduce((sum, item) => sum + item.amount, 0)
  const members = state.members.filter((item) => !item.isArchived && branchMatches(item.branchId))
  const outstanding = members.reduce((sum, item) => sum + item.remainingBalance, 0)
  const memberById = (memberId: string) => state.members.find((item) => item.id === memberId)
  let rows: Record<string, string | number>[] = []

  if (['daily', 'weekly', 'monthly', 'annual'].includes(category)) {
    const grouped = new Map<string, number>()
    successful.forEach((payment) => {
      const net = payment.amount - payment.refundedAmount
      if (net <= 0) return
      const date = dateInTashkent(payment.date)
      const key = category === 'daily' ? date
        : category === 'weekly' ? weekStart(date)
          : category === 'monthly' ? date.slice(0, 7) : date.slice(0, 4)
      grouped.set(key, (grouped.get(key) ?? 0) + net)
    })
    rows = [...grouped].sort(([left], [right]) => left.localeCompare(right)).map(([period, amount]) => ({ Period: period, 'Collected (UZS)': amount }))
  } else if (category === 'payments') {
    rows = payments.map((item) => ({
      Record: 'Payment',
      Date: dateInTashkent(item.date), Member: memberById(item.memberId)?.fullName ?? 'Unknown',
      Amount: item.amount, Refunded: item.refundedAmount, 'Net collected': item.status === 'successful' || item.status === 'refunded' ? item.amount - item.refundedAmount : 0,
      Method: item.method, Status: item.status, Notes: item.notes,
    }))
    rows.push(...state.refunds
      .filter((item) => inRange(item.date, start, end) && branchMatches(memberById(item.memberId)?.branchId ?? ''))
      .map((item) => ({
        Record: 'Refund',
        Date: dateInTashkent(item.date),
        Member: memberById(item.memberId)?.fullName ?? 'Unknown',
        Amount: -item.amount,
        Refunded: item.amount,
        'Net collected': -item.amount,
        Method: '—',
        Status: 'refunded',
        Notes: item.reason,
      })))
  } else if (category === 'balances') {
    rows = members.filter((item) => item.remainingBalance > 0).map((item) => ({
      Member: item.fullName, Phone: item.phone, Branch: state.branches.find((branch) => branch.id === item.branchId)?.name ?? '',
      'Total price': item.totalPrice, 'Amount paid': item.amountPaid, 'Outstanding (UZS)': item.remainingBalance,
    }))
  } else if (category === 'expenses') {
    rows = expenses.map((item) => ({ Date: item.date, Category: item.category, Description: item.description, Branch: state.branches.find((branch) => branch.id === item.branchId)?.name ?? '', 'Amount (UZS)': item.amount }))
  } else if (category === 'members') {
    rows = members.filter((item) => inRange(item.registrationDate, start, end)).map((item) => ({
      Name: item.fullName, Phone: item.phone, Email: item.email, Branch: state.branches.find((branch) => branch.id === item.branchId)?.name ?? '',
      Registered: item.registrationDate, Status: item.subscriptionStatus, Expires: item.expirationDate, Balance: item.remainingBalance,
    }))
  } else if (category === 'attendance') {
    rows = state.attendance.filter((item) => inRange(item.checkInAt, start, end) && branchMatches(item.branchId)).map((item) => ({
      Member: memberById(item.memberId)?.fullName ?? 'Unknown', Branch: state.branches.find((branch) => branch.id === item.branchId)?.name ?? '',
      'Check in': new Date(item.checkInAt).toLocaleString('uz-UZ'), 'Check out': item.checkOutAt ? new Date(item.checkOutAt).toLocaleString('uz-UZ') : 'Still in gym',
    }))
  } else {
    rows = state.subscriptions.filter((item) => inRange(item.startDate, start, end) && branchMatches(memberById(item.memberId)?.branchId ?? '')).map((item) => ({
      Member: memberById(item.memberId)?.fullName ?? 'Unknown', Plan: item.planName, Start: item.startDate, Expires: item.expirationDate, Price: item.price, Status: item.status,
    }))
  }
  return { rows, collected, expenses: expenseTotal, outstanding }
}

function weekStart(value: string) {
  const date = new Date(`${value}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

export function branchName(branches: Branch[], branchId: string) {
  return branches.find((branch) => branch.id === branchId)?.name ?? '—'
}
