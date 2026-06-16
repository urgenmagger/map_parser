<template>
  <div class="min-h-screen bg-gray-50 p-6">
    <div class="max-w-4xl mx-auto">
    <div v-if="loading" class="flex justify-center py-12">
      <div class="flex items-center gap-2 text-gray-500">
        <svg class="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
        </svg>
        Загрузка...
      </div>
    </div>

    <template v-else-if="organization">
      <button @click="$router.push('/settings')" class="text-sm text-blue-600 hover:underline mb-4 inline-block">
        &larr; Назад к настройкам
      </button>

      <div class="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 mb-6">
        <div class="flex items-start justify-between mb-2">
          <div>
            <h1 class="text-xl font-bold">{{ organization.name || 'Без названия' }}</h1>
            <div class="text-sm text-gray-400 break-all mt-0.5">{{ organization.url }}</div>
          </div>
          <span
            v-if="organization.status === 'done'"
            class="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 px-2.5 py-1 rounded-full"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-green-500"></span>
            Загружено
          </span>
          <span
            v-else-if="organization.status === 'failed'"
            class="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 px-2.5 py-1 rounded-full"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>
            Ошибка
          </span>
          <span
            v-else
            class="inline-flex items-center gap-1 text-xs font-medium text-yellow-700 bg-yellow-50 px-2.5 py-1 rounded-full"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-yellow-500 animate-pulse"></span>
            {{ organization.status === 'parsing' ? 'Загружается' : 'Ожидает' }}
          </span>
        </div>

        <div class="flex gap-8 mt-4 pt-4 border-t">
          <div class="text-center">
            <div class="text-2xl font-bold text-yellow-500">{{ organization.rating ?? '—' }}</div>
            <div class="text-xs text-gray-500 mt-0.5">Рейтинг</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-gray-800">{{ organization.ratings_count ?? '—' }}</div>
            <div class="text-xs text-gray-500 mt-0.5">Оценок</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold text-gray-800">{{ organization.reviews_count ?? '—' }}</div>
            <div class="text-xs text-gray-500 mt-0.5">Отзывов</div>
          </div>
        </div>

        <div v-if="organization.status === 'failed'" class="mt-4 text-sm text-red-600 bg-red-50 p-3 rounded-lg">
          {{ organization.error_message }}
        </div>
      </div>

      <div class="bg-white rounded-lg shadow-md p-6">
        <h2 class="text-lg font-bold mb-4">Отзывы</h2>

        <div v-if="reviews.data.length === 0" class="text-gray-400 text-sm text-center py-8">
          Нет отзывов
        </div>

        <div v-else>
          <div
            v-for="review in reviews.data"
            :key="review.id"
            class="border-b border-gray-100 py-4 last:border-b-0"
          >
            <div class="flex items-start justify-between mb-1">
              <div>
                <span class="font-medium text-gray-900">{{ review.author }}</span>
                <span class="text-xs text-gray-400 ml-2">{{ review.review_date }}</span>
              </div>
              <div class="flex items-center gap-1 text-yellow-500 font-bold text-sm">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                {{ review.rating }}
              </div>
            </div>
            <p class="text-sm text-gray-600 leading-relaxed">{{ review.text }}</p>
          </div>

          <div class="flex items-center justify-between mt-4 pt-4 border-t">
            <button
              @click="changePage(reviews.current_page - 1)"
              :disabled="!reviews.prev_page_url"
              class="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              &larr; Назад
            </button>
            <span class="text-sm text-gray-500">
              {{ reviews.current_page }} / {{ reviews.last_page }}
            </span>
            <button
              @click="changePage(reviews.current_page + 1)"
              :disabled="!reviews.next_page_url"
              class="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              Вперёд &rarr;
            </button>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="text-red-600 bg-red-50 p-4 rounded-lg">{{ error || 'Организация не найдена' }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const organization = ref(null)
const reviews = ref({ data: [], current_page: 1, last_page: 1, prev_page_url: null, next_page_url: null })
const loading = ref(true)
const error = ref('')

async function fetchData(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const response = await axios.get(`/api/organizations/${route.params.id}?page=${page}`)
    organization.value = response.data.organization
    reviews.value = response.data.reviews
  } catch (e) {
    error.value = e.response?.data?.message || 'Ошибка загрузки'
  } finally {
    loading.value = false
  }
}

function changePage(page) {
  fetchData(page)
}

onMounted(() => {
  fetchData()
})
</script>
