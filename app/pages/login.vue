<script setup lang="ts">
import CpAlert from '~/components/cp/CpAlert.vue'
import Lockup from '~/components/cp/Lockup.vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'

definePageMeta({ layout: false })

useHead({ title: 'Anmelden' })

const name = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const accountConfigured = ref(true)

const { fetch: refreshSession } = useUserSession()

onMounted(async () => {
  const status = await $fetch('/api/auth/status')
  accountConfigured.value = status.accountConfigured
})

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await $fetch('/api/auth/login', { method: 'POST', body: { name: name.value, password: password.value } })
    await refreshSession()
    await navigateTo('/')
  }
  catch {
    error.value = 'Name oder Passwort ist falsch.'
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-background px-4">
    <div class="w-full max-w-sm space-y-6">
      <div class="flex justify-center">
        <Lockup />
      </div>
      <CpAlert
        v-if="!accountConfigured"
        state="danger"
        title="Kein Konto eingerichtet"
        text="HAZE_USERNAME und HAZE_PASSWORD setzen."
      />
      <form v-else class="space-y-4 rounded-lg border bg-surface-raised p-6" @submit.prevent="submit">
        <div class="space-y-1.5">
          <Label for="name">Name</Label>
          <Input id="name" v-model="name" autocomplete="username" required />
        </div>
        <div class="space-y-1.5">
          <Label for="password">Passwort</Label>
          <Input id="password" v-model="password" type="password" autocomplete="current-password" required />
        </div>
        <CpAlert v-if="error" state="danger" :title="error" />
        <Button type="submit" class="w-full" :disabled="loading">
          Anmelden
        </Button>
      </form>
    </div>
  </div>
</template>
