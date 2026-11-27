export type Unit = 'day' | 'week'

export function startOfDay(now: Date) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function addDays(day: Date, n: number) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + n)
}

// Неделя начинается с понедельника
export function startOfWeek(now: Date) {
  const day = startOfDay(now)
  return addDays(day, -dayOfWeek(day))
}

// Номер дня в неделе: понедельник — 0
export function dayOfWeek(day: Date) {
  return (day.getDay() + 6) % 7
}

// Дата по местному времени 'YYYY-MM-DD': ключ дня, строки сравниваются в порядке дат
export function dayKey(day: Date) {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

// Дней от a до b по ключам дней; через UTC, чтобы переход на летнее время не сдвигал счёт
export function daysBetween(a: string, b: string) {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(b) - utc(a)) / 86_400_000)
}

// Календарный период со сдвигом от текущего: [start, end)
export function periodOf(unit: Unit, offset: number, now: Date) {
  if (unit === 'day') {
    const start = addDays(startOfDay(now), offset)
    return { start, end: addDays(start, 1) }
  }
  const start = addDays(startOfWeek(now), offset * 7)
  return { start, end: addDays(start, 7) }
}

const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
const dayFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const dayWithYearFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function periodLabel(unit: Unit, start: Date, end: Date, now: Date) {
  const thisYear = start.getFullYear() === now.getFullYear()
  if (unit === 'day') return capitalize(weekdayFormat.format(start)) + (thisYear ? '' : ` ${start.getFullYear()}`)
  return `${dayFormat.format(start)} – ${(thisYear ? dayFormat : dayWithYearFormat).format(addDays(end, -1))}`
}
