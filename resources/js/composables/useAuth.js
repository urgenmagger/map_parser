import { ref } from 'vue'

const user = ref(null)

export function useAuth() {
  async function fetchUser() {
    try {
      const response = await axios.get('/api/me')
      user.value = response.data
    } catch {
      user.value = null
    }
  }

  async function login(email, password) {
    await axios.get('/sanctum/csrf-cookie')
    await axios.post('/api/login', { email, password })
    await fetchUser()
  }

  async function logout() {
    try {
      await axios.post('/api/logout')
    } catch {
      // ignore
    }
    user.value = null
  }

  return { user, login, logout, fetchUser }
}
