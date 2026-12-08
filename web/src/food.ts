import { productById } from './catalog'
import type { FoodNorm, Meal, Weight } from './db'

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

// Цель: норма еды по умолчанию на кг веса и целевая скорость веса — доли веса за неделю
export type Goal = 'gain' | 'maintain' | 'lose'
export const goals: { id: Goal; name: string; kcalPerKg: number; rate: [number, number] }[] = [
  { id: 'gain', name: 'Набор', kcalPerKg: 40, rate: [0.0025, 0.005] },
  { id: 'maintain', name: 'Поддержание', kcalPerKg: 33, rate: [-0.001, 0.001] },
  { id: 'lose', name: 'Похудение', kcalPerKg: 27, rate: [-0.01, -0.005] },
]

export const roundKcal = (kcal: number) => Math.round(kcal / 50) * 50
export const defaultKcal = (goal: Goal, kg: number) => roundKcal(goals.find((g) => g.id === goal)!.kcalPerKg * kg)

// Цель и норма еды дня — последняя запись не позже дня; без записей — набор с нормой от последнего веса
export function planAt(foodNorms: FoodNorm[], weights: Weight[], day: string): { goal: Goal; kcal: number | null } {
  const norm = foodNorms.filter((n) => n.from <= day).sort((a, b) => a.from.localeCompare(b.from)).at(-1)
  if (norm) return norm
  const weight = weights.filter((w) => w.day <= day).at(-1)
  return { goal: 'gain', kcal: weight ? defaultKcal('gain', weight.kg) : null }
}

// Нормы дня: еда — по цели, белок — 2 г на кг последнего веса, овощи и фрукты — 400 г по ВОЗ; null — нормы нет
export function normsAt(foodNorms: FoodNorm[], weights: Weight[], day: string): Norms {
  const weight = weights.filter((w) => w.day <= day).at(-1)
  return {
    energy: planAt(foodNorms, weights, day).kcal,
    protein: weight ? weight.kg * 2 : null,
    produce: 400,
  }
}

// Съеденное и сумма норм за дни; съеденное считается только в днях с нормой. norm — null, если норм не было
export function totals(days: string[], byDay: Map<string, Food>, normsOn: (day: string) => Norms) {
  const total = (key: keyof Food) => {
    const withNorm = days.filter((d) => normsOn(d)[key] !== null)
    const norm = withNorm.reduce((s, d) => s + normsOn(d)[key]!, 0)
    return { eaten: withNorm.reduce((s, d) => s + (byDay.get(d)?.[key] ?? 0), 0), norm: withNorm.length ? norm : null }
  }
  return { energy: total('energy'), protein: total('protein'), produce: total('produce') }
}

// Доля выполнения норм за дни; null — норм в эти дни не было
export function fulfilment(days: string[], byDay: Map<string, Food>, normsOn: (day: string) => Norms) {
  const t = totals(days, byDay, normsOn)
  const share = ({ eaten, norm }: { eaten: number; norm: number | null }) => (norm ? eaten / norm : null)
  return { energy: share(t.energy), protein: share(t.protein), produce: share(t.produce) }
}
