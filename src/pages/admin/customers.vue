<script setup>
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import EmptyState from "../../components/EmptyState.vue";
import { request, toast } from "../../api.js";
import { staffAccount } from "../../admin.js";
import { appState, loadBootstrap, money } from "../../store.js";
const account = ref(null),
  rows = ref([]),
  search = ref(""),
  detail = ref(null),
  visits = ref([]),
  showVisit = ref(false);
const amount = ref(""),
  visitDate = ref(new Date().toLocaleDateString("en-CA")),
  serviceId = ref(0);
onLoad(async () => {
  account.value = staffAccount();
  if (account.value) {
    await loadBootstrap();
    serviceId.value = appState.services[0]?.id;
    load();
  }
});
async function load() {
  try {
    rows.value = await request(`/admin/customers?search=${search.value}`);
  } catch (error) {
    toast(error.message);
  }
}
async function open(item) {
  try {
    const result = await request(`/admin/customers/${item.id}`);
    detail.value = result.customer;
    visits.value = result.visits;
  } catch (error) {
    toast(error.message);
  }
}
function close() {
  detail.value = null;
  showVisit.value = false;
}
async function addVisit() {
  if (!(Number(amount.value) >= 0)) return toast("请输入有效金额");
  try {
    await request(`/admin/customers/${detail.value.id}/visits`, {
      method: "POST",
      data: {
        amount: Number(amount.value),
        visitDate: visitDate.value,
        serviceId: serviceId.value,
      },
    });
    toast("到店消费已补录", "success");
    amount.value = "";
    showVisit.value = false;
    await open(detail.value);
    load();
  } catch (error) {
    toast(error.message);
  }
}
const totalVisits = computed(() =>
  rows.value.reduce((sum, item) => sum + item.visits, 0),
);
</script>
<template>
  <view class="page"
    ><AppHeader title="客户档案" subtitle="CUSTOMER RECORDS" /><AdminNav
      active="customers"
      :role="account?.role" /><view class="content customer-content">
      <view class="customer-stats"
        ><view
          ><text>{{ rows.length }}</text
          ><text>客户档案</text></view
        ><view
          ><text>{{ totalVisits }}</text
          ><text>累计到店</text></view
        ><view
          ><text>{{ money(rows.reduce((s, i) => s + i.total_spend, 0)) }}</text
          ><text>累计消费</text></view
        ></view
      >
      <view class="customer-search"
        ><AppIcon name="Search" :size="18" /><input
          v-model="search"
          type="number"
          placeholder="手机号或尾号"
          @confirm="load"
        /><button @click="load">搜索</button></view
      >
      <view v-if="rows.length" class="customer-list"
        ><button
          v-for="item in rows"
          :key="item.id"
          class="customer-row card"
          @click="open(item)"
        >
          <view class="customer-avatar">{{ item.name.slice(0, 1) }}</view><view
            class="customer-main"
            ><view
              ><text class="customer-name">{{ item.name }}</text
              ><text class="customer-phone">{{ item.phone }}</text></view
            ><view class="customer-meta"
              ><text>到店 {{ item.visits }} 次</text
              ><text>消费 {{ money(item.total_spend) }}</text
              ><text>{{ item.store_name }}</text></view
            ><text class="customer-last"
              >最近到店 {{ item.last_visit || "暂无" }} · 来源
              {{ item.source }}</text
            ></view
          ><AppIcon name="ChevronRight" :size="17" /></button
      ></view>
      <EmptyState
        v-else
        icon="UsersRound"
        title="没有找到客户"
        description="咨询到店或补录消费记录后会自动建立客户档案。"
      />
    </view>
    <view v-if="detail" class="drawer-mask" @click.self="close"
      ><view class="customer-drawer"
        ><view class="drawer-heading"
          ><view
            ><text>{{ detail.name }}</text
            ><text>{{ detail.phone }}</text></view
          ><button class="icon-button" @click="close">
            <AppIcon name="X" :size="18" /></button
        ></view>
        <view class="drawer-stats"
          ><view
            ><text>{{ detail.visits }}</text
            ><text>到店次数</text></view
          ><view
            ><text>{{ money(detail.total_spend) }}</text
            ><text>累计消费</text></view
          ><view
            ><text>{{ detail.points || 0 }}</text
            ><text>积分（未开放）</text></view
          ></view
        >
        <view class="customer-info"
          ><text>所属门店：{{ detail.store_name }}</text
          ><text>来源渠道：{{ detail.source }}</text
          ><text>最近到店：{{ detail.last_visit || "暂无" }}</text></view
        >
        <button
          class="primary-button full-button"
          @click="showVisit = !showVisit"
        >
          <AppIcon name="Plus" :size="16" />补录到店消费
        </button>
        <view v-if="showVisit" class="visit-form"
          ><view class="field"
            ><text class="field-label">项目</text
            ><picker
              :range="appState.services"
              range-key="name"
              @change="serviceId = appState.services[$event.detail.value].id"
              ><view class="picker-input">{{
                appState.services.find((i) => i.id === serviceId)?.name
              }}</view></picker
            ></view
          ><view class="field"
            ><text class="field-label">消费金额</text
            ><input
              v-model="amount"
              type="digit"
              class="input"
              placeholder="0.00" /></view
          ><view class="field"
            ><text class="field-label">到店日期</text
            ><input
              v-model="visitDate"
              class="input"
              placeholder="YYYY-MM-DD" /></view
          ><button class="primary-button full-button" @click="addVisit">
            确认补录
          </button></view
        >
        <view class="visit-heading">到店与消费记录</view
        ><view v-if="visits.length" class="visit-list"
          ><view
            v-for="item in visits"
            :key="item.id"
            :class="{ reversed: item.reversed }"
            ><view
              ><text>{{ item.service_name || "到店服务" }}</text
              ><text>{{ item.visit_date }} · {{ item.source_type }}</text></view
            ><text>{{
              item.reversed ? "已冲正" : money(item.amount)
            }}</text></view
          ></view
        ><EmptyState
          v-else
          title="暂无流水"
          description="可在上方补录第一条到店消费。"
        /> </view></view
  ></view>
