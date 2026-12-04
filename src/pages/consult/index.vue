<script setup>
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { computed, ref, watch } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import ConsentNotice from "../../components/ConsentNotice.vue";
import LoadState from "../../components/LoadState.vue";
import { appState, refreshCatalog } from "../../store.js";
import { request, toast, recordConsent, PRIVACY_VERSION } from "../../api.js";
const activityId=ref(''), serviceId=ref(0), storeId=ref(0);
const activity=computed(()=>appState.activities.find(item=>item.id===activityId.value)||null);
const invalid=computed(()=>Boolean(activityId.value&&(!activity.value||activity.value.phase!=='available')||serviceId.value&&!appState.services.some(s=>s.id===serviceId.value)));
const availableStores=computed(()=>activity.value?.storeIds?.length?appState.stores.filter(s=>activity.value.storeIds.includes(s.id)):appState.stores);
const serviceOptions=computed(()=>[{id:0,name:'暂不确定，想先咨询'},...appState.services]);
const store=computed(()=>availableStores.value.find(s=>s.id===storeId.value)||{});
const name=ref(''), phone=ref(''), contactTime=ref('随时可以联系'), notes=ref('');
const rememberContact=ref(Boolean(uni.getStorageSync('rememberContact')));
const submitting=ref(false), submitted=ref(false), receipt=ref(null);
const accepted=ref(Boolean(uni.getStorageSync('privacyAgreed')&&uni.getStorageSync('privacyVersion')===PRIVACY_VERSION));
onShow(()=>{if(!uni.getStorageSync("privacyAgreed"))accepted.value=false;});
const contactTimes=['随时可以联系','工作日 10:00–12:00','工作日 14:00–18:00','工作日 18:00–21:00'];
const newKey=()=>Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)+'_'+Math.random().toString(36).slice(2);
let requestKey=newKey();
watch([name,phone,storeId,serviceId,notes,contactTime],()=>{requestKey=newKey();});
onLoad(async options=>{
 activityId.value=options.activity||'';serviceId.value=Number(options.serviceId)||0;
 await refreshCatalog(true);
 storeId.value=Number(options.storeId||appState.currentStoreId);
 if(!availableStores.value.some(s=>s.id===storeId.value))storeId.value=availableStores.value[0]?.id||0;
 if(activity.value) notes.value=`想了解「${activity.value.title}」的具体内容、参与条件及适用时间。`;
 const contact=rememberContact.value ? uni.getStorageSync('contact') : null;if(contact){name.value=contact.name;phone.value=contact.phone;}
});
async function submit(){
 if(submitting.value||submitted.value)return;
 if(!name.value.trim()||!/^1\d{10}$/.test(phone.value))return toast('请填写称呼和正确的手机号');
 if(invalid.value||!store.value.id)return toast('请重新选择有效项目、活动和门店');
 if(!accepted.value)return toast('请勾选同意用户协议与隐私政策');
 submitting.value=true;
 try{
  await recordConsent();
  const result=await request('/leads',{method:'POST',data:{name:name.value,phone:phone.value,storeId:storeId.value,serviceId:serviceId.value,activityId:activityId.value||undefined,contactTime:contactTime.value,notes:notes.value,requestKey,source:activity.value?'activity:'+activity.value.id:'direct'}});
  receipt.value=result;
  uni.setStorageSync('rememberContact',rememberContact.value);
  if(rememberContact.value)uni.setStorageSync('contact',{name:name.value,phone:phone.value});
  else uni.removeStorageSync('contact');
  submitted.value=true;
 }catch(e){if(e.status===409)requestKey=newKey();toast(e.message);}finally{submitting.value=false;}
}
function call(){if(store.value.phone)uni.makePhoneCall({phoneNumber:store.value.phone,fail:()=>toast('暂时无法拨号，请稍后再试')});else toast('门店电话待补充，可通过表单提交咨询');}
</script>
<template>
  <view class="page" ref="motionRoot" :class="motionClass">
    <AppHeader :title="activity ? '活动咨询' : '留资咨询'" subtitle="PERSONAL ADVICE" back />
    <LoadState v-if="appState.loadError || !appState.loaded || invalid || !availableStores.length" :missing="invalid || !availableStores.length" message="项目、活动或门店暂不可用" />
    <view v-else-if="!submitted" class="content consult-content">
      <view class="consult-intro"
        ><text class="section-kicker">LET US KNOW YOU</text
        ><text class="consult-title">先听听你的想法</text
        ><text
          >留下必要信息，门店会按营业安排与你联系。不做在线客服会话，不频繁打扰。</text
        ></view
      >
      <view v-if="activity" class="activity-consult-note"><text>{{ activity.title }}</text><text>{{ activity.kind === 'anniversary' ? '充值礼遇及海报中 10 月专享的适用时间，请由门店确认。本页仅提交咨询意向，不进行充值。' : '日期待公布 · 留下咨询意向，由门店确认具体安排，提交不代表报名成功。' }}</text></view>
      <view class="form-card card">
        <view class="field"
          ><text class="field-label"
            >如何称呼你<text class="field-required">*</text></text
          ><input v-model="name" class="input" placeholder="例如：林女士"
        /></view>
        <view class="field"
          ><text class="field-label"
            >联系手机号<text class="field-required">*</text></text
          ><input
            v-model="phone"
            type="number"
            maxlength="11"
            class="input"
            placeholder="请输入 11 位手机号"
        /></view>
        <view v-if="!activity" class="field"
          ><text class="field-label">意向项目</text
          ><picker
            :range="serviceOptions"
            :value="Math.max(0,serviceOptions.findIndex(s=>s.id===serviceId))"
            range-key="name"
            @change="serviceId = serviceOptions[$event.detail.value].id"
            ><view class="picker-input picker-value"
              >{{
                serviceOptions.find((item) => item.id === serviceId)?.name ||
                "暂不确定，想先咨询"
              }}<AppIcon name="ChevronDown" :size="17" /></view></picker
        ></view>
        <view class="field"
          ><text class="field-label">意向门店</text
          ><picker
            :range="availableStores"
            :value="Math.max(0,availableStores.findIndex(s=>s.id===storeId))"
            range-key="name"
            @change="storeId = availableStores[$event.detail.value].id"
            ><view class="picker-input picker-value"
              >{{ store.name || "请选择门店"
              }}<AppIcon name="ChevronDown" :size="17" /></view></picker
        ></view>
        <view class="field"
          ><text class="field-label">方便联系时段</text
          ><picker
            :range="contactTimes"
            @change="contactTime = contactTimes[$event.detail.value]"
            ><view class="picker-input picker-value"
              >{{ contactTime
              }}<AppIcon name="ChevronDown" :size="17" /></view></picker
        ></view>
        <view class="field"
          ><text class="field-label">想先了解什么？</text
          ><textarea
            v-model="notes"
            class="textarea"
            maxlength="300"
            placeholder="可简单描述需求或顾虑（选填）"
          />
        </view>
        <checkbox-group @change="rememberContact = $event.detail.value.includes('remember')"><label class="remember-contact"><checkbox value="remember" :checked="rememberContact" color="#292524" /><text>记住本机联系信息（选填）</text></label></checkbox-group>
        <ConsentNotice v-model="accepted" />
      </view>
      <button
        class="primary-button full-button submit-button"
        :disabled="submitting"
        @click="submit"
      >
        {{ submitting ? "正在提交" : "提交咨询"
        }}<AppIcon v-if="!submitting" name="ArrowRight" :size="17" />
      </button>
      <button v-if="store.phone" class="call-link" @click="call">
        <AppIcon name="Phone" :size="15" />希望直接沟通？致电 {{ store.phone }}
      </button>
    </view>
    <view v-else-if="submitted" class="content result-content">
      <view class="result-icon"><AppIcon name="Check" :size="32" /></view>
      <text class="result-title">我们已经收到了</text>
      <text class="result-description"
        >门店将按营业安排通过
        {{ phone.replace(/^(\d{3})\d{4}(\d{4})$/, "$1****$2") }}
        联系你，请留意来电。非营业时间提交的咨询将在门店营业后安排回复；如需尽快沟通，请直接致电。</text
      >
      <view class="receipt-info"><text>咨询编号：{{ receipt?.id }}</text><text>意向：{{ activity?.title || serviceOptions.find(s=>s.id===serviceId)?.name }}</text><text>方便联系：{{ contactTime }}</text><text>提交成功，不代表预约或活动报名已确认。</text></view>
      <view class="result-store card"
        ><text>{{ store.name }}</text
        ><text>{{ store.address }}</text
        ><text>{{ store.hours }}</text></view
      >
      <button v-if="store.phone" class="primary-button full-button" @click="call">
        <AppIcon name="Phone" :size="17" />一键致电门店
      </button>
      <button
        class="secondary-button full-button result-home"
        @click="uni.switchTab({ url: '/pages/services/index' })"
      >
        继续浏览项目
      </button>
    </view>
  </view>
