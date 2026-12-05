import { formatKg } from './amounts'
import type { Norm, Portion, Weight } from './db'
import { dailyAt, groups, type GroupId } from './groups'
import { addDays, dayKey, dayNumber, startOfWeek } from './periods'

const WINDOW_DAYS = 21
// Группы, от которых зависит набор: в овощах и фруктах мало калорий
const gainGroups: GroupId[] = ['protein', 'carbs', 'fats']

// Скорость набора, кг в неделю, — наклон прямой по взвешиваниям; null — меньше 4 взвешиваний или они охватывают меньше 10 дней
function weeklyRate(points: Weight[]) {
  if (points.length < 4) return null
  const xs = points.map((p) => dayNumber(p.day))
  if (xs.at(-1)! - xs[0] < 9) return null
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length
  const my = points.reduce((s, p) => s + p.kg, 0) / points.length
  const cov = points.reduce((s, p, i) => s + (xs[i] - mx) * (p.kg - my), 0)
  const varx = xs.reduce((s, x) => s + (x - mx) ** 2, 0)
  return (cov / varx) * 7
}

const CHART_WEEKS = 12
const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'short' })
const dayFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const signed = (x: number, digits?: number) => `${x < 0 ? '−' : '+'}${formatKg(Math.abs(x), digits)}`

// Вес за 12 недель, заканчивающихся неделей end: точки — взвешивания, линия — средний вес по неделям
function WeightChart({ end, weights }: { end: Date; weights: Weight[] }) {
  const from = addDays(startOfWeek(end), -7 * (CHART_WEEKS - 1))
  const x0 = dayNumber(dayKey(from))
  const days = CHART_WEEKS * 7
  const points = weights.filter((w) => dayNumber(w.day) - x0 >= 0 && dayNumber(w.day) - x0 < days)
  if (points.length < 2) return null

  const kgs = points.map((p) => p.kg)
  const [min, max] = [Math.min(...kgs), Math.max(...kgs)]
  const [lo, hi] = [min - 0.2, max + 0.2]
  // Справа — поле для подписей веса, снизу — для месяцев
  const [W, H, right] = [320, 100, 30]
  const sx = (x: number) => (x / days) * (W - right)
  const sy = (kg: number) => (1 - (kg - lo) / (hi - lo)) * H

  const averages = Array.from({ length: CHART_WEEKS }, (_, i) => {
    const own = points.filter((p) => Math.floor((dayNumber(p.day) - x0) / 7) === i)
    return own.length ? own.reduce((s, p) => s + p.kg, 0) / own.length : null
  })
  // Неделя без взвешиваний разрывает линию
  const line = averages.map((kg, i) => (kg === null ? '' : `${i > 0 && averages[i - 1] !== null ? 'L' : 'M'}${sx(i * 7 + 3.5)},${sy(kg)}`)).join('')
  const months = Array.from({ length: days }, (_, x) => x).filter((x) => addDays(from, x).getDate() === 1)

  const rate = weeklyRate(points)
  const span = dayNumber(points.at(-1)!.day) - dayNumber(points[0].day)

  return (
    <div className="mb-3">
      <svg viewBox={`0 0 ${W} ${H + 14}`} className="w-full">
        {months.map((x) => (
          <g key={x}>
            <line x1={sx(x)} x2={sx(x)} y1={0} y2={H} className="stroke-stone-200" />
            <text x={sx(x) + 3} y={H + 11} fontSize={9} className="fill-stone-400">
              {monthFormat.format(addDays(from, x))}
            </text>
          </g>
        ))}
        {[max, min].map((kg, i) => (
          <text key={i} x={W} y={sy(kg) + 3} fontSize={9} textAnchor="end" className="fill-stone-400">
            {formatKg(kg)}
          </text>
        ))}
        {points.map((p) => (
          <circle key={p.day} cx={sx(dayNumber(p.day) - x0 + 0.5)} cy={sy(p.kg)} r={2} className="fill-stone-300" />
        ))}
        <path d={line} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="stroke-leaf" />
        {averages.map((kg, i) => kg !== null && <circle key={i} cx={sx(i * 7 + 3.5)} cy={sy(kg)} r={2.5} className="fill-leaf" />)}
      </svg>
      {rate !== null && (
        <p className="text-xs text-stone-500 tabular-nums">
          С {dayFormat.format(new Date(points[0].day + 'T00:00'))}: {signed((rate / 7) * span)} кг, в среднем {signed(rate, 2)} в неделю
        </p>
      )}
    </div>
  )
}

