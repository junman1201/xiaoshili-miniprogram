<script setup>
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { onShow } from "@dcloudio/uni-app";
import { ref } from "vue";
import AppHeader from "../../components/AppHeader.vue";
import AppIcon from "../../components/AppIcon.vue";
import { toast, ensureUser, request } from "../../api.js";
const tab = ref("privacy");
const requests=ref([]), requestNotes=ref('');
const kindLabels={access:'查询资料',correction:'更正资料',deletion:'删除资料 / 注销'};
const statuses={pending:'待核验',processing:'处理中',completed:'已处理',rejected:'请查看处理说明'};
onShow(async()=>{if(uni.getStorageSync('userToken'))try{await ensureUser();requests.value=await request('/data-requests');}catch{/*公开协议仍可阅读*/}});
async function apply(kind){try{await ensureUser();const result=await request('/data-requests',{method:'POST',data:{kind,notes:requestNotes.value}});toast('已收到申请 #'+result.id);requests.value=await request('/data-requests');}catch(e){toast(e.message);}}
function withdraw() {
  uni.showModal({
    title: "撤回授权",
    content:
      "撤回后将清除本机联系资料，你可以继续浏览公开内容。已发生的业务记录将按法律要求与隐私政策处理。",
    success: async (result) => {
      if (!result.confirm) return;
      try {if(uni.getStorageSync('userToken'))await request('/privacy/consent',{method:'DELETE'});}catch(e){toast('撤回暂未完成，请重试');return;}
      uni.removeStorageSync("contact");
      uni.removeStorageSync("user");
      uni.removeStorageSync("privacyVersion");
      uni.setStorageSync("privacyAgreed", false);
      toast("已撤回本机授权");
    },
  });
}
</script>
<template>
  <view class="page" ref="motionRoot" :class="motionClass">
    <AppHeader title="协议与隐私" back />
    <view class="legal-tabs"
      ><button :class="{ active: tab === 'privacy' }" @click="tab = 'privacy'">
        隐私政策</button
      ><button :class="{ active: tab === 'terms' }" @click="tab = 'terms'">
        用户协议
      </button></view
    >
    <view class="content legal-content">
      <text class="legal-updated">更新日期：2026 年 12 月 1 日</text>
      <view v-if="tab === 'privacy'">
        <text class="legal-title">小室里隐私政策</text>
        <text class="legal-heading">1. 我们收集的信息</text
        ><text class="legal-paragraph"
          >浏览公开内容无需提供个人信息。咨询、入会或到店服务时，我们收集你主动填写的称呼、手机号、生日、意向门店与项目和服务记录。门店导航会在你确认后使用位置信息。</text
        >
        <text class="legal-heading">2. 信息如何使用</text
        ><text class="legal-paragraph"
          >以上信息仅用于咨询回复、会员身份识别、积分与权益、到店服务、客户档案和经营统计。手机号在服务端加密存储，管理列表脱敏展示。未经另行同意，我们不会将个人信息用于无关营销。</text
        >
        <text class="legal-heading">3. 会员与生日信息</text
        ><text class="legal-paragraph"
          >生日用于生日月关怀及相关活动咨询。保存后如需修改，请联系门店核验。你可以不提供生日，不影响其他基础会员服务。</text
        >
        <text class="legal-heading">4. 保存与删除</text
        ><text class="legal-paragraph"
          >会员、咨询和服务记录仅保存实现服务及法定义务所需期限。你可通过门店电话申请查询、更正或删除个人资料。团购核销功能已于 2026 年 12 月下线，此前产生的核销记录按法定留存期限保存，到期后删除或匿名化。</text
        >
        <text class="legal-heading">5. 你的权利</text
        ><text class="legal-paragraph"
          >你可以撤回本机授权、停止咨询或申请注销会员。撤回不影响撤回前基于授权完成的服务。若需删除服务端资料，请联系所选门店，我们会核验身份后处理。</text
        >
        <button
          class="danger-button full-button withdraw-button"
          @click="withdraw"
        >
          撤回本机授权
        </button>
      </view>
      <view v-else>
        <text class="legal-title">小室里用户协议</text>
        <text class="legal-heading">1. 服务说明</text
        ><text class="legal-paragraph"
          >本小程序提供品牌与项目展示、会员活动介绍、个人资料管理及咨询服务。护理服务和活动由门店实际安排，不涉及储值或在线支付。</text
        >
        <text class="legal-heading">2. 活动咨询与参与</text
        ><text class="legal-paragraph"
          >请提供真实有效的联系资料。活动主题介绍不等于已经开放报名；具体日期、地点、费用及参与条件以门店正式公布为准。提交咨询仅表达了解意向，参与安排需由门店确认。</text
        >
        <text class="legal-heading">3. 护理边界</text
        ><text class="legal-paragraph"
          >门店项目属于生活美容与身体护理，效果存在个体差异。页面不承诺减重数值、治疗或医疗效果。特殊健康状况请先咨询医生。</text
        >
        <text class="legal-heading">4. 活动安排</text
        ><text class="legal-paragraph"
          >参与前请向门店确认具体内容；如需调整安排，请提前联系门店。活动涉及的护理体验以到店沟通为准，不承诺医疗效果。</text
        >
        <text class="legal-heading">5. 联系我们</text
        ><text class="legal-paragraph"
          >如需协助，可通过门店详情页选择任意门店，使用电话、咨询或导航功能。</text
        >
      </view>
      <view class="request-section"><text class="legal-heading">个人资料申请</text><text class="legal-paragraph">可以申请查询、更正或删除资料。门店核验身份后处理，可在此查看结果。请勿在备注中填写身份证号等敏感资料。</text><textarea class="textarea" v-model="requestNotes" maxlength="500" placeholder="需要处理的事项（选填）" /><button v-for="(label,kind) in kindLabels" :key="kind" class="secondary-button full-button" @click="apply(kind)">{{ label }}</button><view v-for="item in requests" :key="item.id" class="legal-paragraph">#{{ item.id }} {{ kindLabels[item.kind] }} · {{ statuses[item.status] }}<text>{{ item.resolution }}</text></view></view>
      <view class="legal-contact"
        ><AppIcon name="ShieldCheck" :size="18" /><text
          >正式发布前，运营主体需在此补充公司全称、注册地址、联系邮箱及具体数据保存期限。</text
        ></view
      >
    </view>
  </view>
