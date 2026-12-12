const tashkentDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tashkent',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function dateInTashkent(value: Date | string) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = value instanceof Date ? value : new Date(value)
  const parts = tashkentDateFormatter.formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function todayInTashkent() {
  return dateInTashkent(new Date())
}

export function addDaysToDate(date: string, days: number) {
  const result = new Date(`${date}T12:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

export function daysUntilDate(date: string) {
  const target = new Date(`${date}T00:00:00Z`).getTime()
  const current = new Date(`${todayInTashkent()}T00:00:00Z`).getTime()
  return Math.round((target - current) / 86_400_000)
}
