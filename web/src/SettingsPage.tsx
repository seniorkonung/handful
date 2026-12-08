import { useState, type ReactNode } from 'react'
import { db, deleteProduct, deleteTag, diversityAt, type DiversityNorm, type FoodNorm, type Product, type Tag } from './db'
import { factorAt, type FoodType } from './food'
import { TypeSelect } from './TypeSelect'
import { useBackClose } from './useBackClose'

type Props = {
  foodNorms: FoodNorm[]
  diversityNorms: DiversityNorm[]
  products: Product[]
  today: string
  tags: Tag[]
  onClose: () => void
}

// Отдельная страница поверх главного экрана: нормы, продукты и метки; сохраняется всё разом.
// Изменённая норма действует с сегодняшнего дня, прошлые дни остаются при прежней
export function SettingsPage({ foodNorms, diversityNorms, products, today, tags, onClose }: Props) {
  const currentFactor = factorAt(foodNorms, today)
  const [factor, setFactor] = useState(currentFactor)
  const close = useBackClose(onClose)

  const currentDiversity = diversityAt(diversityNorms, today)
  const [diversity, setDiversity] = useState(String(currentDiversity))
  // Названия меток и продуктов по id: id у них не пересекаются
  const [names, setNames] = useState(() => Object.fromEntries([...tags, ...products].map((x) => [x.id, x.name])))
  // Типы продуктов по id; '' — у продукта из старого списка тип ещё не выбран
  const [types, setTypes] = useState<Record<string, FoodType | ''>>(() => Object.fromEntries(products.map((p) => [p.id, p.type ?? ''])))
  const [deleted, setDeleted] = useState<string[]>([])
  // Продукты и метки, добавленные здесь: попадают в базу при сохранении, на день не ставятся
  const [added, setAdded] = useState<(Tag | Product)[]>([])
  const [newProduct, setNewProduct] = useState('')
  const [newType, setNewType] = useState<FoodType | ''>('')
  const [newTag, setNewTag] = useState('')

  const weekly = /^\d+$/.test(diversity.trim()) ? Number(diversity.trim()) : null
  const keptTags = tags.filter((t) => !deleted.includes(t.id))
  const keptProducts = products.filter((p) => !deleted.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  const addedProducts = added.filter((x): x is Product => 'type' in x)
  const addedTags = added.filter((x) => !('type' in x))
  const valid =
    weekly !== null && [...keptTags, ...keptProducts, ...added].every((x) => names[x.id].trim()) && [...keptProducts, ...addedProducts].every((p) => types[p.id])

  async function save() {
    await db.transaction('rw', [db.foodNorms, db.diversityNorms, db.tags, db.marks, db.products, db.meals], async () => {
      if (factor !== currentFactor) await db.foodNorms.put({ id: today, from: today, factor })
      if (weekly !== currentDiversity) await db.diversityNorms.put({ id: today, from: today, weekly: weekly! })
      for (const t of keptTags) if (names[t.id].trim() !== t.name) await db.tags.update(t.id, { name: names[t.id].trim() })
      for (const p of keptProducts)
        if (names[p.id].trim() !== p.name || types[p.id] !== p.type) await db.products.update(p.id, { name: names[p.id].trim(), type: types[p.id] as FoodType })
      for (const id of deleted) await (tags.some((t) => t.id === id) ? deleteTag(id) : deleteProduct(id))
      await db.products.bulkAdd(addedProducts.map((p) => ({ ...p, name: names[p.id].trim(), type: types[p.id] as FoodType })))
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
    if ('type' in item) setTypes((t) => ({ ...t, [item.id]: item.type! }))
  }

  // Списки продуктов и меток длинные: свёрнуты в панели, а раскрытые прокручиваются внутри
  function nameList(title: string, form: ReactNode, items: (Tag | Product)[], label: string, note: (x: Tag | Product) => string, extra?: (x: Tag | Product) => ReactNode) {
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
              {extra?.(x)}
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

          {nameList(
            'Продукты',
            <form
              className="flex gap-2 px-3 pb-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (!newProduct.trim() || !newType) return
                add({ id: crypto.randomUUID(), name: newProduct.trim(), type: newType as FoodType, createdAt: Date.now() })
                setNewProduct('')
                setNewType('')
              }}
            >
              <input value={newProduct} placeholder="Новый продукт" onChange={(e) => setNewProduct(e.target.value)} className={panelInputClass} />
              <TypeSelect label="Тип нового продукта" value={newType} onChange={setNewType} />
              <button type="submit" aria-label="Добавить продукт" disabled={!newProduct.trim() || !newType} className="w-10 rounded-xl bg-stone-900 text-white disabled:opacity-30">
                +
              </button>
            </form>,
            [...addedProducts, ...keptProducts],
            'Название продукта',
            (x) => `Удалить продукт «${x.name}»? Он пропадёт из всех приёмов пищи.`,
            (x) => <TypeSelect required label={`Тип: ${x.name}`} value={types[x.id]} onChange={(t) => setTypes((all) => ({ ...all, [x.id]: t }))} />,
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
