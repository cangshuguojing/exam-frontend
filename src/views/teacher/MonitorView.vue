<template>
  <div>
    <PageHeader title="实时监考">
      <el-select v-model="selectedExamId" placeholder="选择进行中的考试" style="width:260px" @change="loadMonitor">
        <el-option v-for="e in activeExams" :key="e.id" :label="e.name" :value="e.id" />
      </el-select>
    </PageHeader>

    <div v-if="!selectedExamId" class="empty-wrap">
      <MonitorCheck :size="48" color="#C7CFDA" />
      <p>请先选择一场进行中的考试</p>
    </div>

    <template v-else>
      <!-- 顶部数据 -->
      <div class="monitor-stats">
        <StatCard label="参考人数" :value="stats.total" />
        <StatCard label="在线人数" :value="stats.online" />
        <StatCard label="已交卷" :value="stats.submitted" />
        <StatCard label="异常预警" :value="stats.anomalies" />
      </div>

      <div class="monitor-layout">
        <!-- 左：学生列表 -->
        <div class="monitor-list">
          <el-input v-model="studentKeyword" placeholder="搜索姓名/学号…" :prefix-icon="Search" clearable style="margin-bottom:12px" />
          <div
            v-for="s in filteredStudents" :key="s.id"
            class="monitor-student"
            :class="{ 'monitor-student--active': selectedStudent?.id === s.id, 'monitor-student--anomaly': s.hasAnomaly }"
            @click="watchStudent(s)"
          >
            <div class="monitor-student__info">
              <span class="monitor-student__name">{{ s.realName }}</span>
              <span class="monitor-student__no">{{ s.studentNo }}</span>
            </div>
            <div class="monitor-student__badges">
              <AppBadge v-if="s.hasAnomaly" type="danger">⚠ 异常</AppBadge>
              <AppBadge v-else-if="s.submitted" type="ended">已交卷</AppBadge>
              <AppBadge v-else type="active">答题中</AppBadge>
            </div>
          </div>
        </div>

        <!-- 右：异常预警面板 + 截图 -->
        <div class="monitor-panel">
          <!-- 学生详情 -->
          <template v-if="selectedStudent">
            <div class="monitor-panel__title">
              {{ selectedStudent.realName }}（{{ selectedStudent.studentNo }}）监考记录
            </div>
            <div class="monitor-events">
              <div v-if="selectedEvents.length === 0" class="monitor-events__empty">暂无异常记录</div>
              <div v-for="ev in selectedEvents" :key="ev.id" class="monitor-event-item">
                <div class="monitor-event-item__time">{{ ev.createdAt }}</div>
                <div class="monitor-event-item__desc">
                  <component :is="eventIcon(ev.eventType)" :size="14" />
                  {{ ev.description }}
                </div>
                <img
                  v-if="ev.evidenceUrl"
                  :src="ev.evidenceUrl"
                  class="monitor-event-item__img"
                  @click="previewImg = ev.evidenceUrl"
                />
              </div>
            </div>
          </template>

          <!-- 全局预警流 -->
          <template v-else>
            <div class="monitor-panel__title">实时异常预警</div>
            <div class="monitor-events">
              <div v-if="realtimeEvents.length === 0" class="monitor-events__empty">暂无异常</div>
              <div v-for="ev in realtimeEvents" :key="ev.id" class="monitor-event-item">
                <div class="monitor-event-item__time">{{ ev.createdAt }}</div>
                <div class="monitor-event-item__who">{{ ev.studentName }}（{{ ev.studentNo }}）</div>
                <div class="monitor-event-item__desc">
                  <AlertTriangle :size="14" color="#DC2626" />
                  {{ ev.description }}
                </div>
                <img v-if="ev.evidenceUrl" :src="ev.evidenceUrl" class="monitor-event-item__img" @click="previewImg = ev.evidenceUrl" />
              </div>
            </div>
          </template>
        </div>
      </div>
    </template>

    <!-- 截图预览 -->
    <el-dialog v-model="previewVisible" width="640px" title="截图证据">
      <img :src="previewImg ?? ''" style="width:100%;border-radius:8px" />
      <template #footer>
        <el-button @click="previewImg = null">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { Search, MonitorCheck, AlertTriangle, ShieldCheck, ScanFace } from 'lucide-vue-next'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { examApi } from '@/api/exam'
import { proctorApi } from '@/api/proctor'
import { userApi } from '@/api/user'

interface Exam { id: number; name: string }
interface Student {
  id: number
  studentId: number
  realName: string
  studentNo: string
  hasAnomaly: boolean
  submitted: boolean
}
interface MonitorEvent {
  id: number; createdAt: string; eventType: string; description: string
  evidenceUrl?: string; studentName?: string; studentNo?: string
}

const route = useRoute()
const selectedExamId = ref<number | null>(null)
const activeExams    = ref<Exam[]>([])
const students       = ref<Student[]>([])
const realtimeEvents = ref<MonitorEvent[]>([])
const selectedStudent = ref<Student | null>(null)
const selectedEvents  = ref<MonitorEvent[]>([])
const studentKeyword  = ref('')
const previewImg      = ref<string | null>(null)
const previewVisible  = computed({
  get: () => !!previewImg.value,
  set: value => {
    if (!value) previewImg.value = null
  }
})
const stats = ref({ total: 0, online: 0, submitted: 0, anomalies: 0 })

