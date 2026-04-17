import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const createHistory = () => {
  if (import.meta.env.VITE_ROUTER_MODE === 'hash') {
    return createWebHashHistory(import.meta.env.BASE_URL)
  }
  return createWebHistory(import.meta.env.BASE_URL)
}

const router = createRouter({
  history: createHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/common/LoginView.vue'),
      meta: { guest: true }
    },
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', redirect: '/dashboard' },
        // 公共
        { path: 'dashboard', name: 'Dashboard', component: () => import('@/views/common/DashboardView.vue') },
        // 学生
        { path: 'exam-hall', name: 'ExamHall', component: () => import('@/views/student/ExamHallView.vue') },
        { path: 'my-grades', name: 'MyGrades', component: () => import('@/views/student/MyGradesView.vue') },
        // 教师
        { path: 'question-bank', name: 'QuestionBank', component: () => import('@/views/teacher/QuestionBankView.vue') },
        { path: 'exam-manage', name: 'ExamManage', component: () => import('@/views/teacher/ExamManageView.vue') },
        { path: 'monitor/:examId', name: 'Monitor', component: () => import('@/views/teacher/MonitorView.vue') },
        { path: 'grading/:examId', name: 'Grading', component: () => import('@/views/teacher/GradingView.vue') },
        { path: 'stats/:examId', name: 'Stats', component: () => import('@/views/teacher/StatsView.vue') },
        // 管理员
        { path: 'user-manage', name: 'UserManage', component: () => import('@/views/admin/UserManageView.vue') },
      ]
    },
    // 答题页（全屏沉浸，单独布局）
    {
      path: '/exam-room/:examId',
      name: 'ExamRoom',
      component: () => import('@/views/student/ExamRoomView.vue'),
      meta: { requiresAuth: true, fullscreen: true }
    },
    { path: '/:pathMatch(.*)*', redirect: '/login' }
  ]
})

router.beforeEach((to, _from, next) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    next('/login')
  } else if (to.meta.guest && auth.isLoggedIn) {
    next('/dashboard')
  } else {
    next()
  }
})

export default router
