<script setup>
import { computed, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import { request, toast } from "../../api.js";
import { staffAccount, staffName } from "../../admin.js";
import { money } from "../../store.js";

const account = ref(null);
const data = ref(null);
const storeId = ref(0);
const stores = ref([]);
const repeatRate = computed(() =>
  data.value?.customers?.total
    ? Math.round(
        ((data.value.customers.repeat || 0) / data.value.customers.total) * 100,
      )
    : 0,
);
onLoad(() => {
  account.value = staffAccount();
  if (account.value) {
    storeId.value = account.value.store_id || 0;
    load();
  }
});
onShow(() => {
  if (account.value) load();
});
async function load() {
  try {
    const [metrics, storeResult] = await Promise.all([
      request(`/admin/dashboard?storeId=${storeId.value || ""}`),
      request("/admin/stores"),
    ]);
    data.value = metrics;
    stores.value = storeResult.stores;
  } catch (error) {
    toast(error.message);
  }
}
function go(url) {
  uni.navigateTo({ url });
}
function logout() {
  uni.removeStorageSync("staffToken");
  uni.removeStorageSync("staffAccount");
  uni.redirectTo({ url: "/pages/admin/login" });
}
</script>

<template>
  <view class="page dashboard-page">
    <AppHeader title="会员经营看板" :subtitle="staffName(account || {})"
      ><button class="icon-button" @click="logout">
        <AppIcon name="X" :size="18" /></button
    ></AppHeader>
    <AdminNav active="dashboard" :role="account?.role" />
    <view class="content dashboard-content">
      <view class="dashboard-welcome"
        ><view
          ><text>{{ account?.name }}，今天也井井有条</text
          ><text>围绕每一次服务，持续经营会员关系</text></view
        ><text class="date-label">{{
          new Date().toLocaleDateString("zh-CN", {
            month: "long",
            day: "numeric",
            weekday: "long",
          })
        }}</text></view
      >
      <view v-if="account?.role === 'admin'" class="store-filter"
        ><AppIcon name="Store" :size="16" /><picker
          :range="[{ name: '全部门店' }, ...stores]"
          range-key="name"
          @change="
            storeId =
              $event.detail.value == 0 ? 0 : stores[$event.detail.value - 1].id;
            load();
          "
          ><view
            >当前：{{
              storeId
                ? stores.find((item) => item.id === storeId)?.name
                : "全部门店"
            }}<AppIcon name="ChevronDown" :size="14" /></view></picker
      ></view>
      <view v-if="data" class="metrics-grid">
        <view class="metric-card dark"
          ><view><text>注册会员</text><AppIcon name="Crown" :size="19" /></view
          ><text class="metric-number">{{ data.members.total || 0 }}</text
          ><text class="metric-foot"
            >客户档案 {{ data.customers.total || 0 }} 位</text
          ></view
        >
        <view class="metric-card"
          ><view><text>今日到店</text><AppIcon name="Leaf" :size="19" /></view
          ><text class="metric-number">{{ data.todayVisits.total || 0 }}</text
          ><text class="metric-foot"
            >有效消费 {{ money(data.todayVisits.amount) }}</text
          ></view
        >
        <view class="metric-card"
          ><view
            ><text>会员复访率</text
            ><AppIcon name="UsersRound" :size="19" /></view
          ><text class="metric-number">{{ repeatRate }}<text>%</text></text
          ><text class="metric-foot"
            >累计服务 {{ data.customers.visits || 0 }} 次</text
          ></view
        >
        <view class="metric-card accent"
          ><view><text>有效消费</text><AppIcon name="Award" :size="19" /></view
          ><text class="metric-number money-number">{{
            money(data.customers.spend)
          }}</text
          ><text class="metric-foot">撤销流水已冲正</text></view
        >
      </view>
      <view v-if="data" class="dashboard-grid">
        <view class="dashboard-card card"
          ><view class="dashboard-card-heading"
            ><text>会员关怀</text><text>当前统计范围</text></view
          ><view class="funnel-row"
            ><text>咨询线索</text
            ><view
              ><i
                :style="{ width: `${Math.min(100, data.leads.total * 12)}%` }"
              ></i></view
            ><text>{{ data.leads.total || 0 }}</text></view
          ><view class="funnel-row"
            ><text>已转化到店</text
            ><view
              ><i
                :style="{
                  width: `${Math.min(100, (data.leads.arrived || 0) * 20)}%`,
                }"
              ></i></view
            ><text>{{ data.leads.arrived || 0 }}</text></view
          ><view class="funnel-row"
            ><text>待跟进关怀</text
            ><view
              ><i
                class="amber"
                :style="{
                  width: `${Math.min(100, (data.leads.pending || 0) * 20)}%`,
                }"
              ></i></view
            ><text>{{ data.leads.pending || 0 }}</text></view
          ><view class="repeat-line"
            ><text>团购核销金额</text
            ><text>{{ money(data.coupons.amount) }}</text></view
          ></view
        >
        <view class="dashboard-card card"
          ><view class="dashboard-card-heading"
            ><text>服务趋势</text><text>最近 7 个有记录日期</text></view
          ><view v-if="data.trend.length" class="trend-chart"
            ><view
              v-for="item in data.trend"
              :key="item.date"
              class="trend-column"
              ><view class="bar-area"
                ><i
                  :style="{
                    height: `${Math.max(10, (item.total / Math.max(...data.trend.map((row) => row.total))) * 100)}%`,
                  }"
                ></i></view
              ><text>{{ item.total }}</text
              ><text>{{ item.date.slice(5) }}</text></view
            ></view
          ><view v-else class="chart-empty"
            >完成到店服务后，这里会展示趋势</view
          ></view
        >
      </view>
      <view class="section"
        ><view class="section-heading"
          ><text class="section-title">会员服务</text></view
        ><view class="action-grid"
          ><button
            class="action-item interactive"
            @click="go('/pages/admin/members')"
          >
            <AppIcon name="Crown" :size="23" /><text>会员运营</text
            ><text>等级、积分与权益</text></button
          ><button
            class="action-item interactive"
            @click="go('/pages/admin/verify')"
          >
            <AppIcon name="ScanLine" :size="23" /><text>到店核销</text
            ><text>验券与积分累计</text></button
          ><button
            class="action-item interactive"
            @click="go('/pages/admin/leads')"
          >
            <AppIcon name="MessageCircle" :size="23" /><text>咨询关怀</text
            ><text>{{ data?.leads?.pending || 0 }} 条待跟进</text></button
          ><button
            class="action-item interactive"
            @click="go('/pages/admin/customers')"
          >
            <AppIcon name="UsersRound" :size="23" /><text>客户档案</text
            ><text>服务记录与补录</text>
          </button></view
        ></view
      >
      <view v-if="data && account?.role === 'admin' && !storeId" class="section"
        ><view class="section-heading"
          ><text class="section-title">各门店会员比较</text
          ><text class="small muted">客户 / 到店 / 消费</text></view
        ><view class="comparison-table card"
          ><view
            v-for="store in data.storeComparison"
            :key="store.id"
            class="comparison-row"
            ><text>{{ store.name.replace("小室里 · ", "") }}</text
            ><text>{{ store.customers }} / {{ store.visits || 0 }}</text
            ><text>{{ money(store.spend) }}</text></view
          ></view
        ></view
      >
    </view>
  </view>
