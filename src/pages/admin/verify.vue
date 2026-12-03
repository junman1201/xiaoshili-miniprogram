<script setup>
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import EmptyState from "../../components/EmptyState.vue";
import { request, toast } from "../../api.js";
import { staffAccount } from "../../admin.js";
import { appState, loadBootstrap, money, statusMap } from "../../store.js";
import { MP_API_BASE } from "../../config.js";
const account = ref(null);
const stores = ref([]);
const storeId = ref(0);
const code = ref("");
const verified = ref(null);
const name = ref("");
const phone = ref("");
const serviceId = ref(1);
const loading = ref(false);
const rows = ref([]);
const tab = ref("redeem");
const currentStore = computed(
  () => stores.value.find((item) => item.id === storeId.value) || {},
);
onLoad(async () => {
  account.value = staffAccount();
  if (!account.value) return;
  await loadBootstrap();
  const result = await request("/admin/stores");
  stores.value = result.stores;
  storeId.value = account.value.store_id || stores.value[0]?.id;
  serviceId.value = appState.services[0]?.id;
  await loadRows();
});
async function loadRows() {
  try {
    rows.value = await request("/admin/coupons");
  } catch (error) {
    toast(error.message);
  }
}
function scan() {
  // #ifdef MP-WEIXIN
  uni.scanCode({
    success: (result) => {
      code.value = result.result;
      verify();
    },
    fail: () => {},
  });
  // #endif
  // #ifdef H5
  toast("浏览器暂不支持调起扫码，请手输券码；微信内可直接扫一扫");
  // #endif
}
async function verify() {
  if (!code.value.trim()) return toast("请扫码或输入券码");
  loading.value = true;
  try {
    verified.value = await request("/admin/coupons/verify", {
      method: "POST",
      data: { code: code.value, storeId: storeId.value },
    });
    toast("验券通过", "success");
  } catch (error) {
    verified.value = null;
    toast(error.message);
  } finally {
    loading.value = false;
  }
}
async function redeem() {
  if (!name.value.trim() || !/^1\d{10}$/.test(phone.value))
    return toast("请填写客户称呼和正确手机号");
  uni.showModal({
    title: "确认核销",
    content: `${verified.value.serviceName}，${money(verified.value.amount)}。平台核销成功后不可直接删除。`,
    success: async (result) => {
      if (!result.confirm) return;
      loading.value = true;
      try {
        await request("/admin/coupons/redeem", {
          method: "POST",
          data: {
            code: code.value,
            storeId: storeId.value,
            name: name.value,
            phone: phone.value,
            serviceId: serviceId.value,
          },
        });
        toast("核销成功并已写入档案", "success");
        verified.value = null;
        code.value = "";
        name.value = "";
        phone.value = "";
        await loadRows();
        tab.value = "history";
      } catch (error) {
        toast(error.message);
      } finally {
        loading.value = false;
      }
    },
  });
}
function reverse(item) {
  uni.showModal({
    title: "撤销核销",
    content: "仅核销当天且 10 分钟内可撤销。成功后原流水保留并冲正客户消费。",
    success: async (result) => {
      if (!result.confirm) return;
      try {
        await request(`/admin/coupons/${item.id}/reverse`, {
          method: "POST",
          data: {},
        });
        toast("撤销成功", "success");
        loadRows();
      } catch (error) {
        toast(error.message);
      }
    },
  });
}
function exportCsv() {
  // #ifdef H5
  fetch("/api/admin/coupons/export", {
    headers: { Authorization: `Bearer ${uni.getStorageSync("staffToken")}` },
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("导出失败");
      const blob = await response.blob();
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(blob);
      anchor.download = `小室里核销流水-${new Date().toLocaleDateString("en-CA")}.csv`;
      anchor.click();
      URL.revokeObjectURL(anchor.href);
    })
    .catch((error) => toast(error.message));
  // #endif
  // #ifdef MP-WEIXIN
  uni.downloadFile({
    url: `${MP_API_BASE}/api/admin/coupons/export`,
    header: { Authorization: `Bearer ${uni.getStorageSync("staffToken")}` },
    success: (result) => {
      uni.shareFileMessage({
        filePath: result.tempFilePath,
        fileName: "核销流水.csv",
      });
    },
    fail: () => toast("导出失败"),
  });
  // #endif
}
</script>
<template>
  <view class="page">
    <AppHeader title="团购核销" subtitle="COUPON REDEMPTION" />
    <AdminNav active="verify" :role="account?.role" />
    <view class="verify-tabs"
      ><button :class="{ active: tab === 'redeem' }" @click="tab = 'redeem'">
        验券核销</button
      ><button
        :class="{ active: tab === 'history' }"
        @click="
          tab = 'history';
          loadRows();
        "
      >
        核销流水
      </button></view
    >
    <view class="content verify-content">
      <view class="demo-warning"
        ><AppIcon name="CircleHelp" :size="17" /><text
          >当前为演示核销，不会请求美团或产生真实交易。正式模式需配置服务商凭证。</text
        ></view
      >
      <view v-if="tab === 'redeem'">
        <view class="store-picker card"
          ><AppIcon name="Store" :size="19" /><picker
            :range="stores"
            range-key="name"
            :disabled="account?.role !== 'admin'"
            @change="storeId = stores[$event.detail.value].id"
            ><view
              >{{ currentStore.name
              }}<AppIcon name="ChevronDown" :size="15" /></view></picker
        ></view>
        <view v-if="!verified" class="scan-panel">
          <button class="scan-zone interactive" @click="scan">
            <view class="scan-corners"
              ><AppIcon name="ScanLine" :size="42" /></view
            ><text>扫一扫团购券码</text><text>支持美团与大众点评同一券码</text>
          </button>
          <view class="or-line"
            ><text></text><text>或手动输入</text><text></text
          ></view>
          <view class="coupon-input"
            ><input
              v-model="code"
              placeholder="输入 8–24 位券码"
              @confirm="verify"
            /><button :disabled="loading" @click="verify">
              {{ loading ? "验券中" : "验券" }}
            </button></view
          >
          <view class="demo-code"
            >本地体验可输入
            <text @click="code = 'DEMO20260001'">DEMO20260001</text></view
          >
        </view>
        <view v-else class="confirm-panel">
          <view class="verified-banner"
            ><AppIcon name="Check" :size="25" /><view
              ><text>验券通过</text><text>{{ verified.message }}</text></view
            ></view
          >
          <view class="coupon-ticket card"
            ><text class="ticket-platform">美团 / 大众点评 · 演示券</text
            ><text class="ticket-name">{{ verified.serviceName }}</text
            ><view
              ><text>券码 {{ verified.code }}</text
              ><text>订单 {{ verified.orderNo }}</text></view
            ><text class="ticket-price">{{
              money(verified.amount)
            }}</text></view
          >
          <view class="form-card card coupon-form">
            <view class="field"
              ><text class="field-label">客户称呼</text
              ><input v-model="name" class="input" placeholder="例如：林女士"
            /></view>
            <view class="field"
              ><text class="field-label">客户手机号</text
              ><input
                v-model="phone"
                type="number"
                maxlength="11"
                class="input"
                placeholder="用于建立到店档案"
            /></view>
            <view class="field"
              ><text class="field-label">对应项目</text
              ><picker
                :range="appState.services"
                range-key="name"
                @change="serviceId = appState.services[$event.detail.value].id"
                ><view class="picker-input picker-row"
                  >{{
                    appState.services.find((item) => item.id === serviceId)
                      ?.name
                  }}<AppIcon name="ChevronDown" :size="16" /></view></picker
            ></view>
          </view>
          <button
            class="primary-button full-button redeem-button"
            :disabled="loading"
            @click="redeem"
          >
            <AppIcon name="TicketCheck" :size="18" />确认核销并入档
          </button>
          <button
            class="secondary-button full-button cancel-verify"
            @click="verified = null"
          >
            返回重扫
          </button>
        </view>
      </view>
      <view v-else>
        <view class="history-toolbar"
          ><text>共 {{ rows.length }} 条流水</text
          ><button @click="exportCsv">
            <AppIcon name="FileText" :size="15" />导出 CSV
          </button></view
        >
        <view v-if="rows.length" class="redemption-list"
          ><view
            v-for="item in rows"
            :key="item.id"
            class="redemption-card card"
          >
            <view class="redemption-top"
              ><view
                ><text class="status" :class="item.status">{{
                  statusMap[item.status]
                }}</text
                ><text v-if="item.demo" class="demo-tag">演示</text></view
              ><text class="redemption-amount">{{
                money(item.amount)
              }}</text></view
            >
            <text class="redemption-service">{{ item.service_name }}</text>
            <view class="redemption-meta"
              ><text>券码 {{ item.coupon_code }}</text
              ><text>订单 {{ item.order_no }}</text
              ><text>{{ item.store_name }} · {{ item.operator_name }}</text
              ><text>{{ item.redeemed_at }}</text></view
            >
            <button
              v-if="item.status === 'redeemed'"
              class="reverse-button"
              @click="reverse(item)"
            >
              撤销核销
            </button>
          </view></view
        >
        <EmptyState
          v-else
          icon="TicketCheck"
          title="暂无核销流水"
          description="完成第一笔验券核销后，可在这里查询、导出和撤销。"
        />
      </view>
    </view>
  </view>