const filteredStudents = computed(() =>
  studentKeyword.value
    ? students.value.filter(s => s.realName.includes(studentKeyword.value) || s.studentNo.includes(studentKeyword.value))
    : students.value
)

function eventIcon(type: string) {
  if (type === 'VERIFY_PASS' || type === 'VERIFY_FAIL') return ScanFace
  if (type === 'CHEAT_DETECTED') return AlertTriangle
  return ShieldCheck
}

async function loadExams() {
  const res = await examApi.list({ status: 'ACTIVE', page: 1, size: 50 }) as any
  activeExams.value = res?.records ?? res ?? []
  const routeExamId = Number(route.params.examId)
  const matched = activeExams.value.find(e => e.id === routeExamId)
  selectedExamId.value = matched?.id ?? activeExams.value[0]?.id ?? null
  if (selectedExamId.value) await loadMonitor()
}

async function loadMonitor() {
  if (!selectedExamId.value) return
  const [enrollments, anomalies, usersRes] = await Promise.all([
    examApi.getEnrollments(selectedExamId.value) as any,
    proctorApi.getAnomalies(selectedExamId.value, 100) as any,
    userApi.list({ page: 1, size: 200 }) as any
  ])
  const rawEnrollments = enrollments ?? []
  const rawAnomalies = anomalies ?? []
  const userMap = new Map((usersRes?.records ?? []).map((u: any) => [u.id, u]))

  realtimeEvents.value = rawAnomalies.map((ev: any) => {
    const user = userMap.get(ev.studentId)
    return {
      ...ev,
      studentName: user?.realName ?? `学生${ev.studentId}`,
      studentNo: user?.studentNo ?? '-'
    }
  })
  students.value = rawEnrollments.map((enrollment: any) => {
    const user = userMap.get(enrollment.studentId)
    return {
      id: enrollment.id,
      studentId: enrollment.studentId,
      realName: user?.realName ?? `学生${enrollment.studentId}`,
      studentNo: user?.studentNo ?? '-',
      submitted: enrollment.status === 'SUBMITTED',
      hasAnomaly: rawAnomalies.some((ev: any) => ev.studentId === enrollment.studentId)
    }
  })
  stats.value = {
    total: students.value.length,
    online: students.value.filter((s: any) => !s.submitted).length,
    submitted: students.value.filter((s: any) => s.submitted).length,
    anomalies: rawAnomalies.length
  }
  if (selectedStudent.value) {
    const updated = students.value.find(s => s.id === selectedStudent.value?.id)
    if (updated) await watchStudent(updated)
  }
}

// 轮询刷新（每10秒）
let pollTimer: ReturnType<typeof setInterval>
function startPolling() {
  pollTimer = setInterval(() => { if (selectedExamId.value) loadMonitor() }, 10000)
}

// 点击学生时加载其事件
async function watchStudent(s: Student) {
  selectedStudent.value = s
  selectedEvents.value = await proctorApi.getEvents(s.id) as any[]
}

onMounted(() => { loadExams(); startPolling() })
onBeforeUnmount(() => clearInterval(pollTimer))
</script>

<style lang="scss" scoped>
.empty-wrap {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; padding: 80px 0; color: $text-muted; font-size: 14px;
}

.monitor-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.monitor-layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: 16px;
  align-items: start;
}

.monitor-list {
  background: $surface;
  border: 1px solid $border;
  border-radius: $radius-lg;
  padding: 16px;
  max-height: 600px;
  overflow-y: auto;
}

.monitor-student {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: $radius-md;
  cursor: pointer;
  transition: $transition-base;
  margin-bottom: 4px;

  &:hover { background: $bg; }
  &--active { background: $primary-50; }
  &--anomaly { border-left: 3px solid $danger; }

  &__info { display: flex; flex-direction: column; gap: 2px; }
  &__name { font-size: 13px; font-weight: 600; color: $text-primary; }
  &__no   { font-size: 11px; color: $text-muted; }
}

.monitor-panel {
  background: $surface;
  border: 1px solid $border;
  border-radius: $radius-lg;
  padding: 20px;
  max-height: 600px;
  overflow-y: auto;

  &__title {
    font-size: 14px;
    font-weight: 600;
    color: $text-primary;
    margin-bottom: 16px;
    padding-bottom: 12px;
    border-bottom: 1px solid $border;
  }
}

.monitor-events__empty { font-size: 13px; color: $text-muted; padding: 24px 0; text-align: center; }

.monitor-event-item {
  padding: 12px 0;
  border-bottom: 1px solid $bg;

  &__time  { font-size: 11px; color: $text-muted; margin-bottom: 4px; }
  &__who   { font-size: 13px; font-weight: 600; color: $text-primary; margin-bottom: 4px; }
  &__desc  { display: flex; align-items: center; gap: 6px; font-size: 13px; color: $text-secondary; margin-bottom: 8px; }
  &__img   {
    width: 180px; height: 135px; object-fit: cover;
    border-radius: $radius-md; border: 1px solid $border;
    cursor: zoom-in; transition: $transition-base;
    &:hover { box-shadow: $shadow-md; }
  }
}
</style>
