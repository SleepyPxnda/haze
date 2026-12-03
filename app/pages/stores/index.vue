<script setup lang="ts">
import { MapPin, Plus } from '@lucide/vue'
import StoreDeleteDialog from '~/components/stores/StoreDeleteDialog.vue'
import StoreFormDialog from '~/components/stores/StoreFormDialog.vue'
import { Button } from '~/components/ui/button'

interface StoreRow { id: number, name: string, hasPlan: boolean }

const { data: stores, refresh } = await useFetch('/api/stores', { default: () => [] })

const formOpen = ref(false)
const editingStore = ref<StoreRow | null>(null)
const deletingStore = ref<StoreRow | null>(null)

function openCreate() {
  editingStore.value = null
  formOpen.value = true
}

function openEdit(storeRow: StoreRow) {
  editingStore.value = storeRow
  formOpen.value = true
}
</script>

<template>
  <div class="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
    <div class="flex items-center justify-between">
      <h1 class="text-title">
        Läden
      </h1>
      <Button size="sm" @click="openCreate">
        <Plus class="size-4" />
        Neuer Laden
      </Button>
    </div>

    <p v-if="(stores ?? []).length === 0" class="py-10 text-center text-body text-muted-foreground">
      Noch kein Laden auf der Karte.
    </p>

    <ul v-else class="divide-y rounded-md border">
      <li
        v-for="storeRow in stores"
        :key="storeRow.id"
        class="flex items-center justify-between gap-3 px-4 py-3"
      >
        <NuxtLink :to="`/stores/${storeRow.id}/plan`" class="min-w-0">
          <div class="text-body">
            {{ storeRow.name }}
          </div>
          <div class="flex items-center gap-1.5 text-small text-muted-foreground">
            <MapPin class="size-3.5" />
            {{ storeRow.hasPlan ? 'Lageplan ansehen' : 'Noch kein Lageplan' }}
          </div>
        </NuxtLink>
        <div class="flex items-center gap-1">
          <Button variant="ghost" size="sm" @click="openEdit(storeRow)">
            Umbenennen
          </Button>
          <Button variant="ghost" size="sm" @click="deletingStore = storeRow">
            Löschen
          </Button>
        </div>
      </li>
    </ul>

    <StoreFormDialog v-model:open="formOpen" :store="editingStore" @saved="refresh" />
    <StoreDeleteDialog :store="deletingStore" @close="deletingStore = null" @deleted="refresh" />
  </div>
</template>
