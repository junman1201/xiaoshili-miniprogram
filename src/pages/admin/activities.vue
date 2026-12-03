<script setup>
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AdminNav from '../../components/AdminNav.vue';
import ImageUpload from '../../components/ImageUpload.vue';
import AnniversaryCoverflow from '../../components/AnniversaryCoverflow.vue';
import { request, toast } from '../../api.js';
import { SWITCH_COLOR } from '../../config.js';
import { staffAccount } from '../../admin.js';
import { appState, loadBootstrap } from '../../store.js';
const account=ref(null), rows=ref([]), editing=ref(null), busy=ref(false), error=ref(''), previewing=ref(false);
const settings=computed(()=>rows.value.find(i=>i.kind==='settings')||{});
const tones=['champagne','sage','umber','ink'];
const toneLabels=['香槟米','鼠尾草绿','暖棕','墨绿'];
onLoad(async()=>{account.value=staffAccount();if(account.value?.role!=='admin') return;await load();});
async function load(){error.value='';try{rows.value=await request('/admin/content');await loadBootstrap(true);}catch(e){error.value=e.message;}}
function edit(item){editing.value={...JSON.parse(JSON.stringify(item)),benefitsInput:(item.memberBenefits||[]).join('\n')};previewing.value=false;}
function create(kind){edit({kind,title:'',subtitle:'',description:'',rules:'',poster:'/static/images/store-flowers.jpg',startsAt:'',endsAt:'',storeIds:[],sortOrder:99,active:0,amount:10000,bonus:0,experiences:1,facialValue:0,extraCare:'',tone:'champagne',gifts:[]});}
function setDate(key,value){const time=editing.value[key]?.slice(11,16)||(key==='startsAt'?'10:00':'21:00');editing.value[key]=value+'T'+time+':00+08:00';}
function setTime(key,value){const date=editing.value[key]?.slice(0,10);if(!date)return toast('请先选择日期');editing.value[key]=date+'T'+value+':00+08:00';}
function selectStore(id){const list=editing.value.storeIds;editing.value.storeIds=list.includes(id)?list.filter(i=>i!==id):[...list,id];}
async function save(){if(busy.value)return;busy.value=true;try{const data={...editing.value};if(data.kind==='settings')data.memberBenefits=data.benefitsInput.split('\n').map(s=>s.trim()).filter(Boolean);await request('/admin/content'+(data.id?'/'+data.id:''),{method:data.id?'PATCH':'POST',data});editing.value=null;await load();toast('内容已保存','success');}catch(e){toast(e.message);}finally{busy.value=false;}}
async function toggle(item){try{await request('/admin/content/'+item.id,{method:'PATCH',data:{revision:item.revision,active:item.active?0:1}});await load();}catch(e){toast(e.message);}}
</script>
<template>
 <view class="page"><AppHeader title="活动与内容" subtitle="CONTENT STUDIO" /><AdminNav active="activities" :role="account?.role" />
 <view v-if="account?.role==='admin'" class="content cms-content">
  <view class="notice">维护活动标题、海报、权益、时间及适用门店。新增默认草稿；保存并发布后生效。原有店庆按充值金额升序展示。</view>
  <view class="cms-actions"><button class="primary-button" @click="create('anniversary')">新增店庆档位</button><button class="secondary-button" @click="create('event')">新增日常活动</button></view>
  <button v-if="error" class="secondary-button" @click="load">{{ error }} · 点击重试</button>
  <view v-for="item in rows" :key="item.id" class="card cms-row"><view><text class="cms-title">{{ item.title }}</text><text class="cms-note">{{ item.kind==='settings'?'活动页标题与统一权益':item.active?'已发布 · '+(item.phase==='ended'?'已结束':item.phase==='upcoming'?'未开始':'可咨询'):'草稿 / 已下架' }}</text></view><button @click="edit(item)">编辑</button><button v-if="item.kind!=='settings'" @click="toggle(item)">{{ item.active?'下架':'发布' }}</button></view>
 </view>
 <view v-if="editing" class="cms-mask"><view class="cms-editor"><view class="cms-heading"><text>编辑{{ editing.kind==='settings'?'页面设置':'活动' }}</text><button :disabled="busy" @click="editing=null">关闭</button></view>
 <scroll-view scroll-y class="cms-scroll">
 <view class="field"><text class="field-label">标题</text><input class="input" v-model="editing.title" maxlength="150" /></view>
 <view class="field"><text class="field-label">副标题</text><input class="input" v-model="editing.subtitle" /></view>
 <template v-if="editing.kind==='settings'">
  <view class="field"><text class="field-label">周年数字</text><input class="input" v-model="editing.yearLabel" maxlength="4" /></view>
  <view class="field"><text class="field-label">会员权益（每行一条）</text><textarea class="textarea" v-model="editing.benefitsInput" maxlength="2000" /></view>
  <view class="field"><text class="field-label">额外赠送标题</text><input class="input" v-model="editing.extraTitle" /></view>
  <view class="field"><text class="field-label">活动说明</text><textarea class="textarea" v-model="editing.dateNote" maxlength="5000" /></view>
 </template>
 <template v-else>
  <view class="field"><text class="field-label">活动海报</text><ImageUpload v-model="editing.poster" /></view>
  <template v-if="editing.kind==='anniversary'">
   <view class="cms-grid"><view v-for="(label,key) in {amount:'充值金额',bonus:'赠送金额',experiences:'体验次数',facialValue:'面部护理标价'}" :key="key" class="field"><text class="field-label">{{ label }}</text><input class="input" type="digit" v-model="editing[key]" /></view></view>
   <view class="field"><text class="field-label">封面底色</text><picker :range="toneLabels" @change="editing.tone=tones[$event.detail.value]"><view class="picker-input">{{ toneLabels[tones.indexOf(editing.tone)] }}</view></picker></view>
   <view class="field"><text class="field-label">额外护理说明</text><textarea class="textarea" v-model="editing.extraCare" maxlength="5000" /></view>
   <view class="field"><text class="field-label">赠送礼品</text><view v-for="(gift,index) in editing.gifts" :key="index" class="cms-grid"><input class="input" v-model="gift.name" placeholder="礼品名称" /><input class="input" type="digit" v-model="gift.value" placeholder="标价" /><button @click="editing.gifts.splice(index,1)">移除此礼品</button></view><button class="secondary-button" @click="editing.gifts.push({name:'',value:0})">添加礼品</button></view>
  </template>
  <view v-else class="field"><text class="field-label">活动介绍</text><textarea class="textarea" v-model="editing.description" maxlength="5000" /></view>
  <view class="field"><text class="field-label">参与条件与规则</text><textarea class="textarea" v-model="editing.rules" maxlength="5000" /></view>
  <view v-for="(label,key) in {startsAt:'开始时间',endsAt:'结束时间'}" :key="key" class="field"><text class="field-label">{{ label }}（北京时间，选填）</text><view class="cms-grid"><picker mode="date" :value="editing[key]?.slice(0,10)" @change="setDate(key,$event.detail.value)"><view class="picker-input">{{ editing[key]?.slice(0,10)||'选择日期' }}</view></picker><picker mode="time" :value="editing[key]?.slice(11,16)" @change="setTime(key,$event.detail.value)"><view class="picker-input">{{ editing[key]?.slice(11,16)||'选择时间' }}</view></picker></view><button v-if="editing[key]" @click="editing[key]=''">清除{{ label }}</button></view>
  <view class="field"><text class="field-label">适用门店（不勾选表示全部门店）</text><button v-for="store in appState.stores" :key="store.id" class="cms-store" @click="selectStore(store.id)">{{ editing.storeIds.includes(store.id)?'✓':'○' }} {{ store.name }}</button></view>
  <view class="field"><text class="field-label">日常活动排序</text><input class="input" type="number" v-model="editing.sortOrder" /></view>
  <view class="cms-heading"><text>发布到小程序</text><switch :checked="Boolean(editing.active)" :color="SWITCH_COLOR" @change="editing.active=$event.detail.value?1:0" /></view>
  <button class="secondary-button" @click="previewing=!previewing">{{ previewing?'收起预览':'预览未保存的效果' }}</button>
  <view v-if="previewing"><AnniversaryCoverflow v-if="editing.kind==='anniversary'" :offers="[editing]" :settings="settings" @consult="toast('这是预览，保存并发布后顾客可咨询')" /><view v-else><image :src="editing.poster" mode="widthFix" style="width:100%" /><text class="cms-title">{{ editing.title }}</text><text class="cms-note">{{ editing.description }}</text><text class="cms-note">{{ editing.rules }}</text></view></view>
 </template>
 </scroll-view><button class="primary-button" :disabled="busy" @click="save">{{ busy?'正在保存':'保存内容' }}</button></view></view>
 </view>
</template>
<style scoped>
.cms-content{max-width:900px}.cms-actions{display:flex;gap:12px;margin:20px 0}.cms-actions button{padding:0 16px}.cms-row{display:flex;gap:16px;align-items:center;margin:12px 0;padding:20px}.cms-row>view{flex:1;min-width:0}.cms-title{display:block;font-size:19px;font-family:var(--font-display);line-height:1.6}.cms-note{display:block;font-size:12px;color:var(--muted);line-height:1.9;white-space:pre-line;margin-top:8px}.cms-row button{min-height:44px;font-size:13px;color:var(--brand)}.cms-mask{position:fixed;inset:0;z-index:90;background:var(--color-mask);display:flex;justify-content:center;align-items:flex-end}.cms-editor{width:100%;max-width:720px;height:92vh;background:var(--paper);padding:20px 24px calc(20px + env(safe-area-inset-bottom));display:flex;flex-direction:column}.cms-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;min-height:44px}.cms-scroll{min-height:0;flex:1}.cms-editor>.primary-button{margin-top:16px;min-height:48px}.cms-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.cms-store{font-size:13px;text-align:left;min-height:44px;color:var(--brand)}
</style>
