import { formatAmount } from './amounts'

type Props = {
  name: string
  unit: string
  daily: number
  // Норма показанного периода: в дне — с перенесённым недобором, в неделе — дневная × 7
  target: number
  eaten: number
  caption: string
  // null — отмечать порции нельзя: прошлая неделя
  onEat: ((amount: number) => void) | null
  // null — за день нечего возвращать
  onUndo: (() => void) | null
  onSetNorm: () => void
}

export function GroupCard({ name, unit, daily, target, eaten, caption, onEat, onUndo, onSetNorm }: Props) {
  const left = target - eaten
  return (
    <li className="rounded-2xl bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-stone-500">
            {name} · {unit}
          </div>
          {daily === 0 ? (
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
                  {left > 0 ? formatAmount(left) : left < 0 ? `+${formatAmount(-left)}` : '✓'}
                </span>
                <span className="text-sm text-stone-500">{left > 0 ? 'осталось' : left < 0 ? 'сверх нормы' : 'норма выполнена'}</span>
              </div>
              <div className="text-xs text-stone-400">{caption}</div>
            </>
          )}
        </div>
        {onEat && (
          <div className="flex shrink-0 items-center gap-1.5">
            {onUndo && (
              <button type="button" aria-label="Вернуть последнюю порцию" className="flex size-9 items-center justify-center rounded-full text-stone-400" onClick={onUndo}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 14 4 9l5-5" />
                  <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
                </svg>
              </button>
            )}
            <button type="button" className="size-11 rounded-full bg-stone-100 font-medium" onClick={() => onEat(0.5)}>
              −½
            </button>
            <button type="button" className="size-11 rounded-full bg-stone-900 font-medium text-white" onClick={() => onEat(1)}>
              −1
            </button>
          </div>
        )}
      </div>
      {daily > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
          <div className={`h-full rounded-full ${left <= 0 ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, (eaten / target) * 100)}%` }} />
        </div>
      )}
    </li>
  )
}