</template>

<style scoped lang="scss">
.dashboard-page {
  background: #F8F5EC;
}
.dashboard-content {
  max-width: 1000px;
}
.dashboard-welcome {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 5px 0 18px;
}
.dashboard-welcome > view {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.dashboard-welcome > view text:first-child {
  font-family: "Songti SC", serif;
  font-size: 20px;
}
.dashboard-welcome > view text:last-child {
  font-size: 10px;
  color: #8b9389;
}
.date-label {
  font-size: 10px;
  color: #8a9389;
}
.store-filter {
  display: flex;
  align-items: center;
  gap: 8px;
  background: white;
  border: 1px solid #e0e5db;
  padding: 11px 13px;
  margin-bottom: 12px;
  color: #647057;
  font-size: 11px;
}
.store-filter picker {
  flex: 1;
}
.store-filter picker view {
  display: flex;
  justify-content: space-between;
}
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.metric-card {
  padding: 16px;
  background: #FFFEF8;
  border: 1px solid #e0e4d8;
  border-radius: 0;
  color: #46563b;
}
.metric-card > view {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
}
.metric-number {
  display: block;
  font-size: 31px;
  font-family: Georgia, "Songti SC", serif;
  margin: 13px 0 8px;
}
.metric-number text {
  font-size: 14px;
}
.money-number {
  font-size: 24px;
}
.metric-foot {
  font-size: 9px;
  color: #91998f;
}
.metric-card.dark {
  background: #4B4B40;
  color: white;
  border-color: #4B4B40;
}
.metric-card.dark .metric-foot {
  color: rgba(255, 255, 255, 0.6);
}
.metric-card.accent {
  background: #eee9df;
  border-color: #e5ded2;
  color: #725f48;
}
.dashboard-grid {
  display: grid;
  gap: 12px;
  margin-top: 12px;
}
.dashboard-card {
  padding: 17px;
}
.dashboard-card-heading {
  display: flex;
  justify-content: space-between;
  margin-bottom: 18px;
  font-size: 13px;
  font-weight: 600;
}
.dashboard-card-heading text:last-child {
  font-size: 9px;
  color: #969d93;
  font-weight: 400;
}
.funnel-row {
  display: grid;
  grid-template-columns: 72px 1fr 25px;
  align-items: center;
  gap: 8px;
  font-size: 10px;
  color: #67776c;
  margin: 13px 0;
}
.funnel-row > view {
  height: 7px;
  background: #edf0e9;
}
.funnel-row i {
  display: block;
  height: 100%;
  min-width: 3px;
  background: #748264;
}
.funnel-row i.amber {
  background: #b5a071;
}
.repeat-line {
  border-top: 1px solid #e8ebe4;
  margin-top: 17px;
  padding-top: 14px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
}
.repeat-line text:last-child {
  font-size: 16px;
  color: #536344;
}
.trend-chart {
  height: 160px;
  display: flex;
  align-items: stretch;
  gap: 8px;
}
.trend-column {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  font-size: 9px;
  color: #849086;
}
.bar-area {
  height: 110px;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.bar-area i {
  display: block;
  width: 15px;
  background: #859474;
  border-radius: 2px 2px 0 0;
}
.chart-empty {
  height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #969e94;
  font-size: 11px;
}
.action-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.action-item {
  background: #FFFEF8;
  border: 1px solid #e0e5dc;
  border-radius: 0;
  padding: 18px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  color: #536344;
  text-align: left;
}
.action-item text:nth-child(2) {
  font-size: 13px;
  font-weight: 600;
}
.action-item text:last-child {
  font-size: 9px;
  color: #8c958b;
}
.comparison-table {
  padding: 0 15px;
}
.comparison-row {
  display: grid;
  grid-template-columns: 1fr 85px 65px;
  padding: 15px 0;
  border-bottom: 1px solid #e8ebe4;
  font-size: 11px;
}
.comparison-row:last-child {
  border: 0;
}
.comparison-row text:nth-child(2),
.comparison-row text:last-child {
  text-align: right;
  color: #566548;
}
@media (min-width: 760px) {
  .metrics-grid {
    grid-template-columns: repeat(4, 1fr);
  }
  .dashboard-grid {
    grid-template-columns: 1fr 1fr;
  }
  .action-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
