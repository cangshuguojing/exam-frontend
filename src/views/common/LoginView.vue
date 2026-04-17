<template>
  <div class="login-page">
    <div class="login-card">
      <!-- Logo -->
      <div class="login-card__logo">
        <div class="login-card__logo-icon">
          <BookOpen :size="24" />
        </div>
        <span class="login-card__logo-text">云考通</span>
      </div>

      <h2 class="login-card__title">登录你的账户</h2>
      <p class="login-card__subtitle">在线考试系统 · 云平台版</p>

      <el-form :model="form" :rules="rules" ref="formRef" class="login-form" @submit.prevent="handleLogin">
        <el-form-item prop="username">
          <el-input
            v-model="form.username"
            placeholder="用户名 / 学号 / 工号"
            size="large"
            :prefix-icon="UserRound"
            autocomplete="username"
          />
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="密码"
            size="large"
            :prefix-icon="LockKeyhole"
            show-password
            autocomplete="current-password"
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <el-button
          type="primary"
          size="large"
          :loading="loading"
          class="login-btn"
          @click="handleLogin"
        >
          登录
        </el-button>
      </el-form>

      <p class="login-card__hint">忘记密码请联系管理员重置</p>
    </div>

    <!-- 右侧装饰（不用渐变，纯色+几何线） -->
    <div class="login-deco" aria-hidden="true">
      <div class="login-deco__grid" />
      <div class="login-deco__text">
        <h3>安全、可信、高效</h3>
        <p>人脸识别入场核验 · AI 行为检测 · 区块链存证</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { BookOpen, UserRound, LockKeyhole } from 'lucide-vue-next'
import type { FormInstance, FormRules } from 'element-plus'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const formRef = ref<FormInstance>()
const loading = ref(false)
const form = reactive({ username: '', password: '' })

const rules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function handleLogin() {
  if (!await formRef.value?.validate().catch(() => false)) return
  loading.value = true
  try {
    const user = await auth.login(form.username, form.password)
    router.push('/dashboard')
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.login-page {
  display: flex;
  min-height: 100vh;
  background: $bg;
}

.login-card {
  width: 420px;
  flex-shrink: 0;
  padding: 48px 40px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: $surface;
  border-right: 1px solid $border;

  &__logo {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 36px;
  }

  &__logo-icon {
    width: 40px;
    height: 40px;
    background: $primary-600;
    border-radius: $radius-md;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
  }

  &__logo-text {
    font-size: 20px;
    font-weight: 700;
    color: $text-primary;
  }

  &__title {
    font-size: 22px;
    font-weight: 700;
    color: $text-primary;
    margin-bottom: 6px;
  }

  &__subtitle {
    font-size: 14px;
    color: $text-muted;
    margin-bottom: 32px;
  }

  &__hint {
    font-size: 13px;
    color: $text-muted;
    text-align: center;
    margin-top: 20px;
  }
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.login-btn {
  width: 100%;
  margin-top: 8px;
  font-size: 15px;
  font-weight: 600;
  height: 44px;
}

.login-deco {
  flex: 1;
  background: $primary-600;
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  padding: 48px;

  &__grid {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px);
    background-size: 48px 48px;
  }

  &__text {
    position: relative;
    color: white;

    h3 {
      font-size: 28px;
      font-weight: 700;
      margin-bottom: 12px;
    }

    p {
      font-size: 15px;
      opacity: 0.75;
      line-height: 1.7;
    }
  }
}

@media (max-width: 768px) {
  .login-deco { display: none; }
  .login-card { width: 100%; border-right: none; }
}
</style>