</template>
<style scoped>
.customer-content {
  max-width: 850px;
}
.customer-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 16px 0;
}
.customer-stats view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
}
.customer-stats view text:first-child {
  font-family: "Songti SC", serif;
  font-size: 20px;
  color: var(--ink);
}
.customer-stats view text:last-child {
  font-size: 9px;
  color: var(--faint);
}
.customer-search {
  display: flex;
  align-items: center;
  gap: 9px;
  background: var(--color-surface);
  border: 1px solid var(--line);
  padding: 7px 12px;
  border-radius: 0;
  color: var(--muted);
}
.customer-search input {
  flex: 1;
  height: 32px;
}
.customer-search button {
  font-size: 11px;
  color: var(--brand);
}
.customer-list {
  display: grid;
  gap: 10px;
  margin-top: 15px;
}
.customer-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px;
  text-align: left;
}
.customer-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--color-bg-warm);
  color: var(--accent-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: "Songti SC", serif;
  font-size: 18px;
}
.customer-main {
  flex: 1;
  min-width: 0;
}
.customer-main > view:first-child {
  display: flex;
  align-items: center;
  gap: 10px;
}
.customer-name {
  font-size: 14px;
  font-weight: 600;
}
.customer-phone {
  font-size: 11px;
  color: var(--muted);
}
.customer-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 10px;
  color: var(--muted);
  margin-top: 9px;
}
.customer-last {
  display: block;
  font-size: 9px;
  color: var(--faint);
  margin-top: 7px;
}
.drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: var(--color-mask);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.customer-drawer {
  width: 100%;
  max-width: 650px;
  max-height: 88vh;
  overflow-y: auto;
  background: var(--color-surface);
  border-radius: 10px 10px 0 0;
  padding: 22px 20px calc(25px + env(safe-area-inset-bottom));
}
.drawer-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.drawer-heading > view {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.drawer-heading > view text:first-child {
  font-family: "Songti SC", serif;
  font-size: 24px;
}
.drawer-heading > view text:last-child {
  font-size: 12px;
  color: var(--muted);
}
.drawer-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 22px 0;
}
.drawer-stats view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
}
.drawer-stats view text:first-child {
  font-size: 19px;
  color: var(--ink);
}
.drawer-stats view text:last-child {
  font-size: 9px;
  color: var(--faint);
}
.customer-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  background: var(--color-bg-warm);
  font-size: 11px;
  color: var(--muted);
  margin-bottom: 16px;
}
.visit-form {
  padding: 15px 0;
}
.visit-heading {
  font-size: 14px;
  font-weight: 600;
  margin: 25px 0 10px;
}
.visit-list > view {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.visit-list > view > view {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.visit-list > view > view text:first-child {
  font-size: 12px;
}
.visit-list > view > view text:last-child {
  font-size: 9px;
  color: var(--faint);
}
.visit-list > view > text {
  font-size: 12px;
  color: var(--ink);
}
.visit-list > view.reversed {
  opacity: 0.5;
  text-decoration: line-through;
}
</style>
