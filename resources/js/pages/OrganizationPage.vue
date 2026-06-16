<template>
  <div class="max-w-3xl mx-auto p-6">
    <div v-if="loading" class="text-gray-500">Загрузка...</div>

    <template v-else-if="organization">
      <div class="flex items-center gap-4 mb-6">
        <button @click="$router.push('/settings')" class="text-sm text-blue-600 hover:underline">&larr; Назад</button>
      </div>

      <div class="bg-white rounded shadow p-4 mb-6">
        <h1 class="text-xl font-bold mb-1">{{ organization.name || 'Без названия' }}</h1>
        <div class="text-sm text-gray-500 break-all mb-2">{{ organization.url }}</div>

        <div class="flex gap-6 mt-3">
          <div class="text-center">
            <div class="text-2xl font-bold text-yellow-500">{{ organization.rating ?? '—' }}</div>
            <div class="text-xs text-gray-500">Рейтинг</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold">{{ organization.ratings_count ?? '—' }}</div>
            <div class="text-xs text-gray-500">Оценок</div>
          </div>
          <div class="text-center">
            <div class="text-2xl font-bold">{{ organization.reviews_count ?? '—' }}</div>
            <div class="text-xs text-gray-500">Отзывов</div>
          </div>
        </div>

        <div v-if="organization.status === 'failed'" class="mt-3 text-sm text-red-600 bg-red-50 p-2 rounded">
          Ошибка: {{ organization.error_message }}
        </div>
      </div>

      <div class="bg-white rounded shadow p-4">
        <h2 class="text-lg font-semibold mb-3">Отзывы</h2>

        <div v-if="reviews.data.length === 0" class="text-gray-500 text-sm">Нет отзывов</div>

        <div v-else>
          <div v-for="review in reviews.data" :key="review.id" class="border-b py-3 last:border-b-0">
            <div class="flex justify-between items-start mb-1">
              <span class="font-medium">{{ review.author }}</span>
              <div class="flex items-center gap-2">
                <span class="text-yellow-500 font-bold">{{ review.rating }}</span>
                <span class="text-xs text-gray-400">{{ review.review_date }}</span>
              </div>
            </div>
            <p class="text-sm text-gray-700">{{ review.text }}</p>
          </div>

          <div class="flex items-center justify-between mt-4 pt-3 border-t">
            <button
              @click="changePage(reviews.current_page - 1)"
              :disabled="!reviews.prev_page_url"
              class="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-30"
            >
              &larr; Назад
            </button>
            <span class="text-sm text-gray-500">
              Страница {{ reviews.current_page }} из {{ reviews.last_page }}
            </span>
            <button
              @click="changePage(reviews.current_page + 1)"
              :disabled="!reviews.next_page_url"
              class="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-30"
            >
              Вперёд &rarr;
            </button>
          </div>
        </div>
      </div>
    </template>

    <div v-else class="text-red-600 bg-red-50 p-4 rounded">{{ error || 'Организация не найдена' }}</div>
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
