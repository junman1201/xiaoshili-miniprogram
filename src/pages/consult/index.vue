<script setup>
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { computed, ref, watch } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import LoadState from "../../components/LoadState.vue";
import { appState, refreshCatalog } from "../../store.js";
import { request, toast, recordConsent, PRIVACY_VERSION } from "../../api.js";

const activityId = ref(""), serviceId = ref(0), storeId = ref(0);
const activity = computed(() => appState.activities.find((item) => item.id === activityId.value) || null);
const invalid = computed(() => Boolean((activityId.value && (!activity.value || activity.value.phase !== "available")) || (serviceId.value && !appState.services.some((s) => s.id === serviceId.value))));
const availableStores = computed(() => activity.value?.storeIds?.length ? appState.stores.filter((s) => activity.value.storeIds.includes(s.id)) : appState.stores);
const serviceOptions = computed(() => [{ id: 0, name: "暂不确定，想先咨询" }, ...appState.services]);
const store = computed(() => availableStores.value.find((s) => s.id === storeId.value) || {});

const name = ref(""), birthday = ref("");
const phoneMasked = ref(""), phoneVerified = ref(false);
const consentLoading = ref(false), phoneLoading = ref(false);
const submitting = ref(false), submitted = ref(false), receipt = ref(null), submitError = ref("");
const today = new Date().toLocaleDateString("en-CA");

// 进入页面先做隐私授权：未同意当前版本时弹窗，同意后才出现手机号授权按钮
const consentOpen = ref(false);
function checkConsent() {
  const agreed = uni.getStorageSync("privacyAgreed") && uni.getStorageSync("privacyVersion") === PRIVACY_VERSION;
  consentOpen.value = !agreed;
}
function openLegal() { uni.navigateTo({ url: "/pages/legal/index" }); }
async function agreeConsent() {
  if (consentLoading.value) return;
  consentLoading.value = true;
  try {
    await recordConsent();
    consentOpen.value = false;
    await loadProfile();
  } catch (error) {
    toast(error.message);
  } finally {
    consentLoading.value = false;
  }
}
function declineConsent() {
  uni.navigateBack({ fail: () => uni.switchTab({ url: "/pages/index/index" }) });
}
async function loadProfile() {
  const cached = uni.getStorageSync("user") || {};
  if (cached.name && cached.name !== "访客") name.value = cached.name;
  if (cached.phoneVerified && cached.phone) { phoneMasked.value = cached.phone; phoneVerified.value = true; }
  if (cached.birthday) birthday.value = cached.birthday;
  if (!uni.getStorageSync("userToken")) return;
  try {
    const me = await request("/auth/me");
    if (me?.type !== "user") return;
    if (me.user.name && me.user.name !== "访客") name.value = me.user.name;
    if (me.user.birthday) birthday.value = me.user.birthday;
    if (me.user.phoneVerified) { phoneMasked.value = me.user.phone; phoneVerified.value = true; }
    uni.setStorageSync("user", me.user);
  } catch { /* 网络异常时保留本地资料，不阻断填写 */ }
}

function newKey() { return Date.now().toString(36) + "_" + Math.random().toString(36).slice(2) + "_" + Math.random().toString(36).slice(2); }
let requestKey = newKey();
watch([name, birthday, storeId, serviceId], () => { requestKey = newKey(); });

onLoad(async (options) => {
  activityId.value = options.activity || "";
  serviceId.value = Number(options.serviceId) || 0;
  checkConsent();
  await refreshCatalog(true);
  storeId.value = Number(options.storeId || appState.currentStoreId);
  if (!availableStores.value.some((s) => s.id === storeId.value)) storeId.value = availableStores.value[0]?.id || 0;
  const cached = uni.getStorageSync("user") || {};
  if (cached.name && cached.name !== "访客") name.value = cached.name;
  if (!consentOpen.value) await loadProfile();
});

