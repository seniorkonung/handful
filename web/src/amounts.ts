// Порции отмечаются долями мерки: 1, ½, ⅓, ¼ и стакан — ⅙ тарелки белка. Суммы таких долей
// кратны двенадцатой, поэтому количества сравниваются с точностью до двенадцатой

export const twelfths = (x: number) => Math.round(x * 12)

// Количество показывается десятичной дробью с одним знаком после запятой, целое — без него
export function formatAmount(x: number) {
  return (twelfths(x) / 12).toFixed(1).replace(/\.0$/, '').replace('.', ',')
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

// Килограммы с запятой: вес — с одним знаком, скорость набора — с двумя
export function formatKg(x: number, digits = 1) {
  return x.toFixed(digits).replace('.', ',')
}
