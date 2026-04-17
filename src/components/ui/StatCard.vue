<template>
  <div class="stat-card">
    <div class="stat-card__header">
      <span class="stat-card__label">{{ label }}</span>
      <component :is="icon" v-if="icon" class="stat-card__icon" :size="18" />
    </div>
    <div class="stat-card__value">{{ value }}</div>
    <div v-if="trend !== undefined" class="stat-card__trend" :class="trend >= 0 ? 'up' : 'down'">
      {{ trend >= 0 ? '↑' : '↓' }} {{ Math.abs(trend) }}%
      <span class="stat-card__trend-label">较上次</span>
    </div>
    <div v-if="sub" class="stat-card__sub">{{ sub }}</div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  label: string
  value: string | number
  trend?: number
  sub?: string
  icon?: Component
}>()
</script>

<style lang="scss" scoped>
.stat-card {
  background: $surface;
  border: 1px solid $border;
  border-radius: $radius-lg;
  padding: 20px;
  box-shadow: $shadow-sm;
  transition: $transition-base;

  &:hover { box-shadow: $shadow-md; }

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: $text-secondary;
  }

  &__icon { color: $text-muted; }

  &__value {
    font-size: 28px;
    font-weight: 700;
    color: $text-primary;
    line-height: 1;
    margin-bottom: 8px;
  }

  &__trend {
    font-size: 13px;
    font-weight: 500;

    &.up  { color: $success; }
    &.down { color: $danger; }
  }

  &__trend-label {
    font-weight: 400;
    color: $text-muted;
    margin-left: 2px;
  }

  &__sub {
    font-size: 13px;
    color: $text-muted;
    margin-top: 4px;
  }
}
</style>
