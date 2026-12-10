<script setup lang="ts">
const props = defineProps<{ text: string }>()

const pieces = computed(() => props.text.split(/(\d+)/).map((value, index) => ({ value, isNumber: index % 2 === 1 })))
</script>

<template>
  <span><template v-for="(piece, index) in pieces" :key="index"><span v-if="piece.isNumber" class="font-mono tabular-nums">{{ piece.value }}</span><template v-else>{{ piece.value }}</template></template></span>
</template>
