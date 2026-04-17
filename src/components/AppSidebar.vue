<template>
  <aside class="sidebar" :class="{ 'sidebar--collapsed': collapsed }">
    <!-- Logo -->
    <div class="sidebar__logo">
      <div class="sidebar__logo-icon">
        <BookOpen :size="20" />
      </div>
      <Transition name="fade">
        <span v-if="!collapsed" class="sidebar__logo-text">云考通</span>
      </Transition>
    </div>

    <!-- Nav -->
    <nav class="sidebar__nav">
      <router-link
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="sidebar__item"
        active-class="sidebar__item--active"
      >
        <component :is="item.icon" :size="18" class="sidebar__item-icon" />
        <Transition name="fade">
          <span v-if="!collapsed" class="sidebar__item-label">{{ item.label }}</span>
        </Transition>
      </router-link>
    </nav>

    <!-- User + Collapse -->
    <div class="sidebar__footer">
      <div class="sidebar__user" v-if="!collapsed">
        <div class="sidebar__avatar">{{ userInitial }}</div>
        <div class="sidebar__user-info">
          <div class="sidebar__user-name">{{ auth.userInfo?.realName }}</div>
          <div class="sidebar__user-role">{{ roleLabel }}</div>
        </div>
      </div>
      <button class="sidebar__collapse-btn" @click="collapsed = !collapsed">
        <ChevronLeft v-if="!collapsed" :size="16" />
        <ChevronRight v-else :size="16" />
      </button>
      <button class="sidebar__logout-btn" title="退出登录" @click="handleLogout">
        <LogOut :size="16" />
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  BookOpen, LayoutDashboard, ClipboardList, Library,
  MonitorCheck, BarChart2, Users, ChevronLeft, ChevronRight, LogOut
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const collapsed = ref(false)

const userInitial = computed(() => auth.userInfo?.realName?.[0] ?? '?')
const roleLabel = computed(() => ({
  STUDENT: '学生', TEACHER: '教师', ADMIN: '管理员'
}[auth.userInfo?.role ?? 'STUDENT']))

const studentNav = [
  { to: '/dashboard',  icon: LayoutDashboard, label: '首页' },
  { to: '/exam-hall',  icon: ClipboardList,   label: '考试大厅' },
  { to: '/my-grades',  icon: BarChart2,        label: '我的成绩' },
]

const teacherNav = [
  { to: '/dashboard',     icon: LayoutDashboard, label: '首页' },
  { to: '/question-bank', icon: Library,         label: '题库管理' },
  { to: '/exam-manage',   icon: ClipboardList,   label: '考试管理' },
  { to: '/monitor/0',     icon: MonitorCheck,    label: '实时监考' },
]

const adminNav = [
  { to: '/dashboard',  icon: LayoutDashboard, label: '首页' },
  { to: '/user-manage',icon: Users,           label: '用户管理' },
  { to: '/exam-manage',icon: ClipboardList,   label: '考试管理' },
]

const navItems = computed(() => {
  if (auth.isTeacher) return teacherNav
  if (auth.isAdmin) return adminNav
  return studentNav
})

function handleLogout() {
  auth.logout()
  router.push('/login')
}
</script>

<style lang="scss" scoped>
.sidebar {
  width: 240px;
  height: 100vh;
  background: $surface;
  border-right: 1px solid $border;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  transition: width 0.2s ease;
  overflow: hidden;

  &--collapsed { width: 64px; }

  &__logo {
    height: 56px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    border-bottom: 1px solid $border;
    flex-shrink: 0;
  }

  &__logo-icon {
    width: 32px;
    height: 32px;
    background: $primary-600;
    border-radius: $radius-md;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    flex-shrink: 0;
  }

  &__logo-text {
    font-size: 16px;
    font-weight: 700;
    color: $text-primary;
    white-space: nowrap;
  }

  &__nav {
    flex: 1;
    padding: 12px 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    overflow-y: auto;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 12px;
    height: 40px;
    border-radius: $radius-md;
    color: $text-secondary;
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
    white-space: nowrap;
    transition: $transition-base;
    position: relative;

    &:hover {
      background: $bg;
      color: $text-primary;
    }

    &--active {
      background: $primary-50;
      color: $primary-600;

      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 8px;
        bottom: 8px;
        width: 3px;
        background: $primary-600;
        border-radius: 0 $radius-sm $radius-sm 0;
      }
    }
  }

  &__item-icon { flex-shrink: 0; }
  &__item-label { white-space: nowrap; }

  &__footer {
    padding: 12px 8px;
    border-top: 1px solid $border;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__user {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
    overflow: hidden;
  }

  &__avatar {
    width: 32px;
    height: 32px;
    background: $primary-100;
    color: $primary-700;
    border-radius: $radius-full;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 600;
    flex-shrink: 0;
  }

  &__user-name {
    font-size: 13px;
    font-weight: 600;
    color: $text-primary;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__user-role {
    font-size: 11px;
    color: $text-muted;
  }

  &__collapse-btn {
    width: 28px;
    height: 28px;
    border: 1px solid $border;
    border-radius: $radius-md;
    background: $surface;
    color: $text-secondary;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: $transition-base;

    &:hover {
      background: $bg;
      color: $text-primary;
    }
  }

  &__logout-btn {
    width: 28px;
    height: 28px;
    border: 1px solid $border;
    border-radius: $radius-md;
    background: $surface;
    color: $danger;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: $transition-base;

    &:hover {
      background: #FEF2F2;
      border-color: #FCA5A5;
    }
  }
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.1s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
