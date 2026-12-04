<script setup>
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AdminNav from '../../components/AdminNav.vue';
import { request } from '../../api.js';
import { staffAccount } from '../../admin.js';
const account=ref(null), users=ref([]), search=ref(''), loading=ref(false), error=ref('');
let sequence=0;
onShow(()=>{account.value=staffAccount();if(account.value)load();});
async function load() {
  const current=++sequence;loading.value=true;error.value='';
  try {const result=await request('/admin/users?search='+encodeURIComponent(search.value.trim()));if(current===sequence)users.value=result;}
  catch(e){if(current===sequence){error.value=e.message;users.value=[];}}
  finally{if(current===sequence)loading.value=false;}
}
</script>
<template>
  <view class="page">
    <AppHeader title="用户信息" subtitle="USER PROFILES" />
    <AdminNav active="users" :role="account?.role" />
    <view class="content users-content">
      <view class="user-search"><input v-model="search" class="input" maxlength="50" placeholder="搜索称呼或手机号" confirm-type="search" @confirm="load" /><button class="primary-button" :disabled="loading" @click="load">查询</button></view>
      <text class="users-note">{{ account?.role==='admin'?'全部用户资料':'本店咨询用户及已验证身份的历史客户资料' }} · 手机号脱敏展示</text>
      <view v-if="loading" class="loading">正在加载用户资料…</view>
      <button v-else-if="error" class="secondary-button full-button" @click="load">{{ error }} · 重试</button>
      <view v-else-if="!users.length" class="empty-state">暂无匹配的用户资料</view>
      <view v-else class="user-list"><view v-for="user in users" :key="user.id" class="card user-card"><text class="user-name">{{ user.name }}</text><text>手机号：{{ user.phone || '未绑定' }}</text><text>生日：{{ user.birthday || '未填写' }}</text><text>注册时间：{{ user.createdAt }}</text></view></view>
    </view>
  </view>
</template>
<style scoped>
.users-content{max-width:900px}.user-search{display:flex;gap:12px;margin:12px 0}.user-search input{flex:1;min-width:0}.user-search button{flex-shrink:0;padding:0 20px}.users-note{display:block;font-size:12px;line-height:1.8;color:var(--muted);margin:16px 0}.user-list{display:grid;gap:12px}.user-card{display:flex;flex-direction:column;gap:10px;padding:20px;overflow-wrap:anywhere}.user-card text{font-size:13px;color:var(--muted)}.user-card .user-name{font-size:18px;color:var(--ink)}
</style>
