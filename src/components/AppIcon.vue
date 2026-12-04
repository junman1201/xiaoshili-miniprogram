<script setup>
import { computed } from "vue";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Crown,
  ExternalLink,
  FileText,
  Gift,
  Home,
  Image,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  MoreHorizontal,
  Phone,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  TicketCheck,
  UserRound,
  UsersRound,
  Video,
  WandSparkles,
  X,
} from "lucide-vue-next";

const props = defineProps({
  name: { type: String, default: "circle" },
  size: { type: [Number, String], default: 20 },
});
const icons = {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Crown,
  ExternalLink,
  FileText,
  Gift,
  Home,
  Image,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  MapPin,
  Menu,
  MessageCircle,
  Minus,
  MoreHorizontal,
  Phone,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  TicketCheck,
  UserRound,
  UsersRound,
  Video,
  WandSparkles,
  X,
};
const component = computed(() => icons[props.name] || CircleHelp);
const fallback = {
  ArrowLeft: "‹",
  ArrowRight: "›",
  CalendarDays: "日历",
  Check: "✓",
  ChevronDown: "⌄",
  ChevronRight: "›",
  Clock3: "时",
  FileText: "单",
  Home: "⌂",
  Image: "图",
  LayoutDashboard: "览",
  LoaderCircle: "…",
  MapPin: "址",
  MessageCircle: "问",
  Phone: "话",
  Plus: "+",
  QrCode: "码",
  ScanLine: "扫",
  Search: "查",
  Settings2: "设",
  ShieldCheck: "盾",
  Sparkles: "AI",
  Leaf: "叶",
  Sun: "光",
  Gift: "礼",
  Crown: "冠",
  Award: "章",
  BadgeCheck: "证",
  Store: "店",
  TicketCheck: "券",
  UserRound: "我",
  UsersRound: "客",
  Video: "影",
  WandSparkles: "创",
  X: "×",
};
</script>

<template>
  <view class="app-icon" :style="{ width: `${size}px`, height: `${size}px` }">
    <!-- #ifdef H5 -->
    <component :is="component" :size="Number(size)" :stroke-width="1.7" />
    <!-- #endif -->
    <!-- #ifndef H5 -->
    <image v-if="['CalendarDays','Store','MessageCircle'].includes(name)" :src="'/static/icons/'+name+'.png'" :style="{width:size+'px',height:size+'px'}" mode="aspectFit" />
    <text v-else
      class="app-icon-fallback"
      :style="{ fontSize: `${Math.min(Number(size), 16)}px` }"
      >{{ fallback[name] || "·" }}</text
    >
    <!-- #endif -->
  </view>
</template>

<style scoped>
.app-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.app-icon-fallback {
  line-height: 1;
  font-weight: 600;
}
</style>
