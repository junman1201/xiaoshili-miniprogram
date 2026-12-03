<script setup>
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import AppHeader from '../../components/AppHeader.vue';
import AdminNav from '../../components/AdminNav.vue';
import ImageUpload from '../../components/ImageUpload.vue';
import { request, toast } from '../../api.js';
import { SWITCH_COLOR } from '../../config.js';
import { staffAccount } from '../../admin.js';
import { productImage, productImagePath } from '../../store.js';

const account = ref(null);
const rows = ref([]);
const editing = ref(null);
const settings = ref(null);
const settingsEditing = ref(null);
const busy = ref(false);
const error = ref('');

onLoad(async () => {
  account.value = staffAccount();
  if (account.value?.role !== 'admin') return;
  await load();
});

async function load() {
  error.value = '';
  try {
    const [list, config] = await Promise.all([
      request('/admin/products'),
      request('/admin/product-settings'),
    ]);
    rows.value = list;
    settings.value = config;
  } catch (e) {
    error.value = e.message;
  }
}

// 统一成完整站内图片路径再进编辑态，预览与保存都只处理一种格式。
function edit(item) {
  editing.value = {
    ...JSON.parse(JSON.stringify(item)),
    tagsInput: (item.tags || []).join('\n'),
    image: productImagePath(item.image),
    blocks: (item.blocks || []).map((block) => ({
      ...block,
      image: productImagePath(block.image),
    })),
  };
}

function create() {
  editing.value = {
    id: '',
    name: '',
    subtitle: '',
    intro: '',
    tagsInput: '',
    blocks: [{ title: '', text: '', image: '' }],
    image: '',
    source: '',
    sortOrder: rows.value.length + 1,
    active: 0,
    revision: undefined,
  };
}

function addBlock() {
  if (editing.value.blocks.length >= 20) return toast('详细图文最多 20 段');
  editing.value.blocks.push({ title: '', text: '', image: '' });
}

function removeBlock(index) {
  editing.value.blocks.splice(index, 1);
}

async function save() {
  if (busy.value) return;
  const data = editing.value;
  const payload = {
    name: data.name,
    subtitle: data.subtitle,
    intro: data.intro,
    tags: String(data.tagsInput || '')
      .split('\n')
      .map((tag) => tag.trim())
      .filter(Boolean),
    blocks: (data.blocks || []).filter(
      (block) => block.title || block.text || block.image,
    ),
    image: data.image || '',
    source: data.source || '',
    sortOrder: Number(data.sortOrder) || 0,
    active: data.active ? 1 : 0,
  };
  if (!payload.name.trim()) return toast('请填写产品名称');
  busy.value = true;
  try {
    if (data.id) {
      await request(`/admin/products/${data.id}`, {
        method: 'PATCH',
        data: { ...payload, revision: data.revision },
      });
    } else {
      await request('/admin/products', { method: 'POST', data: payload });
    }
    editing.value = null;
    await load();
    toast('产品介绍已保存，顾客端约 5 秒内更新', 'success');
  } catch (e) {
    toast(e.message);
  } finally {
    busy.value = false;
  }
}

async function toggle(item) {
  try {
    await request(`/admin/products/${item.id}`, {
      method: 'PATCH',
      data: { revision: item.revision, active: item.active ? 0 : 1 },
    });
    await load();
    toast(item.active ? '已下架' : '已上架', 'success');
  } catch (e) {
    toast(e.message);
  }
}

function editSettings() {
  settingsEditing.value = { ...settings.value };
}

