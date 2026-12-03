# PLAN 任务2-4 — Codex 规划（2026-12-03）

本轮只做规划，未修改代码。定位为美容护理品牌展示小程序：产品、项目、活动和门店可维护，保留咨询与后台管理，移除核销业务。

## 1. 产品介绍图文全部接入后台

当前 ProductStories.vue 中仍有写死的产品介绍，单纯刷新接口无法更新这些内容。

要改的文件：
- src/components/ProductStories.vue、src/data/product-stories.js：统一产品数据来源，移除组件内固定文案、图片映射；原内容作为首次迁移数据。
- server/content.js：沿用现有内容存储、上传和修订机制，增加产品类型及字段校验，支持名称、副标题、介绍、标签、详细图文、来源说明、排序、上下架。写入仅允许总部管理员，保存采用修订号防止互相覆盖。
- server/index.js、src/store.js：bootstrap 返回已发布产品和内容版本，前端使用响应式数据，统一处理图片地址。
- 新增 src/pages/admin/products.vue，修改 src/components/AdminNav.vue、src/pages.json：增加“产品介绍”后台入口，复用 src/components/ImageUpload.vue，支持预览、保存发布和下架。

“马上显示”的实现：保存发布后立即刷新当前客户端；其他用户重新进入页面时强制检查版本，已停留在页面的客户端每 5 秒检查轻量版本接口，有变化再拉取内容，离开页面停止检查。图片使用新文件名，避免旧图缓存。验收口径为：无需重新发版，新进入页面显示最新内容，已打开页面在正常网络下 5 秒左右更新。

验证：后台修改每类文字、替换图片、排序和下架；另一台设备同步检查；刷新及重启服务后内容仍存在；检查非管理员写入被拒绝、上传失败提示、并发编辑冲突和旧图缓存。

## 2. 整体去绿，统一为暖白、炭黑、香槟棕

建议底色 #F6F2EC、卡片 #FFFCF8、主文字与主按钮 #292524、次级文字 #70665F、少量强调色 #9B795B。成功状态使用蓝灰，错误使用砖红；不把香槟色用于大段小字。

要改的文件：
- src/styles/palette.scss、src/styles/index.scss、src/styles/refinement.scss：收敛成一套语义颜色变量，清理橄榄绿、墨青及重复覆盖。
- src/pages.json、src/App.vue：同步导航栏、页面底色和 TabBar。
- src/components/、src/pages/ 中实际使用绿色的局部样式：逐项替换按钮、选中态、标签、输入框焦点、图标与后台状态色；核查 src/static/images/logo-green.png 的引用，换成适配新配色的品牌素材。

配色参考 design-taste-frontend 的统一视觉系统思路，按小程序的实际交互落地。保留真实产品摄影本色，重点清除界面装饰用绿。

验证：首页、分类、详情、活动、我的及全部后台页面逐页截图；检查弹窗、禁用、错误、加载等状态；检查文字对比度、小屏换行、微信真机与 H5 表现，避免只改全局变量却遗留局部绿色。

## 3. 移除核销系统，保留历史数据

要改的文件：
- 删除 src/pages/admin/verify.vue，修改 src/pages.json、src/components/AdminNav.vue、src/pages/admin/dashboard.vue：移除核销页面、入口、快捷操作和核销金额指标。
- server/index.js：移除验券、核销、撤销及核销流水接口，清理美团调用、核销埋点和 meituanMode 返回值。旧客户端访问相关接口应明确返回功能已下线，不能继续产生业务记录。
- server/meituan.js：确认无调用后删除；同步清理部署配置中的核销专用环境变量。
- server/membership.js、会员相关页面：检查权益领取、兑换码及到店确认流程，关闭仍能完成权益核销的操作；活动优惠可作为介绍展示。
- server/db.js：停止生成核销演示数据，但保留已有核销、消费、积分和权益历史表。门店删除仍须检查历史关联，不能因为功能下线就删掉保护条件。

验证：所有可见入口和路由均无核销；直接调用旧接口无法核销或撤销；历史数据数量及关联不变；后台登录、内容编辑、图片上传、门店账号管理和咨询线索管理仍可正常操作。

## 执行顺序与上架验收

先备份数据库和上传目录，再完成产品内容闭环，随后移除核销，最后统一视觉并整体验收。

更新 server/content.test.js、server/api.test.js 及端到端测试，覆盖发布同步、权限、核销下线和历史数据保留；运行 npm test、npm run test:e2e、npm run build:release。

上线检查涉及 src/manifest.json、src/config.js、server/production.js、scripts/release-check.mjs：核对正式 AppID、HTTPS 接口及图片域名、上传目录持久化、生产账号、隐私说明和体验版真机操作。交付标准是“可提交审核、后台逐项实测可用”；正式上架仍取决于微信平台审核。
