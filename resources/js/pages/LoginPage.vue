<template>
  <form @submit.prevent="handleLogin">
    <h1>Login</h1>
    <div>
      <label>Email</label>
      <input v-model="email" type="email" />
    </div>
    <div>
      <label>Password</label>
      <input v-model="password" type="password" />
    </div>
    <button type="submit">Login</button>
    <p v-if="error" style="color: red">{{ error }}</p>
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const router = useRouter()
const { login } = useAuth()

const email = ref('')
const password = ref('')
const error = ref('')

async function handleLogin() {
  error.value = ''
  try {
    await login(email.value, password.value)
    router.push('/settings')
  } catch {
    error.value = 'Invalid credentials'
  }
}
</script>
