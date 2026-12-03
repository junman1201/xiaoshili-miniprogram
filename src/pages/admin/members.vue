<script setup>
import { computed, ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import EmptyState from "../../components/EmptyState.vue";
import { request, toast } from "../../api.js";
import { staffAccount } from "../../admin.js";
import { money } from "../../store.js";

const account = ref(null);
const tab = ref("members");
const rows = ref([]);
const claims = ref([]);
const search = ref("");
const selected = ref(null);
const points = ref("");
const note = ref("");
const saving = ref(false);
const benefitNames = { welcome: "新友入会礼", birthday: "生日月关怀" };
const totalVisits = computed(() =>
  rows.value.reduce((sum, item) => sum + (item.visits || 0), 0),
);
const totalPoints = computed(() =>
  rows.value.reduce((sum, item) => sum + (item.points || 0), 0),
);

onLoad(() => {
  account.value = staffAccount();
  if (account.value) load();
});
async function load() {
  try {
    const [members, benefits] = await Promise.all([
      request(`/admin/members?search=${search.value}`),
      request("/admin/benefits"),
    ]);
    rows.value = members;
    claims.value = benefits;
  } catch (error) {
    toast(error.message);
  }
}
function adjust(item) {
  selected.value = selected.value?.user_id === item.user_id ? null : item;
  points.value = "";
  note.value = "";
}
async function savePoints() {
  if (!selected.value) return;
  saving.value = true;
  try {
    await request(`/admin/members/${selected.value.user_id}/points`, {
      method: "POST",
      data: { points: Number(points.value), note: note.value },
    });
    toast("积分调整已记录", "success");
    selected.value = null;
    await load();
  } catch (error) {
    toast(error.message);
  } finally {
    saving.value = false;
  }
}
function useBenefit(item) {
  uni.showModal({
    title: "核销会员权益",
    content: `${item.name} · ${benefitNames[item.benefit_code] || item.benefit_code} · ${item.claim_code}`,
    confirmText: "确认使用",
    success: async (result) => {
      if (!result.confirm) return;
      try {
        await request(`/admin/benefits/${item.id}/use`, {
          method: "POST",
          data: {},
        });
        toast("权益已核销", "success");
        load();
      } catch (error) {
        toast(error.message);
      }
    },
  });
}
</script>

<template>
  <view class="page member-admin-page">
    <AppHeader title="会员运营" subtitle="MEMBERSHIP CARE" />
    <AdminNav active="members" :role="account?.role" />
    <view class="member-admin-tabs"
      ><button :class="{ active: tab === 'members' }" @click="tab = 'members'">
        会员与积分</button
      ><button
        :class="{ active: tab === 'benefits' }"
        @click="tab = 'benefits'"
      >
        权益核销
        <text>{{
          claims.filter((item) => item.status === "claimed").length
        }}</text>
      </button></view
    >
    <view class="content member-admin-content">
      <view class="member-stats"
        ><view
          ><text>{{ rows.length }}</text
          ><text>会员</text></view
        ><view
          ><text>{{ totalVisits }}</text
          ><text>累计到店</text></view
        ><view
          ><text>{{ totalPoints }}</text
          ><text>当前积分</text></view
        ></view
      >
      <view v-if="tab === 'members'">
        <view class="member-search"
          ><AppIcon name="Search" :size="17" /><input
            v-model="search"
            type="number"
            placeholder="手机号或尾号"
            @confirm="load"
          /><button @click="load">查询</button></view
        >
        <view class="member-rule-note"
          ><AppIcon name="Crown" :size="17" /><text
            >等级按近 12
            个月有效消费自动计算。积分调整必须填写原因并留存记录。</text
          ></view
        >
        <view v-if="rows.length" class="member-admin-list">
          <view
            v-for="item in rows"
            :key="item.user_id"
            class="member-admin-card card"
          >
            <view class="member-admin-heading"
              ><view class="member-monogram">{{ item.name.slice(0, 1) }}</view
              ><view
                ><text
                  >{{ item.name }} <text>{{ item.level.name }}</text></text
                ><text>{{ item.phone }} · {{ item.member_no }}</text></view
              ><button @click="adjust(item)">
                <AppIcon name="Plus" :size="14" />调积分
              </button></view
            >
            <view class="member-admin-metrics"
              ><view
                ><text>{{ money(item.spend) }}</text
                ><text>累计消费</text></view
              ><view
                ><text>{{ item.visits }}</text
                ><text>到店次数</text></view
              ><view
                ><text>{{ item.points }}</text
                ><text>可用积分</text></view
              ><view
                ><text>{{ item.level.multiplier }}×</text
                ><text>积分倍数</text></view
              ></view
            >
            <view v-if="selected?.user_id === item.user_id" class="adjust-panel"
              ><view class="adjust-field"
                ><text>调整积分</text
                ><input
                  v-model="points"
                  type="number"
                  placeholder="正数增加，负数扣减" /></view
              ><view class="adjust-field"
                ><text>调整原因</text
                ><input
                  v-model="note"
                  placeholder="必填，如：活动奖励补录" /></view
              ><view class="adjust-actions"
                ><button @click="selected = null">取消</button
                ><button :disabled="saving" @click="savePoints">
                  确认调整
                </button></view
              ></view
            >
          </view>
        </view>
        <EmptyState
          v-else
          icon="UserRound"
          title="暂无会员"
          description="用户在会员页免费入会后，资料会显示在这里。"
        />
      </view>
      <view v-else class="benefit-admin-list">
        <view class="benefit-admin-note"
          >核对会员姓名、权益码与门店后再确认使用。已使用记录永久保留。</view
        >
        <view v-if="claims.length" class="claim-list"
          ><view v-for="item in claims" :key="item.id" class="claim-card card"
            ><view class="claim-top"
              ><text
                class="status"
                :class="item.status === 'used' ? 'arrived' : 'pending'"
                >{{ item.status === "used" ? "已使用" : "待使用" }}</text
              ><text>{{ item.store_name }}</text></view
            ><text class="claim-title">{{
              benefitNames[item.benefit_code] || item.benefit_code
            }}</text
            ><text class="claim-user">{{ item.name }} · {{ item.phone }}</text
            ><view class="claim-code">{{ item.claim_code }}</view
            ><view class="claim-meta"
              ><text>有效期至 {{ item.expires_on }}</text
              ><text v-if="item.used_at"
                >使用于 {{ item.used_at }} · {{ item.operator_name }}</text
              ></view
            ><button
              v-if="item.status === 'claimed'"
              class="primary-button full-button"
              @click="useBenefit(item)"
            >
              确认使用
            </button></view
          ></view
        >
        <EmptyState
          v-else
          icon="Gift"
          title="暂无权益凭证"
          description="会员领取权益后，可在这里完成门店核销。"
        />
      </view>
    </view>
  </view>
</template>

<style scoped>
.member-admin-page {
  background: #F8F5EC;
}
.member-admin-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: #FFFBF0;
}
.member-admin-tabs button {
  height: 47px;
  font-size: 12px;
  color: #8d9587;
  border-bottom: 2px solid transparent;
}
.member-admin-tabs button.active {
  color: #596548;
  border-bottom-color: #596548;
}
.member-admin-tabs button text {
  font-size: 9px;
}
.member-admin-content {
  max-width: 850px;
}
.member-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 17px;
  background: #4B4B40;
  color: white;
}
.member-stats view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  border-right: 1px solid rgba(255, 255, 255, 0.18);
}
.member-stats view:last-child {
  border: 0;
}
.member-stats view text:first-child {
  font-family: Georgia, serif;
  font-size: 24px;
}
.member-stats view text:last-child {
  font-size: 9px;
  opacity: 0.65;
}
.member-search {
  display: flex;
  align-items: center;
  gap: 9px;
  background: white;
  border: 1px solid #dfe3d7;
  padding: 8px 12px;
  margin-top: 15px;
}
.member-search input {
  flex: 1;
  height: 30px;
}
.member-search button {
  font-size: 11px;
  color: #596548;
}
.member-rule-note {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 13px 0;
  color: #89917f;
  font-size: 10px;
  line-height: 1.7;
}
.member-admin-list {
  display: grid;
  gap: 12px;
}
.member-admin-card {
  padding: 16px;
}
.member-admin-heading {
  display: flex;
  align-items: center;
  gap: 11px;
}
.member-monogram {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #e8ecdf;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5c6a48;
  font-family: "Songti SC", serif;
  font-size: 18px;
}
.member-admin-heading > view:nth-child(2) {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.member-admin-heading > view:nth-child(2) > text:first-child {
  font-size: 13px;
  font-weight: 600;
}
.member-admin-heading > view:nth-child(2) > text:first-child text {
  font-size: 9px;
  color: #78865e;
  margin-left: 5px;
}
.member-admin-heading > view:nth-child(2) > text:last-child {
  font-size: 9px;
  color: #92998b;
}
.member-admin-heading > button {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #596548;
  font-size: 10px;
}
.member-admin-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #e5e8de;
}
.member-admin-metrics view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.member-admin-metrics view text:first-child {
  font-size: 12px;
  color: #5c694c;
}
.member-admin-metrics view text:last-child {
  font-size: 8px;
  color: #969d8f;
}
.adjust-panel {
  margin-top: 16px;
  padding: 14px;
  background: #f0f2e9;
}
.adjust-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
}
.adjust-field text {
  font-size: 10px;
  color: #737e68;
}
.adjust-field input {
  height: 39px;
  background: white;
  padding: 0 10px;
  font-size: 11px;
}
.adjust-actions {
  display: flex;
  justify-content: flex-end;
  gap: 15px;
}
.adjust-actions button {
  font-size: 11px;
  color: #6b765e;
}
.adjust-actions button:last-child {
  padding: 8px 12px;
  background: #596548;
  color: white;
}
.benefit-admin-note {
  padding: 15px 0;
  font-size: 10px;
  color: #8b9384;
}
.claim-list {
  display: grid;
  gap: 12px;
}
.claim-card {
  padding: 16px;
}
.claim-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.claim-top > text:last-child {
  font-size: 9px;
  color: #92998b;
}
.claim-title {
  display: block;
  font-family: "Songti SC", serif;
  font-size: 18px;
  margin-top: 15px;
}
.claim-user {
  display: block;
  font-size: 11px;
  color: #74806c;
  margin-top: 8px;
}
.claim-code {
  padding: 14px;
  background: #eef1e7;
  font-family: monospace;
  font-size: 16px;
  letter-spacing: 1px;
  text-align: center;
  margin: 14px 0 10px;
}
.claim-meta {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 9px;
  color: #939b8d;
  margin-bottom: 13px;
}
</style>