async function requestPhone(event) {
  if (!uni.getStorageSync("privacyAgreed")) { consentOpen.value = true; return; }
  const code = event?.detail?.code;
  if (!code) return toast("已取消手机号授权，可再次点击授权");
  if (phoneLoading.value) return;
  phoneLoading.value = true;
  try {
    const result = await request("/consult/phone", { method: "POST", data: { code, name: name.value.trim() || undefined } });
    phoneVerified.value = true;
    phoneMasked.value = result.phone;
    uni.setStorageSync("user", result.user);
    if (!name.value.trim() && result.user?.name && result.user.name !== "访客") name.value = result.user.name;
    toast("手机号已授权", "success");
  } catch (error) {
    if (error.code === "WECHAT_NOT_CONFIGURED") toast("当前环境未配置微信 AppID，手机号授权需在正式小程序内使用");
    else toast(error.message);
  } finally {
    phoneLoading.value = false;
  }
}

async function submit() {
  if (submitting.value || submitted.value) return;
  if (!name.value.trim()) return toast("请填写微信昵称或姓名");
  if (!phoneVerified.value) return toast("请先点击按钮授权微信手机号");
  if (invalid.value || !store.value.id) return toast("请重新选择有效项目、活动和门店");
  submitting.value = true;
  submitError.value = "";
  try {
    const result = await request("/consult/leads", {
      method: "POST",
      data: {
        name: name.value.trim(),
        birthday: birthday.value || undefined,
        storeId: storeId.value,
        serviceId: serviceId.value,
        activityId: activityId.value || undefined,
        requestKey,
      },
    });
    receipt.value = result;
    if (result.user) uni.setStorageSync("user", result.user);
    submitted.value = true;
  } catch (error) {
    if (error.status === 409) requestKey = newKey();
    submitError.value = error.message;
    toast(error.message);
  } finally {
    submitting.value = false;
  }
}

