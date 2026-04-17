<template>
  <div>
    <PageHeader :title="`阅卷 — ${examName}`">
      <el-select v-model="selectedQId" placeholder="选择题目（主观题）" style="width:240px" @change="loadAnswers">
        <el-option v-for="q in subjectiveQs" :key="q.id" :label="`第${q.seq}题：${q.summary}`" :value="q.id" />
      </el-select>
      <el-button
        :loading="batchSaving"
        :disabled="batchSaving"
        @click="batchAdoptAI"
      >
        批量采纳AI建议分<span v-if="adoptableAnswers.length">（{{ adoptableAnswers.length }}）</span>
      </el-button>
    </PageHeader>

    <div v-if="!selectedQId" class="empty-wrap">
      <Pencil :size="44" color="#C7CFDA" />
      <p>请先选择需要批改的主观题</p>
    </div>

    <div v-else class="grading-layout">
      <!-- 答案列表 -->
      <div class="grading-list">
        <div
          v-for="item in answerList"
          :key="item.answerId"
          class="grading-item"
          :class="{ 'grading-item--active': current?.answerId === item.answerId, 'grading-item--graded': item.graded }"
          @click="selectAnswer(item)"
        >
          <div class="grading-item__name">{{ item.studentName }}</div>
          <div class="grading-item__meta">
            <span v-if="item.graded" class="text-success">{{ item.finalScore }} 分</span>
            <span v-else class="text-muted">未批改</span>
            <AppBadge v-if="item.aiSuggested" type="info">AI</AppBadge>
          </div>
        </div>
      </div>

      <!-- 批改区 -->
      <div class="grading-panel" v-if="current">
        <div class="grading-panel__header">
          <span class="grading-panel__name">{{ current.studentName }}</span>
          <span class="grading-panel__maxscore">满分 {{ currentQ?.score ?? '--' }} 分</span>
        </div>

        <!-- 题目内容 -->
        <div class="grading-panel__question" v-html="currentQ?.content" />

        <!-- 参考答案 -->
        <div class="grading-panel__ref" v-if="currentQ?.refAnswer">
          <span class="grading-panel__ref-label">参考答案</span>
          <p>{{ currentQ.refAnswer }}</p>
        </div>

        <!-- 学生答案 -->
        <div class="grading-panel__section-label">学生作答</div>
        <div class="grading-panel__answer">{{ current.content || '（未作答）' }}</div>

        <!-- AI 建议 -->
        <div class="grading-panel__ai-card" v-if="current.nlpSuggestion">
          <div class="grading-panel__ai-header">
            <Sparkles :size="15" color="#BE3455" />
            <span>AI 阅卷建议</span>
            <AppBadge :type="nlpLevelType(current.nlpSuggestion.level)">{{ current.nlpSuggestion.level }}</AppBadge>
          </div>
          <div class="grading-panel__ai-body">
            语义相似度 <strong>{{ (current.nlpSuggestion.similarity * 100).toFixed(1) }}%</strong>，
            建议给分 <strong>{{ current.nlpSuggestion.suggestedScore }}</strong> / {{ currentQ?.score }} 分
          </div>
          <el-button size="small" type="primary" plain @click="adoptAI">采纳建议分</el-button>
        </div>

        <!-- 评分 -->
        <div class="grading-panel__score-row">
          <span class="grading-panel__section-label">给分</span>
          <el-input-number
            v-model="scoreInput"
            :min="0"
            :max="currentQ?.score ?? 100"
            :step="1"
            style="width:120px"
          />
          <span class="grading-panel__section-label">/ {{ currentQ?.score }} 分</span>
        </div>

        <!-- 备注 -->
        <el-input
          v-model="commentInput"
          type="textarea"
          :rows="2"
          placeholder="批注（选填）"
          style="margin-top:12px"
        />

        <div class="grading-panel__actions">
          <el-button @click="prevAnswer" :disabled="currentIdx === 0">上一份</el-button>
          <el-button type="primary" :loading="saving" @click="saveGrade">保存并下一份</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Pencil, Sparkles } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { examApi } from '@/api/exam'
import { answerApi } from '@/api/answer'
import { questionApi } from '@/api/question'

const route  = useRoute()
const examId = Number(route.params.examId)

interface SubjectiveQ  { id: number; seq: number; summary: string; score: number; content: string; refAnswer?: string }
interface NlpSuggestion { similarity: number; suggestedScore: number; level: string }
interface AnswerItem {
  answerId: number; studentName: string; content: string
  graded: boolean; finalScore?: number; aiSuggested: boolean
  nlpSuggestion?: NlpSuggestion
}

const examName      = ref('加载中…')
const subjectiveQs  = ref<SubjectiveQ[]>([])
const selectedQId   = ref<number | null>(null)
const answerList    = ref<AnswerItem[]>([])
const current       = ref<AnswerItem | null>(null)
const scoreInput    = ref(0)
const commentInput  = ref('')
const saving        = ref(false)
const batchSaving   = ref(false)