</template>
<style scoped>
.remember-contact { display:flex; align-items:center; gap:8px; font-size:12px; color:var(--muted); margin:12px 0; }
.receipt-info{display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.8;margin:20px 0;color:var(--muted)}
.consult-content,
.result-content {
  max-width: 620px;
}
.consult-intro {
  display: flex;
  flex-direction: column;
  padding: 8px 0 22px;
}
.consult-title {
  font-family: "Songti SC", serif;
  font-size: 28px;
  color: var(--ink);
}
.consult-intro > text:last-child {
  font-size: 12px;
  line-height: 1.8;
  color: var(--muted);
  margin-top: 10px;
}
.picker-value {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.privacy-line {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 10px;
  color: var(--muted);
}
.submit-button {
  margin-top: 18px;
}
.call-link {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 18px;
  font-size: 11px;
  color: var(--brand);
}
.result-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 48px;
}
.result-icon {
  width: 66px;
  height: 66px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-bg-warm);
  color: var(--brand);
}
.result-title {
  font-family: "Songti SC", serif;
  font-size: 27px;
  margin-top: 20px;
}
.result-description {
  text-align: center;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.9;
  margin: 12px 20px 24px;
}
.result-store {
  width: 100%;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}
.result-store text:first-child {
  font-weight: 600;
}
.result-store text:not(:first-child) {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.6;
}
.result-home {
  margin-top: 10px;
}
.activity-consult-note { padding:18px; margin-bottom:18px; background:var(--color-bg-warm); display:flex; flex-direction:column; gap:8px; }
.activity-consult-note text:first-child { font-size:18px; font-family:'Songti SC',serif; }
.activity-consult-note text:last-child { font-size:12px; line-height:1.8; color:var(--muted); }

.consult-content,.result-content { padding:28px 24px 40px; }
.consult-title { font-family:var(--font-display); font-size:29px; letter-spacing:1px; }
.consult-intro { padding-bottom:28px; }
.consult-intro > text:last-child { font-size:13px; line-height:1.9; margin-top:14px; }
.form-card { padding:24px 20px 12px; }
.form-card .field { margin-bottom:24px; }
.privacy-line { font-size:11px; line-height:1.9; align-items:flex-start; padding-bottom:10px; }
.call-link { min-height:44px; font-size:12px; flex-wrap:wrap; }
.activity-consult-note { border-left:2px solid var(--brand); padding:20px; margin-bottom:24px; }
.activity-consult-note text:first-child { font-family:var(--font-display); font-size:22px; }
.result-content { padding-top:48px; }
.result-title { font-family:var(--font-display); font-size:30px; }

</style>
