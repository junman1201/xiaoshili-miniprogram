# 小室里 BeautéHouse V1.1

当前版本提供用户登录、个人资料管理及品牌展示、护理项目、产品介绍、活动、门店与咨询。后台包含内容维护、门店账号和咨询跟进；会员、积分、消费录入、核销及在线资料申请已下线。

微信小程序、H5 与手机运营后台，统一采用暖白、炭黑和香槟棕配色。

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
| 总部运营 | `admin`  | `Xsl@2026`   | 全部门店、内容、账号与咨询 |
| 南山店长 | `store1` | `Store@2026` | 仅南山店                     |
| 福田店员 | `staff2` | `Staff@2026` | 仅福田店                     |

“我的”保留用户登录、称呼/手机号/生日资料管理、活动主题/联系门店/留资咨询三个图标、协议与隐私、员工入口和退出登录。积分与核销继续下线。H5 使用体验账号，微信端使用微信登录及手机号授权；用户信息后台按门店权限展示。

## 历史数据

旧业务接口返回 `410 FEATURE_RETIRED`。历史核销、消费、积分、权益和资料申请记录保留在数据库中，不再新增或变更；门店删除仍校验历史关联。咨询标记到店仅记录跟进状态，不产生消费或积分。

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

自动化覆盖旧接口下线、历史数据逐字段保留、门店权限、咨询跟进、内容编辑和上传。运行 `node tests/simplification.e2e.mjs` 可在隔离数据库验证简化后的页面与咨询流程。

## 演示边界

门店评分与榜单属于体验数据。团购核销已下线（2026-12），相关接口统一返回 410，历史核销、消费和权益记录保留只读。正式发布需要有效微信 AppID、HTTPS 域名与运营主体隐私信息。
