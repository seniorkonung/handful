import { useState } from 'react'
import { toggleEaten, type Eaten, type Product } from './db'
import { groups } from './groups'
import { addDays, dayKey, type Unit } from './periods'

type Props = {
  unit: Unit
  shownDay: string
  weekDays: string[]
  now: Date
  products: Product[]
  // Все отметки: по ним же видно, что давно не ели
  eaten: Eaten[]
  norm: number
  onAdd: () => void
  onEdit: (product: Product) => void
}

// Разные полезные продукты за неделю: в дне продукт отмечается касанием, в неделе только виден
export function Diversity({ unit, shownDay, weekDays, now, products, eaten, norm, onAdd, onEdit }: Props) {
  // В режиме правки касание продукта открывает его карточку, а не отмечает
  const [editing, setEditing] = useState(false)
  const today = dayKey(now)
  const inWeek = eaten.filter((e) => e.day >= weekDays[0] && e.day <= weekDays[6])
  const weekIds = new Set(inWeek.map((e) => e.productId))
  const dayIds = new Set(inWeek.filter((e) => e.day === shownDay).map((e) => e.productId))
  const count = products.filter((p) => weekIds.has(p.id)).length

  // Давно не ели: две недели и дольше с последней отметки или с добавления; подсказка для текущих дня и недели
  const showStale = weekDays.includes(today) && (unit === 'week' || shownDay === today)
  const threshold = dayKey(addDays(now, -14))
  const lastSeen = (p: Product) => eaten.reduce((last, e) => (e.productId === p.id && e.day > last ? e.day : last), dayKey(new Date(p.createdAt)))
  const stale = showStale ? products.filter((p) => !weekIds.has(p.id) && lastSeen(p) <= threshold) : []

  const chipClass = (p: Product) =>
    `rounded-full px-3 py-1.5 text-sm ${
      unit === 'day' && dayIds.has(p.id) ? 'bg-leaf text-white' : weekIds.has(p.id) ? 'bg-leaf/15 text-leaf' : unit === 'day' ? 'bg-stone-100 text-stone-700' : 'bg-stone-100 text-stone-400'
    }`

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-sm text-stone-500">
          Разнообразие
          {unit === 'day' && products.length > 0 && (
            <button type="button" className={`ml-3 ${editing ? 'font-medium text-leaf' : 'text-stone-400'}`} onClick={() => setEditing((e) => !e)}>
              {editing ? 'Готово' : 'Изменить'}
            </button>
          )}
        </h2>
        <span className="text-sm text-stone-500 tabular-nums">
          <span className={`text-base font-semibold ${count >= norm ? 'text-leaf' : 'text-stone-900'}`}>{count}</span> из {norm} за неделю
        </span>
      </div>
      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
          <div className={`h-full rounded-full ${count >= norm ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, norm ? (count / norm) * 100 : 0)}%` }} />
        </div>
        {products.length === 0 && (
          <p className="mt-3 text-sm text-stone-400">
            {unit === 'day' ? 'Добавляйте полезные продукты, которые едите: каждый считается раз в неделю' : 'Продукты добавляются на экране дня'}
          </p>
        )}
        {groups.map((g) => {
          const own = products.filter((p) => p.group === g.id).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
          if (own.length === 0) return null
          return (
            <div key={g.id} className="mt-3">
              <div className="mb-1.5 text-xs text-stone-500">
                {g.name} · {own.filter((p) => weekIds.has(p.id)).length}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {own.map((p) =>
                  unit === 'day' ? (
                    <button
                      key={p.id}
                      type="button"
                      className={editing ? 'rounded-full border border-dashed border-stone-400 px-3 py-1.5 text-sm text-stone-700' : chipClass(p)}
                      onClick={() => (editing ? onEdit(p) : void toggleEaten(shownDay, p.id))}
                    >
                      {p.name}
                      {editing && <span className="ml-1.5 text-stone-400">✎</span>}
                    </button>
                  ) : (
                    <span key={p.id} className={chipClass(p)}>
                      {p.name}
                    </span>
                  ),
                )}
              </div>
            </div>
          )
        })}
        {unit === 'day' && (
          <button type="button" className="mt-3 rounded-full border border-dashed border-stone-300 px-3 py-1.5 text-sm text-stone-500" onClick={onAdd}>
            + Продукт
          </button>
        )}
      </div>
      {stale.length > 0 && (
        <div className="mt-2 px-1 text-sm text-stone-500">
          Давно не ели: <span className="text-stone-700">{stale.map((p) => p.name).join(', ')}</span>
        </div>
      )}
    </section>
  )
}
