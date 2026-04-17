<template>
  <div>
    <PageHeader title="考试管理">
      <el-button type="primary" :icon="Plus" @click="createDialogVisible = true">新建考试</el-button>
    </PageHeader>

    <el-table :data="exams" v-loading="loading" class="surface-card">
      <el-table-column prop="name" label="考试名称" min-width="200" />
      <el-table-column prop="courseName" label="课程" width="140" />
      <el-table-column prop="startTime" label="开始时间" width="160" />
      <el-table-column prop="duration" label="时长(分)" width="90" align="right" />
      <el-table-column prop="totalScore" label="总分" width="70" align="right" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <AppBadge :type="row.statusType">{{ row.statusText }}</AppBadge>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="220" align="right">
        <template #default="{ row }">
          <el-button size="small" plain @click="router.push(`/monitor/${row.id}`)">监考</el-button>
          <el-button size="small" plain @click="router.push(`/grading/${row.id}`)">阅卷</el-button>
          <el-button size="small" plain @click="router.push(`/stats/${row.id}`)">统计</el-button>
          <el-button size="small" type="danger" plain @click="deleteExam(row.id)" :disabled="row.statusType === 'active'">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div style="margin-top:14px;display:flex;justify-content:flex-end">
      <el-pagination v-model:current-page="page.current" :total="page.total" layout="total, prev, pager, next" @change="loadExams" />
    </div>

    <!-- 新建考试 -->
    <el-dialog v-model="createDialogVisible" title="新建考试" width="560px">
      <el-form :model="createForm" label-width="90px">
        <el-form-item label="考试名称"><el-input v-model="createForm.name" /></el-form-item>
        <el-form-item label="课程"><el-input v-model="createForm.courseName" /></el-form-item>
        <el-form-item label="开始时间"><el-date-picker v-model="createForm.startTime" type="datetime" style="width:100%" /></el-form-item>
        <el-form-item label="考试时长(分)"><el-input-number v-model="createForm.duration" :min="10" :max="300" /></el-form-item>
        <el-form-item label="总分"><el-input-number v-model="createForm.totalScore" :min="10" :max="300" /></el-form-item>
        <el-form-item label="开启监考">
          <el-switch v-model="createForm.proctorEnabled" />
        </el-form-item>
        <el-form-item label="组卷方式">
          <el-radio-group v-model="createForm.composeType">
            <el-radio value="RANDOM">随机组卷</el-radio>
            <el-radio value="MANUAL">手动选题</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveExam">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { examApi } from '@/api/exam'

const router = useRouter()
const loading = ref(false), saving = ref(false)
const createDialogVisible = ref(false)
const exams = ref<any[]>([])
const page  = reactive({ current: 1, total: 0 })
const createForm = reactive({
  name: '', courseName: '', startTime: null, duration: 120,
  totalScore: 100, proctorEnabled: true, composeType: 'RANDOM'
})

async function loadExams() {
  loading.value = true
  try {
    const data = await examApi.list({ page: page.current, size: 15 }) as any
    exams.value = data.records; page.total = data.total
  } finally { loading.value = false }
}

async function saveExam() {
  saving.value = true
  try {
    await examApi.create(createForm)
    ElMessage.success('考试创建成功'); createDialogVisible.value = false; await loadExams()
  } finally { saving.value = false }
}

async function deleteExam(id: number) {
  await ElMessageBox.confirm('确认删除该考试及所有相关数据？', '危险操作', { type: 'warning' })
  await examApi.delete(id)
  exams.value = exams.value.filter(e => e.id !== id)
  if (exams.value.length === 0 && page.current > 1) page.current--
  ElMessage.success('已删除'); await loadExams()
}

onMounted(loadExams)
</script>
