<template>
  <span class="app-badge" :class="`app-badge--${type}`">
    <slot />
  </span>
</template>

<script setup lang="ts">
defineProps<{
  type: 'active' | 'ended' | 'pending' | 'danger' | 'success' | 'info'
}>()
</script>

<style lang="scss" scoped>
.app-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: $radius-full;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;

  &--active  { background: $primary-50;  color: $primary-600; }
  &--ended   { background: $bg;           color: $text-secondary; }
  &--pending { background: $warning-bg;  color: $warning; }
  &--danger  { background: $danger-bg;   color: $danger; }
  &--success { background: $success-bg;  color: $success; }
  &--info    { background: $info-bg;     color: $info; }
}
</style>
