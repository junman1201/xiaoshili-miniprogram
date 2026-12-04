<script setup>
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { ref } from "vue";
import { onShow } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import ConsentNotice from "../../components/ConsentNotice.vue";
import { request, toast, recordConsent, PRIVACY_VERSION } from "../../api.js";

const user = ref({});
const loggedIn = ref(false);
const editing = ref(false);
const name = ref("");
const phone = ref("");
const birthday = ref("");
const loading = ref(false);
const accepted=ref(Boolean(uni.getStorageSync("privacyAgreed")&&uni.getStorageSync("privacyVersion")===PRIVACY_VERSION));
const today=new Date().toISOString().slice(0,10);
const loadError=ref("");

onShow(load);
async function load() {
  accepted.value=Boolean(uni.getStorageSync("privacyAgreed")&&uni.getStorageSync("privacyVersion")===PRIVACY_VERSION);
  try {
    loadError.value="";
    if(!uni.getStorageSync("userToken")) { loggedIn.value=false;user.value={};return; }
    user.value = uni.getStorageSync("user") || user.value;
    const result = await request("/auth/me");
    if (result?.type!=="user") { loggedIn.value=false;user.value={};uni.removeStorageSync("userToken");uni.removeStorageSync("user");return; }
    user.value = result.user;loggedIn.value=true;
    uni.setStorageSync("user", user.value);
  } catch (error) {
    loadError.value=error.message;
    if(error.status===401){loggedIn.value=false;user.value={};}
  }
}
function edit() {
  name.value = (user.value.name === "访客" ? "" : user.value.name) || "";
  phone.value = "";
  birthday.value = user.value.birthday || "";
  editing.value = true;
}
async function saveProfile() {
  if (!name.value.trim() || (phone.value && !/^1\d{10}$/.test(phone.value)))
    return toast("请填写称呼，手机号如填写需为 11 位");
  if(!accepted.value)return toast("请勾选同意用户协议与隐私政策");
  if(loading.value)return;
  loading.value = true;
  try {
    await recordConsent();
    const result = await request(phone.value ? "/auth/phone" : "/auth/profile", {
      method: phone.value ? "POST" : "PATCH",
      data: { name: name.value, phone: phone.value, birthday:birthday.value||undefined },
    });
    user.value = result.user;
    uni.setStorageSync("user", result.user);
    editing.value = false;
    toast("资料已保存", "success");
    await load();
  } catch (error) {
    toast(error.message);
  } finally {
    loading.value = false;
  }
}
async function wechatPhone(event) {
  if (!event.detail.code) return toast("请同意手机号授权，方便门店回复咨询");
  if(!accepted.value)return toast("请先勾选同意用户协议与隐私政策");
  if(loading.value)return;
  loading.value=true;
  try {
    await recordConsent();
    const result = await request("/auth/wechat-phone", {
      method: "POST",
      data: { code: event.detail.code, name: name.value || "微信用户" },
    });
    phone.value = result.phone;
    name.value = result.user.name;
    user.value = result.user;
    uni.setStorageSync("user", result.user);
    toast("手机号授权成功", "success");
  } catch (error) {
    toast(error.message);
  } finally { loading.value=false; }
}
async function login() {
  if(!accepted.value)return toast('请先勾选同意用户协议与隐私政策');
  if(loading.value)return;
  loading.value=true;
  try { await recordConsent();await load();if(loggedIn.value)toast('登录成功','success'); }
  catch(error){toast(error.message);}
  finally{loading.value=false;}
}
async function logout() {
  if(loading.value)return;
  loading.value=true;
  try {
    await request('/auth/logout',{method:'POST'});
    for(const key of ['userToken','user','contact','rememberContact','privacyAgreed','privacyVersion'])uni.removeStorageSync(key);
    loggedIn.value=false;user.value={};editing.value=false;accepted.value=false;loadError.value='';
    toast('已退出登录');
  } catch(error){toast(error.message);}
  finally{loading.value=false;}
}
function go(url) {
  uni.navigateTo({ url });
}
function activities() {
  uni.switchTab({ url: "/pages/member/index" });
}
</script>

