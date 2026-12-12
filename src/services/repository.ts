import type {
  ApplicationData, ApplicationNotification, Attendance, Expense, Gym, Member, MemberInput, Payment,
  PaymentStatus, Refund, Subscription,
} from '../types/entities'
import { addDaysToDate, dateInTashkent, daysUntilDate, todayInTashkent } from '../lib/date'

type Listener = () => void
const listeners = new Set<Listener>()
const today = todayInTashkent
const id = (prefix: string) => `${prefix}-${crypto.randomUUID()}`
let currentState: ApplicationData = emptyApplicationData()
let legacyDataRemoved = false

function persist() {
  currentState = JSON.parse(JSON.stringify(currentState)) as ApplicationData
  listeners.forEach((listener) => listener())
}
function toast(message: string) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('fitpay:toast', { detail: message }))
}

function removeLegacyData() {
  if (typeof window === 'undefined' || legacyDataRemoved) return
  legacyDataRemoved = true
  try {
    localStorage.removeItem('fitpay-demo-v1')
  } catch (error) {
    console.error('Unable to remove the legacy FITPAY demo data from local storage.', error)
  }
}

removeLegacyData()

function validateMemberInput(input: Partial<MemberInput>, state: ApplicationData) {
  if (input.fullName !== undefined && !input.fullName.trim()) throw new Error('To‘liq ism kiritilishi kerak.')
  if (input.phone !== undefined && !/^\+998\s?\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/.test(input.phone.trim())) throw new Error('Telefon +998 90 123 45 67 formatida bo‘lishi kerak.')
  if (input.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) throw new Error('E-pochta manzili noto‘g‘ri.')
  if (input.branchId !== undefined && !state.branches.some((item) => item.id === input.branchId)) throw new Error('Filial topilmadi.')
  if (input.planId !== undefined && !state.plans.some((item) => item.id === input.planId)) throw new Error('Obuna rejasi topilmadi.')
  if (input.totalPrice !== undefined && (!Number.isFinite(input.totalPrice) || input.totalPrice <= 0)) throw new Error('Obuna narxi noldan katta bo‘lishi kerak.')
  if (input.amountPaid !== undefined && (!Number.isFinite(input.amountPaid) || input.amountPaid < 0)) throw new Error('To‘lov summasi manfiy bo‘lishi mumkin emas.')
  if (input.totalPrice !== undefined && input.amountPaid !== undefined && input.amountPaid > input.totalPrice) throw new Error('To‘langan summa obuna narxidan oshmasligi kerak.')
  if (input.subscriptionStartDate && input.expirationDate && input.expirationDate < input.subscriptionStartDate) throw new Error('Obuna tugash sanasi boshlanishidan oldin bo‘lishi mumkin emas.')
}
function subscriptionStatus(expirationDate: string): Member['subscriptionStatus'] {
  const daysLeft = daysUntilDate(expirationDate)
  return daysLeft < 0 ? 'expired' : daysLeft <= 7 ? 'expiring' : 'active'
}

function notify(
  state: ApplicationData,
  title: string,
  message: string,
  type: ApplicationNotification['type'],
  href: string,
  dedupeKey = id('event'),
) {
  if (state.notifications.some((item) => item.dedupeKey === dedupeKey)) return
  state.notifications.unshift({
    id: id('notice'), title, message, type, createdAt: new Date().toISOString(),
    isRead: false, href, dedupeKey,
  })
}

