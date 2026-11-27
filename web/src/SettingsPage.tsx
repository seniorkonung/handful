import { useEffect, useState, type ReactNode } from 'react'
import { amountInput, parseAmount } from './amounts'
import { db, deleteProduct, deleteTag, diversityAt, type DiversityNorm, type Norm, type Product, type Tag } from './db'
import { groups, normAt, type GroupId } from './groups'

type Props = {
  norms: Norm[]
  diversityNorms: DiversityNorm[]
  products: Product[]
  today: string
  tags: Tag[]
  onClose: () => void
}

// Отдельная страница поверх главного экрана: мерки и нормы, продукты и метки; сохраняется всё разом.
// Изменённая норма действует с сегодняшнего дня, прошлые дни остаются при прежней
export function SettingsPage({ norms, diversityNorms, products, today, tags, onClose }: Props) {
  const current = Object.fromEntries(groups.map((g) => [g.id, normAt(norms, g.id, today)]))
  const [units, setUnits] = useState(() => Object.fromEntries(groups.map((g) => [g.id, current[g.id].unit])))
  const [dailies, setDailies] = useState(() => Object.fromEntries(groups.map((g) => [g.id, amountInput(current[g.id].daily)])))
  // Страница — запись в истории браузера: системное «назад» закрывает её, а не приложение
  useEffect(() => {
    history.pushState({ page: 'settings' }, '')
    window.addEventListener('popstate', onClose)
    return () => window.removeEventListener('popstate', onClose)
  }, [onClose])
  const close = () => history.back()

  const currentDiversity = diversityAt(diversityNorms, today)
  const [diversity, setDiversity] = useState(String(currentDiversity))
  // Названия меток и продуктов по id: id у них не пересекаются
  const [names, setNames] = useState(() => Object.fromEntries([...tags, ...products].map((x) => [x.id, x.name])))
  const [deleted, setDeleted] = useState<string[]>([])
  // Продукты и метки, добавленные здесь: попадают в базу при сохранении, на день не ставятся
  const [added, setAdded] = useState<(Tag | Product)[]>([])
  const [newProduct, setNewProduct] = useState('')
  const [newGroup, setNewGroup] = useState<GroupId>('protein')
  const [newTag, setNewTag] = useState('')

  const parsed = groups.map((g) => ({ group: g.id, unit: units[g.id].trim() || g.unit, daily: parseAmount(dailies[g.id]) }))
  const weekly = /^\d+$/.test(diversity.trim()) ? Number(diversity.trim()) : null
  const keptTags = tags.filter((t) => !deleted.includes(t.id))
  const keptProducts = products.filter((p) => !deleted.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  const addedProducts = added.filter((x): x is Product => 'group' in x)
  const addedTags = added.filter((x) => !('group' in x))
  const valid = parsed.every((n) => n.daily !== null) && weekly !== null && [...keptTags, ...keptProducts, ...added].every((x) => names[x.id].trim())

  async function save() {
    const changed = parsed.filter((n) => n.unit !== current[n.group].unit || n.daily !== current[n.group].daily)
    await db.transaction('rw', [db.normHistory, db.diversityNorms, db.tags, db.marks, db.products, db.eaten], async () => {
      await db.normHistory.bulkPut(changed.map((n) => ({ ...n, id: `${n.group}:${today}`, from: today, daily: n.daily ?? 0 })))
      if (weekly !== currentDiversity) await db.diversityNorms.put({ id: today, from: today, weekly: weekly! })
      for (const t of keptTags) if (names[t.id].trim() !== t.name) await db.tags.update(t.id, { name: names[t.id].trim() })
      for (const p of keptProducts) if (names[p.id].trim() !== p.name) await db.products.update(p.id, { name: names[p.id].trim() })
      for (const id of deleted) await (tags.some((t) => t.id === id) ? deleteTag(id) : deleteProduct(id))
      await db.products.bulkAdd(addedProducts.map((p) => ({ ...p, name: names[p.id].trim() })))
      await db.tags.bulkAdd(addedTags.map((t) => ({ ...t, name: names[t.id].trim() })))
    })
    close()
  }

  const inputClass = 'rounded-xl bg-white px-3 py-2 shadow-sm outline-none'
  // Поля внутри белых панелей
  const panelInputClass = 'min-w-0 flex-1 rounded-xl bg-stone-100 px-3 py-2 outline-none'

  function remove(x: Tag | Product, note: string) {
    if (added.includes(x)) setAdded((a) => a.filter((y) => y !== x))
    else if (window.confirm(note)) setDeleted((d) => [...d, x.id])
  }

  function add(item: Tag | Product) {
    setAdded((a) => [...a, item])
    setNames((n) => ({ ...n, [item.id]: item.name }))
  }

  // Списки продуктов и меток длинные: свёрнуты в панели, а раскрытые прокручиваются внутри
  function nameList(title: string, form: ReactNode, items: (Tag | Product)[], label: string, note: (x: Tag | Product) => string) {
    return (
      <details className="group mb-3 rounded-xl bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm">
          <span>
            {title} <span className="text-stone-400">· {items.length}</span>
          </span>
          <svg viewBox="0 0 24 24" className="size-4 text-stone-400 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </summary>
        {form}
        <ul className="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto px-3 pb-3">
          {items.map((x) => (
            <li key={x.id} className="flex gap-2">
              <input aria-label={label} value={names[x.id]} onChange={(e) => setNames((n) => ({ ...n, [x.id]: e.target.value }))} className={panelInputClass} />
              <button type="button" aria-label={`Удалить: ${x.name}`} className="px-3 text-stone-400" onClick={() => remove(x, note(x))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      </details>
    )
  }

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

          <h3 className="mb-2 text-xs text-stone-500">Разнообразие — разных продуктов за неделю, с сегодняшнего дня</h3>
          <input
            aria-label="Норма разнообразия"
            inputMode="numeric"
            value={diversity}
            onChange={(e) => setDiversity(e.target.value)}
            className={`${inputClass} mb-5 w-20 text-right tabular-nums ${weekly === null ? 'ring-2 ring-red-400' : ''}`}
          />

          {nameList(
            'Продукты',
            <form
              className="flex gap-2 px-3 pb-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newProduct.trim()) return
                add({ id: crypto.randomUUID(), name: newProduct.trim(), group: newGroup, createdAt: Date.now() })
                setNewProduct('')
              }}
            >
              <input value={newProduct} placeholder="Новый продукт" onChange={(e) => setNewProduct(e.target.value)} className={panelInputClass} />
              <select aria-label="Группа нового продукта" value={newGroup} onChange={(e) => setNewGroup(e.target.value as GroupId)} className="w-28 rounded-xl bg-stone-100 px-2 text-sm outline-none">
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button type="submit" aria-label="Добавить продукт" disabled={!newProduct.trim()} className="w-10 rounded-xl bg-stone-900 text-white disabled:opacity-30">
                +
              </button>
            </form>,
            [...addedProducts, ...keptProducts],
            'Название продукта',
            (x) => `Удалить продукт «${x.name}»? Его отметки пропадут со всех дней.`,
          )}
          {nameList(
            'Метки',
            <form
              className="flex gap-2 px-3 pb-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newTag.trim()) return
                add({ id: crypto.randomUUID(), name: newTag.trim(), createdAt: Date.now() })
                setNewTag('')
              }}
            >
              <input value={newTag} placeholder="Новая метка" onChange={(e) => setNewTag(e.target.value)} className={panelInputClass} />
              <button type="submit" aria-label="Добавить метку" disabled={!newTag.trim()} className="w-10 rounded-xl bg-stone-900 text-white disabled:opacity-30">
                +
              </button>
            </form>,
            [...keptTags, ...addedTags],
            'Название метки',
            (x) => `Удалить метку «${x.name}»? Она пропадёт со всех дней.`,
          )}
        </div>
      </div>
    </div>
  )
}
