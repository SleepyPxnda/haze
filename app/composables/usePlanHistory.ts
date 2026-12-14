import { toast } from 'vue-sonner'

const MAX_HISTORY_STEPS = 20

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

export function usePlanHistory(storeId: number, onRestore: () => Promise<void> | void) {
  const undoStack = ref<Record<string, unknown>[]>([])
  const redoStack = ref<Record<string, unknown>[]>([])

  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)

  async function fetchSnapshot(): Promise<Record<string, unknown>> {
    return await $fetch(`/api/stores/${storeId}/plan-snapshot`)
  }

  async function record<Result>(action: () => Promise<Result> | Result): Promise<Result> {
    try {
      const snapshot = await fetchSnapshot()
      undoStack.value = [...undoStack.value, snapshot].slice(-MAX_HISTORY_STEPS)
      redoStack.value = []
    }
    catch {
      // Best effort: the action proceeds even when the pre-step snapshot could not be taken.
    }
    return await action()
  }

  async function restore(from: Ref<Record<string, unknown>[]>, to: Ref<Record<string, unknown>[]>, fallback: string) {
    if (from.value.length === 0) return
    const target = from.value[from.value.length - 1] as Record<string, unknown>
    try {
      const current = await fetchSnapshot()
      await $fetch(`/api/stores/${storeId}/plan-snapshot`, { method: 'PUT', body: target })
      from.value = from.value.slice(0, -1)
      to.value = [...to.value, current].slice(-MAX_HISTORY_STEPS)
    }
    catch (error) {
      toast.error(errorMessage(error, fallback))
      return
    }
    await onRestore()
  }

  function undo() {
    return restore(undoStack, redoStack, 'Rückgängig hat nicht geklappt.')
  }

  function redo() {
    return restore(redoStack, undoStack, 'Wiederholen hat nicht geklappt.')
  }

  function clear() {
    undoStack.value = []
    redoStack.value = []
  }

  return { canUndo, canRedo, record, undo, redo, clear }
}
