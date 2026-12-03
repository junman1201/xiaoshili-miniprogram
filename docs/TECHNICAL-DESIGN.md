# 技术设计与运行说明 V1.1

## 架构

- 前端使用 uni-app + Vue 3 + Vite，同源构建 H5 和 `mp-weixin`。
- 服务端使用 Node.js + Express，REST API 返回 `{ data }` 或 `{ error: { code, message } }`。
- 数据库使用 SQLite WAL，启动时执行建表、字段迁移与幂等种子数据。
- 会员域单独位于 `server/membership.js`，负责等级、积分、权益、服务汇总与冲正。
- 当前版本没有 AI 或预约页面及用户 API。历史表保留用于兼容既有数据，不参与新流程。

## 目录

```text
src/                 页面、组件、状态、请求与样式
server/              API、数据库、认证、会员与美团适配器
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

## 会员一致性

- 用户表保存会员编号、入会时间、生日和当前积分。
- `point_transactions` 以来源类型与来源单号建立唯一约束，所有变动同时保存余额。
- `benefit_claims` 以会员、权益和周期建立唯一约束，权益核销保存操作者和时间。
- 到店消费与积分在同一个本地事务中提交，撤销时原流水保留并新增积分冲正。
- 等级按近 12 个月未撤销流水计算。两店会员通过手机号哈希关联，不暴露完整号码。

## 权限与安全

会员、咨询、积分调整等操作均由服务端鉴权。门店账号按 `store_id` 隔离，总部可跨店。密码使用 `scrypt`，手机号和外部凭证使用 AES-256-GCM。生产环境需配置随机 `SESSION_SECRET` 和 32 字节 Base64 `DATA_KEY`。

## 团购核销（已下线）

2026-12 起团购核销整体下线：验券、核销、撤销、核销流水查询与导出接口统一返回 `410 FEATURE_RETIRED`，不再写入任何核销、消费或积分记录，美团适配器与 `MEITUAN_*` 环境变量同步移除。`redemptions`、`visits`、`point_transactions`、`benefit_claims` 表保留，仅作历史数据留存与门店删除的历史关联校验；会员权益改为到店介绍展示。
