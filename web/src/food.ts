import { productById } from './catalog'
import type { FoodNorm, Meal, Weight } from './db'
import { addDays, dayKey, dayNumber } from './periods'

// Доля продукта относительно других продуктов приёма; вес доли делится на сумму весов приёма.
// Доля видна цветом продукта
export type Share = 'main' | 'medium' | 'minor'
export const shares: { id: Share; name: string; weight: number; className: string }[] = [
  { id: 'main', name: 'основная', weight: 1, className: 'bg-leaf text-white' },
  { id: 'medium', name: 'средняя', weight: 0.5, className: 'bg-leaf/40 text-stone-900' },
  { id: 'minor', name: 'минимум', weight: 0.1, className: 'bg-leaf/15 text-leaf' },
]
export const shareClass = (share: Share) => shares.find((s) => s.id === share)!.className

// Размер приёма относительно обычного приёма пользователя, его примерные граммы и эталонные примеры
export type Size = 'snack' | 'small' | 'usual' | 'large' | 'stuffed'
export const sizes: { id: Size; name: string; grams: number; examples: string }[] = [
  { id: 'snack', name: 'Перекус', grams: 150, examples: 'яблоко или банан, стакан кефира, два яйца' },
  { id: 'small', name: 'Небольшой', grams: 300, examples: 'яблоко и два мандарина, тарелка супа без хлеба, творог с бананом' },
  { id: 'usual', name: 'Обычный', grams: 450, examples: 'тарелка гречки с куриной грудкой и огурцом, борщ с хлебом и сметаной, омлет из трёх яиц с хлебом и салатом' },
  { id: 'large', name: 'Большой', grams: 600, examples: 'полная тарелка гарнира с мясом и салатом, суп и небольшое второе' },
  { id: 'stuffed', name: 'До отвала', grams: 800, examples: 'суп, второе и салат; праздничный ужин, после которого тяжело' },
]

// Оценка еды: energy — ккал, protein — граммы белка, produce — граммы овощей и фруктов
export type Food = { energy: number; protein: number; produce: number }
export type Norms = { energy: number | null; protein: number | null; produce: number | null }
const empty: Food = { energy: 0, protein: 0, produce: 0 }

// Граммы продуктов — доли размера приёма; продукт не из списка не считается
function mealFood(meal: Meal): Food {
  const grams = sizes.find((s) => s.id === meal.size)!.grams
  const items = meal.items.flatMap((i) => {
    const product = productById.get(i.productId)
    return product ? [{ product, weight: shares.find((s) => s.id === i.share)!.weight }] : []
  })
  const total = items.reduce((s, i) => s + i.weight, 0)
  return items.reduce((f, { product, weight }) => {
    const g = grams * (weight / total)
    return {
      energy: f.energy + (g * product.kcal) / 100,
      protein: f.protein + (g * product.protein) / 100,
      produce: f.produce + g * product.produce,
    }
  }, empty)
}

// Оценка еды по дням, где были приёмы
export function foodByDay(meals: Meal[]) {
  const byDay = new Map<string, Food>()
  for (const m of meals) {
    const f = mealFood(m)
    const d = byDay.get(m.day) ?? empty
    byDay.set(m.day, { energy: d.energy + f.energy, protein: d.protein + f.protein, produce: d.produce + f.produce })
  }
  return byDay
}

export const BASELINE_DAYS = 14

// Средняя еда первых двух недель учёта — по дням с приёмами среди 14 дней от первого приёма.
// first — день первого приёма; energy — null, пока две недели не прошли
export function foodBaseline(byDay: Map<string, Food>, today: string) {
  const first = [...byDay.keys()].sort()[0]
  if (!first) return null
  const from = dayKey(addDays(new Date(first + 'T00:00'), BASELINE_DAYS))
  if (from > today) return { first, from, energy: null }
  const days = [...byDay.entries()].filter(([d]) => d < from)
  return { first, from, energy: days.reduce((s, [, f]) => s + f.energy, 0) / days.length }
}

export type Baseline = ReturnType<typeof foodBaseline>

export function factorAt(norms: FoodNorm[], day: string) {
  return norms.filter((n) => n.from <= day).sort((a, b) => a.from.localeCompare(b.from)).at(-1)?.factor ?? 1
}

// Нормы дня: еда — средняя первых двух недель с шагами, белок — 2 г на кг последнего веса,
// овощи и фрукты — 400 г по ВОЗ; null — нормы нет
export function normsAt(baseline: Baseline, foodNorms: FoodNorm[], weights: Weight[], day: string): Norms {
  const weight = weights.filter((w) => w.day <= day).at(-1)
  return {
    energy: baseline?.energy != null && day >= baseline.from ? baseline.energy * factorAt(foodNorms, day) : null,
    protein: weight ? weight.kg * 2 : null,
    produce: 400,
  }
}

// Доля выполнения норм за дни: съеденное в днях с нормой к сумме норм; null — норм в эти дни не было
export function fulfilment(days: string[], byDay: Map<string, Food>, normsOn: (day: string) => Norms) {
  const share = (key: keyof Food) => {
    const withNorm = days.filter((d) => normsOn(d)[key] !== null)
    const norm = withNorm.reduce((s, d) => s + normsOn(d)[key]!, 0)
    return norm ? withNorm.reduce((s, d) => s + (byDay.get(d)?.[key] ?? 0), 0) / norm : null
  }
  return { energy: share('energy'), protein: share('protein'), produce: share('produce') }
}

// Сколько дней прошло с первого приёма: для подписи «подбираем норму»
export const baselineDay = (baseline: NonNullable<Baseline>, today: string) => dayNumber(today) - dayNumber(baseline.first) + 1
