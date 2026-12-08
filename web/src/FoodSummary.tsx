import type { Meal } from './db'
import { shareClass, sizes, totals, type Food, type Goal, type Norms } from './food'

const number = new Intl.NumberFormat('ru-RU')

type Props = {
  // Дни показанного периода: день или неделя
  days: string[]
  period: 'день' | 'неделю'
  byDay: Map<string, Food>
  normsOn: (day: string) => Norms
  // Цель последнего дня периода: от неё зависит, хорошо ли съесть больше нормы еды
  goal: Goal
}

// Еда, белок, овощи и фрукты периода — числом из нормы, как разнообразие, с полосой прогресса
export function FoodSummary({ days, period, byDay, normsOn, goal }: Props) {
  const t = totals(days, byDay, normsOn)
  const rows = [
    { name: 'Еда', ...t.energy, unit: 'ккал', step: 10, more: goal === 'gain', note: 'Нет нормы: взвесьтесь или задайте её в настройках' },
    { name: 'Белок', ...t.protein, unit: 'г', step: 1, more: true, note: 'Норма — от веса: взвесьтесь' },
    { name: 'Овощи и фрукты', ...t.produce, unit: 'г', step: 10, more: true, note: '' },
  ]

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
      {rows.map((r) => {
        const share = r.norm ? r.eaten / r.norm : 0
        // Зелёный — норма набрана; при поддержании и похудении больше 110% — перебор
        const over = !r.more && share > 1.1
        const done = !over && share >= (r.more ? 1 : 0.9)
        const round = (x: number) => number.format(Math.round(x / r.step) * r.step)
        return (
          <div key={r.name}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm text-stone-500">{r.name}</span>
              {r.norm === null ? (
                <span className="text-right text-sm text-stone-400">{r.note}</span>
              ) : (
                <span className="text-sm text-stone-500 tabular-nums">
                  <span className={`text-base font-semibold ${over ? 'text-amber-700' : done ? 'text-leaf' : 'text-stone-900'}`}>{round(r.eaten)}</span> из {round(r.norm)} {r.unit} за {period}
                </span>
              )}
            </div>
            {r.norm !== null && (
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className={`h-full rounded-full ${over ? 'bg-amber-500' : done ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// Приёмы пищи дня: размер и продукты, доля продукта видна по цвету; касание открывает приём
export function MealList({ meals, onOpen }: { meals: Meal[]; onOpen: (meal: Meal | undefined) => void }) {
  return (
    <ul className="mt-2 flex flex-col gap-2">
      {meals.map((m) => (
        <li key={m.id}>
          <button type="button" className="w-full rounded-2xl bg-white px-4 py-3 text-left shadow-sm" onClick={() => onOpen(m)}>
            <div className="mb-1.5 text-sm font-medium">{sizes.find((s) => s.id === m.size)!.name}</div>
            <div className="flex flex-wrap gap-1">
              {m.items.map((i) => (
                <span key={i.productId} className={`rounded-full px-2 py-0.5 text-xs ${shareClass(i.share)}`}>
                  {i.productId}
                </span>
              ))}
            </div>
          </button>
        </li>
      ))}
      <li>
        <button type="button" className="w-full rounded-2xl border border-dashed border-stone-300 py-3 text-sm text-stone-500" onClick={() => onOpen(undefined)}>
          + Приём пищи
        </button>
      </li>
    </ul>
  )
}
