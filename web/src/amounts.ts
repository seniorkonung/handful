// Килограммы с запятой: вес — с одним знаком, скорость набора — с двумя
export function formatKg(x: number, digits = 1) {
  return x.toFixed(digits).replace('.', ',')
}
