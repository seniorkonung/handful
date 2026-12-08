import type { Meal, Product } from './db'
import { BASELINE_DAYS, baselineDay, fulfilment, shareClass, sizes, type Baseline, type Food, type Norms } from './food'

type Props = {
  // Дни показанного периода: день или неделя
  days: string[]
  period: 'дня' | 'недели'
  today: string
  byDay: Map<string, Food>
  normsOn: (day: string) => Norms
  baseline: Baseline
}

// Еда, белок, овощи и фрукты периода — процентом от нормы; граммов и калорий не видно: оценка грубая
export function FoodSummary({ days, period, today, byDay, normsOn, baseline }: Props) {
  const f = fulfilment(days, byDay, normsOn)
  const energyNote = !baseline
    ? `Норма — средняя еда первых ${BASELINE_DAYS} дней учёта`
    : baseline.energy === null
      ? `Подбираем норму: день ${baselineDay(baseline, today)} из ${BASELINE_DAYS}`
      : 'Нормы тогда ещё не было'
  const rows = [
    { name: 'Еда', share: f.energy, note: energyNote },
    { name: 'Белок', share: f.protein, note: 'Норма — от веса: взвесьтесь' },
    { name: 'Овощи и фрукты', share: f.produce, note: '' },
  ]

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
      {rows.map((r) => (
        <div key={r.name}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-stone-500">{r.name}</span>
            {r.share === null ? (
              <span className="text-right text-sm text-stone-400">{r.note}</span>
            ) : (
              <span className="text-sm text-stone-500">
                <span className={`text-2xl font-semibold tabular-nums ${r.share >= 1 ? 'text-leaf' : 'text-stone-900'}`}>{Math.round(r.share * 100)}%</span> нормы {period}
              </span>
            )}
          </div>
          {r.share !== null && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
              <div className={`h-full rounded-full ${r.share >= 1 ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, r.share * 100)}%` }} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// Приёмы пищи дня: размер и продукты, доля продукта видна по цвету; касание открывает приём
export function MealList({ meals, products, onOpen }: { meals: Meal[]; products: Product[]; onOpen: (meal: Meal | undefined) => void }) {
  const names = new Map(products.map((p) => [p.id, p.name]))
  return (
    <ul className="mt-2 flex flex-col gap-2">
      {meals.map((m) => (
        <li key={m.id}>
          <button type="button" className="w-full rounded-2xl bg-white px-4 py-3 text-left shadow-sm" onClick={() => onOpen(m)}>
            <div className="mb-1.5 text-sm font-medium">{sizes.find((s) => s.id === m.size)!.name}</div>
            <div className="flex flex-wrap gap-1">
              {m.items.map((i) => (
                <span key={i.productId} className={`rounded-full px-2 py-0.5 text-xs ${shareClass(i.share)}`}>
                  {names.get(i.productId)}
                </span>
              ))}
            </div>
          </button>
        </li>
      ))}
      <li>
        <button type="button" className="w-full rounded-2xl border border-dashed border-stone-300 py-3 text-sm text-stone-500" onClick={() => onOpen(undefined)}>
          + Приём пищи
        </button>
      </li>
    </ul>
  )
}
