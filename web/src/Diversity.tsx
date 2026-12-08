import type { Meal, Product } from './db'
import { foodTypes } from './food'
import { addDays, dayKey, type Unit } from './periods'

type Props = {
  unit: Unit
  shownDay: string
  weekDays: string[]
  now: Date
  products: Product[]
  // Все приёмы: по ним же видно, что давно не ели
  meals: Meal[]
  norm: number
}

// Разные продукты из приёмов пищи за неделю; съеденные в показанный день выделены сильнее
export function Diversity({ unit, shownDay, weekDays, now, products, meals, norm }: Props) {
  const today = dayKey(now)
  const ids = (from: string, to: string) => new Set(meals.filter((m) => m.day >= from && m.day <= to).flatMap((m) => m.items.map((i) => i.productId)))
  const weekIds = ids(weekDays[0], weekDays[6])
  const dayIds = ids(shownDay, shownDay)
  const count = products.filter((p) => weekIds.has(p.id)).length

  // Давно не ели: две недели и дольше с последнего приёма или с добавления; подсказка для текущих дня и недели
  const showStale = weekDays.includes(today) && (unit === 'week' || shownDay === today)
  const threshold = dayKey(addDays(now, -14))
  const lastSeen = new Map<string, string>()
  for (const m of meals) for (const i of m.items) if (m.day > (lastSeen.get(i.productId) ?? '')) lastSeen.set(i.productId, m.day)
  const stale = showStale ? products.filter((p) => !weekIds.has(p.id) && (lastSeen.get(p.id) ?? dayKey(new Date(p.createdAt))) <= threshold) : []

  const chipClass = (p: Product) =>
    `rounded-full px-3 py-1.5 text-sm ${unit === 'day' && dayIds.has(p.id) ? 'bg-leaf text-white' : weekIds.has(p.id) ? 'bg-leaf/15 text-leaf' : 'bg-stone-100 text-stone-400'}`

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-sm text-stone-500">Разнообразие</h2>
        <span className="text-sm text-stone-500 tabular-nums">
          <span className={`text-base font-semibold ${count >= norm ? 'text-leaf' : 'text-stone-900'}`}>{count}</span> из {norm} за неделю
        </span>
      </div>
      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
          <div className={`h-full rounded-full ${count >= norm ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, norm ? (count / norm) * 100 : 0)}%` }} />
        </div>
        {products.length === 0 && <p className="mt-3 text-sm text-stone-400">Сюда попадают продукты из приёмов пищи: каждый считается раз в неделю</p>}
        {foodTypes.map((t) => {
          const own = products.filter((p) => p.type === t.id).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
          if (own.length === 0) return null
          return (
            <div key={t.id} className="mt-3">
              <div className="mb-1.5 text-xs text-stone-500">
                {t.name} · {own.filter((p) => weekIds.has(p.id)).length}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {own.map((p) => (
                  <span key={p.id} className={chipClass(p)}>
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {stale.length > 0 && (
        <div className="mt-2 px-1 text-sm text-stone-500">
          Давно не ели: <span className="text-stone-700">{stale.map((p) => p.name).join(', ')}</span>
        </div>
      )}
    </section>
  )
}