const currentIdx = computed(() => answerList.value.findIndex(a => a.answerId === current.value?.answerId))
const currentQ   = computed(() => subjectiveQs.value.find(q => q.id === selectedQId.value))
const adoptableAnswers = computed(() => answerList.value.filter(a => a.nlpSuggestion))

function nlpLevelType(level: string) {
  return ({ '优秀': 'success', '良好': 'active', '一般': 'pending', '较差': 'danger' } as Record<string, 'success'|'active'|'pending'|'danger'>)[level] ?? 'info'
}

async function loadPage() {
  const exam = await examApi.get(examId) as any
  examName.value = exam.name
  const examQs = await examApi.getQuestions(examId) as any[]
  const examQuestionMap = new Map(examQs.map((eq: any) => [eq.questionId, eq]))
  const subjectiveTypes = new Set(['FILL', 'SHORT', 'CODE'])
  const details = await Promise.all(
    examQs
      .filter((eq: any) => !eq.type || true) // 先取全部，后面过滤
      .map((eq: any) => questionApi.get(eq.questionId) as any)
  )
  subjectiveQs.value = details
    .filter((q: any) => subjectiveTypes.has(q.type))
    .map((q: any, i: number) => {
      const eq = examQuestionMap.get(q.id)
      return {
        id: q.id, seq: eq?.seq ?? i + 1,
        summary: q.content?.substring(0, 40) ?? '',
        score: eq?.score ?? q.score, content: q.content,
        refAnswer: q.refAnswer ?? q.answer
      }
    })
    .sort((a: SubjectiveQ, b: SubjectiveQ) => a.seq - b.seq)
}

async function loadAnswers() {
  if (!selectedQId.value) return
  const raw = await answerApi.getByQuestion(examId, selectedQId.value) as any[]
  const question = currentQ.value
  answerList.value = raw.map((a: any) => {
    const nlpSuggestion = buildNlpSuggestion(a.content ?? '', question)
    return {
      answerId: a.id,
      studentName: `学生${a.studentId}`,
      content: a.content ?? '',
      graded: a.gradeStatus === 'MANUAL_GRADED',
      finalScore: a.finalScore ?? a.manualScore,
      aiSuggested: !!nlpSuggestion,
      nlpSuggestion
    }
  })
  selectAnswer(answerList.value[0] ?? null)
}

function selectAnswer(item: AnswerItem | null) {
  current.value = item
  scoreInput.value = item?.finalScore ?? item?.nlpSuggestion?.suggestedScore ?? 0
  commentInput.value = ''
}

function adoptAI() {
  if (!current.value?.nlpSuggestion) return
  scoreInput.value = current.value.nlpSuggestion.suggestedScore
}

async function batchAdoptAI() {
  if (!selectedQId.value) {
    ElMessage.warning('请先选择需要批改的主观题')
    return
  }
  if (!currentQ.value?.refAnswer) {
    ElMessage.warning('当前题目没有参考答案，无法生成 AI 建议分')
    return
  }
  const targets = adoptableAnswers.value
  if (!targets.length) {
    ElMessage.warning('当前题目没有可采纳的 AI 建议分')
    return
  }

  batchSaving.value = true
  try {
    await Promise.all(targets.map(item => answerApi.manualGrade({
      answerId: item.answerId,
      score: item.nlpSuggestion!.suggestedScore,
      comment: `批量采纳AI建议分，相似度 ${(item.nlpSuggestion!.similarity * 100).toFixed(1)}%，已覆盖原评分。`
    })))

    targets.forEach(item => {
      item.graded = true
      item.finalScore = item.nlpSuggestion!.suggestedScore
    })
    if (current.value) selectAnswer(current.value)
    ElMessage.success(`已批量采纳 ${targets.length} 份 AI 建议分`)
  } finally {
    batchSaving.value = false
  }
}

async function saveGrade() {
  if (!current.value) return
  saving.value = true
  try {
    await answerApi.manualGrade({
      answerId: current.value.answerId,
      score: scoreInput.value,
      comment: commentInput.value
    })
    current.value.graded = true
    current.value.finalScore = scoreInput.value
    const next = answerList.value[currentIdx.value + 1]
    if (next) {
      selectAnswer(next)
    } else {
      ElMessage.success('本题全部批改完成！')
    }
  } finally {
    saving.value = false
  }
}

function prevAnswer() {
  const prev = answerList.value[currentIdx.value - 1]
  if (prev) selectAnswer(prev)
}

function buildNlpSuggestion(content: string, question?: SubjectiveQ): NlpSuggestion | undefined {
  if (!question?.refAnswer || !question.score) return undefined

  const similarity = scoreSimilarity(content, question.refAnswer)
  const suggestedScore = clamp(Math.round(question.score * similarity), 0, question.score)
  return {
    similarity,
    suggestedScore,
    level: similarity >= 0.85 ? '优秀' : similarity >= 0.65 ? '良好' : similarity >= 0.35 ? '一般' : '较差'
  }
}

