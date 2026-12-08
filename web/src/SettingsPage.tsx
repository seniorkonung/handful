import { useState } from 'react'
import { db, deleteTag, diversityAt, type DiversityNorm, type FoodNorm, type Tag } from './db'
import { factorAt } from './food'
import { useBackClose } from './useBackClose'

type Props = {
  foodNorms: FoodNorm[]
  diversityNorms: DiversityNorm[]
  today: string
  tags: Tag[]
  onClose: () => void
}

// Отдельная страница поверх главного экрана: нормы и метки; сохраняется всё разом.
// Изменённая норма действует с сегодняшнего дня, прошлые дни остаются при прежней
export function SettingsPage({ foodNorms, diversityNorms, today, tags, onClose }: Props) {
  const currentFactor = factorAt(foodNorms, today)
  const [factor, setFactor] = useState(currentFactor)
  const close = useBackClose(onClose)

  const currentDiversity = diversityAt(diversityNorms, today)
  const [diversity, setDiversity] = useState(String(currentDiversity))
  // Названия меток по id
  const [names, setNames] = useState(() => Object.fromEntries(tags.map((t) => [t.id, t.name])))
  const [deleted, setDeleted] = useState<string[]>([])
  // Метки, добавленные здесь: попадают в базу при сохранении, на день не ставятся
  const [added, setAdded] = useState<Tag[]>([])
  const [newTag, setNewTag] = useState('')

  const weekly = /^\d+$/.test(diversity.trim()) ? Number(diversity.trim()) : null
  const keptTags = tags.filter((t) => !deleted.includes(t.id))
  const valid = weekly !== null && [...keptTags, ...added].every((t) => names[t.id].trim())

  async function save() {
    await db.transaction('rw', [db.foodNorms, db.diversityNorms, db.tags, db.marks], async () => {
      if (factor !== currentFactor) await db.foodNorms.put({ id: today, from: today, factor })
      if (weekly !== currentDiversity) await db.diversityNorms.put({ id: today, from: today, weekly: weekly! })
      for (const t of keptTags) if (names[t.id].trim() !== t.name) await db.tags.update(t.id, { name: names[t.id].trim() })
      for (const id of deleted) await deleteTag(id)
      await db.tags.bulkAdd(added.map((t) => ({ ...t, name: names[t.id].trim() })))
    })
    close()
  }

  const inputClass = 'rounded-xl bg-white px-3 py-2 shadow-sm outline-none'
  // Поля внутри белых панелей
  const panelInputClass = 'min-w-0 flex-1 rounded-xl bg-stone-100 px-3 py-2 outline-none'

  function remove(t: Tag) {
    if (added.includes(t)) setAdded((a) => a.filter((x) => x !== t))
    else if (window.confirm(`Удалить метку «${t.name}»? Она пропадёт со всех дней.`)) setDeleted((d) => [...d, t.id])
  }

  const items = [...keptTags, ...added]

  return (
    <div className="fixed inset-0 z-10 overflow-y-auto bg-stone-50">
      <div className="mx-auto max-w-xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-stone-50 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <button type="button" className="text-sm text-stone-500" onClick={close}>
            Отмена
          </button>
          <h2 className="font-semibold">Настройки</h2>
          <button type="button" className="text-sm font-medium text-leaf disabled:text-stone-300" disabled={!valid} onClick={() => void save()}>
            Сохранить
          </button>
        </div>

        <div>
          <h3 className="mb-2 text-xs text-stone-500">Норма еды — от средней еды первых двух недель, с сегодняшнего дня</h3>
          <div className="mb-5 flex items-center gap-2">
            <button type="button" aria-label="Снизить норму еды" className={`${inputClass} w-12`} onClick={() => setFactor((f) => Math.round((f - 0.1) * 100) / 100)} disabled={factor <= 0.5}>
              −
            </button>
            <span className="w-16 text-center font-medium tabular-nums">{Math.round(factor * 100)}%</span>
            <button type="button" aria-label="Поднять норму еды" className={`${inputClass} w-12`} onClick={() => setFactor((f) => Math.round((f + 0.1) * 100) / 100)}>
              +
            </button>
          </div>

          <h3 className="mb-2 text-xs text-stone-500">Разнообразие — разных продуктов за неделю, с сегодняшнего дня</h3>
          <input
            aria-label="Норма разнообразия"
            inputMode="numeric"
            value={diversity}
            onChange={(e) => setDiversity(e.target.value)}
            className={`${inputClass} mb-5 w-20 text-right tabular-nums ${weekly === null ? 'ring-2 ring-red-400' : ''}`}
          />

          <details className="group mb-3 rounded-xl bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm">
              <span>
                Метки <span className="text-stone-400">· {items.length}</span>
              </span>
              <svg viewBox="0 0 24 24" className="size-4 text-stone-400 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </summary>
            <form
              className="flex gap-2 px-3 pb-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newTag.trim()) return
                const tag = { id: crypto.randomUUID(), name: newTag.trim(), createdAt: Date.now() }
                setAdded((a) => [...a, tag])
                setNames((n) => ({ ...n, [tag.id]: tag.name }))
                setNewTag('')
              }}
            >
              <input value={newTag} placeholder="Новая метка" onChange={(e) => setNewTag(e.target.value)} className={panelInputClass} />
              <button type="submit" aria-label="Добавить метку" disabled={!newTag.trim()} className="w-10 rounded-xl bg-stone-900 text-white disabled:opacity-30">
                +
              </button>
            </form>
            <ul className="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto px-3 pb-3">
              {items.map((x) => (
                <li key={x.id} className="flex gap-2">
                  <input aria-label="Название метки" value={names[x.id]} onChange={(e) => setNames((n) => ({ ...n, [x.id]: e.target.value }))} className={panelInputClass} />
                  <button type="button" aria-label={`Удалить: ${x.name}`} className="px-3 text-stone-400" onClick={() => remove(x)}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </div>
  )
}
