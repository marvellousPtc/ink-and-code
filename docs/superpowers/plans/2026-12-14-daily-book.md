# Daily book implementation plan

> Follow the confirmed first phase directly in the existing checkout.

**Goal** 让读者从已有资料出发完成每天的阅读与写作。

**Architecture** 首页的双面书调用阅读计划和私人记录。Prisma 通过账号隔离数据，访客另用本地存储。月刊使用相同的数据，按日历月计算。

**Tech Stack** Next 16, React 19, Prisma 6, PostgreSQL, CSS 3D

**Spec** [第一阶段](../specs/2026-12-14-daily-book-design.md)

## Global constraints
无第三方模型调用，无真实支付，个人资料默认私密，保持现有登录与偏好设置。

## Review focus
检查账号越权、跨月回答、短文与长段落、手机拖动和存储失败。

- [x] 在 tests/journal.test.ts 覆盖时间预算、断点和跨月导出，在 lib/journal.ts 实现。
- [x] 在 prisma/changes 增量建表，用 lib/journal-store.ts 和 app/api/journal 存储随记与回应。隔离库验证跨账号写入被拒绝。
- [x] 在 app/components/daily 实现两面封面、阅读、记录、月刊与导出。检查访客刷新、手机滑动、键盘操作和错误提示。
- [x] 整合站点导航和书架，禁用 AI 入口和路由。核对价格、预览、经营者、帮助与合同说明。
- [x] 使用 pnpm exec tsx --test tests/*.test.ts、tsc、eslint 和 next build 验证。启动本地预览。
