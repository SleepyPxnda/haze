<script setup lang="ts">
withDefaults(defineProps<{ size?: 16 | 24 | 28 | 32 | 64 }>(), { size: 28 })
</script>

<template>
  <img src="/icons/haze.svg" :width="size" :height="size" alt="" aria-hidden="true" class="shrink-0 select-none" draggable="false">
</template>
