import { useEffect, useRef, useState } from 'react'
import { catalog, productById, type CatalogProduct } from './catalog'
import { db, type Meal } from './db'
import { shareClass, shares, sizes, type Share, type Size } from './food'
import { useBackClose } from './useBackClose'

// Касание продукта перебирает доли: основная → средняя → минимум → убран
const nextShare: Record<Share | 'none', Share | undefined> = { none: 'main', main: 'medium', medium: 'minor', minor: undefined }
const FREQUENT_DAYS = 30
const FREQUENT_COUNT = 12

// Поиск не различает «ё» и «е» и удвоенные буквы: «квашенная» находит «квашеная»
const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е').replace(/(.)\1+/g, '$1')

// Клавиатура открыта: видимая область заметно ниже самой высокой за время показа экрана
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    let max = vv.height
    const onResize = () => {
      max = Math.max(max, vv.height)
      setOpen(vv.height < max * 0.75)
    }
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [])
  return open
}

// Касание продукта не забирает фокус у поиска: клавиатура остаётся открытой
const keepFocus = (e: React.MouseEvent) => e.preventDefault()

// Новый или изменяемый приём пищи дня — экран на всю высоту. Весь список длинный: продукт ищется по названию
// или категории, частые продукты — сверху, категории свёрнуты до касания. Пока открыта клавиатура,
// размер и кнопка спрятаны: при поиске они не нужны, а места мало
export function MealSheet({ day, meal, meals, onClose }: { day: string; meal: Meal | undefined; meals: Meal[]; onClose: () => void }) {
  const close = useBackClose(onClose)
  const [items, setItems] = useState<Record<string, Share>>(() => Object.fromEntries(meal?.items.map((i) => [i.productId, i.share]) ?? []))
  const [size, setSize] = useState<Size | null>(meal?.size ?? null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string[]>([])
  const [sizeHelp, setSizeHelp] = useState(false)
  const [shareHelp, setShareHelp] = useState(false)
  const keyboard = useKeyboardOpen()
  const search = useRef<HTMLInputElement>(null)
  // Закрытие без сохранения спрашивает подтверждение, если приём изменён: ✕ легко нажать вместо сохранения
  const [initial] = useState(() => JSON.stringify([meal?.items ?? [], meal?.size ?? null]))
  const dirty = JSON.stringify([Object.entries(items).map(([productId, share]) => ({ productId, share })), size]) !== initial
  const cancel = () => {
    if (!dirty || window.confirm('Закрыть без сохранения?')) close()
  }
  const valid = Object.keys(items).length > 0 && size

  // Частые — по приёмам последних 30 дней до показанного дня
  const from = new Date(day + 'T00:00')
  from.setDate(from.getDate() - FREQUENT_DAYS)
  const counts = new Map<string, number>()
  for (const m of meals) if (new Date(m.day + 'T00:00') >= from) for (const i of m.items) counts.set(i.productId, (counts.get(i.productId) ?? 0) + 1)
  const frequent = [...counts]
    .filter(([id]) => productById.has(id))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'))
    .slice(0, FREQUENT_COUNT)
    .map(([id]) => productById.get(id)!)

  // Слова запроса ищутся в любом порядке: «арахисовое масло» находит «Масло арахисовое»
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const matches = (name: string) => words.every((w) => normalize(name).includes(w))
  const found = words.length ? catalog.map((c) => ({ ...c, products: matches(c.name) ? c.products : c.products.filter((p) => matches(p.name)) })).filter((c) => c.products.length) : []

  function tap(id: string) {
    // Продукт остаётся на своём месте в «В приёме», пока его не уберут
    setItems((all) => {
      const next = nextShare[all[id] ?? 'none']
      return next ? { ...all, [id]: next } : Object.fromEntries(Object.entries(all).filter(([k]) => k !== id))
    })
  }

  async function save() {
    const record = { day, size: size!, items: Object.entries(items).map(([productId, share]) => ({ productId, share })) }
    if (meal) await db.meals.update(meal.id, record)
    else await db.meals.add({ ...record, id: crypto.randomUUID(), createdAt: Date.now() })
    close()
  }

  async function remove() {
    await db.meals.delete(meal!.id)
    close()
  }

  const chip = 'shrink-0 rounded-full px-3 py-1.5 text-sm whitespace-nowrap'
  const chips = (products: CatalogProduct[], wrap = true) => (
    <div className={wrap ? 'flex flex-wrap gap-1.5' : '-mx-4 flex gap-1.5 overflow-x-auto px-4'}>
      {products.map((p) => (
        <button key={p.id} type="button" className={`${chip} ${items[p.id] ? shareClass(items[p.id]) : 'bg-stone-100 text-stone-700'}`} onMouseDown={keepFocus} onClick={() => tap(p.id)}>
          {p.name}
        </button>
      ))}
    </div>
  )
  const selected = Object.keys(items).flatMap((id) => productById.get(id) ?? [])
  const help = (on: boolean) => `flex size-5 shrink-0 items-center justify-center rounded-full text-xs ${on ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-600'}`

  return (
    <div className="fixed inset-0 z-10 mx-auto flex max-w-xl flex-col bg-white">
      <div className="shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Закрыть" className="-ml-2 flex size-9 shrink-0 items-center justify-center text-stone-500" onClick={cancel}>
            ✕
          </button>
          <div className="relative min-w-0 flex-1">
            <input
              ref={search}
              type="search"
              enterKeyHint="done"
              value={query}
              // «Готово» на клавиатуре закрывает её: внизу появляются размер и сохранение
              onKeyDown={(e) => e.key === 'Enter' && search.current?.blur()}
              placeholder="Найти продукт"
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl bg-stone-100 px-3 py-2 pr-9 outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label="Очистить поиск" className="absolute inset-y-0 right-0 px-3 text-stone-400" onMouseDown={keepFocus} onClick={() => setQuery('')}>
                ✕
              </button>
            )}
          </div>
          {keyboard ? (
            <button type="button" className="shrink-0 px-1 text-sm font-medium text-leaf" onClick={() => search.current?.blur()}>
              Готово
            </button>
          ) : (
            <button type="button" aria-label="Как отмечать доли" aria-expanded={shareHelp} className={help(shareHelp)} onMouseDown={keepFocus} onClick={() => setShareHelp((h) => !h)}>
              ?
            </button>
          )}
        </div>
        {shareHelp && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
            Касание:
            {shares.map((s) => (
              <span key={s.id} className={`rounded-full px-2 py-0.5 ${s.className}`}>
                {s.name}
              </span>
            ))}
            → убрать
          </div>
        )}
        {selected.length > 0 && <div className="mt-2">{chips(selected, false)}</div>}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1">
        {words.length ? (
          found.length === 0 ? (
            <p className="mb-3 text-sm text-stone-400">Ничего не нашлось — отметьте «Другое…» в подходящей категории</p>
          ) : (
            found.map((c) => (
              <div key={c.name} className="mb-3">
                <div className="mb-1.5 text-xs text-stone-500">{c.name}</div>
                {chips(c.products)}
              </div>
            ))
          )
        ) : (
          <>
            {frequent.length > 0 && (
              <div className="mb-3">
                <div className="mb-1.5 text-xs text-stone-500">Частые</div>
                {chips(frequent)}
              </div>
            )}
            <ul className="mb-1">
              {catalog.map((c) => {
                const isOpen = open.includes(c.name)
                const picked = c.products.filter((p) => items[p.id]).length
                return (
                  <li key={c.name} className="border-t border-stone-100">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between py-2.5 text-left text-sm"
                      onClick={() => setOpen((o) => (isOpen ? o.filter((n) => n !== c.name) : [...o, c.name]))}
                    >
                      <span>
                        {c.name} {picked > 0 && <span className="text-leaf">· {picked}</span>}
                      </span>
                      <svg viewBox="0 0 24 24" className={`size-4 text-stone-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </button>
                    {isOpen && <div className="pb-3">{chips(c.products)}</div>}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      {!keyboard && (
        <div className="shrink-0 border-t border-stone-100 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs text-stone-500">
            Размер
            <button type="button" aria-label="Примеры размеров" aria-expanded={sizeHelp} className={help(sizeHelp)} onClick={() => setSizeHelp((h) => !h)}>
              ?
            </button>
          </div>
          {sizeHelp && (
            <ul className="mb-2 flex flex-col gap-1 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
              {sizes.map((s) => (
                <li key={s.id}>
                  <span className="font-medium text-stone-900">{s.name}</span> <span className="text-stone-400 tabular-nums">≈ {s.grams} г</span> — {s.examples}
                </li>
              ))}
              <li className="text-stone-500">Горсть орехов или конфета — меньше перекуса: добавьте минимумом к соседнему приёму</li>
            </ul>
          )}
          <div className="mb-2 flex gap-1">
            {sizes.map((s) => (
              <button key={s.id} type="button" className={`flex-auto rounded-full px-1.5 py-1.5 text-xs whitespace-nowrap ${size === s.id ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'}`} onClick={() => setSize(s.id)}>
                {s.name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {meal && (
              <button type="button" className="rounded-xl px-4 text-sm text-stone-500" onClick={() => void remove()}>
                Удалить
              </button>
            )}
            <button type="button" disabled={!valid} className="flex-1 rounded-xl bg-stone-900 py-2 text-white disabled:opacity-30" onClick={() => void save()}>
              {meal ? 'Сохранить' : 'Добавить приём'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
