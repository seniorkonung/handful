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

// Нет записи — мерка по умолчанию и норма не задана
export function normOf(norms: Norm[], id: GroupId): Norm {
  return norms.find((n) => n.id === id) ?? { id, unit: groups.find((g) => g.id === id)!.unit, daily: 0 }
}
