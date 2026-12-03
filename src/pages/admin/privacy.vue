<script setup>
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AdminNav from '../../components/AdminNav.vue';
import { request, toast } from '../../api.js';
import { staffAccount } from '../../admin.js';
const account=ref(null), rows=ref([]), error=ref('');
const kinds={access:'查询资料',correction:'更正资料',deletion:'删除资料 / 注销'};
onLoad(()=>{account.value=staffAccount();if(account.value?.role==='admin')load();});
async function load(){try{rows.value=await request('/admin/data-requests');error.value='';}catch(e){error.value=e.message;}}
async function save(item,status){try{await request('/admin/data-requests/'+item.id,{method:'PATCH',data:{status,resolution:item.resolution}});await load();toast('处理状态已更新');}catch(e){toast(e.message);}}
</script>
<template><view class="page"><AppHeader title="隐私申请" /><AdminNav active="privacy" :role="account?.role" /><view v-if="account?.role==='admin'" class="content"><view class="notice">先核验申请人身份，再按实际处理结果更新状态。标记完成只记录反馈，不会自动删除业务记录；涉及法定留存的数据需说明依据和期限。</view><button v-if="error" @click="load">{{ error }} · 重试</button><view v-for="item in rows" :key="item.id" class="card request-card"><text>申请 #{{ item.id }} · 用户 #{{ item.user_id }} · {{ kinds[item.kind] }}</text><text>{{ item.created_at }} · {{ item.status }}</text><text>{{ item.notes }}</text><textarea class="textarea" maxlength="1000" v-model="item.resolution" placeholder="填写身份核验和实际处理结果" /><view><button @click="save(item,'processing')">处理中</button><button @click="save(item,'completed')">已完成</button><button @click="save(item,'rejected')">无法处理并说明原因</button></view></view><text v-if="!rows.length&&!error">暂无隐私申请</text></view></view></template>
<style scoped>.request-card{padding:20px;margin:20px 0;display:flex;flex-direction:column;gap:14px;font-size:13px;line-height:1.9}.request-card>view{display:flex;flex-wrap:wrap;gap:16px}.request-card button{font-size:12px;min-height:44px;color:var(--brand)}</style>
