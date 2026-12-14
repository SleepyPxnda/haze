export function useBarStack() {
  const activeBars = useState<string[]>('haze-bar-stack', () => [])

  function register(id: string) {
    if (!activeBars.value.includes(id)) activeBars.value = [...activeBars.value, id]
  }

  function unregister(id: string) {
    if (activeBars.value.includes(id)) activeBars.value = activeBars.value.filter(entry => entry !== id)
  }

  const count = computed(() => activeBars.value.length)

  return { register, unregister, count }
}
