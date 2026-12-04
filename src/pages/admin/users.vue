<script setup>
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AdminNav from '../../components/AdminNav.vue';
import { request, toast } from '../../api.js';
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
function when(value){const text=String(value||'');return text?text.slice(0,16).replace('T',' '):'—';}
function call(phone){if(!phone)return;uni.makePhoneCall({phoneNumber:String(phone).replace(/\D/g,''),fail:()=>toast('无法拨号，请手动复制号码')});}
function copy(phone){if(!phone)return;uni.setClipboardData({data:String(phone),success:()=>toast('手机号已复制','success')});}
</script>
<template>
  <view class="page">
    <AppHeader title="用户信息" subtitle="USER PROFILES" />
    <AdminNav active="users" :role="account?.role" />
    <view class="content users-content">
      <view class="user-search"><input v-model="search" class="input" maxlength="50" placeholder="搜索称呼或手机号" confirm-type="search" @confirm="load" /><button class="primary-button" :disabled="loading" @click="load">查询</button></view>
      <text class="users-note">{{ account?.role==='admin'?'全部用户资料':'本店咨询用户资料' }} · 手机号来自微信授权，可直接拨打联系</text>
      <view v-if="loading" class="loading">正在加载用户资料…</view>
      <button v-else-if="error" class="secondary-button full-button" @click="load">{{ error }} · 重试</button>
      <view v-else-if="!users.length" class="empty-state">暂无匹配的用户资料</view>
      <view v-else class="user-list">
        <view v-for="user in users" :key="user.id" class="card user-card">
          <view class="user-head">
            <text class="user-name">{{ user.name || '未填写称呼' }}</text>
            <view class="user-phone-row">
              <text class="user-phone">{{ user.phone || '未授权手机号' }}</text>
              <button v-if="user.phone" class="mini-button" @click="call(user.phone)">拨打</button>
              <button v-if="user.phone" class="mini-button" @click="copy(user.phone)">复制</button>
            </view>
          </view>
          <view class="user-meta"><text>生日：{{ user.birthday || '未填写' }}</text><text>注册：{{ when(user.createdAt) }}</text></view>
          <view class="user-consults">
            <text class="consult-heading">咨询记录<text v-if="user.consults.length">（{{ user.consults.length }}）</text></text>
            <view v-for="(item,index) in user.consults" :key="index" class="consult-row">
              <text class="consult-service">{{ item.service || '暂不确定项目' }}</text>
              <text class="consult-meta">{{ item.store }} · {{ when(item.createdAt) }}</text>
            </view>
            <text v-if="!user.consults.length" class="consult-empty">暂无咨询记录</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
<style scoped>
.users-content{max-width:900px}.user-search{display:flex;gap:12px;margin:12px 0}.user-search input{flex:1;min-width:0}.user-search button{flex-shrink:0;padding:0 20px}.users-note{display:block;font-size:12px;line-height:1.8;color:var(--muted);margin:16px 0}.user-list{display:grid;gap:12px}
.user-card{display:flex;flex-direction:column;gap:14px;padding:20px;overflow-wrap:anywhere}
.user-head{display:flex;flex-direction:column;gap:8px}
.user-name{font-size:18px;color:var(--ink)}
.user-phone-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.user-phone{font-size:15px;letter-spacing:.5px;color:var(--ink)}
.mini-button{min-height:36px;padding:0 14px;font-size:12px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--ink);line-height:34px}
.user-meta{display:flex;gap:20px;flex-wrap:wrap}
.user-meta text{font-size:12px;color:var(--muted)}
.user-consults{border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:8px}
.consult-heading{font-size:12px;color:var(--color-accent-strong)}
.consult-row{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
.consult-service{font-size:13px;color:var(--ink)}
.consult-meta,.consult-empty{font-size:12px;color:var(--muted)}
</style>
