<script setup lang="ts">
import ProductList from '~/components/products/ProductList.vue'

const route = useRoute()

useHead({ title: 'Produkte' })

const { data: products, refresh: refreshProducts } = await useFetch('/api/products', {
  query: computed(() => ({ q: route.query.q })),
  default: () => [],
})
const { data: stores } = await useFetch('/api/stores', { default: () => [] })
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
    <h1 class="text-title">
      Produkte
    </h1>
    <ProductList :products="products ?? []" :stores="stores ?? []" @changed="refreshProducts" />
  </div>
</template>
