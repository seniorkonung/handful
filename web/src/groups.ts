import type { Norm } from './db'

export type GroupId = 'protein' | 'carbs' | 'fats' | 'veggies' | 'fruits'

// Группы с нормами зашиты в приложение; unit — мерка, пока пользователь не задал свою
export const groups: { id: GroupId; name: string; unit: string }[] = [
  { id: 'protein', name: 'Белки', unit: 'ладонь' },
  { id: 'carbs', name: 'Углеводы', unit: 'горсть' },
  { id: 'fats', name: 'Жиры', unit: 'большой палец' },
  { id: 'veggies', name: 'Овощи и зелень', unit: 'кулак' },
  { id: 'fruits', name: 'Фрукты и ягоды', unit: 'горсть' },
]

// Норма группы, действовавшая в день day; до первой записи — мерка по умолчанию и норма не задана
export function normAt(norms: Norm[], group: GroupId, day: string) {
  const own = norms.filter((n) => n.group === group && n.from <= day).sort((a, b) => a.from.localeCompare(b.from))
  return own.at(-1) ?? { unit: groups.find((g) => g.id === group)!.unit, daily: 0 }
}
