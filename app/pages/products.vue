<script setup lang="ts">
import CategoryList from '~/components/products/CategoryList.vue'
import ProductList from '~/components/products/ProductList.vue'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'

const route = useRoute()

useHead({ title: 'Produkte' })

const { data: categories, refresh: refreshCategories } = await useFetch('/api/categories', { default: () => [] })
const { data: products, refresh: refreshProducts } = await useFetch('/api/products', {
  query: computed(() => ({ q: route.query.q, category: route.query.category })),
  default: () => [],
})
const { data: stores } = await useFetch('/api/stores', { default: () => [] })

async function refreshAll() {
  await Promise.all([refreshCategories(), refreshProducts()])
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
    <h1 class="text-title">
      Produkte
    </h1>
    <Tabs default-value="products">
      <TabsList class="group-data-horizontal/tabs:h-auto md:group-data-horizontal/tabs:h-8">
        <TabsTrigger value="products" class="min-h-11 md:min-h-0">
          Produkte
        </TabsTrigger>
        <TabsTrigger value="categories" class="min-h-11 md:min-h-0">
          Kategorien
        </TabsTrigger>
      </TabsList>
      <TabsContent value="products">
        <ProductList :products="products ?? []" :categories="categories ?? []" :stores="stores ?? []" @changed="refreshAll" />
      </TabsContent>
      <TabsContent value="categories">
        <CategoryList :categories="categories ?? []" @changed="refreshAll" />
      </TabsContent>
    </Tabs>
  </div>
</template>
