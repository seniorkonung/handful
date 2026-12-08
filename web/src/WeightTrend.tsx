import { formatKg } from './amounts'
import { setFoodNorm, type Weight } from './db'
import { breakAt, fulfilment, goals, planAt, roundKcal, type Food, type History, type Norms } from './food'
import { addDays, dayKey, dayNumber, startOfWeek } from './periods'

const WINDOW_DAYS = 21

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
const number = new Intl.NumberFormat('ru-RU')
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
  history: History
  byDay: Map<string, Food>
  normsOn: (day: string) => Norms
}

// Вывод за три недели до end: идёт ли вес с целевой скоростью цели и выполняются ли нормы
export function WeightTrend({ end, today, history, byDay, normsOn }: Props) {
  const { weights, foodNorms } = history
  const endKey = dayKey(end)
  const from = dayKey(addDays(end, 1 - WINDOW_DAYS))
  const latest = weights.filter((w) => w.day <= endKey).at(-1)
  const rate = weeklyRate(weights.filter((w) => w.day >= from && w.day <= endKey))

  // Сегодня ещё не доеден: выполнение норм считается по прошлым дням
  const lastFull = endKey === today ? addDays(end, -1) : end
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) => dayKey(addDays(lastFull, i + 1 - WINDOW_DAYS)))
  const f = fulfilment(days, byDay, normsOn)
  // Цель или норма еды менялись внутри трёх недель или учёт возобновился после перерыва: вес ещё не показал, подходит ли норма
  const changed = foodNorms.some((n) => n.from > days[0] && n.from <= endKey)
  const after = breakAt(history.mealDays, endKey)
  const resumed = after !== null && after > days[0]

  const goal = goals.find((g) => g.id === planAt(history, endKey).goal)!
  const [lo, hi] = latest ? goal.rate.map((r) => latest.kg * r) : [0, 0]
  // Новая норма предлагается только на текущей неделе: она действует с сегодняшнего дня.
  // Шаг считается от съеденного, а не только от нормы: иначе при еде сверх нормы «повышение» оказалось бы шагом назад
  const plan = planAt(history, today)
  let target: number | null = null
  let verdict: string
  if (rate === null) verdict = 'Мало взвешиваний для вывода: нужно хотя бы 4 за 10 дней'
  else if (f.energy === null) verdict = 'Нет нормы еды: взвесьтесь или задайте её в настройках'
  else if (resumed) verdict = 'Учёт возобновился после перерыва, норма еды — снова от веса: вывод — через три недели'
  else if (changed) verdict = 'Цель или норма еды недавно менялись: вывод — когда с ними пройдут три недели'
  else if (rate < lo) {
    if (f.energy < 0.9) verdict = 'Вес ниже цели, но норма еды не доедается: сначала доедать её'
    else {
      verdict = 'Вес идёт ниже цели: подними норму еды на 10% от того, что ешь'
      target = Math.max(1, f.energy) * 1.1
    }
  } else if (rate > hi) {
    if (f.energy > 1.1) verdict = 'Вес выше цели, но норма еды превышается: сначала держаться её'
    else {
      verdict = 'Вес идёт выше цели: снизь норму еды на 10% от того, что ешь'
      target = Math.min(1, f.energy) * 0.9
    }
  } else if (Math.abs(f.energy - 1) > 0.1) {
    verdict = `Вес идёт по цели, а ты ешь ${f.energy > 1 ? 'больше' : 'меньше'} нормы: сделай нормой то, что ешь`
    target = f.energy
  } else verdict = 'Вес идёт по цели: норму еды не трогать'
  // target — доля текущей нормы; за три недели без смены нормы она и была нормой этих дней
  const newKcal = endKey === today && plan.kcal !== null && target !== null ? roundKcal(plan.kcal * target) : null

  const rows = [
    { name: 'Еда', share: f.energy },
    { name: 'Белок', share: f.protein },
    { name: 'Овощи и фрукты', share: f.produce },
  ]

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
              за 3 недели · цель {signed(lo, 2)}…{signed(hi, 2)}
            </div>
          </>
        )}
        <p className="mt-1 text-sm">{verdict}</p>
        {newKcal !== null && (
          <button type="button" className="mt-2 rounded-xl bg-stone-900 px-3 py-1.5 text-sm text-white" onClick={() => void setFoodNorm(today, plan.goal, newKcal)}>
            Сделать нормой {number.format(newKcal)} ккал
          </button>
        )}
        {f.protein !== null && f.protein < 0.9 && <p className="mt-2 text-sm">Белка мало: делайте мясо, рыбу, яйца или творог основной долей приёма</p>}
        {f.produce !== null && f.produce < 0.9 && <p className="mt-2 text-sm">Овощей и фруктов мало: добавляйте их к приёмам или ешьте фрукты на перекус</p>}
        <h3 className="mt-3 mb-1.5 text-xs text-stone-500">Нормы за 3 недели</h3>
        <ul className="flex flex-col gap-1.5">
          {rows.map((a) => (
            <li key={a.name} className="flex items-center gap-2 text-sm">
              <span className="w-32 shrink-0">{a.name}</span>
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
