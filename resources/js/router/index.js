import { createRouter, createWebHistory } from 'vue-router'
import LoginPage from '../pages/LoginPage.vue'
import SettingsPage from '../pages/SettingsPage.vue'
import OrganizationPage from '../pages/OrganizationPage.vue'
import { useAuth } from '../composables/useAuth'

const routes = [
  { path: '/login', component: LoginPage, meta: { guest: true } },
  { path: '/settings', component: SettingsPage, meta: { requiresAuth: true } },
  { path: '/organizations/:id', component: OrganizationPage, meta: { requiresAuth: true } },
  { path: '/:pathMatch(.*)*', redirect: '/settings' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  const { user } = useAuth()

  if (to.meta.requiresAuth && !user.value) {
    next('/login')
  } else if (to.meta.guest && user.value) {
    next('/settings')
  } else {
    next()
  }
})

export default router
