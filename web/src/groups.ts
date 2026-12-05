import type { Norm } from './db'

export type GroupId = 'protein' | 'carbs' | 'fats' | 'veggies' | 'fruits'

// Группы и мерки зашиты в приложение: посуду считают, а не оценивают на глаз.
// glass — доля тарелки, которую засчитывает стакан молока, кефира или ацидофилина
export const groups: { id: GroupId; name: string; unit: string; glass?: number }[] = [
  { id: 'protein', name: 'Белки', unit: 'тарелка', glass: 1 / 6 },
  { id: 'carbs', name: 'Углеводы', unit: 'тарелка' },
  { id: 'fats', name: 'Жиры', unit: 'ст. ложка' },
  { id: 'veggies', name: 'Овощи и зелень', unit: 'тарелка' },
  { id: 'fruits', name: 'Фрукты и ягоды', unit: 'тарелка' },
]

// Дневная норма группы, действовавшая в день day; до первой записи — норма не задана
export function dailyAt(norms: Norm[], group: GroupId, day: string) {
  const own = norms.filter((n) => n.group === group && n.from <= day).sort((a, b) => a.from.localeCompare(b.from))
  return own.at(-1)?.daily ?? 0
}
