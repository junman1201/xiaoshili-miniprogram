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
</style>
