import { useState } from 'react'
import { createProduct, db, type Meal, type Product } from './db'
import { foodTypes, shareClass, shares, sizes, type FoodType, type Share, type Size } from './food'
import { Sheet } from './Sheet'
import { TypeSelect } from './TypeSelect'
import { useBackClose } from './useBackClose'

// Касание продукта перебирает доли: основная → средняя → минимум → убран
const nextShare: Record<Share | 'none', Share | undefined> = { none: 'main', main: 'medium', medium: 'minor', minor: undefined }

// Новый или изменяемый приём пищи дня; продукты без типа из старого списка не предлагаются
export function MealSheet({ day, meal, products, onClose }: { day: string; meal: Meal | undefined; products: Product[]; onClose: () => void }) {
  const close = useBackClose(onClose)
  const [items, setItems] = useState<Record<string, Share>>(() => Object.fromEntries(meal?.items.map((i) => [i.productId, i.share]) ?? []))
  const [size, setSize] = useState<Size | null>(meal?.size ?? null)
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState<FoodType | ''>('')
  const valid = Object.keys(items).length > 0 && size

  function tap(id: string) {
    setItems(({ [id]: current, ...rest }) => {
      const next = nextShare[current ?? 'none']
      return next ? { ...rest, [id]: next } : rest
    })
  }

  async function add() {
    const product = await createProduct(newName.trim(), newType as FoodType)
    setItems((i) => ({ ...i, [product.id]: 'main' }))
    setNewName('')
    setNewType('')
  }

  async function save() {
    const record = { day, size: size!, items: Object.entries(items).map(([productId, share]) => ({ productId, share })) }
    if (meal) await db.meals.update(meal.id, record)
    else await db.meals.add({ ...record, id: crypto.randomUUID(), createdAt: Date.now() })
    close()
  }

  async function remove() {
    await db.meals.delete(meal!.id)
    close()
  }

  const chip = 'rounded-full px-3 py-1.5 text-sm'

  return (
    <Sheet onClose={close}>
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
        Нажатие на продукт меняет его долю в приёме:
        {shares.map((s) => (
          <span key={s.id} className={`rounded-full px-2 py-0.5 ${s.className}`}>
            {s.name}
          </span>
        ))}
        → убрать
      </div>
      {foodTypes.map((t) => {
        const own = products.filter((p) => p.type === t.id).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
        if (own.length === 0) return null
        return (
          <div key={t.id} className="mb-3">
            <div className="mb-1.5 text-xs text-stone-500">{t.name}</div>
            <div className="flex flex-wrap gap-1.5">
              {own.map((p) => (
                <button key={p.id} type="button" className={`${chip} ${items[p.id] ? shareClass(items[p.id]) : 'bg-stone-100 text-stone-700'}`} onClick={() => tap(p.id)}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )
      })}
      <form
        className="mb-1 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (newName.trim() && newType) void add()
        }}
      >
        <input value={newName} placeholder="Новый продукт" onChange={(e) => setNewName(e.target.value)} className="min-w-0 flex-1 rounded-xl bg-stone-100 px-3 py-2 outline-none" />
        <TypeSelect label="Тип нового продукта" value={newType} onChange={setNewType} />
        <button type="submit" aria-label="Добавить продукт" disabled={!newName.trim() || !newType} className="w-10 rounded-xl bg-stone-900 text-white disabled:opacity-30">
          +
        </button>
      </form>

      <div className="sticky -bottom-[max(1rem,env(safe-area-inset-bottom))] -mx-4 mt-3 bg-white px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mb-1.5 text-xs text-stone-500">Размер — относительно обычного приёма</div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {sizes.map((s) => (
            <button key={s.id} type="button" className={`${chip} ${size === s.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'}`} onClick={() => setSize(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {meal && (
            <button type="button" className="rounded-xl px-4 text-sm text-stone-500" onClick={() => void remove()}>
              Удалить
            </button>
          )}
          <button type="button" disabled={!valid} className="flex-1 rounded-xl bg-stone-900 py-2 text-white disabled:opacity-30" onClick={() => void save()}>
            {meal ? 'Сохранить' : 'Добавить приём'}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
