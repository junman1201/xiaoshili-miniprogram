<script setup>
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AdminNav from '../../components/AdminNav.vue';
import AppIcon from '../../components/AppIcon.vue';
import { request } from '../../api.js';
import { staffAccount, staffName } from '../../admin.js';
const account = ref(null), data = ref(null), error = ref(''), loading = ref(false);
onShow(() => { account.value = staffAccount(); if (account.value) load(); });
async function load() {
  loading.value = true; error.value = '';
  try { data.value = await request('/admin/dashboard'); }
  catch (e) { error.value = e.message; }
  finally { loading.value = false; }
}
function go(url) { uni.navigateTo({url}); }
function logout() {
  uni.removeStorageSync('staffToken'); uni.removeStorageSync('staffAccount');
  uni.redirectTo({url:'/pages/admin/login'});
}
const entries = [
  { title:'用户信息', note:'查看用户称呼、联系电话与个人资料', icon:'UsersRound', page:'users' },
  { title:'咨询线索', note:'查看需求，记录联系与跟进情况', icon:'MessageCircle', page:'leads' },
  { title:'护理项目', note:'维护项目图片、说明与价格', icon:'FileText', page:'projects', admin:true },
  { title:'产品介绍', note:'编辑产品图文和栏目内容', icon:'Sparkles', page:'products', admin:true },
  { title:'活动内容', note:'发布活动介绍与参与说明', icon:'Gift', page:'activities', admin:true },
  { title:'门店与账号', note:'维护门店信息与工作账号', icon:'Store', page:'stores' },
];
</script>
<template>
  <view class="page">
    <AppHeader title="运营概览" :subtitle="staffName(account || {})"><button class="icon-button" @click="logout"><AppIcon name="X" :size="18" /></button></AppHeader>
    <AdminNav active="dashboard" :role="account?.role" />
    <view class="content dashboard-content">
      <text class="dashboard-title">{{ account?.name }}，欢迎回来</text>
      <text class="dashboard-note">维护展示内容，及时回复门店咨询。</text>
      <button v-if="error" class="secondary-button full-button" @click="load">{{ error }} · 重试</button>
      <view v-else-if="loading && !data" class="loading">正在加载咨询概况…</view>
      <view v-if="data" class="metrics-grid">
        <view class="card"><text>{{ data.leads.total }}</text><text>全部咨询</text></view>
        <view class="card"><text>{{ data.leads.pending }}</text><text>待跟进</text></view>
        <view class="card"><text>{{ data.leads.contacted }}</text><text>已联系</text></view>
        <view class="card"><text>{{ data.leads.arrived }}</text><text>已到店</text></view>
      </view>
      <view class="admin-actions"><template v-for="entry in entries" :key="entry.page"><button v-if="!entry.admin || account?.role === 'admin'" class="card action-row" @click="go('/pages/admin/' + entry.page)"><AppIcon :name="entry.icon" :size="22" /><view><text>{{ entry.title }}</text><text>{{ entry.note }}</text></view><AppIcon name="ChevronRight" :size="18" /></button></template></view>
    </view>
  </view>
</template>
<style scoped>
.dashboard-content { max-width:900px; }
.dashboard-title { display:block; font:24px/1.6 var(--font-display); margin-top:12px; }
.dashboard-note { display:block; font-size:13px; color:var(--muted); margin:8px 0 24px; }
.metrics-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin-bottom:24px; }
.metrics-grid .card { padding:20px; display:flex; flex-direction:column; gap:8px; }
.metrics-grid text:first-child { font-size:28px; color:var(--ink); }
.metrics-grid text:last-child { font-size:12px; color:var(--muted); }
.admin-actions { display:grid; gap:12px; }
.action-row { display:flex; gap:16px; padding:20px; text-align:left; width:100%; align-items:center; }
.action-row view { display:flex; flex-direction:column; gap:6px; flex:1; min-width:0; }
.action-row text:first-child { font-size:16px; color:var(--ink); }
.action-row text:last-child { font-size:12px; color:var(--muted); line-height:1.8; }
@media(min-width:760px) { .metrics-grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
</style>
