<template>
  <div>
    <PageHeader :title="`统计分析 — ${examName}`">
      <el-button :icon="Download" @click="exportReport">导出报表</el-button>
    </PageHeader>

    <!-- 汇总卡 -->
    <div class="stat-grid" style="margin-bottom:24px">
      <StatCard label="参考人数" :value="summary.total" />
      <StatCard label="平均分" :value="summary.avg" />
      <StatCard label="最高分" :value="summary.max" />
      <StatCard label="及格率" :value="summary.passRate + '%'" />
    </div>

    <div class="charts-grid">
      <!-- 成绩分布柱状图 -->
      <div class="surface-card chart-card">
        <div class="chart-card__title">成绩分布</div>
        <v-chart :option="scoreDistOption" style="height:260px" autoresize />
      </div>

      <!-- 题目得分率 -->
      <div class="surface-card chart-card">
        <div class="chart-card__title">各题得分率</div>
        <v-chart :option="questionRateOption" style="height:260px" autoresize />
      </div>
    </div>

    <!-- 题目分析表 -->
    <div class="surface-card" style="margin-top:16px;padding:20px">
      <div class="chart-card__title" style="margin-bottom:12px">题目难度与区分度</div>
      <el-table :data="questionStats" size="small" empty-text="暂无题目统计数据">
        <el-table-column prop="seq"        label="题号"   width="60" align="center" />
        <el-table-column label="题型"   width="90">
          <template #default="{ row }">{{ typeLabel(row.type) }}</template>
        </el-table-column>
        <el-table-column prop="avgScore"   label="平均得分" width="100" align="right" />
        <el-table-column prop="maxScore"   label="满分"   width="70" align="right" />
        <el-table-column prop="difficulty" label="难度指数P" width="110" align="right">
          <template #default="{ row }">
            <span :style="{ color: row.difficulty < 0.3 ? '#DC2626' : row.difficulty > 0.7 ? '#16A34A' : '#D97706' }">
              {{ row.difficulty?.toFixed(3) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="discrimination" label="区分度D" width="100" align="right">
          <template #default="{ row }">
            <span :style="{ color: row.discrimination < 0.2 ? '#DC2626' : '#252A31' }">
              {{ row.discrimination?.toFixed(3) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="评价" width="90">
          <template #default="{ row }">
            <AppBadge :type="row.discrimination >= 0.3 ? 'success' : row.discrimination >= 0.2 ? 'pending' : 'danger'">
              {{ evaluationText(row.discrimination) }}
            </AppBadge>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Download } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import { use } from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import VChart from 'vue-echarts'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { gradeApi, type ExamResult, type QuestionStat } from '@/api/grade'
import { examApi } from '@/api/exam'

use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

const route  = useRoute()
const examId = Number(route.params.examId)

const examName     = ref('加载中…')
const summary      = ref({ total: 0, avg: 0, max: 0, passRate: 0 })
const distribution = ref<{ range: string; count: number }[]>([])
const questionStats = ref<QuestionStat[]>([])
const results = ref<ExamResult[]>([])

const scoreDistOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', data: distribution.value.map(d => d.range), axisLine: { lineStyle: { color: '#DFE3E8' } } },
  yAxis: { type: 'value', splitLine: { lineStyle: { color: '#FCEBF0' } } },
  series: [{
    type: 'bar', data: distribution.value.map(d => d.count),
    itemStyle: { color: '#BE3455', borderRadius: [4, 4, 0, 0] }
  }]
}))

const questionRateOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', data: questionStats.value.map(q => `第${q.seq}题`), axisLine: { lineStyle: { color: '#DFE3E8' } } },
  yAxis: { type: 'value', max: 1, axisLabel: { formatter: (v: number) => `${(v * 100).toFixed(0)}%` }, splitLine: { lineStyle: { color: '#FCEBF0' } } },
  series: [{
    type: 'bar', data: questionStats.value.map(q => Number(q.difficulty ?? 0)),
    itemStyle: { color: '#315A72', borderRadius: [4, 4, 0, 0] }
  }]
}))

async function loadStats() {
  const [exam, stats, gradeRows] = await Promise.all([
    examApi.get(examId) as any,
    gradeApi.stats(examId) as any,
    gradeApi.byExam(examId) as any
  ])
  examName.value = exam.name
  summary.value  = {
    total: stats.total ?? 0,
    avg: stats.avg ?? 0,
    max: stats.max ?? 0,
    passRate: stats.passRate ?? 0
  }
  // 将 distribution map 转换为数组
  const dist = stats.distribution ?? {}
  distribution.value = Object.entries(dist)
    .sort(([a], [b]) => rangeStart(a) - rangeStart(b))
    .map(([range, count]) => ({ range, count: count as number }))
  questionStats.value = stats.questionStats ?? []
  results.value = gradeRows ?? []
}

function rangeStart(range: string) {
  const start = Number(range.split('-')[0])
  return Number.isFinite(start) ? start : 0
}

function typeLabel(type?: string) {
  const labels: Record<string, string> = {
    SINGLE: '单选题',
    MULTI: '多选题',
    MULTIPLE: '多选题',
    JUDGE: '判断题',
    FILL: '填空题',
    SHORT: '简答题',
    CODE: '编程题',
    ESSAY: '简答题'
  }
  return labels[type ?? ''] ?? type ?? '-'
}

function statusLabel(status?: string) {
  const labels: Record<string, string> = {
    PENDING: '待批改',
    PARTIAL_GRADED: '部分出分',
    FINAL: '已出分'
  }
  return labels[status ?? ''] ?? status ?? '-'
}

function evaluationText(discrimination?: number) {
  const value = discrimination ?? 0
  if (value >= 0.3) return '良好'
  if (value >= 0.2) return '一般'
  return '偏低'
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(filename: string, rows: unknown[][]) {
  const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function exportReport() {
  if (!summary.value.total && !questionStats.value.length) {
    ElMessage.warning('暂无可导出的统计数据')
    return
  }

  const rows: unknown[][] = [
    ['考试统计分析报表'],
    ['考试名称', examName.value],
    ['导出时间', new Date().toLocaleString()],
    [],
    ['汇总指标'],
    ['参考人数', summary.value.total],
    ['平均分', summary.value.avg],
    ['最高分', summary.value.max],
    ['及格率', `${summary.value.passRate}%`],
    [],
    ['成绩分布'],
    ['分数段', '人数'],
    ...distribution.value.map(item => [item.range, item.count]),
    [],
    ['题目分析'],
    ['题号', '题型', '平均得分', '满分', '难度指数P', '区分度D', '答题人数', '评价'],
    ...questionStats.value.map(item => [
      item.seq,
      typeLabel(item.type),
      item.avgScore,
      item.maxScore,
      item.difficulty,
      item.discrimination,
      item.answerCount,
      evaluationText(item.discrimination)
    ]),
    [],
    ['成绩明细'],
    ['学生ID', '得分', '满分', '及格分', '状态', '完成时间'],
    ...results.value.map(item => [
      item.studentId,
      item.score ?? '',
      item.totalScore,
      item.passScore,
      statusLabel(item.status),
      item.finishedAt ?? ''
    ])
  ]

  const safeName = examName.value.replace(/[\\/:*?"<>|]/g, '_')
  downloadCsv(`${safeName}-统计分析报表.csv`, rows)
  ElMessage.success('报表已导出')
}

onMounted(loadStats)
</script>

<style lang="scss" scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.charts-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.chart-card {
  padding: 20px;
  &__title { font-size: 14px; font-weight: 600; color: $text-primary; margin-bottom: 16px; }
}
</style>
