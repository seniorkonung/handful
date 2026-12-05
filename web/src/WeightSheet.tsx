import { useState } from 'react'
import { db, type Weight } from './db'
import { Sheet } from './Sheet'
import { useBackClose } from './useBackClose'

// Вес дня: ввод, исправление и удаление ошибочного
export function WeightSheet({ day, weight, onClose }: { day: string; weight: Weight | undefined; onClose: () => void }) {
  const close = useBackClose(onClose)
  const [value, setValue] = useState(weight ? String(weight.kg).replace('.', ',') : '')
  const kg = Number(value.trim().replace(',', '.'))
  const valid = value.trim() !== '' && Number.isFinite(kg) && kg > 0

  async function save() {
    await db.weights.put({ day, kg: Math.round(kg * 10) / 10 })
    close()
  }

  async function remove() {
    await db.weights.delete(day)
    close()
  }

  return (
    <Sheet onClose={close}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) void save()
        }}
      >
        <input
          autoFocus
          aria-label="Вес, кг"
          inputMode="decimal"
          value={value}
          placeholder="Вес утром натощак, кг"
          onChange={(e) => setValue(e.target.value)}
          className="min-w-0 flex-1 rounded-xl bg-stone-100 px-3 py-2 tabular-nums outline-none"
        />
        <button type="submit" disabled={!valid} className="rounded-xl bg-stone-900 px-4 text-white disabled:opacity-30">
          Сохранить
        </button>
      </form>
      {weight && (
        <button type="button" className="mt-3 text-sm text-stone-500" onClick={() => void remove()}>
          Удалить вес
        </button>
      )}
    </Sheet>
  )
}
