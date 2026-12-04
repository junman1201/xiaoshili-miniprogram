# 技术设计与运行说明 V1.1

## 架构

- 前端使用 uni-app + Vue 3 + Vite，同源构建 H5 和 `mp-weixin`。
- 服务端使用 Node.js + Express，REST API 返回 `{ data }` 或 `{ error: { code, message } }`。
- 数据库使用 SQLite WAL，启动时执行建表、字段迁移与幂等种子数据。
- 会员与美团适配模块已删除；旧业务路由只返回下线提示。
- 当前版本没有 AI 或预约页面及用户 API。历史表保留用于兼容既有数据，不参与新流程。

## 目录

```text
src/                 页面、组件、状态、请求与样式
server/              API、数据库、认证、展示内容与咨询
server/data/         本地数据库与体验二维码
docs/                当前及历史 PRD、技术规格
tests/               手机浏览器端到端测试
dist/                H5 与微信小程序构建产物
```

## 启动

```bash
npm install
npm run build:h5
npm run build:mp-weixin
npm run start
```

手机须与电脑处于同一局域网。正式部署使用 HTTPS，并配置微信 request、downloadFile 等合法域名。

## 历史数据保留

会员、积分、核销、消费录入及资料申请不再提供业务接口，统一返回 410。旧数据表及字段保留，门店删除继续检查历史关联。咨询到店状态仅更新线索与跟进记录，不写消费或积分。

## 权限与安全

内容编辑、账号管理和咨询跟进均由服务端鉴权。查看完整咨询电话需单独请求并验证门店归属，列表保持脱敏。门店账号按 `store_id` 隔离，总部可跨店。密码使用 `scrypt`，手机号和外部凭证使用 AES-256-GCM。生产环境需配置随机 `SESSION_SECRET` 和 32 字节 Base64 `DATA_KEY`。

## 团购核销（已下线）

2026-12 起团购核销整体下线：验券、核销、撤销、核销流水查询与导出接口统一返回 `410 FEATURE_RETIRED`，不再写入任何核销、消费或积分记录，美团适配器与 `MEITUAN_*` 环境变量同步移除。`redemptions`、`visits`、`point_transactions`、`benefit_claims` 表保留，仅作历史数据留存与门店删除的历史关联校验；会员权益改为到店介绍展示。

用户登录与个人资料管理保留：微信身份登录、手机号授权、称呼和选填生日；/api/auth/profile 仅更新资料，不产生积分。后台 /api/admin/users 对门店账号按咨询归属或已验证号码的历史客户关系隔离，总部可查看全部用户。