</template>
<style scoped>
.verify-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: white;
}
.verify-tabs button {
  height: 45px;
  font-size: 12px;
  color: #818a80;
  border-bottom: 2px solid transparent;
}
.verify-tabs button.active {
  color: #302F2A;
  border-bottom-color: #302F2A;
}
.verify-content {
  max-width: 700px;
}
.demo-warning {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 12px;
  background: #f7eedf;
  color: #8b6a3d;
  font-size: 10px;
  line-height: 1.7;
  border-radius: 0;
}
.store-picker {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  margin-top: 12px;
  color: #496453;
}
.store-picker picker {
  flex: 1;
}
.store-picker picker view {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}
.scan-zone {
  width: 100%;
  height: 230px;
  margin-top: 16px;
  background: #234b3d;
  color: white;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border-radius: 0;
}
.scan-corners {
  width: 105px;
  height: 105px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}
.scan-zone > text:nth-child(2) {
  font-size: 16px;
}
.scan-zone > text:last-child {
  font-size: 10px;
  opacity: 0.65;
}
.or-line {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
}
.or-line text:first-child,
.or-line text:last-child {
  flex: 1;
  height: 1px;
  background: #dfe4db;
}
.or-line text:nth-child(2) {
  font-size: 10px;
  color: #969d93;
}
.coupon-input {
  display: flex;
  height: 47px;
  background: white;
  border: 1px solid #dce2d8;
  border-radius: 0;
  overflow: hidden;
}
.coupon-input input {
  flex: 1;
  padding: 0 13px;
}
.coupon-input button {
  width: 85px;
  background: #302F2A;
  color: white;
  font-size: 12px;
}
.demo-code {
  text-align: center;
  font-size: 10px;
  color: #939b91;
  margin-top: 13px;
}
.demo-code text {
  color: #302F2A;
  text-decoration: underline;
}
.verified-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px;
  background: #e3eee3;
  color: #356248;
  border-radius: 5px;
  margin-top: 16px;
}
.verified-banner view {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.verified-banner view text:first-child {
  font-size: 15px;
  font-weight: 600;
}
.verified-banner view text:last-child {
  font-size: 10px;
}
.coupon-ticket {
  padding: 20px;
  margin-top: 13px;
  display: flex;
  flex-direction: column;
}
.ticket-platform {
  font-size: 10px;
  color: #9a7958;
}
.ticket-name {
  font-family: "Songti SC", serif;
  font-size: 22px;
  margin: 15px 0;
}
.coupon-ticket > view {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 9px;
  color: #969d93;
}
.ticket-price {
  align-self: flex-end;
  font-size: 25px;
  color: #315d47;
  margin-top: -28px;
}
.coupon-form {
  margin-top: 13px;
}
.picker-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.redeem-button {
  margin-top: 14px;
}
.cancel-verify {
  margin-top: 9px;
}
.history-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 18px 0 12px;
  font-size: 11px;
  color: #7c877d;
}
.history-toolbar button {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #315e48;
}
.redemption-list {
  display: grid;
  gap: 11px;
}
.redemption-card {
  padding: 16px;
}
.redemption-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.demo-tag {
  font-size: 9px;
  color: #9b733c;
  background: #f7eedf;
  padding: 3px 5px;
  margin-left: 6px;
}
.redemption-amount {
  font-size: 21px;
  color: #315d47;
}
.redemption-service {
  display: block;
  font-size: 14px;
  font-weight: 600;
  margin: 14px 0 10px;
}
.redemption-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 9px;
  color: #8b948a;
}
.reverse-button {
  margin-top: 13px;
  padding-top: 12px;
  width: 100%;
  border-top: 1px solid #e8ebe4;
  color: #a36355;
  font-size: 11px;
  text-align: right;
}
</style>
