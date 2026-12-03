<script setup>
import ImageUpload from "../../components/ImageUpload.vue";
import { CARE_COLLECTIONS } from "../../data/service-collections.js";
import { ref } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import AdminNav from "../../components/AdminNav.vue";
import { request, toast } from "../../api.js";
import { SWITCH_COLOR } from "../../config.js";
import { staffAccount } from "../../admin.js";
import {
  loadBootstrap,
  serviceCategoryOptions,
  serviceDuration,
  servicePrice,
  coursePrice,
} from "../../store.js";
const collections = CARE_COLLECTIONS.map(item => item.name);
const account = ref(null);
const rows = ref([]);
const editing = ref(null);
const saving = ref(false);
const blank = {
  category: "塑形",
  collection: "科技减脂",
  active: 0,
  sort_order: 99,
  highlights: [],
  faqs: [],
  highlightsInput: "",
  faqInput: "",
  name: "",
  subtitle: "",
  price: 298,
  duration: 60,
  priceInput: "298",
  durationInput: "60",
  course_price: "",
  course_sessions: null,
  description: "",
  image: "/static/images/treatment.jpg",
};
onLoad(() => {
  account.value = staffAccount();
  if (account.value?.role !== "admin") {
    toast("项目管理仅限总部");
    uni.redirectTo({ url: "/pages/admin/dashboard" });
    return;
  }
  load();
});
async function load() {
  try {
    rows.value = await request("/admin/services");
  } catch (error) {
    toast(error.message);
  }
}
function edit(item) {
  editing.value = {
    ...JSON.parse(JSON.stringify(item)),
    highlightsInput: (item.highlights||[]).join("\n"),
    faqInput: (item.faqs||[]).map(f => f.q+"｜"+f.a).join("\n"),
    durationInput: (item.duration_options?.length ? item.duration_options : [item.duration]).join(","),
    priceInput: (item.price_options?.length ? item.price_options : [item.price]).join(","),
  };
}
async function save() {
  const durations = String(editing.value.durationInput)
    .split(/[,，/]/)
    .map((value) => Number(value.trim()))
    .filter((value) => value > 0);
  const prices = String(editing.value.priceInput)
    .split(/[,，/]/)
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value >= 0);
  if (!durations.length || !prices.length || ![1, durations.length].includes(prices.length)) {
    toast("请检查时长与会员价档位，多档价格需与时长顺序对应");
    return;
  }
  saving.value = true;
  try {
    const data = {
      ...editing.value,
      highlights: String(editing.value.highlightsInput||'').split('\n').map(s=>s.trim()).filter(Boolean),
      faqs: editing.value.faqs || [],
      duration: durations[0],
      price: prices[0],
      duration_options: durations,
      price_options: prices,
      course_sessions: editing.value.course_sessions
        ? Number(editing.value.course_sessions)
        : null,
    };
    if (editing.value.id)
      await request(`/admin/services/${editing.value.id}`, {
        method: "PATCH",
        data,
      });
    else
      await request("/admin/services", { method: "POST", data });
    toast("项目已保存", "success");
    editing.value = null;
    await load();
    await loadBootstrap(true);
  } catch (error) {
    toast(error.message);
  } finally {
    saving.value = false;
  }
}
async function toggle(item) {
  try {
    await request(`/admin/services/${item.id}`, {
      method: "PATCH",
      data: { active: item.active ? 0 : 1, revision:item.revision },
    });
    await load();
    await loadBootstrap(true);
  } catch (error) {
    toast(error.message);
  }
}
</script>
<template>
  <view class="page"
    ><AppHeader title="项目管理" subtitle="SERVICE CATALOG"
      ><button class="icon-button" @click="editing = JSON.parse(JSON.stringify(blank))">
        <AppIcon name="Plus" :size="19" /></button></AppHeader
    ><AdminNav active="projects" :role="account?.role" /><view
      class="content project-content"
    >
      <view class="notice"
        >总部维护图片、详情、价格、常见问题和四大护理归属。新增默认草稿，开启发布后顾客可见。下架不影响历史记录。</view
      >
      <view class="project-toolbar"
        ><text>{{ rows.length }} 个项目</text
        ><button class="primary-button" @click="editing = JSON.parse(JSON.stringify(blank))">
          <AppIcon name="Plus" :size="15" />新增项目
        </button></view
      >
      <view class="admin-project-list"
        ><view
          v-for="item in rows"
          :key="item.id"
          class="admin-project-card card"
          :class="{ inactive: !item.active }"
          ><image :src="item.image" mode="aspectFill" /><view
            class="admin-project-info"
            ><view
              ><text class="admin-project-name">{{ item.name }}</text
              ><text class="tag">{{ item.category }}</text></view
            ><text>{{ servicePrice(item) }} · {{ serviceDuration(item) }}</text
            ><text>{{ coursePrice(item) || item.subtitle }}</text></view
          ><view class="project-actions"
            ><button @click="edit(item)">编辑</button
            ><button :class="{ offline: !item.active }" @click="toggle(item)">
              {{ item.active ? "下架" : "上架" }}
            </button></view
          ></view
        ></view
      >
    </view>
    <view v-if="editing" class="modal-mask" @click.self="editing = null"
      ><view class="project-editor"
        ><view class="editor-heading"
          ><text>{{ editing.id ? "编辑项目" : "新增项目" }}</text
          ><button class="icon-button" @click="editing = null">
            <AppIcon name="X" :size="18" /></button
        ></view>
        <scroll-view scroll-y class="editor-scroll">
          <view class="field"><text class="field-label">封面图片</text><ImageUpload v-model="editing.image" /></view>
          <view class="field"><text class="field-label">首页四大护理归属</text><picker :range="collections" @change="editing.collection=collections[$event.detail.value]"><view class="picker-input">{{ editing.collection || '请选择' }}</view></picker></view>
          <view class="field"><text class="field-label">项目特点（每行一条）</text><textarea class="textarea" maxlength="1500" v-model="editing.highlightsInput" /></view>
          <view class="field"><text class="field-label">常见问题</text><view v-for="(faq,index) in editing.faqs" :key="index" class="field"><input class="input" v-model="faq.q" placeholder="顾客的问题" maxlength="200" /><textarea class="textarea" v-model="faq.a" placeholder="门店的回答" maxlength="2000" /><button @click="editing.faqs.splice(index,1)">移除这条问答</button></view><button class="secondary-button" @click="editing.faqs.push({q:'',a:''})">添加问答</button></view>
          <view class="field"
            ><text class="field-label">项目名称</text
            ><input
              v-model="editing.name"
              class="input"
              placeholder="输入合规项目名称" /></view
          ><view class="editor-grid"
            ><view class="field"
              ><text class="field-label">分类</text
              ><picker
                :range="serviceCategoryOptions"
                @change="
                  editing.category = serviceCategoryOptions[$event.detail.value]
                "
                ><view class="picker-input">{{
                  editing.category
                }}</view></picker
              ></view
            ><view class="field"
              ><text class="field-label">排序</text
              ><input
                v-model="editing.sort_order"
                type="number"
                class="input" /></view></view
          ><view class="editor-grid"
            ><view class="field"
              ><text class="field-label">会员价档位（元）</text
              ><input
                v-model="editing.priceInput"
                class="input" /></view
            ><view class="field"
              ><text class="field-label">时长档位（分钟）</text
              ><input
                v-model="editing.durationInput"
                class="input" /></view></view
          ><view class="editor-grid"
            ><view class="field"
              ><text class="field-label">疗程价格</text
              ><input
                v-model="editing.course_price"
                class="input"
                placeholder="如 3980 或 3680 / 5680" /></view
            ><view class="field"
              ><text class="field-label">疗程次数</text
              ><input
                v-model="editing.course_sessions"
                type="number"
                class="input"
                placeholder="原单未注明则留空" /></view></view
          ><view class="field"
            ><text class="field-label">副标题</text
            ><input v-model="editing.subtitle" class="input" /></view
          ><view class="field"
            ><text class="field-label">护理介绍</text
            ><textarea maxlength="5000" v-model="editing.description" class="textarea" /></view
          ><view class="field"
            ><text class="field-label">技术与体验</text
            ><textarea maxlength="5000" v-model="editing.technology" class="textarea" /></view
          ><view class="field"
            ><text class="field-label">适合人群</text
            ><textarea maxlength="5000" v-model="editing.suitable" class="textarea" /></view
          ><view class="field"
            ><text class="field-label">注意事项</text
            ><textarea
              v-model="editing.contraindications"
              class="textarea" maxlength="5000"
            /></view
          ><view class="field"
            ><text class="field-label">疗程建议</text
            ><textarea maxlength="5000" v-model="editing.course" class="textarea" /></view
          ><view class="switch-row"
            ><text>首页主推</text
            ><switch
              :checked="Boolean(editing.featured)"
              :color="SWITCH_COLOR"
              @change="editing.featured = $event.detail.value ? 1 : 0" /></view>
          <view class="switch-row"><text>发布到小程序</text><switch :checked="Boolean(editing.active)" :color="SWITCH_COLOR" @change="editing.active=$event.detail.value?1:0" /></view>
        </scroll-view>
        <button
          class="primary-button full-button editor-save"
          :disabled="saving"
          @click="save"
        >
          {{ saving ? "正在保存" : "保存项目" }}
        </button>
      </view></view
    ></view
  >
