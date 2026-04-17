<template>
  <div class="page-header">
    <div class="page-header__left">
      <h1 class="page-header__title">{{ title }}</h1>
      <el-breadcrumb v-if="breadcrumbs?.length" separator="/">
        <el-breadcrumb-item v-for="b in breadcrumbs" :key="b.label" :to="b.to">
          {{ b.label }}
        </el-breadcrumb-item>
      </el-breadcrumb>
    </div>
    <div class="page-header__actions">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  breadcrumbs?: { label: string; to?: string }[]
}>()
</script>

<style lang="scss" scoped>
.page-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 24px;

  &__left { display: flex; flex-direction: column; gap: 6px; }

  &__title {
    font-size: 20px;
    font-weight: 700;
    color: $text-primary;
    line-height: 1.3;
  }

  :deep(.el-breadcrumb__inner) {
    font-size: 13px;
    color: $text-muted;
  }
  :deep(.el-breadcrumb__item:last-child .el-breadcrumb__inner) {
    color: $text-secondary;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
}
</style>
