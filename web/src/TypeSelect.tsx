import { foodTypes, type FoodType } from './food'

// required — тип обязателен, и пустой выбор подсвечен: у продукта из старого списка типа нет
export function TypeSelect({ label, value, onChange, required }: { label: string; value: FoodType | ''; onChange: (type: FoodType) => void; required?: boolean }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as FoodType)}
      className={`w-28 shrink-0 rounded-xl bg-stone-100 px-2 text-sm outline-none ${required && !value ? 'ring-2 ring-red-400' : ''}`}
    >
      <option value="" disabled>
        Тип
      </option>
      {foodTypes.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  )
}
