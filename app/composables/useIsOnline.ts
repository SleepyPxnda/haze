import { useMounted, useOnline } from '@vueuse/core'

export function useIsOnline() {
  const online = useOnline()
  const mounted = useMounted()
  return computed(() => !mounted.value || online.value)
}