function call() { if (store.value.phone) uni.makePhoneCall({ phoneNumber: store.value.phone, fail: () => toast("暂时无法拨号，请稍后再试") }); else toast("门店电话待补充，可通过表单提交咨询"); }
</script>
<template>
  <view class="page" ref="motionRoot" :class="motionClass">
    <AppHeader :title="activity ? '活动咨询' : '留资咨询'" subtitle="PERSONAL ADVICE" back />
    <LoadState v-if="appState.loadError || !appState.loaded || invalid || !availableStores.length" :missing="invalid || !availableStores.length" message="项目、活动或门店暂不可用" />
    <view v-else-if="!submitted" class="content consult-content">
      <view class="consult-intro"
        ><text class="section-kicker">LET US KNOW YOU</text
        ><text class="consult-title">先听听你的想法</text
        ><text>留下称呼、手机号和生日，门店会按营业安排与你联系。手机号通过微信授权获取，无需手动填写。</text
        ></view
      >
      <view v-if="activity" class="activity-consult-note"><text>{{ activity.title }}</text><text>{{ activity.kind === 'anniversary' ? '充值礼遇及海报中 10 月专享的适用时间，请由门店确认。本页仅提交咨询意向，不进行充值。' : '日期待公布 · 留下咨询意向，由门店确认具体安排，提交不代表报名成功。' }}</text></view>
      <view class="form-card card">
        <view class="field"
          ><text class="field-label">微信昵称或姓名<text class="field-required">*</text></text
          ><input v-model="name" class="input" maxlength="50" placeholder="例如：林女士"
        /></view>
        <view class="field"
          ><text class="field-label">手机号<text class="field-required">*</text></text
          ><view v-if="phoneVerified" class="phone-verified"><text>{{ phoneMasked || '已授权' }}</text><text class="phone-badge">微信授权</text></view>
          <!-- #ifdef MP-WEIXIN -->
          <button v-else class="secondary-button full-button phone-auth" :disabled="phoneLoading || consentOpen" open-type="getPhoneNumber" @getphonenumber="requestPhone">
            <AppIcon name="Phone" :size="16" />{{ phoneLoading ? "正在获取" : "使用微信手机号授权" }}
          </button>
          <!-- #endif -->
          <!-- #ifndef MP-WEIXIN -->
          <view v-else class="phone-verified phone-empty"><text>手机号需在微信小程序内授权获取</text></view>
          <!-- #endif -->
          <text class="field-help">仅用于门店联系你，不会公开展示。</text>
        </view>
        <view class="field"
          ><text class="field-label">生日</text
          ><picker mode="date" :end="today" start="1900-01-01" :value="birthday || '1995-01-01'" @change="birthday = $event.detail.value"
            ><view class="picker-input picker-value"
              >{{ birthday || "选择生日（选填，用于生日月关怀）"
              }}<AppIcon name="CalendarDays" :size="17" /></view></picker
          ><text class="field-help">保存后如需修改，请联系门店核验。</text></view
        >
        <view v-if="!activity" class="field"
          ><text class="field-label">咨询项目</text
          ><picker :range="serviceOptions" :value="Math.max(0, serviceOptions.findIndex((s) => s.id === serviceId))" range-key="name" @change="serviceId = serviceOptions[$event.detail.value].id"
            ><view class="picker-input picker-value">{{ serviceOptions.find((item) => item.id === serviceId)?.name || "暂不确定，想先咨询" }}<AppIcon name="ChevronDown" :size="17" /></view></picker
        ></view>
        <view class="field"
          ><text class="field-label">咨询门店</text
          ><picker :range="availableStores" :value="Math.max(0, availableStores.findIndex((s) => s.id === storeId))" range-key="name" @change="storeId = availableStores[$event.detail.value].id"
            ><view class="picker-input picker-value">{{ store.name || "请选择门店" }}<AppIcon name="ChevronDown" :size="17" /></view></picker
        ></view>
      </view>
      <button class="primary-button full-button submit-button" :disabled="submitting || !phoneVerified" @click="submit">
        {{ submitting ? "正在提交" : "提交咨询" }}<AppIcon v-if="!submitting" name="ArrowRight" :size="17" />
      </button>
      <text v-if="submitError" class="submit-error">{{ submitError }}</text>
      <button v-if="store.phone" class="call-link" @click="call">
        <AppIcon name="Phone" :size="15" />希望直接沟通？致电 {{ store.phone }}
      </button>
    </view>
    <view v-else-if="submitted" class="content result-content">
      <view class="result-icon"><AppIcon name="Check" :size="32" /></view>
      <text class="result-title">我们已经收到了</text>
      <text class="result-description"
        >门店将按营业安排通过 {{ phoneMasked || "你授权的手机号" }} 联系你，请留意来电。非营业时间提交的咨询将在门店营业后安排回复；如需尽快沟通，请直接致电。</text
      >
      <view class="receipt-info"><text>咨询编号：{{ receipt?.id }}</text><text>咨询项目：{{ activity?.title || serviceOptions.find((s) => s.id === serviceId)?.name }}</text><text>生日：{{ receipt?.user?.birthday || birthday || "未填写" }}</text><text>提交成功，不代表预约或活动报名已确认。</text></view>
      <view class="result-store card"
        ><text>{{ store.name }}</text
        ><text>{{ store.address }}</text
        ><text>{{ store.hours }}</text></view
      >
      <button v-if="store.phone" class="primary-button full-button" @click="call">
        <AppIcon name="Phone" :size="17" />一键致电门店
      </button>
      <button class="secondary-button full-button result-home" @click="uni.switchTab({ url: '/pages/services/index' })">
        继续浏览项目
      </button>
    </view>

    <view v-if="consentOpen" class="consent-mask">
      <view class="consent-dialog card">
        <text class="consent-title">先和你确认隐私授权</text>
        <text class="consent-body">提交咨询前，我们需要使用你的微信昵称、手机号和生日，仅用于门店与你联系、安排服务与生日月关怀。手机号通过微信授权获取，页面不提供手动输入。</text>
        <button class="consent-legal" @click="openLegal">查看《用户协议与隐私政策》</button>
        <view class="consent-actions">
          <button class="secondary-button" @click="declineConsent">暂不使用</button>
          <button class="primary-button" :disabled="consentLoading" @click="agreeConsent">{{ consentLoading ? "正在确认" : "同意并继续" }}</button>
        </view>
      </view>
    </view>
  </view>
