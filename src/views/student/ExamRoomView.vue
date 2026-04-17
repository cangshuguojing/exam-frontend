<template>
  <div class="exam-room">
    <!-- 顶栏 -->
    <header class="exam-room__header">
      <div class="exam-room__header-left">
        <div class="exam-room__logo-icon"><BookOpen :size="16" /></div>
        <span class="exam-room__exam-name">{{ examInfo?.name ?? '加载中…' }}</span>
      </div>
      <div class="exam-room__timer" :class="{ 'exam-room__timer--warn': timeLeft < 600 }">
        <Clock :size="16" />
        <span>{{ formattedTime }}</span>
      </div>
      <div class="exam-room__header-right">
        <div class="exam-room__camera-preview">
          <video ref="videoEl" autoplay playsinline muted />
          <div class="exam-room__camera-dot" title="监考中" />
        </div>
        <el-button type="primary" size="small" :loading="submitting" @click="confirmSubmit">交卷</el-button>
      </div>
    </header>

    <div class="exam-room__body">
      <!-- 题目区 -->
      <main class="exam-room__main" v-if="currentQuestion">
        <div class="exam-room__q-meta">
          <span class="exam-room__q-index">第 {{ currentIndex + 1 }} 题 / 共 {{ questions.length }} 题</span>
          <AppBadge type="info">{{ qTypeLabel }}</AppBadge>
          <span class="exam-room__q-score">{{ currentQuestion.score }} 分</span>
        </div>

        <div class="exam-room__q-content" v-html="currentQuestion.content" />

        <!-- 单选 -->
        <div v-if="currentQuestion.type === 'SINGLE'" class="exam-room__options">
          <div
            v-for="opt in currentQuestion.options" :key="opt.key"
            class="exam-room__option"
            :class="{ 'exam-room__option--selected': answers[currentQuestion.id] === opt.key }"
            @click="answers[currentQuestion.id] = opt.key"
          >
            <span class="exam-room__option-key">{{ opt.key }}</span>
            <span>{{ opt.text }}</span>
          </div>
        </div>

        <!-- 多选 -->
        <div v-else-if="currentQuestion.type === 'MULTI'" class="exam-room__options">
          <div
            v-for="opt in currentQuestion.options" :key="opt.key"
            class="exam-room__option exam-room__option--multi"
            :class="{ 'exam-room__option--selected': multiSelected(currentQuestion.id, opt.key) }"
            @click="toggleMulti(currentQuestion.id, opt.key)"
          >
            <span class="exam-room__option-key">{{ opt.key }}</span>
            <span>{{ opt.text }}</span>
          </div>
        </div>

        <!-- 判断 -->
        <div v-else-if="currentQuestion.type === 'JUDGE'" class="exam-room__options">
          <div
            v-for="opt in judgeOptions" :key="opt.key"
            class="exam-room__option"
            :class="{ 'exam-room__option--selected': answers[currentQuestion.id] === opt.key }"
            @click="answers[currentQuestion.id] = opt.key"
          >
            <span class="exam-room__option-key">{{ opt.key }}</span>
            <span>{{ opt.text }}</span>
          </div>
        </div>

        <!-- 填空 / 简答 -->
        <div v-else class="exam-room__textarea-wrap">
          <el-input
            v-model="(answers[currentQuestion.id] as string)"
            :type="currentQuestion.type === 'FILL' ? 'text' : 'textarea'"
            :rows="6"
            :placeholder="currentQuestion.type === 'FILL' ? '请输入答案' : '请输入解答…'"
          />
        </div>

        <div class="exam-room__nav-btns">
          <el-button :disabled="currentIndex === 0" @click="currentIndex--">
            <ChevronLeft :size="15" /> 上一题
          </el-button>
          <el-button type="primary" :disabled="currentIndex === questions.length - 1" @click="currentIndex++">
            下一题 <ChevronRight :size="15" />
          </el-button>
        </div>
      </main>

      <!-- 右侧导航 -->
      <aside class="exam-room__aside">
        <div class="exam-room__aside-title">答题进度</div>
        <div class="exam-room__progress-text">已答 {{ answeredCount }} / {{ questions.length }}</div>
        <div class="exam-room__q-nav">
          <button
            v-for="(q, i) in questions" :key="q.id"
            class="exam-room__q-dot"
            :class="{
              'exam-room__q-dot--answered': isAnswered(q.id),
              'exam-room__q-dot--current': currentIndex === i
            }"
            @click="currentIndex = i"
          >{{ i + 1 }}</button>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BookOpen, Clock, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppBadge from '@/components/ui/AppBadge.vue'
