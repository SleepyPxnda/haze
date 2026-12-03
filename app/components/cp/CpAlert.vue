<script setup lang="ts">
const props = defineProps<{ state: 'danger' | 'warning' | 'success' | 'info', title: string, text?: string }>()

const styles = {
  danger: 'bg-danger-subtle border-danger text-danger',
  warning: 'bg-warning-subtle border-warning text-warning',
  success: 'bg-success-subtle border-success text-success',
  info: 'bg-info-subtle border-info text-info',
} as const
</script>

<template>
  <div :role="props.state === 'danger' ? 'alert' : 'status'" class="flex gap-3 rounded-md border px-4 py-3" :class="styles[props.state]">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="mt-0.5 shrink-0">
      <template v-if="props.state === 'danger'"><circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" /></template>
      <template v-else-if="props.state === 'warning'"><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></template>
      <template v-else-if="props.state === 'success'"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></template>
      <template v-else><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></template>
    </svg>
    <div>
      <div class="text-[15px] leading-[22px] font-semibold">{{ props.title }}</div>
      <div v-if="props.text || $slots.default" class="text-small text-ink"><slot>{{ props.text }}</slot></div>
    </div>
  </div>
</template>