export const applicationRepository = {
  getSnapshot(): ApplicationData {
    return currentState
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  createGym(input: Omit<Gym, 'id'>) {
    if (!input.name.trim()) throw new Error('Zal nomini kiriting.')
    if (currentState.gyms.some((gym) => gym.name.toLowerCase() === input.name.trim().toLowerCase())) {
      throw new Error('Bu nomdagi zal allaqachon mavjud.')
    }
    const gym = { ...input, id: id('gym'), name: input.name.trim() }
    currentState.gyms.push(gym)
    currentState.gymId = gym.id
    currentState.gymName = gym.name
    persist()
    return gym
  },
  addBranch(input: Omit<ApplicationData['branches'][number], 'id'>) {
    if (!currentState.gymId) throw new Error('Avval zal yarating.')
    if (!input.name.trim()) throw new Error('Filial nomini kiriting.')
    const branch = { ...input, id: id('branch'), name: input.name.trim() }
    currentState.branches.push(branch)
    persist()
    return branch
  },
  addPlan(input: Omit<ApplicationData['plans'][number], 'id'>) {
    if (!currentState.gymId) throw new Error('Avval zal yarating.')
    if (!input.name.trim() || !Number.isFinite(input.price) || input.price <= 0
      || !Number.isInteger(input.durationDays) || input.durationDays <= 0) {
      throw new Error('Reja nomi, narxi va davomiyligini tekshiring.')
    }
    const plan = { ...input, id: id('plan'), name: input.name.trim() }
    currentState.plans.push(plan)
    persist()
    return plan
  },
  addMember(input: MemberInput) {
    const state = currentState
    validateMemberInput(input, state)
    if (state.members.some((item) => item.email.toLowerCase() === input.email.trim().toLowerCase())) {
      throw new Error('Bu e-pochta bilan a’zo mavjud.')
    }
    if (state.members.some((item) => item.phone === input.phone.trim())) throw new Error('Bu telefon raqami bilan a’zo mavjud.')
    const plan = state.plans.find((item) => item.id === input.planId)
    if (!plan) throw new Error('Tanlangan obuna rejasi topilmadi.')
    const member: Member = {
      ...input, id: id('member'), fullName: input.fullName.trim(), phone: input.phone.trim(),
      email: input.email.trim(), subscriptionStatus: subscriptionStatus(input.expirationDate), amountPaid: input.amountPaid,
      remainingBalance: Math.max(0, input.totalPrice - input.amountPaid),
      attendanceIds: [], subscriptionIds: [], isArchived: false,
    }
    const subscription: Subscription = {
      id: id('subscription'), memberId: member.id, planId: plan.id, planName: plan.name,
      startDate: input.subscriptionStartDate, expirationDate: input.expirationDate,
      price: input.totalPrice, status: member.subscriptionStatus,
    }
    member.subscriptionIds.push(subscription.id)
    state.members.unshift(member)
    state.subscriptions.unshift(subscription)
    if (member.amountPaid > 0) {
      state.payments.unshift(createPayment(member, subscription.id, member.amountPaid, 'cash', 'Boshlang‘ich to‘lov'))
      notify(state, 'To‘lov qabul qilindi', `${member.fullName}: ${member.amountPaid.toLocaleString('uz-UZ')} UZS.`, 'payment', `/members/${member.id}`, `initial-payment-${subscription.id}`)
    }
    notify(state, 'Yangi a’zo qo‘shildi', `${member.fullName} FITPAY a’zolariga qo‘shildi.`, 'member', `/members/${member.id}`, `new-member-${member.id}`)
    if (member.remainingBalance > 0) notify(state, 'Qoldiq to‘lov mavjud', `${member.fullName}: ${member.remainingBalance.toLocaleString('uz-UZ')} UZS.`, 'balance', `/members/${member.id}`, `balance-${member.id}-${subscription.id}`)
    if (member.subscriptionStatus === 'expired' || member.subscriptionStatus === 'expiring') {
      const type = member.subscriptionStatus
      notify(state, type === 'expired' ? 'Obuna muddati tugagan' : 'Obuna muddati yaqin', `${member.fullName} obunasi ${type === 'expired' ? 'muddati tugadi' : 'tez orada tugaydi'}.`, type, `/members/${member.id}`, `${type}-${member.id}-${subscription.id}`)
    }
    persist()
    return member
  },
  updateMember(memberId: string, input: Partial<MemberInput>) {
    const state = currentState
    const member = requiredMember(state, memberId)
    validateMemberInput(input, state)
    const duplicateEmail = input.email && state.members.some((item) => item.id !== memberId && item.email.toLowerCase() === input.email?.trim().toLowerCase())
    if (duplicateEmail) throw new Error('Bu e-pochta boshqa a’zoga biriktirilgan.')
    if (input.phone && state.members.some((item) => item.id !== memberId && item.phone === input.phone?.trim())) throw new Error('Bu telefon raqami boshqa a’zoga biriktirilgan.')
    const updated = { ...member, ...input }
    updated.remainingBalance = Math.max(0, updated.totalPrice - updated.amountPaid)
    if (updated.amountPaid > updated.totalPrice) throw new Error('Obuna narxi tarixiy to‘lovlardan kam bo‘lishi mumkin emas.')
    updated.subscriptionStatus = subscriptionStatus(updated.expirationDate)
    Object.assign(member, updated)
    const subscription = state.subscriptions.find((item) => item.id === member.subscriptionIds[0])
    if (subscription) {
      subscription.planId = member.planId
      subscription.planName = state.plans.find((item) => item.id === member.planId)?.name ?? subscription.planName
      subscription.startDate = member.subscriptionStartDate
      subscription.expirationDate = member.expirationDate
      subscription.price = member.totalPrice
      subscription.status = member.subscriptionStatus
    }
    if (member.subscriptionStatus === 'expired' || member.subscriptionStatus === 'expiring') {
      const type = member.subscriptionStatus
      notify(state, type === 'expired' ? 'Obuna muddati tugagan' : 'Obuna muddati yaqin', `${member.fullName} obunasi ${type === 'expired' ? 'muddati tugadi' : 'tez orada tugaydi'}.`, type, `/members/${member.id}`, `${type}-${member.id}-${member.subscriptionIds[0]}`)
    }
    persist()
    return member
  },
  archiveMember(memberId: string) {
    const state = currentState
    const member = requiredMember(state, memberId)
    member.isArchived = true
    persist()
    toast('A’zo arxivlandi; moliyaviy va davomat tarixi saqlandi.')
  },
  renewMembership(memberId: string, planId: string) {
    const state = currentState
    const member = requiredMember(state, memberId)
    const plan = state.plans.find((item) => item.id === planId)
    if (!plan) throw new Error('Obuna rejasi topilmadi.')
    let startDate = today()
    if (member.expirationDate >= today()) {
      startDate = addDaysToDate(member.expirationDate, 1)
    }
    const endDate = addDaysToDate(startDate, plan.durationDays)
    const subscription: Subscription = {
      id: id('subscription'), memberId, planId, planName: plan.name,
      startDate, expirationDate: endDate, price: plan.price, status: 'active',
    }
    member.planId = plan.id
    member.subscriptionStartDate = startDate
    member.expirationDate = endDate
    member.subscriptionStatus = 'active'
    member.totalPrice = plan.price
    member.amountPaid = 0
    member.remainingBalance = plan.price
    member.subscriptionIds.unshift(subscription.id)
    state.subscriptions.unshift(subscription)
    notify(state, 'Obuna yangilandi', `${member.fullName} uchun ${plan.name} obunasi yaratildi.`, 'renewal', `/members/${member.id}`, `renewal-${subscription.id}`)
    notify(state, 'Qoldiq to‘lov mavjud', `${member.fullName}: ${plan.price.toLocaleString('uz-UZ')} UZS.`, 'balance', `/members/${member.id}`, `balance-${member.id}-${subscription.id}`)
    persist()
    toast('Obuna yangilandi.')
    return subscription
  },
  recordPayment(memberId: string, amount: number, method: Payment['method']) {
    const state = currentState
    const member = requiredMember(state, memberId)
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('To‘lov summasi noldan katta bo‘lishi kerak.')
    if (amount > member.remainingBalance) throw new Error('To‘lov summasi qolgan qarzdan oshmasligi kerak.')
    const subscriptionId = member.subscriptionIds[0]
    if (!subscriptionId) throw new Error('A’zo uchun aktiv obuna topilmadi.')
    const payment = createPayment(member, subscriptionId, amount, method, '')
    state.payments.unshift(payment)
    member.amountPaid += amount
    member.remainingBalance = Math.max(0, member.totalPrice - member.amountPaid)
    const partial = member.remainingBalance > 0
    notify(
      state,
      partial ? 'Qisman to‘lov qabul qilindi' : 'To‘lov qabul qilindi',
      `${member.fullName}: ${amount.toLocaleString('uz-UZ')} UZS.`,
      partial ? 'balance' : 'payment',
      `/members/${member.id}`,
      `payment-${payment.id}`,
    )
    if (partial) notify(state, 'Qoldiq to‘lov mavjud', `${member.fullName}: ${member.remainingBalance.toLocaleString('uz-UZ')} UZS.`, 'balance', `/members/${member.id}`, `balance-${member.id}-${subscriptionId}-${member.amountPaid}`)
    persist()
    toast(partial ? 'Qisman to‘lov muvaffaqiyatli qayd etildi.' : 'To‘lov muvaffaqiyatli qayd etildi.')
    return payment
  },
  recordRefund(paymentId: string, amount: number, reason: string) {
    const state = currentState
    const payment = state.payments.find((item) => item.id === paymentId)
    if (!payment || payment.status !== 'successful') throw new Error('Faqat qabul qilingan to‘lovni qaytarish mumkin.')
    if (!Number.isFinite(amount) || amount <= 0 || amount > payment.amount) throw new Error('Qaytariladigan summa noto‘g‘ri.')
    if (payment.refundedAmount + amount > payment.amount) throw new Error('Qaytarilgan summa to‘lovdan oshib ketdi.')
    payment.refundedAmount += amount
    if (payment.refundedAmount === payment.amount) payment.status = 'refunded'
    payment.notes = reason || 'Qaytarildi'
    const refund: Refund = {
      id: id('refund'), paymentId, memberId: payment.memberId, amount,
      reason: reason.trim() || 'Sabab ko‘rsatilmagan', date: new Date().toISOString(),
    }
    state.refunds.unshift(refund)
    const member = state.members.find((item) => item.id === payment.memberId)
    if (!member) throw new Error('To‘lovga tegishli a’zo topilmadi.')
    if (payment.subscriptionId === member.subscriptionIds[0]) {
      member.amountPaid = Math.max(0, member.amountPaid - amount)
      member.remainingBalance = Math.max(0, member.totalPrice - member.amountPaid)
    }
    notify(state, 'To‘lov qaytarildi', `${member.fullName}: ${amount.toLocaleString('uz-UZ')} UZS.`, 'payment', `/members/${member.id}`, `refund-${refund.id}`)
    persist()
    toast('Qaytarilgan summa balans va sof tushumdan chiqarildi.')
  },
  addExpense(input: Omit<Expense, 'id'>) {
    const state = currentState
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('Xarajat summasi noldan katta bo‘lishi kerak.')
    if (!state.branches.some((branch) => branch.id === input.branchId)) throw new Error('Xarajat filiali topilmadi.')
    const expense = { ...input, id: id('expense') }
    state.expenses.unshift(expense)
    notify(state, 'Yangi xarajat qayd etildi', `${expense.description}: ${expense.amount.toLocaleString('uz-UZ')} UZS.`, 'expense', '/expenses')
    persist()
    toast('Xarajat qayd etildi.')
    return expense
  },
  toggleAttendance(memberId: string) {
    const state = currentState
    const member = requiredMember(state, memberId)
    const open = state.attendance.find((item) => item.memberId === memberId && !item.checkOutAt && dateInTashkent(item.checkInAt) === today())
    if (open) {
      open.checkOutAt = new Date().toISOString()
      persist()
      toast('Chiqish vaqti qayd etildi.')
      return open
    }
    const record: Attendance = {
      id: id('attendance'), memberId, branchId: member.branchId,
      checkInAt: new Date().toISOString(), checkOutAt: null,
    }
    state.attendance.unshift(record)
    member.attendanceIds.unshift(record.id)
    notify(state, 'Davomat qayd etildi', `${member.fullName} zalga kirdi.`, 'attendance', `/members/${member.id}`)
    persist()
    toast('A’zoning kirishi qayd etildi.')
    return record
  },
  markNotificationRead(notificationId: string) {
    const state = currentState
    const notice = state.notifications.find((item) => item.id === notificationId)
    if (notice) notice.isRead = true
    persist()
  },
  markAllNotificationsRead() {
    currentState.notifications.forEach((item) => { item.isRead = true })
    persist()
  },
  deleteNotification(notificationId: string) {
    const state = currentState
    state.notifications = state.notifications.filter((item) => item.id !== notificationId)
    persist()
  },
  getUnreadCount() {
    return currentState.notifications.filter((item) => !item.isRead).length
  },
  getPaymentStatus(member: Member): 'paid' | 'partial' | 'unpaid' {
    return member.remainingBalance === 0 ? 'paid' : member.amountPaid > 0 ? 'partial' : 'unpaid'
  },
  getRevenue(payments = currentState.payments): number {
    return payments.reduce((sum, payment) => sum + (payment.status === 'successful' || payment.status === 'refunded' ? payment.amount - payment.refundedAmount : 0), 0)
  },
  getNetProfit() {
    const state = currentState
    return this.getRevenue() - state.expenses.reduce((sum, expense) => sum + expense.amount, 0)
  },
}

function requiredMember(state: ApplicationData, memberId: string) {
  const member = state.members.find((item) => item.id === memberId && !item.isArchived)
  if (!member) throw new Error('A’zo topilmadi yoki arxivlangan.')
  return member
}

function createPayment(member: Member, subscriptionId: string, amount: number, method: Payment['method'], notes: string): Payment {
  return {
    id: id('payment'), memberId: member.id, subscriptionId, amount, refundedAmount: 0, method,
    date: new Date().toISOString(), status: 'successful', notes,
  }
}

function emptyApplicationData(): ApplicationData {
  return {
    gymId: null,
    gymName: '',
    gyms: [],
    branches: [],
    plans: [],
    members: [],
    subscriptions: [],
    payments: [],
    refunds: [],
    attendance: [],
    expenses: [],
    notifications: [],
  }
}

export type { PaymentStatus }
