<script setup>
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import EmptyState from "../../components/EmptyState.vue";
import { request, toast } from "../../api.js";
import { staffAccount } from "../../admin.js";
const account = ref(null);
const rows = ref([]);
const filter = ref("all");
const overdue = item => item.status === "pending" && Date.now()-Date.parse(item.created_at.replace(" ","T")+"Z") > 24*3600000;
const labels = {
  pending: "待跟进",
  contacted: "已联系",
  arrived: "已到店",
  invalid: "无效",
};
onLoad(() => {
  account.value = staffAccount();
  if (account.value) load();
});
async function load() {
  try {
    rows.value = (await request("/admin/leads")).map((item) => ({
      ...item,
      editNotes: "",
      history: [],
      expanded: false,
    }));
  } catch (error) {
    toast(error.message);
  }
}
function filtered() {
  return filter.value === "all"
    ? rows.value
    : rows.value.filter((item) => item.status === filter.value);
}
async function showContact(item) {
  try { const contact = await request(`/admin/leads/${item.id}/contact`); item.phone = contact.phone; item.contactShown = true; }
  catch (error) { toast(error.message); }
}
function call(item) { uni.makePhoneCall({ phoneNumber:item.phone, fail:()=>toast('无法拨号，请使用显示的电话联系') }); }
async function follow(item, status) {
  try {
    await request(`/admin/leads/${item.id}/followups`, {
      method: "POST",
      data: { status, notes: item.editNotes },
    });
    toast("跟进已记录", "success");
    load();
  } catch (error) {
    toast(error.message);
  }
}
async function history(item) {
  item.expanded = !item.expanded;
  if (item.expanded) {
    try {
      item.history = await request(`/admin/leads/${item.id}/followups`);
    } catch (error) {
      toast(error.message);
    }
  }
}
</script>
<template>
  <view class="page">
    <AppHeader title="线索跟进" subtitle="LEAD PIPELINE" />
    <AdminNav active="leads" :role="account?.role" />
    <view class="content lead-content">
      <view v-if="rows.some(overdue)" class="notice">{{ rows.filter(overdue).length }} 条咨询超过 24 小时未跟进，请优先处理。</view>
      <view class="lead-summary"
        ><view
          ><text>{{ rows.length }}</text
          ><text>全部线索</text></view
        ><view
          ><text>{{
            rows.filter((item) => item.status === "pending").length
          }}</text
          ><text>待跟进</text></view
        ><view
          ><text>{{
            rows.filter((item) => item.status === "arrived").length
          }}</text
          ><text>已转化</text></view
        ></view
      >
      <scroll-view scroll-x class="filter-scroll"
        ><view class="filter-row"
          ><button
            v-for="(label, key) in { all: '全部', ...labels }"
            :key="key"
            :class="{ active: filter === key }"
            @click="filter = key"
          >
            {{ label }}
          </button></view
        ></scroll-view
      >
      <view v-if="filtered().length" class="lead-list">
        <view v-for="item in filtered()" :key="item.id" class="lead-card card">
          <view class="lead-top"
            ><view
              ><text class="lead-name">{{ item.name }}</text
              ><text>{{ item.phone }}</text><button v-if="!item.contactShown" class="contact-button" @click="showContact(item)">查看联系电话</button><button v-else class="contact-button" @click="call(item)">拨打电话</button></view
            ><text class="status" :class="item.status">{{
              labels[item.status]
            }}</text></view
          >
          <view class="lead-details"
            ><text>意向：{{ item.service_name || "待沟通" }}</text
            ><text>门店：{{ item.store_name }}</text
            ><text>联系：{{ item.contact_time || "随时" }}</text></view
          >
          <text v-if="overdue(item)" class="lead-note">待跟进已超过 24 小时</text>
          <text v-if="item.notes" class="lead-note">“{{ item.notes }}”</text>
          <view class="follow-input"
            ><input v-model="item.editNotes" placeholder="记录本次沟通结果"
          /></view>
          <view class="follow-actions"
            ><button
              v-for="status in ['contacted', 'arrived', 'invalid']"
              :key="status"
              :disabled="item.status === status"
              @click="follow(item, status)"
            >
              {{ labels[status] }}
            </button></view
          >
          <button class="history-button" @click="history(item)">
            <AppIcon name="Clock3" :size="13" />跟进历史<AppIcon
              :name="item.expanded ? 'ChevronDown' : 'ChevronRight'"
              :size="13"
            />
          </button>
          <view v-if="item.expanded" class="history-list"
            ><view v-for="record in item.history" :key="record.id"
              ><text>{{ labels[record.status] }}</text
              ><text>{{ record.notes || "状态更新" }}</text
              ><text
                >{{ record.created_at }} ·
                {{ record.account_name || "用户" }}</text
              ></view
            ></view
          >
        </view>
      </view>
      <EmptyState
        v-else
        icon="MessageCircle"
        title="暂无相关线索"
        description="用户提交咨询后，可在这里完成跟进与转化。"
      />
    </view>
  </view>
</template>
<style scoped>
.contact-button { min-height:44px; font-size:12px; color:var(--brand); text-decoration:underline; }
.lead-content {
  max-width: 850px;
}
.lead-summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 15px;
  background: var(--color-primary);
  color: var(--color-on-primary);
  border-radius: 5px;
}
.lead-summary view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  border-right: 1px solid rgba(255, 255, 255, 0.15);
}
.lead-summary view:last-child {
  border: 0;
}
.lead-summary view text:first-child {
  font-family: "Songti SC", serif;
  font-size: 24px;
}
.lead-summary view text:last-child {
  font-size: 9px;
  opacity: 0.65;
}
.filter-scroll {
  white-space: nowrap;
  margin: 15px 0;
}
.filter-row {
  display: inline-flex;
  gap: 7px;
}
.filter-row button {
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 16px;
  font-size: 11px;
  color: var(--muted);
}
.filter-row button.active {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border-color: var(--color-primary);
}
.lead-list {
  display: grid;
  gap: 12px;
}
.lead-card {
  padding: 17px;
}
.lead-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.lead-top > view {
  display: flex;
  align-items: center;
  gap: 12px;
}
.lead-name {
  font-size: 16px;
  font-weight: 600;
}
.lead-top > view text:last-child {
  font-size: 11px;
  color: var(--muted);
}
.lead-details {
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 11px;
  color: var(--muted);
  margin-top: 14px;
}
.lead-note {
  display: block;
  padding: 10px;
  background: var(--color-bg-warm);
  font-size: 11px;
  line-height: 1.7;
  color: var(--muted);
  margin-top: 12px;
}
.follow-input input {
  height: 40px;
  background: var(--color-bg-warm);
  padding: 0 11px;
  margin-top: 13px;
  font-size: 11px;
  border-radius: 0;
}
.follow-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 10px;
}
.follow-actions button {
  height: 34px;
  border: 1px solid var(--line-strong);
  border-radius: 0;
  color: var(--brand);
  font-size: 11px;
}
.follow-actions button[disabled] {
  opacity: 0.35;
}
.history-button {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  color: var(--faint);
  margin-top: 14px;
}
.history-list {
  border-left: 1px solid var(--line);
  margin: 12px 0 0 4px;
  padding-left: 13px;
}
.history-list view {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 0;
}
.history-list view text:first-child {
  font-size: 11px;
  font-weight: 600;
}
.history-list view text:nth-child(2) {
  font-size: 11px;
  color: var(--muted);
}
.history-list view text:last-child {
  font-size: 9px;
  color: var(--faint);
}
@media (min-width: 760px) {
  .lead-list {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
