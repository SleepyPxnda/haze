import { useSyncQueue } from '~/composables/useSyncQueue'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

function checkForUpdate() {
  navigator.serviceWorker?.getRegistration()
    .then((registration) => registration?.update())
    .catch(() => undefined)
}

export function useAppUpdate() {
  const { $pwa } = useNuxtApp()
  const { isOnline, processQueue } = useSyncQueue()

  const needRefresh = computed(() => $pwa?.needRefresh ?? false)
  const dismissed = useState('haze-update-dismissed', () => false)
  const open = computed(() => needRefresh.value && !dismissed.value)

  function dismiss() {
    dismissed.value = true
  }

  function reopen() {
    dismissed.value = false
  }

  async function confirmUpdate() {
    if (isOnline.value) await processQueue()
    await $pwa?.updateServiceWorker(true)
  }

  function start() {
    if (import.meta.server) return
    const interval = setInterval(checkForUpdate, CHECK_INTERVAL_MS)
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') checkForUpdate()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    onScopeDispose(() => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    })
  }

  return { open, needRefresh, dismiss, reopen, confirmUpdate, start }
}