import { examApi } from '@/api/exam'
import { answerApi } from '@/api/answer'
import { proctorApi } from '@/api/proctor'
import { gradeApi } from '@/api/grade'

const route  = useRoute()
const router = useRouter()
const examId = Number(route.params.examId)

interface Option  { key: string; text: string }
interface Question {
  id: number
  type: 'SINGLE' | 'MULTI' | 'JUDGE' | 'FILL' | 'SHORT'
  content: string
  options?: Option[]
  score: number
}
interface ExamInfo { name: string; duration: number; enrollmentId: number }

const examInfo    = ref<ExamInfo | null>(null)
const questions   = ref<Question[]>([])
const answers     = ref<Record<number, string | string[]>>({})
const currentIndex = ref(0)
const timeLeft    = ref(0)
const submitting  = ref(false)
const videoEl     = ref<HTMLVideoElement | null>(null)

const judgeOptions = [{ key: 'T', text: '正确' }, { key: 'F', text: '错误' }]

let autoSaveTimer: ReturnType<typeof setInterval>
let countdownTimer: ReturnType<typeof setInterval>
let snapshotTimer:  ReturnType<typeof setInterval>
let mediaStream: MediaStream | null = null

const currentQuestion = computed(() => questions.value[currentIndex.value])
const answeredCount   = computed(() => questions.value.filter(q => isAnswered(q.id)).length)

const qTypeLabel = computed(() => ({
  SINGLE: '单选题', MULTI: '多选题', JUDGE: '判断题', FILL: '填空题', SHORT: '简答题'
}[currentQuestion.value?.type ?? 'SINGLE']))

const formattedTime = computed(() => {
  const t = timeLeft.value
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
})

function isAnswered(id: number) {
  const a = answers.value[id]
  return Array.isArray(a) ? a.length > 0 : !!a
}

function multiSelected(id: number, key: string) {
  return ((answers.value[id] as string[]) ?? []).includes(key)
}

function toggleMulti(id: number, key: string) {
  const arr = [...((answers.value[id] as string[]) ?? [])]
  const idx = arr.indexOf(key)
  idx === -1 ? arr.push(key) : arr.splice(idx, 1)
  answers.value[id] = arr.sort()
}

function serializeAnswer(content: string | string[] | undefined) {
  if (Array.isArray(content)) return content.join(',')
  return content ?? ''
}

function buildAnswerPayloads(includeBlank = false) {
  if (includeBlank) {
    return questions.value.map(q => ({
      questionId: q.id,
      content: serializeAnswer(answers.value[q.id])
    }))
  }
  return Object.entries(answers.value).map(([qId, content]) => ({
    questionId: Number(qId),
    content: serializeAnswer(content)
  }))
}

let enrollmentId = 0

