import { toast } from 'vue-sonner'
import { overridesOutsidePlan, restoredOverrides, snapshotFloorPlan } from '#shared/utils/floorPlan'
import type { SnapshotGeometry, SnapshotOverride } from '#shared/utils/floorPlan'

const MAX_HISTORY_STEPS = 20

type PlanSnapshot = SnapshotGeometry & { placements: unknown[], overrides: SnapshotOverride[] }

interface HistoryEntry {
  snapshot: PlanSnapshot
  removedOverrides: SnapshotOverride[]
}

function errorMessage(error: unknown, fallback: string): string {
  const statusMessage = (error as { data?: { statusMessage?: string } })?.data?.statusMessage
  return statusMessage ?? fallback
}

function overridesMissingFrom(before: SnapshotOverride[], after: SnapshotOverride[]): SnapshotOverride[] {
  const remainingIds = new Set(after.map(item => item.id))
  return before.filter(item => !remainingIds.has(item.id))
}

export function usePlanHistory(storeId: number, onRestore: () => Promise<void> | void) {
  const undoStack = ref<HistoryEntry[]>([])
  const redoStack = ref<HistoryEntry[]>([])
  const restoring = ref(false)

  const canUndo = computed(() => undoStack.value.length > 0 && !restoring.value)
  const canRedo = computed(() => redoStack.value.length > 0 && !restoring.value)

  async function fetchSnapshot(): Promise<PlanSnapshot> {
    return await $fetch<PlanSnapshot>(`/api/stores/${storeId}/plan-snapshot`)
  }

  async function record<Result>(action: () => Promise<Result> | Result): Promise<Result> {
    const before = await fetchSnapshot().catch(() => null)
    const result = await action()
    if (!before) return result
    const after = await fetchSnapshot().catch(() => null)
    if (after && JSON.stringify(after) === JSON.stringify(before)) return result
    const removedOverrides = after ? overridesMissingFrom(before.overrides, after.overrides) : []
    undoStack.value = [...undoStack.value, { snapshot: before, removedOverrides }].slice(-MAX_HISTORY_STEPS)
    redoStack.value = []
    return result
  }

  async function restore(from: Ref<HistoryEntry[]>, to: Ref<HistoryEntry[]>, fallback: string) {
    if (restoring.value || from.value.length === 0) return
    const target = from.value[from.value.length - 1] as HistoryEntry
    restoring.value = true
    try {
      const current = await fetchSnapshot()
      const targetPlan = snapshotFloorPlan(target.snapshot)
      const overrides = restoredOverrides(targetPlan, current.overrides, target.removedOverrides)
      await $fetch(`/api/stores/${storeId}/plan-snapshot`, { method: 'PUT', body: { ...target.snapshot, overrides } })
      from.value = from.value.slice(0, -1)
      to.value = [...to.value, { snapshot: current, removedOverrides: overridesOutsidePlan(targetPlan, current.overrides) }].slice(-MAX_HISTORY_STEPS)
    }
    catch (error) {
      toast.error(errorMessage(error, fallback))
      return
    }
    finally {
      restoring.value = false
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
