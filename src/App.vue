<script>
import { PRIVACY_VERSION } from "./api.js";
import { installMotion } from "./motion.js";
export default {
  onLaunch() {
    installMotion();
    const agreed = uni.getStorageSync("privacyAgreed");
    if (!agreed || uni.getStorageSync("privacyVersion") !== PRIVACY_VERSION) uni.setStorageSync("showPrivacy", true);
  },
};
</script>

<style lang="scss">
@import "./styles/index.scss";

/* 页面底色与导航栏统一取自语义色板，避免 H5 下拉回弹时露出浏览器默认白/绿底 */
page {
  background-color: var(--color-bg);
  color: var(--color-text);
}
/* #ifdef H5 */
body,
uni-page-body {
  background-color: var(--color-bg);
}
/* #endif */
</style>
