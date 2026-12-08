import { catalog } from './catalog'
import type { Meal } from './db'
import { addDays, dayKey, type Unit } from './periods'

type Props = {
  unit: Unit
  shownDay: string
  weekDays: string[]
  now: Date
  // Все приёмы: по ним же видно, что давно не ели
  meals: Meal[]
  norm: number
}

// Разные продукты из приёмов пищи за неделю по категориям; съеденные в показанный день выделены сильнее
export function Diversity({ unit, shownDay, weekDays, now, meals, norm }: Props) {
  const today = dayKey(now)
  const ids = (from: string, to: string) => new Set(meals.filter((m) => m.day >= from && m.day <= to).flatMap((m) => m.items.map((i) => i.productId)))
  const weekIds = ids(weekDays[0], weekDays[6])
  const dayIds = ids(shownDay, shownDay)
  const week = catalog.map((c) => ({ ...c, products: c.products.filter((p) => weekIds.has(p.id)) })).filter((c) => c.products.length)
  const count = week.reduce((s, c) => s + c.products.length, 0)

  // Давно не ели: продукты из прошлых приёмов, которых не было две недели и дольше; подсказка для текущих дня и недели
  const showStale = weekDays.includes(today) && (unit === 'week' || shownDay === today)
  const threshold = dayKey(addDays(now, -14))
  const lastSeen = new Map<string, string>()
  for (const m of meals) for (const i of m.items) if (m.day > (lastSeen.get(i.productId) ?? '')) lastSeen.set(i.productId, m.day)
  const stale = showStale ? [...lastSeen].filter(([id, day]) => !weekIds.has(id) && day <= threshold).map(([id]) => id) : []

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
        {count === 0 && <p className="mt-3 text-sm text-stone-400">Сюда попадают продукты из приёмов пищи: каждый считается раз в неделю</p>}
        {week.map((c) => (
          <div key={c.name} className="mt-3">
            <div className="mb-1.5 text-xs text-stone-500">
              {c.name} · {c.products.length}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {c.products.map((p) => (
                <span key={p.id} className={`rounded-full px-3 py-1.5 text-sm ${unit === 'day' && dayIds.has(p.id) ? 'bg-leaf text-white' : 'bg-leaf/15 text-leaf'}`}>
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      {stale.length > 0 && (
        <div className="mt-2 px-1 text-sm text-stone-500">
          Давно не ели: <span className="text-stone-700">{stale.join(', ')}</span>
        </div>
      )}
    </section>
  )
}
