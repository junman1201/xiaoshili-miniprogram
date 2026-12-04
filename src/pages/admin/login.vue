<script setup>
import { onLoad } from "@dcloudio/uni-app";
import { ref } from "vue";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import { request, toast } from "../../api.js";
const demo=ref(false);
onLoad(async()=>{try{demo.value=!(await request("/runtime")).production;}catch{}});
const username = ref("");
const password = ref("");
const loading = ref(false);
const showPassword = ref(false);
async function login() {
  if (!username.value || !password.value) return toast("请输入账号和密码");
  loading.value = true;
  try {
    const result = await request("/auth/staff", {
      method: "POST",
      data: { username: username.value, password: password.value },
    });
    uni.setStorageSync("staffToken", result.token);
    uni.setStorageSync("staffAccount", result.account);
    uni.redirectTo({ url: "/pages/admin/dashboard" });
  } catch (error) {
    toast(error.message);
  } finally {
    loading.value = false;
  }
}
function fill(type) {
  username.value = type === "admin" ? "admin" : "store1";
  password.value = type === "admin" ? "Xsl@2026" : "Store@2026";
}
</script>
<template>
  <view class="page login-page">
    <AppHeader title="运营工作台" subtitle="XIAOSHILI OS" back />
    <view class="login-visual">
      <image src="/static/images/store-hallway.jpg" mode="aspectFill" />
      <view class="login-visual-copy"
        ><text>让门店经营，清晰发生</text
        ><text>项目 · 产品 · 活动 · 门店 · 咨询</text></view
      >
    </view>
    <view class="content login-content">
      <view class="login-heading"
        ><text>欢迎回来</text
        ><text>使用总部或门店账号登录，手机上也能完成全部运营操作。</text></view
      >
      <view class="field"
        ><text class="field-label">账号</text
        ><view class="login-input"
          ><AppIcon name="UserRound" :size="18" /><input
            v-model="username"
            placeholder="请输入工作账号" /></view
      ></view>
      <view class="field"
        ><text class="field-label">密码</text
        ><view class="login-input"
          ><AppIcon name="ShieldCheck" :size="18" /><input
            v-model="password"
            :password="!showPassword"
            placeholder="请输入密码"
          /><button @click="showPassword = !showPassword">
            {{ showPassword ? "隐藏" : "显示" }}
          </button></view
        ></view
      >
      <button
        class="primary-button full-button login-button"
        :disabled="loading"
        @click="login"
      >
        {{ loading ? "正在登录" : "登录工作台"
        }}<AppIcon v-if="!loading" name="ArrowRight" :size="17" />
      </button>
      <view v-if="demo" class="demo-box">
        <text class="demo-title">本地体验账号</text>
        <text>点击填入账号，登录后可体验真实数据操作。</text>
        <view
          ><button @click="fill('admin')">总部运营 admin</button
          ><button @click="fill('store')">南山店长 store1</button></view
        >
      </view>
      <text class="security-note"
        ><AppIcon
          name="ShieldCheck"
          :size="13"
        />密码加盐存储，门店数据按账号隔离</text
      >
    </view>
  </view>
</template>
<style scoped>
.login-visual {
  height: 220px;
  position: relative;
  color: white;
}
.login-visual image {
  width: 100%;
  height: 100%;
}
.login-visual::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    var(--color-scrim-soft),
    var(--color-scrim-strong)
  );
}
.login-visual-copy {
  position: absolute;
  z-index: 1;
  bottom: 25px;
  left: 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.login-visual-copy text:first-child {
  font-family: "Songti SC", serif;
  font-size: 25px;
}
.login-visual-copy text:last-child {
  font-size: 10px;
  letter-spacing: 2px;
  opacity: 0.8;
}
.login-content {
  max-width: 480px;
  padding-top: 26px;
}
.login-heading {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-bottom: 24px;
}
.login-heading text:first-child {
  font-family: "Songti SC", serif;
  font-size: 27px;
}
.login-heading text:last-child {
  font-size: 12px;
  line-height: 1.7;
  color: var(--muted);
}
.login-input {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 13px;
  height: 47px;
  background: var(--color-surface);
  border: 1px solid var(--line);
  border-radius: 0;
  color: var(--muted);
}
.login-input input {
  flex: 1;
  height: 100%;
}
.login-input button {
  font-size: 10px;
  color: var(--brand);
}
.login-button {
  margin-top: 8px;
}
.demo-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 24px;
  padding: 16px;
  background: var(--color-bg-warm);
  border-radius: 0;
}
.demo-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink);
}
.demo-box > text:nth-child(2) {
  font-size: 10px;
  color: var(--muted);
}
.demo-box > view {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 5px;
}
.demo-box button {
  padding: 10px 5px;
  background: var(--color-surface);
  border: 1px solid var(--line);
  border-radius: 0;
  color: var(--brand);
  font-size: 10px;
}
.security-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 9px;
  color: var(--faint);
  margin-top: 20px;
}
</style>
