import { useState } from 'react'
import { createProduct, toggleEaten } from './db'
import { groups, type GroupId } from './groups'
import { Sheet } from './Sheet'
import { useBackClose } from './useBackClose'

// Новый продукт сразу отмечается съеденным в день, из которого его добавили
export function ProductSheet({ day, onClose }: { day: string; onClose: () => void }) {
  const close = useBackClose(onClose)
  const [name, setName] = useState('')
  const [group, setGroup] = useState<GroupId | null>(null)
  const valid = name.trim() && group

  async function add() {
    const product = await createProduct(name.trim(), group!)
    await toggleEaten(day, product.id)
    close()
  }

  return (
    <Sheet onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) void add()
        }}
      >
        <input
          autoFocus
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
          Добавить
        </button>
      </form>
    </Sheet>
  )
}
