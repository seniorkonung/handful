import { useState } from 'react'
import { createProduct, db, deleteProduct, toggleEaten, type Product } from './db'
import { groups, type GroupId } from './groups'
import { Sheet } from './Sheet'

// Новый продукт сразу отмечается съеденным в день, из которого его добавили; существующий
// можно поправить или удалить
export function ProductSheet({ day, product, onClose }: { day: string; product?: Product; onClose: () => void }) {
  const [name, setName] = useState(product?.name ?? '')
  const [group, setGroup] = useState<GroupId | null>(product?.group ?? null)
  const valid = name.trim() && group

  async function save() {
    if (product) await db.products.update(product.id, { name: name.trim(), group: group! })
    else await toggleEaten(day, (await createProduct(name.trim(), group!)).id)
    onClose()
  }

  async function remove() {
    // Отметки только за этот день — скорее всего, продукт добавлен по ошибке: спрашивать незачем
    const days = await db.eaten.where('productId').equals(product!.id).filter((e) => e.day !== day).count()
    if (days > 0 && !window.confirm(`Удалить продукт «${product!.name}»? Его отметки пропадут со всех дней.`)) return
    await deleteProduct(product!.id)
    onClose()
  }

  return (
    <Sheet onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) void save()
        }}
      >
        <input
          autoFocus={!product}
          value={name}
          placeholder="Полезный продукт, например «Гречка»"
          onChange={(e) => setName(e.target.value)}
          className="mb-3 w-full rounded-xl bg-stone-100 px-3 py-2 outline-none"
        />
        <div className="mb-3 flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${group === g.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'}`}
            >
              {g.name}
            </button>
          ))}
        </div>
        <button type="submit" disabled={!valid} className="w-full rounded-xl bg-stone-900 py-2 text-white disabled:opacity-30">
          {product ? 'Сохранить' : 'Добавить'}
        </button>
        {product && (
          <button type="button" className="mt-2 w-full rounded-xl py-2 text-red-600" onClick={() => void remove()}>
            Удалить продукт
          </button>
        )}
      </form>
    </Sheet>
  )
}
