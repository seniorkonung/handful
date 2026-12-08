import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, diversityAt, toggleMark, type Meal } from './db'
import { Diversity } from './Diversity'
import { ErrorToast } from './ErrorToast'
import { foodBaseline, foodByDay, normsAt } from './food'
import { FoodSummary, MealList } from './FoodSummary'
import { MealSheet } from './MealSheet'
import { addDays, dayKey, periodLabel, periodOf, startOfDay, startOfWeek, type Unit } from './periods'
import { SettingsPage } from './SettingsPage'
import { TagSheet } from './TagSheet'
import { useSwipe } from './useSwipe'
import { WeightEntry } from './WeightEntry'
import { WeightSheet } from './WeightSheet'
import { WeightTrend } from './WeightTrend'

const unitLabels: Record<Unit, string> = { day: 'День', week: 'Неделя' }

// Текущее время раз в минуту: в полночь текущий период сменяется без перезагрузки
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

// Еда и белок дня или недели, приёмы пищи дня, вес, разнообразие за неделю и метки
export default function App() {
  const now = useNow()
  const [unit, setUnit] = useState<Unit>('day')
  // Сдвиг от текущего периода; будущие периоды не показываются
  const [offset, setOffset] = useState(0)
  const { start, end } = periodOf(unit, offset, now)
  const shift = (delta: number) => setOffset((o) => Math.min(0, o + delta))

  const root = useRef<HTMLDivElement>(null)
  useSwipe(root, shift)

  // Метки недели показанного периода: в режиме дня из них берётся показанный день
  const weekFrom = dayKey(startOfWeek(start))
  const weekTo = dayKey(addDays(startOfWeek(start), 7))
  // Последний день недели, не позже сегодня: по нему считаются разнообразие, вес и выполнение норм
  const weekLast = addDays(startOfWeek(start), 6)
  const trendEnd = weekLast < startOfDay(now) ? weekLast : startOfDay(now)
  // Приёмы — все: по ним считаются норма еды первых двух недель, разнообразие и давно не съеденное
  const meals = useLiveQuery(() => db.meals.toCollection().sortBy('createdAt'))
  const marks = useLiveQuery(() => db.marks.where('day').between(weekFrom, weekTo, true, false).toArray(), [weekFrom, weekTo])
  const foodNorms = useLiveQuery(() => db.foodNorms.toArray())
  const tags = useLiveQuery(() => db.tags.orderBy('createdAt').toArray())
  const products = useLiveQuery(() => db.products.toArray())
  const diversityNorms = useLiveQuery(() => db.diversityNorms.toArray())
  const weights = useLiveQuery(() => db.weights.toArray())

  const [settings, setSettings] = useState(false)
  const [addingTag, setAddingTag] = useState(false)
  // Открытый приём пищи: meal — изменяемый, без него — новый
  const [mealSheet, setMealSheet] = useState<{ meal: Meal | undefined } | null>(null)
  const [weighing, setWeighing] = useState(false)

  // Корень рисуется и до загрузки данных: к нему с первой отрисовки привязан свайп
  if (!meals || !marks || !foodNorms || !tags || !products || !diversityNorms || !weights) return <div ref={root} className="min-h-dvh" />

  const today = dayKey(now)
  const shownDay = dayKey(start)
  const weekDays = Array.from({ length: 7 }, (_, i) => dayKey(addDays(startOfWeek(start), i)))
  const byDay = foodByDay(meals, products)
  const baseline = foodBaseline(byDay, today)
  const normsOn = (day: string) => normsAt(baseline, foodNorms, weights, day)
  const untyped = products.some((p) => !p.type)

  const tabClass = (active: boolean) => `shrink-0 rounded-full px-3 py-1.5 text-sm ${active ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'}`
  const arrowClass = 'flex size-9 items-center justify-center rounded-full disabled:opacity-30'
  const chipClass = (active: boolean) => `rounded-full px-3 py-1.5 text-sm ${active ? 'bg-leaf text-white' : 'bg-white text-stone-700 shadow-sm'}`

  // Панели — вне корня со свайпом: движение пальца в них не листает период и не съедает нажатия
  return (
    <>
      <div ref={root} className="mx-auto flex min-h-dvh max-w-xl touch-pan-y flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2">
          {(Object.keys(unitLabels) as Unit[]).map((u) => (
            <button
              key={u}
              type="button"
              className={tabClass(unit === u)}
              onClick={() => {
                setUnit(u)
                setOffset(0)
              }}
            >
              {unitLabels[u]}
            </button>
          ))}
          <button type="button" aria-label="Настройки" className={`${arrowClass} ml-auto text-stone-500`} onClick={() => setSettings(true)}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
              <circle cx="15" cy="6" r="2" />
              <circle cx="9" cy="12" r="2" />
              <circle cx="17" cy="18" r="2" />
            </svg>
          </button>
        </div>

        <div className="-mx-2 flex items-center gap-2 py-2">
          <button type="button" aria-label="Предыдущий период" className={arrowClass} onClick={() => shift(-1)}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          {/* Нажатие возвращает к текущему периоду */}
          <button type="button" className="flex-1 text-center font-medium" onClick={() => setOffset(0)}>
            {periodLabel(unit, start, end, now)}
            {offset === 0 && unit === 'day' && <span className="ml-2 rounded-md bg-leaf/10 px-1.5 py-0.5 text-sm text-leaf">Сегодня</span>}
          </button>
          <button type="button" aria-label="Следующий период" className={arrowClass} disabled={offset === 0} onClick={() => shift(1)}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        {unit === 'day' && <WeightEntry day={shownDay} today={today} weights={weights} onOpen={() => setWeighing(true)} />}

        {untyped && (
          <button type="button" className="mb-2 rounded-2xl bg-amber-100 px-4 py-3 text-left text-sm text-amber-900" onClick={() => setSettings(true)}>
            Не у всех продуктов из старого списка выбран тип — выберите его в настройках
          </button>
        )}

        <FoodSummary days={unit === 'day' ? [shownDay] : weekDays} period={unit === 'day' ? 'дня' : 'недели'} today={today} byDay={byDay} normsOn={normsOn} baseline={baseline} />
        {unit === 'day' && <MealList meals={meals.filter((m) => m.day === shownDay)} products={products} onOpen={(meal) => setMealSheet({ meal })} />}

        {unit === 'week' && <WeightTrend end={trendEnd} today={today} weights={weights} byDay={byDay} normsOn={normsOn} foodNorms={foodNorms} />}

        <Diversity
          unit={unit}
          shownDay={shownDay}
          weekDays={weekDays}
          now={now}
          products={products}
          meals={meals}
          norm={diversityAt(diversityNorms, dayKey(trendEnd))}
        />

        <h2 className="mt-6 mb-2 px-1 text-sm text-stone-500">Метки</h2>
        <div className="flex flex-wrap gap-2">
          {unit === 'day' ? (
            <>
              {tags.map((t) => {
                const marked = marks.some((m) => m.day === shownDay && m.tagId === t.id)
                return (
                  <button key={t.id} type="button" className={chipClass(marked)} onClick={() => void toggleMark(shownDay, t.id)}>
                    {t.name}
                  </button>
                )
              })}
              <button type="button" className="rounded-full border border-dashed border-stone-300 px-3 py-1.5 text-sm text-stone-500" onClick={() => setAddingTag(true)}>
                + Метка
              </button>
            </>
          ) : tags.length === 0 ? (
            <p className="px-1 text-sm text-stone-400">Метки добавляются на экране дня</p>
          ) : (
            tags.map((t) => {
              const days = marks.filter((m) => m.tagId === t.id).length
              return (
                <span key={t.id} className={chipClass(days > 0)}>
                  {t.name} · {days} из 7
                </span>
              )
            })
          )}
        </div>
      </div>

      {settings && <SettingsPage foodNorms={foodNorms} diversityNorms={diversityNorms} products={products} today={today} tags={tags} onClose={() => setSettings(false)} />}
      {addingTag && <TagSheet day={shownDay} onClose={() => setAddingTag(false)} />}
      {mealSheet && <MealSheet day={shownDay} meal={mealSheet.meal} products={products} onClose={() => setMealSheet(null)} />}
      {weighing && <WeightSheet day={shownDay} weight={weights.find((w) => w.day === shownDay)} onClose={() => setWeighing(false)} />}
      <ErrorToast />
    </>
  )
}
