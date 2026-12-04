<script setup>
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import { request, toast } from "../../api.js";
import { DANGER_COLOR } from "../../config.js";
import { staffAccount } from "../../admin.js";
import { loadBootstrap } from "../../store.js";
const account = ref(null);
const stores = ref([]);
const accounts = ref([]);
const tab = ref("stores");
const accountForm = ref(null);
const storeForm = ref(null);
const blankAccount = {
  username: "",
  password: "",
  name: "",
  role: "staff",
  storeId: 1,
};
const blankStore = {
  name: "",
  district: "",
  address: "",
  phone: "",
  hours: "",
  traffic: "",
  ranking: "",
  latitude: null,
  longitude: null,
  dianping_url: "",
};
onLoad(() => {
  account.value = staffAccount();
  if (account.value) load();
});
async function load() {
  try {
    const result = await request("/admin/stores");
    stores.value = result.stores.map((item) => ({
      ...item,
      closedInput: item.closed_dates.join(","),
    }));
    accounts.value = result.accounts;
  } catch (error) {
    toast(error.message);
  }
}
async function saveStore(store) {
  try {
    await request(`/admin/stores/${store.id}`, {
      method: "PATCH",
      data: {
        name: store.name,
        district: store.district,
        address: store.address,
        phone: store.phone,
        hours: store.hours,
        traffic: store.traffic,
        latitude: store.latitude,
        longitude: store.longitude,
        dianping_url: store.dianping_url,
        closedDates: store.closedInput
          ? store.closedInput
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean)
          : [],
        ranking: store.ranking,
      },
    });
    toast("门店配置已保存", "success");
    await loadBootstrap(true);
  } catch (error) {
    toast(error.message);
  }
}
async function createStore() {
  try {
    await request("/admin/stores", { method: "POST", data: storeForm.value });
    toast("门店已创建", "success");
    storeForm.value = null;
    await load();
    await loadBootstrap(true);
  } catch (error) {
    toast(error.message);
  }
}
function deleteDisabledReason(store) {
  if (stores.value.length <= 1) return "至少需保留一家门店";
  if (store.active && stores.value.filter((item) => item.active).length <= 1)
    return "至少需保留一家启用门店";
  return "";
}
function deleteStore(store) {
  const reason = deleteDisabledReason(store);
  if (reason) return toast(reason);
  uni.showModal({
    title: "删除门店",
    content: `确认删除「${store.name}」？删除后不可恢复。`,
    confirmText: "删除",
    confirmColor: DANGER_COLOR,
    success: async (result) => {
      if (!result.confirm) return;
      try {
        await request(`/admin/stores/${store.id}`, { method: "DELETE" });
        toast("门店已删除", "success");
        await load();
        await loadBootstrap(true);
      } catch (error) {
        toast(error.message);
      }
    },
  });
}
async function createAccount() {
  try {
    await request("/admin/accounts", {
      method: "POST",
      data: accountForm.value,
    });
    toast("账号已创建", "success");
    accountForm.value = null;
    load();
  } catch (error) {
    toast(error.message);
  }
}
async function toggleAccount(item) {
  try {
    await request(`/admin/accounts/${item.id}`, {
      method: "PATCH",
      data: { active: item.active ? 0 : 1 },
    });
    load();
  } catch (error) {
    toast(error.message);
  }
}
</script>
<template>
  <view class="page"
    ><AppHeader title="门店与账号" subtitle="ORGANIZATION" /><AdminNav
      active="stores"
      :role="account?.role"
    /><view v-if="account?.role === 'admin'" class="org-tabs"
      ><button :class="{ active: tab === 'stores' }" @click="tab = 'stores'">
        门店配置</button
      ><button
        :class="{ active: tab === 'accounts' }"
        @click="tab = 'accounts'"
      >
        账号权限
      </button></view
    ><view class="content org-content">
      <view v-if="tab === 'stores'"
        ><view v-if="account?.role === 'admin'" class="org-toolbar"
          ><text>共 {{ stores.length }} 家门店</text
          ><button
            class="primary-button"
            @click="storeForm = { ...blankStore }"
          >
            <AppIcon name="Plus" :size="15" />新增门店
          </button></view
        >
        <view class="org-store-list"
          ><view v-for="store in stores" :key="store.id" class="org-store card"
            ><view class="org-store-heading"
              ><view
                ><text>{{ store.name }}</text
                ><text>{{ store.district }}</text></view
              ><AppIcon name="Store" :size="21" /></view
            ><view class="field"
              ><text class="field-label">门店名称</text
              ><input v-model="store.name" class="input" /></view
            ><view class="field"
              ><text class="field-label">区域与商圈</text
              ><input v-model="store.district" class="input" /></view
            ><view class="field"
              ><text class="field-label">详细地址</text
              ><textarea v-model="store.address" class="textarea" /></view
            ><view class="field"
              ><text class="field-label">联系电话</text
              ><input
                v-model="store.phone"
                class="input"
                placeholder="未公开可留空" /></view
            ><view class="field"
              ><text class="field-label">营业时段</text
              ><input
                v-model="store.hours"
                class="input"
                placeholder="未确认可留空，如 10:00-21:00" /></view
            ><view class="store-coordinate-grid"
              ><view class="field"
                ><text class="field-label">导航纬度（GCJ-02）</text
                ><input v-model="store.latitude" type="digit" class="input" /></view
              ><view class="field"
                ><text class="field-label">导航经度（GCJ-02）</text
                ><input v-model="store.longitude" type="digit" class="input" /></view
            ></view>
            <view class="field"
              ><text class="field-label">交通说明</text
              ><textarea v-model="store.traffic" class="textarea" /></view
            ><view class="field"
              ><text class="field-label">大众点评链接</text
              ><input
                v-model="store.dianping_url"
                class="input"
                placeholder="可填写门店直达 HTTPS 链接" /></view
            ><view class="field"
              ><text class="field-label">临时闭店日期</text
              ><input
                v-model="store.closedInput"
                class="input"
                placeholder="多个日期用英文逗号分隔，如 2026-12-08" /></view
            ><view class="field"
              ><text class="field-label">展示标签（可选）</text
              ><input v-model="store.ranking" class="input" /></view
            ><button
              class="primary-button full-button"
              @click="saveStore(store)"
            >
              保存本店配置
            </button><button
              v-if="account?.role === 'admin'"
              class="danger-button full-button store-delete-button"
              :disabled="!!deleteDisabledReason(store)"
              @click="deleteStore(store)"
            >
              删除门店
            </button><text
              v-if="account?.role === 'admin' && deleteDisabledReason(store)"
              class="store-delete-hint"
              >{{ deleteDisabledReason(store) }}</text
            ></view
          ></view
        >
      </view>
      <view v-else
        ><view class="org-toolbar"
          ><text>账号按角色与门店隔离</text
          ><button
            class="primary-button"
            @click="accountForm = { ...blankAccount, storeId: stores[0]?.id }"
          >
            <AppIcon name="Plus" :size="15" />新增账号
          </button></view
        ><view class="account-list card"
          ><view v-for="item in accounts" :key="item.id" class="account-row"
            ><view class="account-icon"
              ><AppIcon name="UserRound" :size="18" /></view
            ><view
              ><text>{{ item.name }} · {{ item.username }}</text
              ><text
                >{{
                  item.role === "admin"
                    ? "总部运营"
                    : item.role === "manager"
                      ? "店长"
                      : "店员"
                }}
                ·
                {{
                  item.role === "admin"
                    ? "全部门店"
                    : stores.find((s) => s.id === item.store_id)?.name
                }}</text
              ></view
            ><button
              :class="{ stopped: !item.active }"
              @click="toggleAccount(item)"
            >
              {{ item.active ? "启用中" : "已停用" }}
            </button></view
          ></view
        ></view
      >
    </view>
    <view v-if="storeForm" class="modal-mask"
      ><view class="org-editor card"
        ><view class="editor-title"
          ><text>新增门店</text
          ><button @click="storeForm = null">
            <AppIcon name="X" :size="18" /></button></view
        ><view class="field"
          ><text class="field-label">门店名称</text
          ><input v-model="storeForm.name" class="input" /></view
        ><view class="field"
          ><text class="field-label">商圈</text
          ><input
            v-model="storeForm.district"
            class="input"
            placeholder="南山区 · 海岸城" /></view
        ><view class="field"
          ><text class="field-label">详细地址</text
          ><input v-model="storeForm.address" class="input" /></view
        ><view class="field"
          ><text class="field-label">联系电话</text
          ><input v-model="storeForm.phone" class="input" /></view
        ><view class="field"
          ><text class="field-label">营业时间</text
          ><input v-model="storeForm.hours" class="input" /></view
        ><view class="store-coordinate-grid"
          ><view class="field"
            ><text class="field-label">导航纬度</text
            ><input v-model="storeForm.latitude" type="digit" class="input" /></view
          ><view class="field"
            ><text class="field-label">导航经度</text
            ><input v-model="storeForm.longitude" type="digit" class="input" /></view
        ></view>
        <view class="field"
          ><text class="field-label">大众点评链接</text
          ><input v-model="storeForm.dianping_url" class="input" /></view
        ><view class="field"
          ><text class="field-label">交通说明</text
          ><textarea v-model="storeForm.traffic" class="textarea" /></view
        ><button class="primary-button full-button" @click="createStore">
          创建门店
        </button></view
      ></view
    >
    <view v-if="accountForm" class="modal-mask"
      ><view class="org-editor card"
        ><view class="editor-title"
          ><text>新增工作账号</text
          ><button @click="accountForm = null">
            <AppIcon name="X" :size="18" /></button></view
        ><view class="field"
          ><text class="field-label">登录账号</text
          ><input
            v-model="accountForm.username"
            class="input"
            placeholder="4–20 位字母或数字" /></view
        ><view class="field"
          ><text class="field-label">初始密码</text
          ><input
            v-model="accountForm.password"
            class="input"
            placeholder="至少 8 位" /></view
        ><view class="field"
          ><text class="field-label">姓名</text
          ><input v-model="accountForm.name" class="input" /></view
        ><view class="field"
          ><text class="field-label">角色</text
          ><picker
            :range="['staff', 'manager', 'admin']"
            @change="
              accountForm.role = ['staff', 'manager', 'admin'][
                $event.detail.value
              ]
            "
            ><view class="picker-input">{{ accountForm.role }}</view></picker
          ></view
        ><view v-if="accountForm.role !== 'admin'" class="field"
          ><text class="field-label">所属门店</text
          ><picker
            :range="stores"
            range-key="name"
            @change="accountForm.storeId = stores[$event.detail.value].id"
            ><view class="picker-input">{{
              stores.find((s) => s.id === accountForm.storeId)?.name
            }}</view></picker
          ></view
        ><button class="primary-button full-button" @click="createAccount">
          创建账号
        </button></view
      ></view
    >
  </view>
