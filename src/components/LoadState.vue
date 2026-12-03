<script setup>
import { appState, refreshCatalog } from '../store.js';
defineProps({ missing: {type:Boolean,default:false}, message:{type:String,default:'内容已下架或不存在'} });
</script>
<template>
 <view class="load-state" role="status" aria-live="polite">
  <text class="state-title">{{ appState.loadError ? '暂时无法加载' : !appState.loaded ? '正在加载' : message }}</text>
  <text class="state-copy">{{ appState.loadError ? '请检查网络连接，重试后继续浏览。' : !appState.loaded ? '请稍候…' : '可以返回首页浏览其他内容。' }}</text>
  <button v-if="appState.loadError" class="primary-button" @click="refreshCatalog(true)">重新加载</button>
  <button v-else-if="missing && appState.loaded" class="secondary-button" @click="uni.switchTab({url:'/pages/index/index'})">返回首页</button>
 </view>
</template>
<style scoped>.load-state{padding:60px 24px;display:flex;align-items:center;flex-direction:column;gap:18px;text-align:center}.state-title{font-family:var(--font-display);font-size:24px}.state-copy{font-size:13px;color:var(--muted);line-height:1.8}.load-state button{padding:0 24px;min-height:46px}</style>
