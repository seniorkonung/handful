import { useState } from 'react'
import { db, type Mark } from './db'
import { Sheet } from './Sheet'

// Значение метки на день или её снятие
export function MarkSheet({ mark, name, onClose }: { mark: Mark; name: string; onClose: () => void }) {
  const [value, setValue] = useState(mark.value)

  async function save() {
    await db.marks.update(mark.id, { value: value.trim() })
    onClose()
  }

  async function unmark() {
    await db.marks.delete(mark.id)
    onClose()
  }

  return (
    <Sheet onClose={onClose}>
      <h2 className="mb-3 font-semibold">{name}</h2>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <input
          value={value}
          placeholder="Значение, необязательно"
          onChange={(e) => setValue(e.target.value)}
          className="min-w-0 flex-1 rounded-xl bg-stone-100 px-3 py-2 outline-none"
        />
        <button type="submit" className="rounded-xl bg-stone-900 px-4 text-white">
          Сохранить
        </button>
      </form>
      <button type="button" className="w-full rounded-xl py-2 text-red-600" onClick={() => void unmark()}>
        Снять метку
      </button>
    </Sheet>
  )
}
