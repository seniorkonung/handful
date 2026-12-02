import { formatAmount, twelfths } from './amounts'

// Доли мерки, которыми отмечается съеденное
const portions = [
  { amount: 1, label: '−1' },
  { amount: 1 / 2, label: '−½' },
  { amount: 1 / 3, label: '−⅓' },
  { amount: 1 / 4, label: '−¼' },
]

type Props = {
  name: string
  unit: string
  // Норма показанного периода: в дне — дневная, в неделе — сумма дневных норм; 0 — не задана
  target: number
  eaten: number
  caption: string
  // Доля мерки, которую засчитывает стакан; без неё у группы нет кнопки стакана
  glass?: number
  // null — отмечать порции нельзя: прошлая неделя
  onEat: ((amount: number) => void) | null
  // null — за день нечего возвращать
  onUndo: (() => void) | null
  onSetNorm: () => void
}

export function GroupCard({ name, unit, target, eaten, caption, glass, onEat, onUndo, onSetNorm }: Props) {
  const left = twelfths(target - eaten)
  return (
    <li className="rounded-2xl bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-stone-500">
            {name} · {unit}
          </div>
          {target === 0 ? (
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums">{formatAmount(eaten)}</span>
              <button type="button" className="text-sm text-leaf" onClick={onSetNorm}>
                Задать норму
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-semibold tabular-nums ${left <= 0 ? 'text-leaf' : ''}`}>
                  {left > 0 ? formatAmount(target - eaten) : left < 0 ? `+${formatAmount(eaten - target)}` : '✓'}
                </span>
                <span className="text-sm text-stone-500">{left > 0 ? 'осталось' : left < 0 ? 'сверх нормы' : 'норма выполнена'}</span>
              </div>
              <div className="text-xs text-stone-400">{caption}</div>
            </>
          )}
        </div>
        {onEat && (
          <>
            {onUndo && (
              <button type="button" aria-label="Вернуть последнюю порцию" className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-400" onClick={onUndo}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 14 4 9l5-5" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                </svg>
              </button>
            )}
            <div className="grid shrink-0 grid-cols-2 gap-1">
              {portions.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="h-9 w-11 rounded-xl bg-stone-100 text-sm font-medium"
                  onClick={() => onEat(p.amount)}
                >
                  {p.label}
                </button>
              ))}
              {glass && (
                <button type="button" className="col-span-2 h-9 rounded-xl bg-stone-100 text-sm font-medium" onClick={() => onEat(glass)}>
                  −стакан
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {target > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
          <div className={`h-full rounded-full ${left <= 0 ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, (eaten / target) * 100)}%` }} />
        </div>
      )}
    </li>
  )
}
