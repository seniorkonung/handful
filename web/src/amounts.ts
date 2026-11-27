// Порции отмечаются долями мерки: 1, ½, ⅓, ¼. Суммы таких долей кратны двенадцатой,
// поэтому количества сравниваются и показываются с точностью до двенадцатой

export const twelfths = (x: number) => Math.round(x * 12)

// Доля перенесённого недобора округляется вверх до четверти, чтобы цель читалась
export function roundUpQuarter(x: number) {
  return Math.ceil(x * 4 - 1e-9) / 4
}

const fractions: Record<number, string> = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 9: '¾' }

export function formatAmount(x: number) {
  const t = twelfths(x)
  const whole = Math.floor(t / 12)
  const rest = t % 12
  if (rest === 0) return String(whole)
  if (fractions[rest]) return `${whole || ''}${fractions[rest]}`
  return (t / 12).toFixed(1).replace('.', ',')
}

// Ввод нормы: пусто — 0, запятая как разделитель; null — не число
export function parseAmount(s: string) {
  const t = s.trim().replace(',', '.')
  if (t === '') return 0
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? twelfths(n) / 12 : null
}

// Норма в поле ввода: десятичная запись, которую parseAmount прочтёт обратно
export function amountInput(x: number) {
  return x ? String(+x.toFixed(2)).replace('.', ',') : ''
}
