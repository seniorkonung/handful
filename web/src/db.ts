import Dexie, { type EntityTable } from 'dexie'
import type { GroupId } from './groups'

// Съеденная порция группы: доля мерки
export type Portion = {
  id: string
  // Ключ дня 'YYYY-MM-DD'
  day: string
  group: GroupId
  amount: number
  createdAt: number
}

// Дневная норма группы, действующая с дня from до следующей записи группы:
// прошлые дни считаются по нормам, которые действовали тогда
export type Norm = {
  // Группа и день from: за день у группы одна запись
  id: string
  group: GroupId
  from: string
  daily: number
}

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

// Полезный продукт из списка для разнообразия
export type Product = {
  id: string
  name: string
  group: GroupId
  createdAt: number
}

// Продукт съеден в день; за день отмечается один раз, поэтому id — день и продукт
export type Eaten = {
  id: string
  day: string
  productId: string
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
  portions: EntityTable<Portion, 'id'>
  normHistory: EntityTable<Norm, 'id'>
  tags: EntityTable<Tag, 'id'>
  marks: EntityTable<Mark, 'id'>
  products: EntityTable<Product, 'id'>
  eaten: EntityTable<Eaten, 'id'>
  diversityNorms: EntityTable<DiversityNorm, 'id'>
  weights: EntityTable<Weight, 'day'>
}

// Без обратной совместимости (ADR 0002): схема объявлена одной версией, при изменении номер растёт,
// а данные старой схемы не переносятся
db.version(5).stores({
  portions: 'id, day',
  normHistory: 'id',
  tags: 'id, createdAt',
  marks: 'id, day, tagId',
  products: 'id, createdAt',
  eaten: 'id, day, productId',
  diversityNorms: 'id',
  weights: 'day',
})

export async function addPortion(day: string, group: GroupId, amount: number) {
  await db.portions.add({ id: crypto.randomUUID(), day, group, amount, createdAt: Date.now() })
}

// Возвращает последнюю отмеченную за день порцию группы
export async function undoPortion(day: string, group: GroupId) {
  const portions = await db.portions.where('day').equals(day).filter((p) => p.group === group).sortBy('createdAt')
  const last = portions.at(-1)
  if (last) await db.portions.delete(last.id)
}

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

export async function createProduct(name: string, group: GroupId) {
  const product: Product = { id: crypto.randomUUID(), name, group, createdAt: Date.now() }
  await db.products.add(product)
  return product
}

export async function toggleEaten(day: string, productId: string) {
  const id = `${day}:${productId}`
  if (await db.eaten.get(id)) await db.eaten.delete(id)
  else await db.eaten.put({ id, day, productId })
}

export async function deleteProduct(id: string) {
  await db.transaction('rw', db.products, db.eaten, async () => {
    await db.eaten.where('productId').equals(id).delete()
    await db.products.delete(id)
  })
}

// Без записи норма разнообразия — 35: ориентир «30 растений в неделю» плюс источники белка
export const defaultDiversity = 35

export function diversityAt(norms: DiversityNorm[], day: string) {
  return norms.filter((n) => n.from <= day).sort((a, b) => a.from.localeCompare(b.from)).at(-1)?.weekly ?? defaultDiversity
}