type Props = {
  // Последний учитываемый день: конец показанной недели, не позже сегодня
  end: Date
  today: string
  weights: Weight[]
  // Порции хотя бы за три недели до end
  portions: Portion[]
  norms: Norm[]
}

// Вывод за три недели до end: растёт ли вес с целевой скоростью и выполняются ли нормы
export function WeightTrend({ end, today, weights, portions, norms }: Props) {
  const endKey = dayKey(end)
  const from = dayKey(addDays(end, 1 - WINDOW_DAYS))
  const latest = weights.filter((w) => w.day <= endKey).at(-1)
  const rate = weeklyRate(weights.filter((w) => w.day >= from && w.day <= endKey))

  // Сегодня ещё не доеден: выполнение норм считается по прошлым дням
  const lastFull = endKey === today ? addDays(end, -1) : end
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) => dayKey(addDays(lastFull, i + 1 - WINDOW_DAYS)))
  const inWindow = portions.filter((p) => p.day >= days[0] && p.day <= days.at(-1)!)
  const adherence = groups.map((g) => {
    const norm = days.reduce((s, d) => s + dailyAt(norms, g.id, d), 0)
    const eaten = inWindow.filter((p) => p.group === g.id).reduce((s, p) => s + p.amount, 0)
    // null — нормы группы не было
    return { ...g, share: norm ? eaten / norm : null }
  })

  const [lo, hi] = latest ? [latest.kg * 0.0025, latest.kg * 0.005] : [0, 0]
  const short = adherence.filter((a) => gainGroups.includes(a.id) && a.share !== null && a.share < 0.9)
  const verdict =
    rate === null
      ? 'Мало взвешиваний для вывода: нужно хотя бы 4 за 10 дней'
      : rate > hi
        ? 'Вес растёт быстрее цели: нормы можно немного снизить'
        : rate >= lo
          ? 'Вес растёт в цели: нормы не трогать'
          : short.length > 0
            ? `Нормы не доедаются: поднимать рано, сначала доедать ${short.map((a) => a.name.toLowerCase()).join(', ')}`
            : 'Нормы выполняются, а вес растёт медленно: пора поднять нормы, например на ½ тарелки углеводов или ложку жиров в день'

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-sm text-stone-500">Вес</h2>
        <span className="text-sm text-stone-500 tabular-nums">
          {latest ? (
            <>
              <span className="text-base font-semibold text-stone-900">{formatKg(latest.kg)}</span> кг
            </>
          ) : (
            'Вес отмечается на экране дня'
          )}
        </span>
      </div>
      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
        <WeightChart end={end} weights={weights} />
        {rate !== null && (
          <>
            <div className={`text-xl font-semibold tabular-nums ${rate >= lo && rate <= hi ? 'text-leaf' : ''}`}>{signed(rate, 2)} кг в неделю</div>
            <div className="text-xs text-stone-400 tabular-nums">
              за 3 недели · цель +{formatKg(lo, 2)}…{formatKg(hi, 2)}
            </div>
          </>
        )}
        <p className="mt-1 text-sm">{verdict}</p>
        <h3 className="mt-3 mb-1.5 text-xs text-stone-500">Нормы за 3 недели</h3>
        <ul className="flex flex-col gap-1.5">
          {adherence.map((a) => (
            <li key={a.id} className="flex items-center gap-2 text-sm">
              <span className="w-32 shrink-0 truncate">{a.name}</span>
              <span className="w-10 shrink-0 text-right text-stone-500 tabular-nums">{a.share === null ? '—' : `${Math.round(a.share * 100)}%`}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                <div className={`h-full rounded-full ${a.share !== null && a.share >= 0.9 ? 'bg-leaf' : 'bg-stone-400'}`} style={{ width: `${Math.min(100, (a.share ?? 0) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
