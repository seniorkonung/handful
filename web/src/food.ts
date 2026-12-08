import type { FoodNorm, Meal, Product, Weight } from './db'
import { addDays, dayKey, dayNumber } from './periods'

export type FoodType = 'meat' | 'dairy' | 'cheese' | 'grains' | 'bread' | 'veggies' | 'fruits' | 'dense'

// Типы продуктов зашиты; за типом — средние ккал и белок на 100 г. Пользователь чисел не видит: оценка грубая
export const foodTypes: { id: FoodType; name: string; kcal: number; protein: number }[] = [
  { id: 'meat', name: 'Мясо, птица, рыба', kcal: 180, protein: 22 },
  { id: 'dairy', name: 'Яйца, творог, молочное', kcal: 110, protein: 10 },
  { id: 'cheese', name: 'Сыр, колбаса', kcal: 320, protein: 20 },
  { id: 'grains', name: 'Крупы, макароны, картошка', kcal: 120, protein: 3.5 },
  { id: 'bread', name: 'Хлеб, выпечка', kcal: 280, protein: 8 },
  { id: 'veggies', name: 'Овощи и зелень', kcal: 30, protein: 1.5 },
  { id: 'fruits', name: 'Фрукты и ягоды', kcal: 55, protein: 0.8 },
  { id: 'dense', name: 'Орехи, масло, сладкое', kcal: 600, protein: 8 },
]

// Доля продукта относительно других продуктов приёма; вес доли делится на сумму весов приёма.
// Доля видна цветом продукта
export type Share = 'main' | 'medium' | 'minor'
export const shares: { id: Share; name: string; weight: number; className: string }[] = [
  { id: 'main', name: 'основная', weight: 1, className: 'bg-leaf text-white' },
  { id: 'medium', name: 'средняя', weight: 0.5, className: 'bg-leaf/40 text-stone-900' },
  { id: 'minor', name: 'минимум', weight: 0.1, className: 'bg-leaf/15 text-leaf' },
]
export const shareClass = (share: Share) => shares.find((s) => s.id === share)!.className

// Размер приёма относительно обычного приёма пользователя и его примерные граммы
export type Size = 'snack' | 'small' | 'usual' | 'large' | 'stuffed'
export const sizes: { id: Size; name: string; grams: number }[] = [
  { id: 'snack', name: 'Перекус', grams: 150 },
  { id: 'small', name: 'Небольшой', grams: 300 },
  { id: 'usual', name: 'Обычный', grams: 450 },
  { id: 'large', name: 'Большой', grams: 600 },
  { id: 'stuffed', name: 'До отвала', grams: 800 },
]

// Оценка еды: energy — ккал, protein — граммы белка, produce — граммы овощей и фруктов
export type Food = { energy: number; protein: number; produce: number }
export type Norms = { energy: number | null; protein: number | null; produce: number | null }
const empty: Food = { energy: 0, protein: 0, produce: 0 }
const produceTypes: FoodType[] = ['veggies', 'fruits']

function mealFood(meal: Meal, types: Map<string, FoodType | undefined>): Food {
  const grams = sizes.find((s) => s.id === meal.size)!.grams
  const items = meal.items.flatMap((i) => {
    const type = foodTypes.find((t) => t.id === types.get(i.productId))
    return type ? [{ type, weight: shares.find((s) => s.id === i.share)!.weight }] : []
  })
  const total = items.reduce((s, i) => s + i.weight, 0)
  return items.reduce((f, i) => {
    const g = grams * (i.weight / total)
    return {
      energy: f.energy + (g * i.type.kcal) / 100,
      protein: f.protein + (g * i.type.protein) / 100,
      produce: f.produce + (produceTypes.includes(i.type.id) ? g : 0),
    }
  }, empty)
}

// Оценка еды по дням, где были приёмы
export function foodByDay(meals: Meal[], products: Product[]) {
  const types = new Map(products.map((p) => [p.id, p.type]))
  const byDay = new Map<string, Food>()
  for (const m of meals) {
    const f = mealFood(m, types)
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
