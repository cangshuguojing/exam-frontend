<template>
  <div>
    <PageHeader title="我的成绩" />

    <el-table :data="grades" v-loading="loading" class="surface-card">
      <el-table-column prop="examName" label="考试名称" min-width="200" />
      <el-table-column prop="courseName" label="课程" width="140" />
      <el-table-column prop="finishedAt" label="完成时间" width="160" />
      <el-table-column prop="totalScore" label="满分" width="70" align="right" />
      <el-table-column prop="score" label="得分" width="80" align="right">
        <template #default="{ row }">
          <span :style="{ color: row.score >= row.passScore ? '#16A34A' : '#DC2626', fontWeight: 700 }">
            {{ row.score ?? '批改中' }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="是否及格" width="90">
        <template #default="{ row }">
          <AppBadge v-if="row.score != null" :type="row.score >= row.passScore ? 'success' : 'danger'">
            {{ row.score >= row.passScore ? '及格' : '不及格' }}
          </AppBadge>
          <span v-else class="text-muted" style="font-size:12px">待出分</span>
        </template>
      </el-table-column>
      <el-table-column label="区块链存证" width="110">
        <template #default="{ row }">
          <el-button v-if="row.blockchainTx" size="small" plain @click="showChain(row)">
            <ShieldCheck :size="12" style="margin-right:4px" />查看
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" align="right">
        <template #default="{ row }">
          <el-button size="small" @click="viewDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 成绩详情弹窗 -->
    <el-dialog v-model="detailVisible" :title="`${current?.examName} — 成绩详情`" width="640px">
      <div v-if="current" class="grade-detail">
        <div class="grade-detail__score-row">
          <div class="grade-detail__big-score">{{ current.score }}</div>
          <div>
            <div class="grade-detail__score-label">总得分 / {{ current.totalScore }}</div>
            <AppBadge :type="current.score >= current.passScore ? 'success' : 'danger'">
              {{ current.score >= current.passScore ? '及格' : '不及格' }}
            </AppBadge>
          </div>
        </div>
        <el-divider />
        <el-table :data="current.questionScores ?? []" size="small">
          <el-table-column prop="seq" label="题号" width="60" />
          <el-table-column prop="type" label="题型" width="80" />
          <el-table-column prop="score" label="得分" width="70" />
          <el-table-column prop="maxScore" label="满分" width="70" />
          <el-table-column prop="comment" label="批注" show-overflow-tooltip />
        </el-table>
      </div>
    </el-dialog>

    <!-- 区块链存证弹窗 -->
    <el-dialog v-model="chainVisible" title="区块链存证记录" width="560px">
      <div v-for="r in chainRecords" :key="r.id" class="chain-record">
        <div class="chain-record__type">{{ r.eventType }}</div>
        <div class="chain-record__hash">TX: <code>{{ r.blockchainTx }}</code></div>
        <div class="chain-record__time">{{ r.createdAt }}</div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ShieldCheck } from 'lucide-vue-next'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { gradeApi } from '@/api/grade'
import { proctorApi } from '@/api/proctor'

const loading = ref(false)
const grades  = ref<any[]>([])
const current = ref<any>(null)
const detailVisible = ref(false)
const chainVisible  = ref(false)
const chainRecords  = ref<any[]>([])

async function loadGrades() {
  loading.value = true
  try { grades.value = await gradeApi.myGrades() as any[] }
  finally { loading.value = false }
}

async function viewDetail(row: any) {
  current.value = row
  detailVisible.value = true
}

async function showChain(row: any) {
  chainRecords.value = await proctorApi.getBlockchain(row.enrollmentId) as any[]
  chainVisible.value = true
}

onMounted(loadGrades)
</script>

<style lang="scss" scoped>
.grade-detail {
  &__score-row { display: flex; align-items: center; gap: 20px; margin-bottom: 16px; }
  &__big-score { font-size: 48px; font-weight: 700; color: $primary-600; line-height: 1; }
  &__score-label { font-size: 14px; color: $text-muted; margin-bottom: 6px; }
}
.chain-record {
  padding: 12px 0; border-bottom: 1px solid $border;
  &__type { font-size: 13px; font-weight: 600; color: $primary-700; margin-bottom: 4px; }
  &__hash { font-size: 11px; color: $text-muted; code { font-family: monospace; } }
  &__time { font-size: 11px; color: $text-muted; margin-top: 2px; }
}
</style>
