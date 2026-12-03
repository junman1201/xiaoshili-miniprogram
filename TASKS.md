# TASKS.md — 小室里小程序任务清单

仓库：junman1201/xiaoshili-miniprogram
项目：小室里 BeautéHouse V1.1（Vue 3 + uni-app + Express）

## 已完成
- [x] 任务1：门店配置页加删除按钮
  - 前端：src/pages/admin/stores.vue，每家门店卡片底部加“删除门店”，仅总部 admin 可见，点删除先弹 uni.showModal 确认，确认后发请求，成功 toast 并 load() 刷新列表
  - 后端：server/index.js，新增 DELETE /api/admin/stores/:id，仅总部 admin 权限
  - 安全：删除前检查预约/账号/会员/消费/核销/权益/线索引用，有则返回 409，无关联才真删
  - Codex 终审 3 处修复已落实：1）补查 content_items.payload.storeIds；2）禁止删除最后一家门店和最后一家启用门店；3）补查 events.store_id，有历史数据的门店停用而非真删，409 文案改为“有关联记录，不能删除，请停用门店”
  - 状态：代码已推到 GitHub，最新提交 c907f4c，待实测验收

## 进行中
- [ ] 验收任务1：建一个测试门店删一次看列表刷新；找一家有预约的门店点删除看是不是 409 不删；用非总部账号看按钮藏没藏

## 待办（用户只说做什么，Muse 写规划，WorkBuddy 做，Codex 审）
- [ ] 待补充：小程序下一个卡点
