import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Экран или панель поверх главного экрана — запись в истории браузера: системное «назад» закрывает их,
// а не приложение. Возвращает закрытие изнутри: оно тоже идёт через историю, чтобы запись не осталась
export function useBackClose(onClose: () => void) {
  const latest = useRef(onClose)
  useLayoutEffect(() => {
    latest.current = onClose
  })
  const [id] = useState(() => crypto.randomUUID())

  useEffect(() => {
    // StrictMode запускает эффект дважды: запись добавляется один раз
    if (history.state?.overlay !== id) history.pushState({ overlay: id }, '')
    const onPop = () => latest.current()
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [id])

  // Повторное закрытие, например двойное касание, не уводит назад дальше своей записи
  return () => {
    if (history.state?.overlay === id) history.back()
  }
}
