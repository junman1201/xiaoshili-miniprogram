<script setup>
import { usePageMotion } from "../../composables/usePageMotion.js";
const { motionRoot, motionClass } = usePageMotion();
import { ref } from "vue";
import AppHeader from "../../components/AppHeader.vue";
import { toast, request } from "../../api.js";
const tab = ref("privacy");
function withdraw() {
  uni.showModal({
    title: "撤回授权",
    content:
      "撤回后将退出登录并清除本机缓存，你可以继续浏览公开内容。已发生的业务记录将按法律要求与隐私政策处理。",
    success: async (result) => {
      if (!result.confirm) return;
      try {if(uni.getStorageSync('userToken'))await request('/privacy/consent',{method:'DELETE'});}catch(e){toast('撤回暂未完成，请重试');return;}
      uni.removeStorageSync("contact");
      uni.removeStorageSync("rememberContact");
      uni.removeStorageSync("user");
      uni.removeStorageSync("userToken");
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
      <text class="legal-updated">更新日期：2026 年 12 月 4 日</text>
      <view v-if="tab === 'privacy'">
        <text class="legal-title">小室里隐私政策</text>
        <text class="legal-heading">1. 我们收集的信息</text
        ><text class="legal-paragraph"
          >浏览公开内容无需提供个人信息。微信登录用于识别你的账号；你可主动保存称呼及选填生日，用于个人资料管理、门店联系和生日关怀。提交咨询时，我们收集你填写的称呼、经微信授权获取的手机号、选填生日，以及意向门店与项目、提交时间。门店导航会在你确认后使用位置信息。</text
        >
        <text class="legal-heading">2. 信息如何使用</text
        ><text class="legal-paragraph"
          >以上信息仅用于账号与资料管理、咨询回复、门店跟进和咨询统计。手机号在服务端加密存储，仅在跟进对应咨询时由所属门店与总部运营查看，按门店范围隔离。未经另行同意，我们不会将个人信息用于无关营销。</text
        >
        <text class="legal-heading">3. 手机号授权</text><text class="legal-paragraph">咨询页的手机号通过微信“手机号快速验证”授权获取，页面不提供手动输入，也不在本机保存手机号明文。你可以拒绝授权，拒绝后仍可浏览公开内容或直接致电门店。</text>
        <text class="legal-heading">4. 保存与删除</text
        ><text class="legal-paragraph"
          >账号资料在你使用账号期间保存，咨询资料仅在回复与跟进所需期间保存；如需查询、更正或删除，请联系所选门店核验处理。此前已产生且需要依法留存的业务记录，到期后删除或匿名化。</text
        >
        <text class="legal-heading">5. 你的权利</text
        ><text class="legal-paragraph"
          >你可以撤回授权、停止咨询或联系门店申请删除资料。撤回不影响撤回前基于授权完成的服务。若需删除服务端资料，请联系所选门店，我们会核验身份后处理。</text
        >
        <button
          class="danger-button full-button withdraw-button"
          @click="withdraw"
        >
          撤回授权并清除本机登录状态
        </button>
      </view>
      <view v-else>
        <text class="legal-title">小室里用户协议</text>
        <text class="legal-heading">1. 服务说明</text
        ><text class="legal-paragraph"
          >本小程序提供品牌与项目展示、门店活动介绍、用户登录与资料管理及咨询服务。护理服务和活动由门店实际安排，不涉及储值或在线支付。</text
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
      <button class="secondary-button full-button" @click="uni.navigateTo({ url: '/pages/stores/index' })">联系门店处理资料问题</button>
    </view>
  </view>
</template>
<style scoped>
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

.legal-title { font-family:var(--font-display); letter-spacing:1px; }
.legal-body { line-height:2; }

</style>