async function loadPaper() {
  const [exam, examQs, enrollment] = await Promise.all([
    examApi.get(examId) as any,
    examApi.getQuestions(examId) as any,
    examApi.enroll(examId).catch(() => null) as any
  ])

  enrollmentId = enrollment?.id ?? 0
  examInfo.value = { name: exam.name, duration: exam.duration, enrollmentId }

  const qIds: number[] = (examQs as any[]).map((eq: any) => eq.questionId)
  const scoreMap: Record<number, number> = {}
  ;(examQs as any[]).forEach((eq: any) => { scoreMap[eq.questionId] = eq.score })

  // 按题目 ID 批量请求题目详情（此处复用题库接口）
  const { questionApi } = await import('@/api/question')
  const qDetails = await Promise.all(qIds.map(id => questionApi.get(id) as any))
  questions.value = qDetails.map((q: any, i: number) => ({
    ...q,
    options: q.options ? JSON.parse(q.options) : undefined,
    score: scoreMap[q.id] ?? q.score
  }))

  // 加载已保存的答案
  if (enrollmentId) {
    const saved = await answerApi.list(enrollmentId).catch(() => []) as any[]
    const map: Record<number, string | string[]> = {}
    saved.forEach((a: any) => { map[a.questionId] = a.content ?? '' })
    answers.value = map
  }

  timeLeft.value = exam.duration * 60
  startCountdown()
  startAutoSave()
  startCamera()
  startSnapshot()
}

function startCountdown() {
  countdownTimer = setInterval(() => {
    if (timeLeft.value <= 0) { clearInterval(countdownTimer); submitExam(); return }
    timeLeft.value--
  }, 1000)
}

function startAutoSave() {
  autoSaveTimer = setInterval(() => {
    if (!enrollmentId) return
    buildAnswerPayloads().forEach(({ questionId, content }) => {
      answerApi.save({
        enrollmentId,
        examId,
        questionId,
        content
      }).catch(() => {})
    })
  }, 30000)
}

async function startCamera() {
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } })
    if (videoEl.value) videoEl.value.srcObject = mediaStream
  } catch { /* 摄像头可选，失败不阻断答题 */ }
}

function startSnapshot() {
  snapshotTimer = setInterval(() => {
    if (!videoEl.value || !enrollmentId) return
    const canvas = document.createElement('canvas')
    canvas.width = 320; canvas.height = 240
    canvas.getContext('2d')!.drawImage(videoEl.value, 0, 0, 320, 240)
    canvas.toBlob(blob => {
      if (!blob) return
      const file = new File([blob], 'snapshot.jpg', { type: 'image/jpeg' })
      proctorApi.snapshot(enrollmentId, examId, file).catch(() => {})
    }, 'image/jpeg', 0.7)
  }, 30000)
}

async function confirmSubmit() {
  const unanswered = questions.value.length - answeredCount.value
  const msg = unanswered > 0
    ? `还有 ${unanswered} 题未作答，确认交卷吗？`
    : '确认交卷？'
  await ElMessageBox.confirm(msg, '确认交卷', { type: 'warning' })
  await submitExam()
}

async function submitExam() {
  if (submitting.value) return
  submitting.value = true
  let submitted = false
  clearInterval(autoSaveTimer)
  try {
    if (enrollmentId) {
      for (const { questionId, content } of buildAnswerPayloads(true)) {
        await answerApi.save({
          enrollmentId,
          examId,
          questionId,
          content
        })
      }
    }
    // 2. 提交成绩记录
    if (enrollmentId) {
      const exam = await examApi.get(examId) as any
      await gradeApi.submit({
        enrollmentId,
        examId,
        totalScore: exam.totalScore ?? 100,
        passScore: exam.passScore ?? 60,
        score: 0
      })
    }
    ElMessage.success('交卷成功！')
    submitted = true
    await router.push('/my-grades')
  } finally {
    submitting.value = false
    if (!submitted) startAutoSave()
  }
}

function cleanup() {
  clearInterval(autoSaveTimer)
  clearInterval(countdownTimer)
  clearInterval(snapshotTimer)
  mediaStream?.getTracks().forEach(t => t.stop())
}

// 切屏检测
function onVisibilityChange() {
  if (document.hidden && enrollmentId) {
    proctorApi.anomaly({
      enrollmentId,
      examId,
      description: '切屏行为检测'
    }).catch(() => {})
    ElMessage.warning('检测到切屏行为，已记录')
  }
}

