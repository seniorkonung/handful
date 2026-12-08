import Dexie, { type EntityTable } from 'dexie'
import type { Share, Size } from './food'

// Пользовательская пометка дня, например «омега-3» или «витамин D»
export type Tag = {
  id: string
  name: string
  createdAt: number
}

// Метка, поставленная на день; на день ставится один раз, поэтому id — день и метка
export type Mark = {
  id: string
  day: string
  tagId: string
}

// Приём пищи: продукты из списка приложения с долями и размер относительно обычного приёма; productId — название продукта
export type Meal = {
  id: string
  day: string
  size: Size
  items: { productId: string; share: Share }[]
  createdAt: number
}

// Шаг нормы еды — множитель средней еды первых двух недель, действует с дня from до следующей записи
export type FoodNorm = {
  id: string
  from: string
  factor: number
}

// Норма разнообразия — разных продуктов за неделю, действует с дня from до следующей записи
export type DiversityNorm = {
  id: string
  from: string
  weekly: number
}

// Вес на утро дня: за день одно значение, повторный ввод исправляет его
export type Weight = {
  day: string
  kg: number
}

export const db = new Dexie('handful') as Dexie & {
  tags: EntityTable<Tag, 'id'>
  marks: EntityTable<Mark, 'id'>
  meals: EntityTable<Meal, 'id'>
  foodNorms: EntityTable<FoodNorm, 'id'>
  diversityNorms: EntityTable<DiversityNorm, 'id'>
  weights: EntityTable<Weight, 'day'>
}

// Без обратной совместимости (ADR 0002): схема объявлена одной версией, при изменении номер растёт,
// а данные старой схемы не переносятся. Приёмы старой схемы ссылаются на продукты пользователя,
// которых больше нет, поэтому они удаляются, а не остаются пустыми
db.version(7)
  .stores({
    tags: 'id, createdAt',
    marks: 'id, day, tagId',
    meals: 'id, day',
    foodNorms: 'id',
    diversityNorms: 'id',
    weights: 'day',
  })
  .upgrade((tx) => tx.table('meals').clear())

export async function markDay(day: string, tagId: string) {
  await db.marks.put({ id: `${day}:${tagId}`, day, tagId })
}

export async function toggleMark(day: string, tagId: string) {
  const id = `${day}:${tagId}`
  if (await db.marks.get(id)) await db.marks.delete(id)
  else await markDay(day, tagId)
}

export async function createTag(name: string) {
  const tag: Tag = { id: crypto.randomUUID(), name, createdAt: Date.now() }
  await db.tags.add(tag)
  return tag
}

export async function deleteTag(id: string) {
  await db.transaction('rw', db.tags, db.marks, async () => {
    await db.marks.where('tagId').equals(id).delete()
    await db.tags.delete(id)
  })
}

// Шаг нормы еды действует с сегодняшнего дня
export async function setFoodFactor(today: string, factor: number) {
  await db.foodNorms.put({ id: today, from: today, factor })
}

// Без записи норма разнообразия — 35: ориентир «30 растений в неделю» плюс источники белка
export const defaultDiversity = 35

export function diversityAt(norms: DiversityNorm[], day: string) {
  return norms.filter((n) => n.from <= day).sort((a, b) => a.from.localeCompare(b.from)).at(-1)?.weekly ?? defaultDiversity
}