async function saveSettings() {
  if (busy.value) return;
  const data = settingsEditing.value;
  if (!String(data.title || '').trim()) return toast('请填写栏目主标题');
  busy.value = true;
  try {
    await request('/admin/product-settings', {
      method: 'PATCH',
      data: {
        kicker: data.kicker,
        title: data.title,
        subtitle: data.subtitle,
        footer: data.footer,
        cta: data.cta,
        revision: data.revision,
      },
    });
    settingsEditing.value = null;
    await load();
    toast('栏目文案已保存，顾客端约 5 秒内更新', 'success');
  } catch (e) {
    toast(e.message);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <view class="page">
    <AppHeader title="产品介绍" subtitle="PRODUCT STORIES" />
    <AdminNav active="products" :role="account?.role" />
    <view v-if="account?.role === 'admin'" class="content cms-content">
      <view class="notice">维护首页「产品与护理」的内容：栏目文案、名称、副标题、介绍、标签、封面、详细图文、排序与上下架。保存后顾客端约 5 秒内更新。</view>
      <view v-if="settings" class="card cms-settings">
        <view class="cms-row-copy">
          <text class="cms-title">{{ settings.title }}</text>
          <text class="cms-note">{{ settings.kicker }}</text>
          <text class="cms-note">{{ settings.subtitle }}</text>
          <text class="cms-note">底部说明：{{ settings.footer }}</text>
          <text class="cms-note">咨询按钮：{{ settings.cta }}</text>
        </view>
        <button @click="editSettings">编辑栏目文案</button>
      </view>
      <view class="cms-actions">
        <button class="primary-button" @click="create">新增产品</button>
      </view>
      <button v-if="error" class="secondary-button" @click="load">{{ error }} · 点击重试</button>
      <view v-for="item in rows" :key="item.id" class="card cms-row">
        <image v-if="item.image" class="cms-thumb" :src="productImage(item.image)" mode="aspectFill" />
        <view class="cms-row-copy">
          <text class="cms-title">{{ item.name }}</text>
          <text class="cms-note">{{ item.subtitle || '未填副标题' }}</text>
          <text class="cms-note">{{ item.active ? '已上架' : '已下架' }} · 排序 {{ item.sortOrder }}</text>
        </view>
        <button @click="edit(item)">编辑</button>
        <button @click="toggle(item)">{{ item.active ? '下架' : '上架' }}</button>
      </view>
      <view v-if="!rows.length && !error" class="notice">还没有产品内容，点「新增产品」开始维护。</view>
    </view>
    <view v-else class="content"><view class="notice">产品介绍仅总部运营可维护，请联系总部账号。</view></view>

    <view v-if="editing" class="cms-mask">
      <view class="cms-editor">
        <view class="cms-heading">
          <text>编辑产品介绍</text>
          <button :disabled="busy" @click="editing = null">关闭</button>
        </view>
        <scroll-view scroll-y class="cms-scroll">
          <view class="field"><text class="field-label">产品名称</text><input class="input" v-model="editing.name" maxlength="100" placeholder="如 caviZERO" /></view>
          <view class="field"><text class="field-label">副标题</text><input class="input" v-model="editing.subtitle" maxlength="200" placeholder="如 双探头复合护理" /></view>
          <view class="field"><text class="field-label">介绍</text><textarea class="textarea" v-model="editing.intro" maxlength="2000" placeholder="一段话说明这个产品的特点" /></view>
          <view class="field"><text class="field-label">标签（每行一个，最多 12 个）</text><textarea class="textarea" v-model="editing.tagsInput" maxlength="600" placeholder="双探头设计&#10;四种功能组合" /></view>
          <view class="field"><text class="field-label">封面图</text><ImageUpload v-model="editing.image" /></view>

          <view class="field">
            <text class="field-label">详细图文（每段可配一张图，最多 20 段）</text>
            <view v-for="(block, index) in editing.blocks" :key="index" class="cms-block">
              <view class="cms-block-head"><text>第 {{ index + 1 }} 段</text><button @click="removeBlock(index)">删除本段</button></view>
              <input class="input" v-model="block.title" maxlength="120" placeholder="小标题（选填）" />
              <textarea class="textarea" v-model="block.text" maxlength="3000" placeholder="正文内容" />
              <ImageUpload v-model="block.image" />
            </view>
            <button class="secondary-button" @click="addBlock">添加一段图文</button>
          </view>

          <view class="field"><text class="field-label">资料来源（选填，展示在详情底部）</text><input class="input" v-model="editing.source" maxlength="300" /></view>
          <view class="field"><text class="field-label">排序（数字越小越靠前）</text><input class="input" type="number" v-model="editing.sortOrder" /></view>
          <view class="cms-heading"><text>上架到小程序</text><switch :checked="Boolean(editing.active)" :color="SWITCH_COLOR" @change="editing.active = $event.detail.value ? 1 : 0" /></view>
        </scroll-view>
        <button class="primary-button" :disabled="busy" @click="save">{{ busy ? '正在保存' : '保存产品介绍' }}</button>
      </view>
    </view>

    <view v-if="settingsEditing" class="cms-mask">
      <view class="cms-editor">
        <view class="cms-heading">
          <text>编辑栏目文案</text>
          <button :disabled="busy" @click="settingsEditing = null">关闭</button>
        </view>
        <scroll-view scroll-y class="cms-scroll">
          <view class="field"><text class="field-label">栏目名</text><input class="input" v-model="settingsEditing.kicker" maxlength="40" placeholder="产品与护理 · 精选档案" /></view>
          <view class="field"><text class="field-label">主标题</text><input class="input" v-model="settingsEditing.title" maxlength="80" placeholder="好护理，从了解开始" /></view>
          <view class="field"><text class="field-label">副标题</text><input class="input" v-model="settingsEditing.subtitle" maxlength="200" /></view>
          <view class="field"><text class="field-label">底部说明</text><textarea class="textarea" v-model="settingsEditing.footer" maxlength="300" /></view>
          <view class="field"><text class="field-label">咨询按钮文案</text><input class="input" v-model="settingsEditing.cta" maxlength="40" /></view>
        </scroll-view>
        <button class="primary-button" :disabled="busy" @click="saveSettings">{{ busy ? '正在保存' : '保存栏目文案' }}</button>
      </view>
    </view>
  </view>
</template>

<style scoped>
.cms-content { max-width: 900px; }
.cms-actions { display: flex; gap: 12px; margin: 20px 0; }
.cms-actions button { padding: 0 16px; }
.cms-row { display: flex; gap: 14px; align-items: center; margin: 12px 0; padding: 16px; }
.cms-settings { display: flex; gap: 14px; align-items: flex-start; margin: 12px 0; padding: 16px; }
.cms-settings button { min-height: 44px; font-size: 13px; color: var(--brand); flex-shrink: 0; }
.cms-thumb { width: 72px; height: 72px; flex-shrink: 0; background: var(--color-bg-warm); }
.cms-row-copy { flex: 1; min-width: 0; }
.cms-title { display: block; font-size: 18px; font-family: var(--font-display); line-height: 1.6; }
.cms-note { display: block; font-size: 12px; color: var(--muted); line-height: 1.9; margin-top: 4px; }
.cms-row button { min-height: 44px; font-size: 13px; color: var(--brand); }
.cms-mask { position: fixed; inset: 0; z-index: 90; background: var(--color-mask); display: flex; justify-content: center; align-items: flex-end; }
.cms-editor { width: 100%; max-width: 720px; height: 92vh; background: var(--paper); padding: 20px 24px calc(20px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; }
.cms-heading { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; min-height: 44px; }
.cms-scroll { min-height: 0; flex: 1; }
.cms-editor > .primary-button { margin-top: 16px; min-height: 48px; }
.cms-block { border: 1px solid var(--line); padding: 14px; margin-bottom: 14px; display: flex; flex-direction: column; gap: 10px; }
.cms-block-head { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--muted); }
.cms-block-head button { min-height: 36px; font-size: 12px; color: var(--color-danger); }
</style>
