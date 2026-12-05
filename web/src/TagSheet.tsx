import { useState } from 'react'
import { createTag, markDay } from './db'
import { Sheet } from './Sheet'
import { useBackClose } from './useBackClose'

// Новая метка сразу ставится на день, из которого её добавили
export function TagSheet({ day, onClose }: { day: string; onClose: () => void }) {
  const close = useBackClose(onClose)
  const [name, setName] = useState('')

  async function add() {
    const tag = await createTag(name.trim())
    await markDay(day, tag.id)
    close()
  }

  return (
    <Sheet onClose={close}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) void add()
        }}
      >
        <input
          autoFocus
          value={name}
          placeholder="Новая метка, например «Омега-3»"
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 rounded-xl bg-stone-100 px-3 py-2 outline-none"
        />
        <button type="submit" disabled={!name.trim()} className="rounded-xl bg-stone-900 px-4 text-white disabled:opacity-30">
          Добавить
        </button>
      </form>
    </Sheet>
  )
}
