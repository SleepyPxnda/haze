import { until } from '@vueuse/core'
import { formatUpdateMessage } from '#shared/utils/version'
import { useSyncQueue } from '~/composables/useSyncQueue'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

export function useAppUpdate() {
  const { $pwa } = useNuxtApp()
  const { isOnline, syncing, processQueue } = useSyncQueue()
  const config = useRuntimeConfig()
  const current = { version: config.public.appVersion, commit: config.public.appCommit }

  const needRefresh = computed(() => $pwa?.needRefresh ?? false)
  const dismissed = useState('haze-update-dismissed', () => false)
  const updating = useState('haze-update-updating', () => false)
  const latest = useState<{ version: string, commit: string } | null>('haze-update-latest', () => null)
  const open = computed(() => needRefresh.value && !dismissed.value)
  const message = computed(() => formatUpdateMessage(current, latest.value))

  function dismiss() {
    if (updating.value) return
    dismissed.value = true
  }

  function reopen() {
    dismissed.value = false
  }

  async function fetchLatestVersion() {
    try {
      latest.value = await $fetch('/api/version')
    }
    catch {
      latest.value = null
    }
  }

  async function checkForUpdate() {
    await navigator.serviceWorker?.getRegistration()
      .then((registration) => registration?.update())
      .catch(() => undefined)
    await fetchLatestVersion()
  }

  async function activateNewVersion() {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (!registration?.waiting) {
      window.location.reload()
      return
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    await $pwa?.updateServiceWorker(true)
  }

  async function confirmUpdate() {
    if (updating.value) return
    updating.value = true
    try {
      if (isOnline.value) {
        await until(syncing).toBe(false)
        await processQueue()
      }
      await activateNewVersion()
    }
    catch {
      updating.value = false
    }
  }

  function start() {
    if (import.meta.server) return
    const interval = setInterval(checkForUpdate, CHECK_INTERVAL_MS)
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') checkForUpdate()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    const stopRefreshWatch = watch(needRefresh, (value) => {
      if (value) fetchLatestVersion()
    }, { immediate: true })
    onScopeDispose(() => {
      stopRefreshWatch()
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    })
  }

  return { open, needRefresh, updating, syncing, message, dismiss, reopen, confirmUpdate, start }
}
