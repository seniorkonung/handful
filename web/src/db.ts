import Dexie, { type EntityTable } from 'dexie'
import type { GroupId } from './groups'

// Съеденная порция группы: целая или половинка мерки
export type Portion = {
  id: string
  // Ключ дня 'YYYY-MM-DD'
  day: string
  group: GroupId
  amount: number
  createdAt: number
}

// Мерка и дневная норма группы, действующие с дня from до следующей записи группы:
// прошлые дни считаются по нормам, которые действовали тогда
export type Norm = {
  // Группа и день from: за день у группы одна запись
  id: string
  group: GroupId
  from: string
  unit: string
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
  // Необязательное значение, '' — без значения
  value: string
}

export const db = new Dexie('handful') as Dexie & {
  portions: EntityTable<Portion, 'id'>
  normHistory: EntityTable<Norm, 'id'>
  tags: EntityTable<Tag, 'id'>
  marks: EntityTable<Mark, 'id'>
}

db.version(1).stores({
  portions: 'id, day',
  norms: 'id',
  tags: 'id, createdAt',
  marks: 'id, day, tagId',
})

// Нормы получили историю: прежние действуют на все прошлые дни
db.version(2)
  .stores({ norms: null, normHistory: 'id' })
  .upgrade(async (tx) => {
    const norms = await tx.table('norms').toArray()
    await tx.table('normHistory').bulkAdd(norms.map((n) => ({ id: `${n.id}:0000-01-01`, group: n.id, from: '0000-01-01', unit: n.unit, daily: n.daily })))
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

export async function markDay(day: string, tagId: string, value = '') {
  await db.marks.put({ id: `${day}:${tagId}`, day, tagId, value })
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