</template>
<style scoped>
.org-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: var(--color-surface);
}
.org-tabs button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  line-height: 1.4;
  height: 45px;
  font-size: 12px;
  color: var(--muted);
  border-bottom: 2px solid transparent;
}
.org-tabs button.active {
  color: var(--brand);
  border-bottom-color: var(--brand);
}
.org-content {
  max-width: 800px;
}
.org-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  font-size: 12px;
}
.org-toolbar button {
  min-height: 37px;
  padding: 0 13px;
  font-size: 11px;
}
.org-store-list {
  display: grid;
  gap: 14px;
}
.org-store {
  padding: 18px;
}
.store-delete-button {
  margin-top: 10px;
}
.store-delete-button[disabled] {
  opacity: 0.5;
  cursor: not-allowed;
}
.store-delete-hint {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: var(--color-danger);
  text-align: center;
}
.org-store-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--brand);
}
.org-store-heading > view {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.org-store-heading > view text:first-child {
  font-size: 16px;
  font-weight: 600;
}
.org-store-heading > view text:last-child {
  font-size: 10px;
  color: var(--faint);
}
.org-address {
  display: block;
  font-size: 11px;
  color: var(--muted);
  line-height: 1.7;
  margin: 14px 0 20px;
}
.store-coordinate-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.account-list {
  padding: 0 15px;
}
.account-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 15px 0;
  border-bottom: 1px solid var(--line);
}
.account-row:last-child {
  border: 0;
}
.account-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--color-bg-warm);
  color: var(--accent-strong);
  display: flex;
  align-items: center;
  justify-content: center;
}
.account-row > view:nth-child(2) {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.account-row > view:nth-child(2) text:first-child {
  font-size: 12px;
}
.account-row > view:nth-child(2) text:last-child {
  font-size: 9px;
  color: var(--faint);
}
.account-row > button {
  font-size: 10px;
  color: var(--brand);
}
.account-row > button.stopped {
  color: var(--color-danger);
}
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: var(--color-mask);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.org-editor {
  width: 100%;
  max-width: 550px;
  max-height: 90vh;
  overflow-y: auto;
  padding: 22px 20px calc(22px + env(safe-area-inset-bottom));
  border-radius: 10px 10px 0 0;
}
.editor-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: "Songti SC", serif;
  font-size: 21px;
  margin-bottom: 22px;
}
</style>
