export type SubscriptionStatus = 'active' | 'expired' | 'expiring' | 'pending' | 'cancelled'
export type PaymentStatus = 'successful' | 'pending' | 'cancelled' | 'refunded'

export interface Branch {
  id: string
  name: string
  address: string
}

export interface MembershipPlan {
  id: string
  name: string
  durationDays: number
  price: number
}

export interface Subscription {
  id: string
  memberId: string
  planId: string
  planName: string
  startDate: string
  expirationDate: string
  price: number
  status: SubscriptionStatus
}

export interface Member {
  id: string
  fullName: string
  phone: string
  email: string
  registrationDate: string
  branchId: string
  planId: string
  subscriptionStartDate: string
  expirationDate: string
  subscriptionStatus: SubscriptionStatus
  totalPrice: number
  amountPaid: number
  remainingBalance: number
  attendanceIds: string[]
  subscriptionIds: string[]
  isArchived: boolean
}

export interface Payment {
  id: string
  memberId: string
  subscriptionId: string
  amount: number
  refundedAmount: number
  method: 'cash' | 'card' | 'bank_transfer' | 'other'
  date: string
  status: PaymentStatus
  notes: string
}

export interface Refund {
  id: string
  paymentId: string
  memberId: string
  amount: number
  reason: string
  date: string
}

export interface Attendance {
  id: string
  memberId: string
  branchId: string
  checkInAt: string
  checkOutAt: string | null
}

export interface Expense {
  id: string
  branchId: string
  category: 'rent' | 'electricity' | 'water' | 'equipment' | 'maintenance' | 'salaries' | 'cleaning' | 'marketing' | 'other'
  description: string
  amount: number
  date: string
}

export interface ApplicationNotification {
  id: string
  title: string
  message: string
  type: 'member' | 'payment' | 'balance' | 'expiring' | 'expired' | 'renewal' | 'expense' | 'attendance'
  createdAt: string
  isRead: boolean
  href: string
  dedupeKey: string
}

export interface ApplicationData {
  gymId: string | null
  gymName: string
  gyms: Gym[]
  branches: Branch[]
  plans: MembershipPlan[]
  members: Member[]
  subscriptions: Subscription[]
  payments: Payment[]
  refunds: Refund[]
  attendance: Attendance[]
  expenses: Expense[]
  notifications: ApplicationNotification[]
}

export interface Gym {
  id: string
  name: string
  address: string
  phone: string
}

export interface MemberInput {
  fullName: string
  phone: string
  email: string
  branchId: string
  planId: string
  registrationDate: string
  subscriptionStartDate: string
  expirationDate: string
  totalPrice: number
  amountPaid: number
}