function scoreSimilarity(content: string, reference: string) {
  const answer = normalizeText(content)
  const ref = normalizeText(reference)
  if (!answer) return 0
  if (!ref) return 0
  if (answer === ref) return 1
  if (answer.includes(ref) || ref.includes(answer)) return 0.9

  const dice = diceCoefficient(toBigrams(answer), toBigrams(ref))
  const keyword = keywordCoverage(answer, ref)
  const lengthBalance = Math.min(answer.length, ref.length) / Math.max(answer.length, ref.length)
  return round(clamp(dice * 0.65 + keyword * 0.25 + lengthBalance * 0.1, 0, 1), 3)
}

function normalizeText(text: string) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, '')
    .replace(/[，。！？；：、,.!?;:"'“”‘’（）()[\]{}<>《》]/g, '')
}

function toBigrams(text: string) {
  if (text.length <= 1) return text ? [text] : []
  const grams: string[] = []
  for (let i = 0; i < text.length - 1; i++) grams.push(text.slice(i, i + 2))
  return grams
}

function diceCoefficient(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0
  const counts = new Map<string, number>()
  a.forEach(item => counts.set(item, (counts.get(item) ?? 0) + 1))
  let overlap = 0
  b.forEach(item => {
    const count = counts.get(item) ?? 0
    if (count > 0) {
      overlap++
      counts.set(item, count - 1)
    }
  })
  return (2 * overlap) / (a.length + b.length)
}

function keywordCoverage(answer: string, reference: string) {
  const keywords = reference
    .split(/[，。！？；：、,.!?;:"'“”‘’（）()[\]{}<>《》\s]+/)
    .map(item => normalizeText(item))
    .filter(item => item.length >= 2)
  if (!keywords.length) return 0
  return keywords.filter(item => answer.includes(item)).length / keywords.length
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function round(value: number, scale: number) {
  const factor = Math.pow(10, scale)
  return Math.round(value * factor) / factor
}

onMounted(loadPage)
</script>

<style lang="scss" scoped>
.empty-wrap {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 12px; padding: 80px 0; color: $text-muted; font-size: 14px;
}

.grading-layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 16px;
  align-items: start;
}

.grading-list {
  background: $surface;
  border: 1px solid $border;
  border-radius: $radius-lg;
  overflow: hidden;
  max-height: 70vh;
  overflow-y: auto;
}

.grading-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid $bg;
  cursor: pointer;
  transition: $transition-base;

  &:hover { background: $bg; }
  &--active { background: $primary-50; }
  &--graded { opacity: 0.7; }

  &__name { font-size: 13px; font-weight: 500; color: $text-primary; }
  &__meta { display: flex; align-items: center; gap: 6px; font-size: 12px; }
}

.grading-panel {
  background: $surface;
  border: 1px solid $border;
  border-radius: $radius-lg;
  padding: 24px;

  &__header { display: flex; align-items: baseline; gap: 10px; margin-bottom: 16px; }
  &__name { font-size: 16px; font-weight: 700; color: $text-primary; }
  &__maxscore { font-size: 13px; color: $text-muted; }

  &__question {
    font-size: 15px; color: $text-primary; line-height: 1.7;
    padding: 14px 16px; background: $bg; border-radius: $radius-md; margin-bottom: 12px;
  }

  &__ref {
    padding: 10px 14px; background: $success-bg;
    border-left: 3px solid $success; border-radius: $radius-sm; margin-bottom: 16px;

    &-label { font-size: 11px; font-weight: 600; color: $success; text-transform: uppercase; display: block; margin-bottom: 4px; }
    p { font-size: 13px; color: $text-secondary; }
  }

  &__section-label {
    font-size: 12px; font-weight: 600; color: $text-muted;
    text-transform: uppercase; letter-spacing: 0.05em;
    display: block; margin-bottom: 8px;
  }

  &__answer {
    font-size: 14px; color: $text-primary; line-height: 1.7;
    border: 1px solid $border; border-radius: $radius-md;
    padding: 12px 14px; min-height: 80px; margin-bottom: 16px;
    white-space: pre-wrap;
  }

  &__ai-card {
    background: $primary-50; border: 1px solid $primary-200;
    border-radius: $radius-md; padding: 14px 16px; margin-bottom: 20px;
  }

  &__ai-header {
    display: flex; align-items: center; gap: 6px;
    font-size: 13px; font-weight: 600; color: $primary-700; margin-bottom: 8px;
  }

  &__ai-body {
    font-size: 13px; color: $text-secondary; margin-bottom: 10px;
    strong { color: $primary-700; }
  }

  &__score-row {
    display: flex; align-items: center; gap: 10px; margin-top: 16px;
  }

  &__actions {
    display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px;
    padding-top: 16px; border-top: 1px solid $border;
  }
}
</style>
