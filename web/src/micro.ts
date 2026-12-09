import { catalog } from './catalog'
import type { Meal } from './db'
import { mealGrams } from './food'

// Суточные нормы взрослого мужчины; порядок — как у микронутриентов продукта в catalog.ts.
// Витамин D и йод не считаются: их дают солнце, добавки и йодированная соль, а не продукты списка
export const nutrients: { name: string; unit: string; norm: number }[] = [
  { name: 'Клетчатка', unit: 'г', norm: 30 },
  { name: 'Кальций', unit: 'мг', norm: 1000 },
  { name: 'Железо', unit: 'мг', norm: 8 },
  { name: 'Магний', unit: 'мг', norm: 400 },
  { name: 'Калий', unit: 'мг', norm: 3400 },
  { name: 'Цинк', unit: 'мг', norm: 11 },
  { name: 'Фолат', unit: 'мкг', norm: 400 },
  { name: 'Витамин C', unit: 'мг', norm: 90 },
  { name: 'Витамин A', unit: 'мкг', norm: 900 },
  { name: 'Витамин B12', unit: 'мкг', norm: 2.4 },
  { name: 'Омега-3', unit: 'мг', norm: 250 },
]

export const MICRO_DAYS = 14
export const MIN_MEAL_DAYS = 7
export const LOW_SHARE = 0.7

// Чем закрыть нутриент: три продукта списка, которые дают его больше всего за обычную порцию, без запасных «Другое…»
// и без готовых блюд, сладкого, снэков и соусов — их не советуют ради нутриентов.
// По 100 г советовались бы орехи для клетчатки и сгущёнка для кальция: их столько не едят
const notAdvised = ['Готовые блюда', 'Сладкое', 'Снэки', 'Масла и соусы']
const regular = catalog.filter((c) => !notAdvised.includes(c.name)).flatMap((c) => c.products).filter((p) => !p.name.startsWith('Друг'))
export const sources = nutrients.map((_, i) =>
  [...regular]
    .sort((a, b) => b.micro[i] * b.serving - a.micro[i] * a.serving)
    .slice(0, 3)
    .map((p) => p.name.toLowerCase()),
)

// Среднее в день по дням с приёмами среди days — долей нормы каждого нутриента; days — число дней с приёмами
export function microShares(meals: Meal[], days: string[]) {
  const inDays = meals.filter((m) => days.includes(m.day))
  const mealDays = new Set(inDays.map((m) => m.day)).size
  const sums = nutrients.map(() => 0)
  for (const m of inDays) for (const { product, grams } of mealGrams(m)) product.micro.forEach((v, i) => (sums[i] += (v * grams) / 100))
  return { days: mealDays, shares: mealDays ? sums.map((s, i) => s / mealDays / nutrients[i].norm) : null }
}
