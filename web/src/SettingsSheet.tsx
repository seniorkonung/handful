import { useState } from 'react'
import { amountInput, parseAmount } from './amounts'
import { db, deleteTag, type Norm, type Tag } from './db'
import { groups, normAt } from './groups'
import { Sheet } from './Sheet'

// Мерки и дневные нормы групп, названия меток; сохраняется всё разом.
// Изменённая норма действует с сегодняшнего дня, прошлые дни остаются при прежней
export function SettingsSheet({ norms, today, tags, onClose }: { norms: Norm[]; today: string; tags: Tag[]; onClose: () => void }) {
  const current = Object.fromEntries(groups.map((g) => [g.id, normAt(norms, g.id, today)]))
  const [units, setUnits] = useState(() => Object.fromEntries(groups.map((g) => [g.id, current[g.id].unit])))
  const [dailies, setDailies] = useState(() => Object.fromEntries(groups.map((g) => [g.id, amountInput(current[g.id].daily)])))
  const [names, setNames] = useState(() => Object.fromEntries(tags.map((t) => [t.id, t.name])))
  const [deleted, setDeleted] = useState<string[]>([])

  const parsed = groups.map((g) => ({ group: g.id, unit: units[g.id].trim() || g.unit, daily: parseAmount(dailies[g.id]) }))
  const kept = tags.filter((t) => !deleted.includes(t.id))
  const valid = parsed.every((n) => n.daily !== null) && kept.every((t) => names[t.id].trim())

  async function save() {
    const changed = parsed.filter((n) => n.unit !== current[n.group].unit || n.daily !== current[n.group].daily)
    await db.transaction('rw', db.normHistory, db.tags, db.marks, async () => {
      await db.normHistory.bulkPut(changed.map((n) => ({ ...n, id: `${n.group}:${today}`, from: today, daily: n.daily ?? 0 })))
      for (const t of kept) if (names[t.id].trim() !== t.name) await db.tags.update(t.id, { name: names[t.id].trim() })
      for (const id of deleted) await deleteTag(id)
    })
    onClose()
  }

  function remove(tag: Tag) {
    if (window.confirm(`Удалить метку «${tag.name}»? Она пропадёт со всех дней.`)) setDeleted((d) => [...d, tag.id])
  }

  const inputClass = 'rounded-xl bg-stone-100 px-3 py-2 outline-none'

  return (
    <Sheet onClose={onClose}>
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between pb-3">
          <button type="button" className="text-sm text-stone-500" onClick={onClose}>
            Отмена
          </button>
          <h2 className="font-semibold">Настройки</h2>
          <button type="button" className="text-sm font-medium text-leaf disabled:text-stone-300" disabled={!valid} onClick={() => void save()}>
            Сохранить
          </button>
        </div>

        <div className="overflow-y-auto pb-2">
          <h3 className="mb-2 text-xs text-stone-500">Мерка и норма на день — с сегодняшнего дня</h3>
          <ul className="mb-5 flex flex-col gap-3">
            {groups.map((g) => (
              <li key={g.id}>
                <div className="mb-1 text-sm font-medium">{g.name}</div>
                <div className="flex gap-2">
                  <input
                    aria-label={`Мерка: ${g.name}`}
                    value={units[g.id]}
                    placeholder={g.unit}
                    onChange={(e) => setUnits((u) => ({ ...u, [g.id]: e.target.value }))}
                    className={`${inputClass} min-w-0 flex-1`}
                  />
                  <input
                    aria-label={`Норма на день: ${g.name}`}
                    inputMode="decimal"
                    value={dailies[g.id]}
                    placeholder="0"
                    onChange={(e) => setDailies((d) => ({ ...d, [g.id]: e.target.value }))}
                    className={`${inputClass} w-20 text-right tabular-nums ${parseAmount(dailies[g.id]) === null ? 'ring-2 ring-red-400' : ''}`}
                  />
                </div>
              </li>
            ))}
          </ul>

          <h3 className="mb-2 text-xs text-stone-500">Метки</h3>
          {kept.length === 0 ? (
            <p className="text-sm text-stone-400">Метки добавляются на экране дня</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {kept.map((t) => (
                <li key={t.id} className="flex gap-2">
                  <input
                    aria-label="Название метки"
                    value={names[t.id]}
                    onChange={(e) => setNames((n) => ({ ...n, [t.id]: e.target.value }))}
                    className={`${inputClass} min-w-0 flex-1`}
                  />
                  <button type="button" aria-label={`Удалить метку ${t.name}`} className="px-3 text-stone-400" onClick={() => remove(t)}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Sheet>
  )
}
