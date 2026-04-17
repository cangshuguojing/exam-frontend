<template>
  <div>
    <PageHeader title="用户管理">
      <el-button :icon="Upload" plain @click="importDialogVisible = true">批量导入</el-button>
      <el-button type="primary" :icon="Plus" @click="openCreate">新增用户</el-button>
    </PageHeader>

    <div class="filter-bar surface-card" style="margin-bottom:16px;padding:14px 20px;display:flex;gap:12px">
      <el-input v-model="filter.keyword" placeholder="姓名/用户名/学号" :prefix-icon="Search" clearable style="width:220px" />
      <el-select v-model="filter.role" placeholder="角色" clearable style="width:120px">
        <el-option label="学生" value="STUDENT" />
        <el-option label="教师" value="TEACHER" />
        <el-option label="管理员" value="ADMIN" />
      </el-select>
      <el-button type="primary" @click="loadUsers">查询</el-button>
    </div>

    <el-table :data="users" v-loading="loading" class="surface-card">
      <el-table-column prop="username" label="用户名" width="130" />
      <el-table-column prop="realName" label="姓名" width="100" />
      <el-table-column prop="studentNo" label="学号/工号" width="130" />
      <el-table-column label="角色" width="90">
        <template #default="{ row }">
          <AppBadge :type="row.role === 'STUDENT' ? 'active' : row.role === 'TEACHER' ? 'success' : 'warning'">
            {{ roleLabel(row.role) }}
          </AppBadge>
        </template>
      </el-table-column>
      <el-table-column prop="email" label="邮箱" min-width="160" show-overflow-tooltip />
      <el-table-column label="状态" width="80">
        <template #default="{ row }">
          <AppBadge :type="row.enabled ? 'success' : 'danger'">{{ row.enabled ? '正常' : '禁用' }}</AppBadge>
        </template>
      </el-table-column>
      <el-table-column label="人脸" width="70" align="center">
        <template #default="{ row }">
          <ScanFace :size="16" :color="row.faceRegistered ? '#16A34A' : '#C7CFDA'" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160" align="right">
        <template #default="{ row }">
          <el-button size="small" plain @click="openEdit(row)">编辑</el-button>
          <el-button size="small" plain @click="resetPassword(row)">重置密码</el-button>
          <el-button size="small" :type="row.enabled ? 'danger' : 'success'" plain @click="toggleEnabled(row)">
            {{ row.enabled ? '禁用' : '启用' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <div style="margin-top:14px;display:flex;justify-content:flex-end">
      <el-pagination v-model:current-page="page.current" :total="page.total" layout="total, prev, pager, next" @change="loadUsers" />
    </div>

    <!-- 新增/编辑 -->
    <el-dialog v-model="editDialogVisible" :title="editForm.id ? '编辑用户' : '新增用户'" width="480px">
      <el-form :model="editForm" label-width="80px">
        <el-form-item label="用户名"><el-input v-model="editForm.username" :disabled="!!editForm.id" /></el-form-item>
        <el-form-item label="真实姓名"><el-input v-model="editForm.realName" /></el-form-item>
        <el-form-item label="学号/工号"><el-input v-model="editForm.studentNo" /></el-form-item>
        <el-form-item label="邮箱"><el-input v-model="editForm.email" /></el-form-item>
        <el-form-item label="角色">
          <el-select v-model="editForm.role">
            <el-option label="学生" value="STUDENT" />
            <el-option label="教师" value="TEACHER" />
            <el-option label="管理员" value="ADMIN" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!editForm.id" label="初始密码"><el-input v-model="editForm.password" show-password /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>

    <!-- 批量导入 -->
    <el-dialog v-model="importDialogVisible" title="批量导入用户" width="440px">
      <p style="font-size:13px;color:#68717D;margin-bottom:16px">Excel 模板格式：用户名 / 姓名 / 学号 / 邮箱 / 角色</p>
      <el-upload drag :auto-upload="false" accept=".xlsx" :limit="1" :on-change="(f: any) => importFile = f.raw">
        <div style="padding:20px;color:#8A94A3"><Upload :size="28" /><p style="margin-top:8px">拖拽或点击上传 Excel</p></div>
      </el-upload>
      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="importing" @click="submitImport">导入</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Plus, Upload, ScanFace } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '@/components/ui/PageHeader.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { userApi } from '@/api/user'

const roleLabel = (r: string) => ({ STUDENT: '学生', TEACHER: '教师', ADMIN: '管理员' }[r] ?? r)

const loading = ref(false), saving = ref(false), importing = ref(false)
const editDialogVisible  = ref(false)
const importDialogVisible = ref(false)
const filter    = reactive({ keyword: '', role: '' })
const page      = reactive({ current: 1, total: 0 })
const users     = ref<any[]>([])
const importFile = ref<File | null>(null)
const emptyForm = { id: 0, username: '', realName: '', studentNo: '', email: '', role: 'STUDENT', password: '' }
const editForm  = ref({ ...emptyForm })

async function loadUsers() {
  loading.value = true
  try {
    const data = await userApi.list({ ...filter, page: page.current, size: 20 }) as any
    users.value = data.records; page.total = data.total
  } finally { loading.value = false }
}

function openCreate() { editForm.value = { ...emptyForm }; editDialogVisible.value = true }
function openEdit(row: any) { editForm.value = { ...row, password: '' }; editDialogVisible.value = true }

async function saveUser() {
  saving.value = true
  try {
    editForm.value.id ? await userApi.update(editForm.value.id, editForm.value)
                      : await userApi.create(editForm.value as any)
    ElMessage.success('保存成功'); editDialogVisible.value = false; loadUsers()
  } finally { saving.value = false }
}

async function resetPassword(row: any) {
  await ElMessageBox.confirm(`重置 ${row.realName} 的密码为初始密码？`, '确认')
  await userApi.resetPassword(row.id)
  ElMessage.success('已重置')
}

async function toggleEnabled(row: any) {
  await userApi.toggleEnabled(row.id)
  row.enabled = !row.enabled
}

async function submitImport() {
  if (!importFile.value) return
  importing.value = true
  try {
    const r = await userApi.importFile(importFile.value) as any
    ElMessage.success(`导入完成：成功 ${r.successCount} 条`)
    importDialogVisible.value = false; loadUsers()
  } finally { importing.value = false }
}

onMounted(loadUsers)
</script>
