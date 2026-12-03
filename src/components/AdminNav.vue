<script setup>
import AppIcon from "./AppIcon.vue";
const props = defineProps({
  active: String,
  role: { type: String, default: "admin" },
});
const items = [
  {id:"activities",label:"活动内容",icon:"Gift",url:"/pages/admin/activities",admin:true},
  {id:"products",label:"产品介绍",icon:"Sparkles",url:"/pages/admin/products",admin:true},
  {id:"privacy",label:"隐私申请",icon:"ShieldCheck",url:"/pages/admin/privacy",admin:true},
  {
    id: "dashboard",
    label: "看板",
    icon: "LayoutDashboard",
    url: "/pages/admin/dashboard",
  },
  {
    id: "members",
    label: "会员",
    icon: "UserRound",
    url: "/pages/admin/members",
  },
  { id: "verify", label: "核销", icon: "ScanLine", url: "/pages/admin/verify" },
  {
    id: "customers",
    label: "客户",
    icon: "UsersRound",
    url: "/pages/admin/customers",
  },
  {
    id: "leads",
    label: "线索",
    icon: "MessageCircle",
    url: "/pages/admin/leads",
  },
  {
    id: "projects",
    label: "项目",
    icon: "FileText",
    url: "/pages/admin/projects",
    admin: true,
  },
  { id: "stores", label: "门店", icon: "Store", url: "/pages/admin/stores" },
];
function go(item) {
  if (item.id === props.active) return;
  uni.redirectTo({ url: item.url });
}
</script>
<template>
  <scroll-view scroll-x class="admin-nav" :show-scrollbar="false" enhanced>
    <view class="admin-nav-inner">
      <view
        v-for="item in items"
        v-show="!item.admin || role === 'admin'"
        :key="item.id"
        class="admin-nav-item"
        :class="{ active: active === item.id }"
        hover-class="nav-hover"
        @click="go(item)"
      >
        <AppIcon :name="item.icon" :size="17" /><text>{{ item.label }}</text>
      </view>
    </view>
  </scroll-view>
</template>
<style scoped>
.admin-nav {
  position: sticky;
  top: 0;
  z-index: 15;
  white-space: nowrap;
  background: #fff;
  border-bottom: 1px solid #e7e9e2;
  width: 100%;
}
.admin-nav-inner {
  display: inline-flex;
  padding: 8px 14px;
  gap: 4px;
  min-width: 100%;
  box-sizing: border-box;
}
.admin-nav-item {
  display: inline-flex;
  flex-shrink: 0;
  white-space: nowrap;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 36px;
  padding: 0 12px;
  font-size: 12px;
  color: #777f77;
  border-radius: 0;
}
.admin-nav-item.active {
  background: #e9f0ea;
  color: #302F2A;
  font-weight: 600;
}
</style>