</template>
<style scoped>
.request-section{margin-top:28px}.request-section button{margin:10px 0}.request-section textarea{margin-top:16px}
.legal-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: var(--cream);
  border-bottom: 1px solid var(--line);
}
.legal-tabs button {
  height: 46px;
  font-size: 12px;
  color: var(--muted);
  border-bottom: 2px solid transparent;
}
.legal-tabs button.active {
  color: var(--ink);
  border-bottom-color: var(--ink);
}
.legal-content {
  max-width: 720px;
  display: flex;
  flex-direction: column;
}
.legal-updated {
  font-size: 10px;
  color: var(--muted);
}
.legal-title {
  display: block;
  font-family: "Songti SC", serif;
  font-size: 25px;
  margin: 18px 0 25px;
}
.legal-heading {
  display: block;
  font-size: 14px;
  font-weight: 600;
  margin: 20px 0 9px;
}
.legal-paragraph {
  display: block;
  font-size: 12px;
  line-height: 2;
  color: var(--muted);
}
.withdraw-button {
  margin-top: 30px;
}
.legal-contact {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 15px;
  background: var(--color-bg-warm);
  color: var(--muted);
  font-size: 10px;
  line-height: 1.7;
  margin-top: 28px;
}

.legal-title { font-family:var(--font-display); letter-spacing:1px; }
.legal-body { line-height:2; }

</style>
