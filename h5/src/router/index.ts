import { createRouter, createWebHistory } from 'vue-router'

export const ROUTE_PATHS = {
  HOME: '/',
} as const

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: ROUTE_PATHS.HOME,
      name: 'home',
      component: () => import('@/views/HomePage.vue'),
      meta: {
        title: '校园 AI 助手',
        requiresAuth: false,
      },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: ROUTE_PATHS.HOME,
    },
  ],
})

router.afterEach((to) => {
  if (typeof to.meta.title === 'string') {
    document.title = `${to.meta.title} · h5-express-pj`
  }
})
