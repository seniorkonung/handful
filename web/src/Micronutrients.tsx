import type { Meal } from './db'
import { LOW_SHARE, MICRO_DAYS, MIN_MEAL_DAYS, microShares, nutrients, sources } from './micro'
import { addDays, dayKey } from './periods'

// Вероятные дефициты за две недели до end: среднее в день против нормы; меньше 70% — «вероятно мало» с продуктами,
// которые это закрывают. Это перекос рациона, а не точный дефицит: содержание и усвоение сильно различаются
export function Micronutrients({ end, today, meals }: { end: Date; today: string; meals: Meal[] }) {
  // Сегодня ещё не доеден: считаются прошлые дни
  const lastFull = dayKey(end) === today ? addDays(end, -1) : end
  const days = Array.from({ length: MICRO_DAYS }, (_, i) => dayKey(addDays(lastFull, i + 1 - MICRO_DAYS)))
  const { days: mealDays, shares } = microShares(meals, days)
  const enough = shares !== null && mealDays >= MIN_MEAL_DAYS
  const low = enough ? nutrients.map((n, i) => ({ ...n, i })).filter((n) => shares[n.i] < LOW_SHARE) : []

  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-sm text-stone-500">Микронутриенты</h2>
        <span className="text-sm text-stone-500">за 2 недели</span>
      </div>
      <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
        {!enough ? (
          <p className="text-sm text-stone-400">
            Мало данных: нужно хотя бы {MIN_MEAL_DAYS} дней с приёмами за 2 недели, сейчас {mealDays}
          </p>
        ) : (
          <>
            {low.length > 0 ? (
              <ul className="mb-3 flex flex-col gap-1 text-sm">
                {low.map((n) => (
                  <li key={n.name}>
                    <span className="font-medium text-amber-700">{n.name}</span> — вероятно мало: {sources[n.i].join(', ')}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-3 text-sm text-leaf">Явных перекосов нет</p>
            )}
            <ul className="flex flex-col gap-1.5">
              {nutrients.map((n, i) => (
                <li key={n.name} className="flex items-center gap-2 text-sm">
                  <span className="w-28 shrink-0">{n.name}</span>
                  <span className="w-10 shrink-0 text-right text-stone-500 tabular-nums">{Math.round(shares![i] * 100)}%</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full ${shares![i] < LOW_SHARE ? 'bg-amber-500' : shares![i] >= 1 ? 'bg-leaf' : 'bg-stone-400'}`}
                      style={{ width: `${Math.min(100, shares![i] * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3 text-xs text-stone-400">Витамин D и йод по еде не оценить: отмечайте добавки метками</p>
      </div>
    </section>
  )
}
