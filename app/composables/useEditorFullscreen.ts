import { useFullscreen } from '@vueuse/core'

export function useEditorFullscreen() {
  const expanded = ref(false)
  const browserFullscreen = useFullscreen()

  async function open() {
    expanded.value = true
    try {
      await browserFullscreen.enter()
    }
    catch {
      expanded.value = true
    }
  }

  async function close() {
    expanded.value = false
    if (browserFullscreen.isFullscreen.value) await browserFullscreen.exit()
  }

  function toggle() {
    return expanded.value ? close() : open()
  }

  watch(browserFullscreen.isFullscreen, (isFullscreen) => {
    if (!isFullscreen) expanded.value = false
  })

  onBeforeUnmount(close)

  return { expanded, close, toggle }
}
