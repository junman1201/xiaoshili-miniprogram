<script setup>
import AppIcon from "./AppIcon.vue";
defineProps({
  icon: { type: String, default: "FileText" },
  title: String,
  description: String,
});
</script>
<template>
  <view class="empty-state">
    <view class="empty-icon"><AppIcon :name="icon" :size="25" /></view>
    <text class="empty-title">{{ title }}</text>
    <text class="empty-description">{{ description }}</text>
    <slot></slot>
  </view>
</template>
<style scoped>
.empty-state {
  padding: 56px 24px;
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 10px;
  color: var(--muted);
  text-align: center;
}
.empty-icon {
  width: 52px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--brand);
  margin-bottom: 6px;
}
.empty-title {
  color: var(--ink);
  font-size: 16px;
  font-weight: 600;
}
.empty-description {
  font-size: 13px;
  line-height: 1.7;
  max-width: 260px;
}
</style>