</template>
<style scoped>
.project-content {
  max-width: 900px;
}
.project-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 18px 0 12px;
  font-size: 12px;
}
.project-toolbar button {
  min-height: 37px;
  padding: 0 13px;
  font-size: 11px;
}
.admin-project-list {
  display: grid;
  gap: 10px;
}
.admin-project-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px;
}
.admin-project-card.inactive {
  opacity: 0.55;
}
.admin-project-card image {
  width: 72px;
  height: 72px;
  border-radius: 0;
}
.admin-project-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.admin-project-info > view {
  display: flex;
  align-items: center;
  gap: 7px;
}
.admin-project-name {
  font-size: 14px;
  font-weight: 600;
}
.admin-project-info > text {
  font-size: 10px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.project-actions {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.project-actions button {
  font-size: 11px;
  color: var(--brand);
}
.project-actions button.offline {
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
.project-editor {
  width: 100%;
  max-width: 650px;
  height: 90vh;
  background: var(--color-surface);
  padding: 20px 20px calc(18px + env(safe-area-inset-bottom));
  border-radius: 10px 10px 0 0;
  display: flex;
  flex-direction: column;
}
.editor-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: "Songti SC", serif;
  font-size: 21px;
  margin-bottom: 18px;
}
.editor-scroll {
  flex: 1;
  min-height: 0;
}
.editor-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0 20px;
  font-size: 12px;
}
.editor-save {
  margin-top: 14px;
}
</style>