<template>
  <view class="page my-page" ref="motionRoot" :class="motionClass">
    <AppHeader title="我的小室里" subtitle="PERSONAL SPACE" />
    <view class="content my-content">
      <button v-if="loadError" class="secondary-button" @click="load">{{ loadError }} · 重试</button>
      <view class="profile-card">
        <view class="profile-avatar"><AppIcon name="UserRound" :size="26" /></view>
        <view class="profile-info"
          ><text>{{ loggedIn ? (user.name || "用户") : "登录小室里" }}</text
          ><text>{{ loggedIn ? (user.phone || "完善资料，方便门店联系") : "登录后保存和管理个人资料" }}</text></view
        >
        <button v-if="loggedIn" class="profile-edit" @click="edit">
          资料管理<AppIcon name="ChevronRight" :size="14" />
        </button>
      </view>

      <view v-if="!loggedIn" class="login-panel">
        <ConsentNotice v-model="accepted" purpose="登录及资料管理" />
        <button class="primary-button full-button user-login" :disabled="loading" @click="login">
          <!-- #ifdef MP-WEIXIN -->微信登录<!-- #endif -->
          <!-- #ifndef MP-WEIXIN -->体验登录<!-- #endif -->
        </button>
        <!-- #ifndef MP-WEIXIN --><text class="field-help">H5 为体验账号；微信小程序使用微信身份登录。</text><!-- #endif -->
      </view>
      <view v-if="loggedIn && editing" class="form-card card profile-form">
        <view class="field"
          ><text class="field-label">称呼</text
          ><input v-model="name" maxlength="50" class="input" placeholder="例如：林女士"
        /></view>
        <view class="field"
          ><text class="field-label">手机号（选填）</text
          ><input
            v-model="phone"
            type="number"
            maxlength="11"
            class="input"
            :placeholder="user.phone || '用于门店联系，留空保留已绑定号码'"
        /></view>
        <!-- #ifdef MP-WEIXIN -->
        <button
          class="secondary-button full-button wechat-phone"
          :disabled="!accepted || loading"
          open-type="getPhoneNumber"
          @getphonenumber="wechatPhone"
        >
          使用微信手机号授权
        </button>
        <!-- #endif -->
        <view class="field"
          ><text class="field-label">生日（选填，用于生日月关怀）</text
          ><picker
            mode="date"
            :disabled="Boolean(user.birthday)"
            :end="today"
            start="1900-01-01"
            :value="birthday"
            @change="birthday = $event.detail.value"
            ><view class="picker-input birthday-picker"
              >{{ user.birthday || birthday || "选择生日（选填）"
              }}<AppIcon name="CalendarDays" :size="16" /></view></picker
          ><text class="field-help">保存后如需修改，请联系门店核验</text></view
        >
        <ConsentNotice v-model="accepted" purpose="个人资料管理与门店联系" />
        <view class="form-buttons"
          ><button class="secondary-button" @click="editing = false">
            取消</button
          ><button
            class="primary-button"
            :disabled="loading"
            @click="saveProfile"
          >
            保存资料
          </button></view
        >
      </view>

      <view class="personal-quick-links"><button @click="activities"><AppIcon name="CalendarDays" :size="22" /><text>活动主题</text></button><button @click="go('/pages/stores/index')"><AppIcon name="Store" :size="22" /><text>联系门店</text></button><button @click="go('/pages/consult/index')"><AppIcon name="MessageCircle" :size="22" /><text>留资咨询</text></button></view>

      <view class="section settings-list card">
        <button class="setting-row" @click="go('/pages/legal/index')">
          <AppIcon name="ShieldCheck" :size="19" /><text
            >协议、隐私与授权管理</text
          ><AppIcon name="ChevronRight" :size="17" />
        </button>
        <button class="setting-row" @click="go('/pages/admin/login')">
          <AppIcon name="LayoutDashboard" :size="19" /><text
            >门店 / 总部运营工作台</text
          ><text class="staff-label">员工入口</text
          ><AppIcon name="ChevronRight" :size="17" />
        </button>
      </view>
      <button v-if="loggedIn" class="secondary-button full-button logout-button" :disabled="loading" @click="logout">退出登录</button>
      <view class="my-philosophy"
        ><text>让每一次到来，都被认真记住</text
        ><text>小室里 BeautéHouse · V1.1</text></view
      >
    </view>
  </view>
</template>

<style scoped lang="scss">

.my-page { background:var(--paper); }
.my-content { max-width:760px; padding:12px 24px 32px; }
.profile-card { display:flex; align-items:center; gap:16px; padding:28px 0 30px; }
.profile-avatar { flex-shrink:0; width:58px; height:58px; border-radius:50%; border:1px solid var(--accent); background:var(--cream); color:var(--brand); display:flex; align-items:center; justify-content:center; }
.profile-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:7px; }
.profile-info text:first-child { font-family:var(--font-display); font-size:26px; line-height:1.4; }
.profile-info text:last-child { font-size:12px; color:var(--muted); }
.profile-edit { min-height:44px; display:flex; align-items:center; gap:3px; color:var(--brand); font-size:12px; }
.login-panel { margin-bottom:24px; }
.logout-button { margin-top:20px; }
.profile-info text:first-child { overflow-wrap:anywhere; }
.profile-form { margin-bottom:24px; }
.wechat-phone { margin:-6px 0 16px; }
.birthday-picker { display:flex; justify-content:space-between; align-items:center; }
.field-help { font-size:11px; color:var(--muted); line-height:1.8; }
.form-buttons { display:grid; grid-template-columns:1fr 2fr; gap:10px; }
.personal-quick-links { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); padding:24px 0; border-bottom:1px solid var(--line); }
.personal-quick-links button { min-height:74px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; font-size:12px; color:var(--brand); }
.personal-quick-links text { color:var(--ink); }
.personal-quick-links button + button { border-left:1px solid var(--line); }
.settings-list { padding:0; margin-top:20px; background:transparent; border:0; }
.setting-row { width:100%; min-height:66px; display:flex; align-items:center; gap:12px; padding:17px 0; border-bottom:1px solid var(--line); text-align:left; color:var(--brand); }
.setting-row:last-child { border-bottom:0; }
.setting-row > text:nth-child(2) { flex:1; font-size:13px; line-height:1.8; color:var(--ink); }
.staff-label { font-size:10px; color:var(--muted); }
.my-philosophy { display:flex; flex-direction:column; align-items:center; gap:12px; padding:36px 0 12px; color:var(--muted); }
.my-philosophy text:first-child { font-family:var(--font-display); font-size:15px; letter-spacing:1px; }
.my-philosophy text:last-child { font-size:9px; letter-spacing:1px; color:var(--faint); }
@media(min-width:760px) { .my-content { padding:32px 40px 48px; } }
@media(max-width:374px) { .profile-card { gap:10px; } .profile-info text:first-child { font-size:22px; } }

</style>
