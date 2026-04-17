<template>
  <div>
    <PageHeader title="题库管理">
      <el-button :icon="Upload" plain @click="importDialogVisible = true">批量导入</el-button>
      <el-button type="primary" :icon="Plus" @click="editDialogVisible = true; editForm = { ...emptyForm }">新增题目</el-button>
    </PageHeader>

    <!-- 筛选栏 -->
    <div class="filter-bar surface-card" style="margin-bottom:16px;padding:14px 20px;display:flex;gap:12px;flex-wrap:wrap">
      <el-input v-model="filter.keyword" placeholder="搜索题目内容…" :prefix-icon="Search" clearable style="width:220px" />
      <el-select v-model="filter.type" placeholder="题型" clearable style="width:130px">
        <el-option v-for="t in questionTypes" :key="t.value" :label="t.label" :value="t.value" />
      </el-select>
      <el-select v-model="filter.difficulty" placeholder="难度" clearable style="width:110px">
        <el-option label="简单" value="EASY" /><el-option label="中等" value="MEDIUM" /><el-option label="困难" value="HARD" />
      </el-select>
      <el-input v-model="filter.category" placeholder="知识点" clearable style="width:160px" />
      <el-button type="primary" @click="loadQuestions">查询</el-button>
    </div>

    <!-- 表格 -->
    <el-table :data="questions" v-loading="loading" class="surface-card">
      <el-table-column type="index" width="55" />
      <el-table-column prop="content" label="题目内容" min-width="300" show-overflow-tooltip />
      <el-table-column label="题型" width="90">
        <template #default="{ row }"><AppBadge type="info">{{ typeLabel(row.type) }}</AppBadge></template>
      </el-table-column>
      <el-table-column label="难度" width="80">
        <template #default="{ row }">
          <AppBadge :type="row.difficulty === 'EASY' ? 'success' : row.difficulty === 'MEDIUM' ? 'pending' : 'danger'">
            {{ diffLabel(row.difficulty) }}
          </AppBadge>
        </template>
      </el-table-column>
      <el-table-column prop="category" label="知识点" width="130" show-overflow-tooltip />
      <el-table-column prop="usedCount" label="使用次数" width="90" align="right" />
      <el-table-column label="操作" width="120" align="right">
        <template #default="{ row }">
          <el-button size="small" plain @click="openEdit(row)">编辑</el-button>
          <el-button size="small" type="danger" plain @click="deleteQuestion(row.id)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div style="margin-top:14px;display:flex;justify-content:flex-end">
      <el-pagination v-model:current-page="page.current" v-model:page-size="page.size"
        :total="page.total" layout="total, prev, pager, next" @change="loadQuestions" />
    </div>

    <!-- 新增/编辑弹窗 -->
    <el-dialog v-model="editDialogVisible" :title="editForm.id ? '编辑题目' : '新增题目'" width="640px">
      <el-form :model="editForm" label-width="80px">
        <el-form-item label="题型">
          <el-select v-model="editForm.type" style="width:140px">
            <el-option v-for="t in questionTypes" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="题目内容">
          <el-input v-model="editForm.content" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="难度">
          <el-select v-model="editForm.difficulty" style="width:120px">
            <el-option label="简单" value="EASY" /><el-option label="中等" value="MEDIUM" /><el-option label="困难" value="HARD" />
          </el-select>
        </el-form-item>
        <el-form-item label="知识点"><el-input v-model="editForm.category" /></el-form-item>
        <el-form-item label="分值"><el-input-number v-model="editForm.score" :min="1" :max="100" /></el-form-item>
        <el-form-item label="参考答案"><el-input v-model="editForm.refAnswer" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveQuestion">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批量导入 -->
    <el-dialog v-model="importDialogVisible" title="批量导入题目" width="480px">
      <p style="color:#68717D;font-size:13px;margin-bottom:16px">支持 .xlsx 格式，请按模板填写（题型/内容/选项/答案/难度/知识点）</p>
      <el-upload drag :auto-upload="false" accept=".xlsx" :limit="1" :on-change="handleImportFile">
        <div style="padding:20px;color:#8A94A3">
          <Upload :size="32" style="margin-bottom:8px" />
          <p>拖拽 Excel 文件到此处，或点击上传</p>
        </div>
      </el-upload>
      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="importing" @click="submitImport">开始导入</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Plus, Upload } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { questionApi } from '@/api/question'

const questionTypes = [
  { label: '单选题', value: 'SINGLE' }, { label: '多选题', value: 'MULTI' },
  { label: '判断题', value: 'JUDGE' },  { label: '填空题', value: 'FILL' },
  { label: '简答题', value: 'SHORT' },  { label: '编程题', value: 'CODE' }
]
const typeLabel  = (t: string) => questionTypes.find(x => x.value === t)?.label ?? t
const diffLabel  = (d: string) => ({ EASY: '简单', MEDIUM: '中等', HARD: '困难' }[d] ?? d)

const loading = ref(false), saving = ref(false), importing = ref(false)
const editDialogVisible  = ref(false)
const importDialogVisible = ref(false)
const filter = reactive({ keyword: '', type: '', difficulty: '', category: '' })
const page   = reactive({ current: 1, size: 20, total: 0 })
const questions = ref<any[]>([])
const importFile = ref<File | null>(null)

const emptyForm = { id: 0, type: 'SINGLE', content: '', difficulty: 'MEDIUM', category: '', score: 2, refAnswer: '' }
const editForm = ref({ ...emptyForm })

async function loadQuestions() {
  loading.value = true
  try {
    const data = await questionApi.list({ ...filter, page: page.current, size: page.size }) as any
    questions.value = data.records; page.total = data.total
  } finally { loading.value = false }
}

function openEdit(row: any) { editForm.value = { ...row }; editDialogVisible.value = true }

async function saveQuestion() {
  saving.value = true
  try {
    editForm.value.id ? await questionApi.update(editForm.value.id, editForm.value)
                      : await questionApi.create(editForm.value)
    ElMessage.success('保存成功'); editDialogVisible.value = false; await loadQuestions()
  } finally { saving.value = false }
}

async function deleteQuestion(id: number) {
  await ElMessageBox.confirm('确定删除该题目？', '确认', { type: 'warning' })
  await questionApi.delete(id)
  questions.value = questions.value.filter(q => q.id !== id)
  if (questions.value.length === 0 && page.current > 1) page.current--
  ElMessage.success('已删除'); await loadQuestions()
}

function handleImportFile(file: any) { importFile.value = file.raw }

async function submitImport() {
  if (!importFile.value) return
  importing.value = true
  try {
    const result = await questionApi.importFile(importFile.value) as any
    ElMessage.success(`导入完成：成功 ${result.successCount} 条，失败 ${result.failCount} 条`)
    importDialogVisible.value = false; await loadQuestions()
  } finally { importing.value = false }
}

onMounted(loadQuestions)
</script>