onMounted(() => {
  loadPaper()
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onBeforeUnmount(() => {
  cleanup()
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<style lang="scss" scoped>
.exam-room {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: $bg;
  overflow: hidden;

  &__header {
    height: 56px;
    background: $surface;
    border-bottom: 1px solid $border;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 24px;
    flex-shrink: 0;
  }

  &__header-left {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  &__logo-icon {
    width: 28px; height: 28px;
    background: $primary-600;
    border-radius: $radius-sm;
    display: flex; align-items: center; justify-content: center;
    color: white;
  }

  &__exam-name {
    font-size: 14px;
    font-weight: 600;
    color: $text-primary;
    max-width: 300px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__timer {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 18px;
    font-weight: 700;
    color: $text-primary;
    font-variant-numeric: tabular-nums;

    &--warn { color: $danger; }
  }

  &__header-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &__camera-preview {
    position: relative;
    width: 64px; height: 48px;
    border-radius: $radius-sm;
    overflow: hidden;
    border: 1px solid $border;
    background: #252A31;

    video {
      width: 100%; height: 100%;
      object-fit: cover;
      transform: scaleX(-1);
    }
  }

  &__camera-dot {
    position: absolute;
    top: 4px; right: 4px;
    width: 6px; height: 6px;
    background: $success;
    border-radius: 50%;
  }

  &__body {
    flex: 1;
    display: flex;
    overflow: hidden;
  }

  &__main {
    flex: 1;
    padding: 32px 40px;
    overflow-y: auto;
  }

  &__q-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 20px;
  }

  &__q-index {
    font-size: 13px;
    color: $text-muted;
  }

  &__q-score {
    font-size: 13px;
    font-weight: 600;
    color: $primary-600;
    background: $primary-50;
    padding: 2px 8px;
    border-radius: $radius-sm;
  }

  &__q-content {
    font-size: 16px;
    color: $text-primary;
    line-height: 1.8;
    margin-bottom: 24px;
  }

  &__options {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 32px;
  }

  &__option {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 14px 16px;
    border: 1px solid $border;
    border-radius: $radius-md;
    cursor: pointer;
    transition: $transition-base;
    font-size: 15px;
    color: $text-primary;

    &:hover { border-color: $primary-200; background: $primary-50; }

    &--selected {
      border-color: $primary-600;
      background: $primary-50;
      color: $primary-700;

      .exam-room__option-key {
        background: $primary-600;
        color: white;
        border-color: $primary-600;
      }
    }
  }

  &__option-key {
    min-width: 26px; height: 26px;
    border: 1px solid $border-strong;
    border-radius: $radius-sm;
    display: flex; align-items: center; justify-content: center;
    font-size: 12px;
    font-weight: 600;
    color: $text-secondary;
    flex-shrink: 0;
    transition: $transition-base;
  }

  &__textarea-wrap {
    margin-bottom: 32px;
    max-width: 640px;
  }

  &__nav-btns {
    display: flex;
    gap: 10px;
    padding-top: 8px;
  }

  &__aside {
    width: 220px;
    flex-shrink: 0;
    border-left: 1px solid $border;
    background: $surface;
    padding: 24px 16px;
    overflow-y: auto;
  }

  &__aside-title {
    font-size: 13px;
    font-weight: 600;
    color: $text-primary;
    margin-bottom: 6px;
  }

  &__progress-text {
    font-size: 12px;
    color: $text-muted;
    margin-bottom: 14px;
  }

  &__q-nav {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }

  &__q-dot {
    width: 32px; height: 32px;
    border: 1px solid $border;
    border-radius: $radius-sm;
    background: $surface;
    color: $text-secondary;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: $transition-base;

    &:hover { border-color: $primary-200; }

    &--answered {
      background: $primary-600;
      border-color: $primary-600;
      color: white;
    }

    &--current {
      border-color: $primary-600;
      color: $primary-600;
      font-weight: 700;

      &.exam-room__q-dot--answered { color: white; }
    }
  }
}
</style>
