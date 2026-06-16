<template>
  <div class="max-w-xl mx-auto p-6">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-xl font-bold">Настройки</h1>
      <button @click="handleLogout" class="text-sm text-gray-500 hover:underline">Выйти</button>
    </div>

    <div class="bg-white rounded shadow p-4">
      <h2 class="text-lg font-semibold mb-3">Добавить организацию</h2>

      <form @submit.prevent="handleSubmit">
        <label class="block text-sm text-gray-600 mb-1">Ссылка на Яндекс.Карты</label>
        <input
          v-model="url"
          type="url"
          placeholder="https://yandex.ru/maps/org/..."
          class="w-full border rounded px-3 py-2 mb-3 focus:outline-none focus:ring-2 focus:ring-blue-400"
          :disabled="loading"
        />

        <button
          type="submit"
          class="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:opacity-50"
          :disabled="loading || !url"
        >
          <span v-if="loading">Загрузка...</span>
          <span v-else>Загрузить отзывы</span>
        </button>
      </form>

      <p v-if="error" class="mt-3 text-sm text-red-600 bg-red-50 p-2 rounded">{{ error }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const router = useRouter()
const { logout } = useAuth()

const url = ref('')
const loading = ref(false)
const error = ref('')

async function handleSubmit() {
  error.value = ''
  loading.value = true
  try {
    const response = await axios.post('/api/organizations', { url: url.value })
    router.push(`/organizations/${response.data.organization_id}`)
  } catch (e) {
    error.value = e.response?.data?.error || e.response?.data?.message || 'Ошибка при загрузке данных'
  } finally {
    loading.value = false
  }
}

async function handleLogout() {
  await logout()
  router.push('/login')
}
</script>