</template>
<style scoped>
.receipt-info{display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.8;margin:20px 0;color:var(--muted)}
.consult-content,
.result-content { max-width: 620px; }
.consult-intro { display:flex; flex-direction:column; padding:8px 0 22px; }
.picker-value { display:flex; align-items:center; justify-content:space-between; }
.submit-button { margin-top:18px; }
.call-link { display:flex; align-items:center; justify-content:center; gap:6px; width:100%; margin-top:18px; font-size:11px; color:var(--brand); }
.result-content { display:flex; flex-direction:column; align-items:center; padding-top:48px; }
.result-icon { width:66px; height:66px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:var(--color-bg-warm); color:var(--brand); }
.result-title { font-family:"Songti SC",serif; font-size:27px; margin-top:20px; }
.result-description { text-align:center; color:var(--muted); font-size:12px; line-height:1.9; margin:12px 20px 24px; }
.result-store { width:100%; padding:18px; display:flex; flex-direction:column; gap:10px; margin-bottom:20px; }
.result-store text:first-child { font-weight:600; }
.result-store text:not(:first-child) { font-size:12px; color:var(--muted); line-height:1.6; }
.result-home { margin-top:10px; }
.activity-consult-note { padding:18px; margin-bottom:18px; background:var(--color-bg-warm); display:flex; flex-direction:column; gap:8px; border-left:2px solid var(--brand); }
.activity-consult-note text:first-child { font-size:18px; font-family:var(--font-display); }
.activity-consult-note text:last-child { font-size:12px; line-height:1.8; color:var(--muted); }

.consult-content,.result-content { padding:28px 24px 40px; }
.consult-title { font-family:var(--font-display); font-size:29px; letter-spacing:1px; }
.consult-intro { padding-bottom:28px; }
.consult-intro > text:last-child { font-size:13px; line-height:1.9; margin-top:14px; color:var(--muted); }
.form-card { padding:24px 20px 12px; }
.form-card .field { margin-bottom:24px; }
.call-link { min-height:44px; font-size:12px; flex-wrap:wrap; }
.result-title { font-family:var(--font-display); font-size:30px; }

.phone-auth { display:flex; align-items:center; justify-content:center; gap:8px; }
.phone-verified { display:flex; align-items:center; gap:10px; min-height:44px; padding:0 14px; border:1px solid var(--line); border-radius:10px; background:var(--color-bg-warm); font-size:15px; color:var(--ink); }
.phone-verified.phone-empty { color:var(--muted); font-size:13px; }
.phone-badge { margin-left:auto; font-size:11px; color:var(--color-accent-strong); }
.submit-error { display:block; margin-top:12px; font-size:12px; color:var(--danger); text-align:center; }

.consent-mask { position:fixed; inset:0; z-index:60; display:flex; align-items:flex-end; justify-content:center; padding:20px; background:var(--color-mask); }
.consent-dialog { width:100%; max-width:520px; padding:26px 22px 20px; display:flex; flex-direction:column; gap:14px; border-radius:18px; }
.consent-title { font-family:var(--font-display); font-size:22px; color:var(--ink); }
.consent-body { font-size:13px; line-height:1.9; color:var(--muted); }
.consent-legal { align-self:flex-start; min-height:44px; font-size:12px; color:var(--brand); padding:0; background:none; }
.consent-actions { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:6px; }
</style>
