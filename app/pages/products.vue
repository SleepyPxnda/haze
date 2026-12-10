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
      <TabsList class="h-11 md:h-8">
        <TabsTrigger value="products" class="h-full">
          Produkte
        </TabsTrigger>
        <TabsTrigger value="categories" class="h-full">
          Kategorien
        </TabsTrigger>
      </TabsList>
      <TabsContent value="products">
        <ProductList :products="products ?? []" :categories="categories ?? []" @changed="refreshAll" />
      </TabsContent>
      <TabsContent value="categories">
        <CategoryList :categories="categories ?? []" @changed="refreshAll" />
      </TabsContent>
    </Tabs>
  </div>
</template>
