<template>
  <div>
    <PageHeader title="首页概览" />

    <!-- 统计卡片 -->
    <div class="stat-grid">
      <StatCard
        v-for="card in statCards"
        :key="card.label"
        :label="card.label"
        :value="card.value"
        :trend="card.trend"
        :icon="card.icon"
      />
    </div>

    <!-- 快捷入口 -->
    <div class="section-title">快捷操作</div>
    <div class="quick-actions">
      <div
        v-for="action in quickActions"
        :key="action.label"
        class="quick-action-card"
        @click="router.push(action.to)"
      >
        <div class="quick-action-card__icon">
          <component :is="action.icon" :size="22" />
        </div>
        <div>
          <div class="quick-action-card__label">{{ action.label }}</div>
          <div class="quick-action-card__desc">{{ action.desc }}</div>
        </div>
      </div>
    </div>

    <!-- 近期考试 -->
    <div class="section-title">近期考试</div>
    <el-table :data="recentExams" class="surface-card">
      <el-table-column prop="name" label="考试名称" min-width="180" />
      <el-table-column prop="course" label="课程" width="140" />
      <el-table-column prop="startTime" label="开始时间" width="160" />
      <el-table-column prop="duration" label="时长" width="80">
        <template #default="{ row }">{{ row.duration }} 分钟</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <AppBadge :type="row.statusType">{{ row.statusText }}</AppBadge>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="100" align="right">
        <template #default="{ row }">
          <el-button
            v-if="row.statusType === 'active' && auth.isStudent"
            type="primary" size="small"
            @click="router.push(`/exam-room/${row.id}`)"
          >进入考试</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ClipboardList, BarChart2, Library, MonitorCheck } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { examApi } from '@/api/exam'
import { gradeApi } from '@/api/grade'

const router = useRouter()
const auth = useAuthStore()

const statCards = ref([
  { label: '本学期考试', value: '-', icon: ClipboardList },
  { label: '平均分', value: '-', icon: BarChart2 },
  { label: '及格率', value: '-', icon: BarChart2 },
  { label: '我的成绩', value: '-', icon: Library },
])

async function loadDashboard() {
  try {
    const data = await examApi.list({ page: 1, size: 5 }) as any
    statCards.value[0].value = String(data?.total ?? '-')
    const raw = data?.records ?? []
    recentExams.value = raw.map((e: any) => ({
      id: e.id, name: e.name, course: e.courseName,
      startTime: e.startTime, duration: e.duration,
      statusType: e.status === 'ACTIVE' ? 'active' : e.status === 'ENDED' ? 'ended' : 'pending',
      statusText: e.status === 'ACTIVE' ? '进行中' : e.status === 'ENDED' ? '已结束' : '未开始'
    }))
  } catch { /* ignore */ }
  if (auth.isStudent) {
    try {
      const grades = await gradeApi.myGrades() as any[]
      statCards.value[3].value = String(grades?.length ?? '-')
    } catch { /* ignore */ }
  }
}

onMounted(loadDashboard)

const quickActions = computed(() => {
  if (auth.isStudent) return [
    { label: '进入考试大厅', desc: '查看可参加的考试', to: '/exam-hall', icon: ClipboardList },
    { label: '查看成绩', desc: '我的历史考试成绩', to: '/my-grades', icon: BarChart2 },
  ]
  return [
    { label: '题库管理', desc: '新增、编辑题目', to: '/question-bank', icon: Library },
    { label: '创建考试', desc: '新建考试并配置', to: '/exam-manage', icon: ClipboardList },
    { label: '实时监考', desc: '查看进行中的考试', to: '/monitor/0', icon: MonitorCheck },
  ]
})

const recentExams = ref<any[]>([])
</script>

<style lang="scss" scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 32px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: $text-primary;
  margin-bottom: 12px;
  margin-top: 8px;
}

.quick-actions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
  margin-bottom: 32px;
}

.quick-action-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  background: $surface;
  border: 1px solid $border;
  border-radius: $radius-lg;
  cursor: pointer;
  transition: $transition-base;

  &:hover {
    border-color: $primary-200;
    box-shadow: $shadow-sm;
  }

  &__icon {
    width: 44px;
    height: 44px;
    background: $primary-50;
    color: $primary-600;
    border-radius: $radius-md;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__label {
    font-size: 14px;
    font-weight: 600;
    color: $text-primary;
    margin-bottom: 3px;
  }

  &__desc {
    font-size: 12px;
    color: $text-muted;
  }
}
</style>
