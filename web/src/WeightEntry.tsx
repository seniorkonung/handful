import { formatKg } from './amounts'
import type { Weight } from './db'
import { dayNumber } from './periods'

const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней')

// Вес показанного дня. Сегодня без взвешивания давление растёт с днями без взвешивания:
// на второй день напоминание, с третьего — настойчиво
export function WeightEntry({ day, today, weights, onOpen }: { day: string; today: string; weights: Weight[]; onOpen: () => void }) {
  const own = weights.find((w) => w.day === day)
  const last = weights.filter((w) => w.day < day).at(-1)
  const gap = last ? dayNumber(day) - dayNumber(last.day) : Infinity

  if (own || day !== today || gap <= 1)
    return (
      <button type="button" className="mb-2 self-start px-1 text-sm text-stone-500" onClick={onOpen}>
        {own ? (
          <>
            Вес <span className="font-medium text-stone-900 tabular-nums">{formatKg(own.kg)}</span> кг
          </>
        ) : (
          '+ Вес'
        )}
      </button>
    )
  return (
    <button
      type="button"
      className={`mb-2 rounded-2xl px-4 py-3 text-left text-sm ${gap === 2 ? 'bg-leaf/10 text-leaf' : 'bg-amber-100 text-amber-900'}`}
      onClick={onOpen}
    >
      {!last ? 'Взвесьтесь: по весу видно, хватает ли норм' : gap === 2 ? 'Взвеситься — утром, натощак' : `${gap} ${plural(gap)} без взвешивания — взвесьтесь утром, натощак`}
    </button>
  )
}
