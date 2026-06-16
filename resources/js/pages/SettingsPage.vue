<template>
  <div class="min-h-screen bg-gray-50 flex items-center justify-center p-4">
    <div class="w-full max-w-xl">
      <div class="flex justify-between items-center mb-4">
        <h1 class="text-xl font-bold text-gray-800">Настройки</h1>
        <button @click="handleLogout" class="text-sm text-gray-500 hover:text-gray-700 hover:underline">Выйти</button>
      </div>

      <div class="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
        <h2 class="text-lg font-bold text-gray-800 mb-1">Подключение организации Яндекс.Карт</h2>
        <p class="text-sm text-gray-500 mb-5">
          Вставьте ссылку на карточку организации на Яндекс.Картах, чтобы загрузить её рейтинг и отзывы.
        </p>

        <form @submit.prevent="handleSubmit">
          <label class="block text-sm font-medium text-gray-700 mb-1.5">Ссылка на организацию</label>
          <input
            v-model="url"
            type="url"
            placeholder="https://yandex.ru/maps/org/giggles/205469957302/"
            class="w-full border border-gray-300 rounded-xl px-4 py-3 mb-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition"
            :disabled="loading"
          />
          <p class="text-xs text-gray-400 mb-5">
            Пример:
            <button
              type="button"
              class="text-blue-600 hover:text-blue-700 hover:underline"
              @click="url = 'https://yandex.ru/maps/org/giggles/205469957302/'"
            >
              https://yandex.ru/maps/org/giggles/205469957302/
            </button>
          </p>

          <button
            type="submit"
            class="w-full bg-blue-600 text-white py-3 rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition"
            :disabled="loading || !url"
          >
            <span v-if="loading" class="inline-flex items-center justify-center gap-2">
              <svg class="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
              </svg>
              Загружаем отзывы...
            </span>
            <span v-else>Загрузить отзывы</span>
          </button>
          <p v-if="loading" class="mt-2 text-xs text-gray-400 text-center">
            Парсинг может занять до минуты
          </p>
        </form>

        <p v-if="error" class="mt-4 text-sm text-red-600 bg-red-50 p-3 rounded-xl">{{ error }}</p>
      </div>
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
