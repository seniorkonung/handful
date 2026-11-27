// Порции меряются с шагом в половинку

export function roundUpHalf(x: number) {
  return Math.ceil(x * 2 - 1e-9) / 2
}

export function formatAmount(x: number) {
  const whole = Math.floor(x + 1e-9)
  const half = x - whole >= 0.5 - 1e-9
  if (!half) return String(whole)
  return whole === 0 ? '½' : `${whole}½`
}

// Ввод нормы: пусто — 0, запятая как разделитель; null — не число
export function parseAmount(s: string) {
  const t = s.trim().replace(',', '.')
  if (t === '') return 0
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 2) / 2 : null
}

// Цель дня: дневная норма плюс недобор прошлых дней недели, поровну на оставшиеся дни.
// pastDays — прошлые дни недели, по которым считается недобор; daysLeft — оставшиеся дни с этим.
// Перебор прошлых дней цель не уменьшает
export function dayTarget(daily: number, pastDays: number, daysLeft: number, eatenBefore: number) {
  const debt = Math.max(0, pastDays * daily - eatenBefore)
  return roundUpHalf(daily + debt / daysLeft)
}
