# 小室里 BeautéHouse V1.1

当前版本：前台以护理分类、项目详情、活动和咨询为主，已移除个人积分/次数等展示。后台现支持项目与活动内容维护，详见 [内容后台说明](docs/CONTENT-ADMIN.md) 与 [上线技术说明](docs/LAUNCH-TECHNICAL.md)。下方旧会员业务说明属于保留的后台能力，不代表当前前台入口。

微信 C 端小程序、手机浏览器体验版与手机运营后台。当前版本采用植物护理品牌视觉，删除 AI 助手和在线预约，重点提供会员、积分、权益与到店服务。

需求规格见 [PRD V1.1](docs/PRD-V1.1.md)，技术说明见 [技术设计](docs/TECHNICAL-DESIGN.md)。V1.0 文档仅作为历史版本保留。

## 立即运行

```powershell
npm.cmd install
npm.cmd run build:h5
npm.cmd run build:mp-weixin
npm.cmd start
```

电脑打开 `http://localhost:3000`。手机连接同一 Wi-Fi，扫描 `server/data/手机体验二维码.png`。服务停止或局域网变化后，需要重新启动服务并扫描新二维码。

## 体验账号

| 角色     | 账号     | 密码         | 权限                         |
| -------- | -------- | ------------ | ---------------------------- |
| 总部运营 | `admin`  | `Xsl@2026`   | 两店、会员、项目、账号与数据 |
| 南山店长 | `store1` | `Store@2026` | 仅南山店                     |
| 福田店员 | `staff2` | `Staff@2026` | 仅福田店                     |

用户端在“我的 → 资料管理”填写称呼、手机号和生日，再进入“会员”免费入会。入会后获得 50 积分，可领取权益并在“会员运营”后台完成门店核销。

## 会员业务

- 四级免费成长体系，按近 12 个月有效消费升级。
- 入会、消费、管理员调整和撤销冲正均保留积分流水。
- 新友礼和生日礼使用唯一权益码，门店权限由服务端校验。
- 两家门店的服务记录按同一手机号汇总。
- 不包含储值、付费会员、在线支付或预约。

## 微信开发者工具

构建目录为 `dist/build/mp-weixin`。正式导入和预览前需在 `src/manifest.json` 配置有效 AppID，并在 `src/config.js` 配置已备案 HTTPS API 地址。

```powershell
npm.cmd run dev:mp-weixin
```

## 验证

```powershell
npm.cmd test
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

自动化覆盖免费入会、积分幂等、权益领取、跨店越权、门店核销、消费积分与撤销冲正，以及新版首页、分类、会员和后台完整手机流程。

## 演示边界

门店评分与榜单属于体验数据。团购核销页明确标识演示模式。正式发布需要有效微信 AppID、HTTPS 域名、运营主体隐私信息与美团服务商凭证。
