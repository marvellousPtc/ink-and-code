# 上线与书架故障排查

## 部署流程

推送到 `main` 后，[Deploy to Server](https://github.com/marvellousPtc/ink-and-code/actions/workflows/deploy-server.yml) 会先在临时 PostgreSQL 中验证迁移，再构建并上传。构建不会同步生产数据库。

服务器上的 `scripts/deploy-server.sh` 在独立目录解包，使用部署目录的 `.env`。只有首次部署缺少该文件时才使用 GitHub Secret 中的连接配置。发布前确认 PM2 没有另设 `DATABASE_URL` 指向其他库，并备份目标库。

1. 在暂存目录安装生产依赖并生成 Prisma Client。
2. `pnpm db:deploy` 检查迁移文件和历史，再运行 `prisma migrate deploy`。已成功应用的迁移不会重跑。
3. `pnpm db:check-reading` 用 `LIMIT 0` 检查书架、记录和相关表的字段与读取权限，不输出用户内容。
4. 以上任一步失败，部署返回非零状态，清理暂存目录，保留现有应用和 PM2 进程。全部通过才替换应用文件并重载 PM2。重载失败时脚本会尝试恢复原文件。

## 首次接入迁移历史

- 空库从 `20261210000000_baseline` 开始建表。
- 没有 `_prisma_migrations` 的已有库，必须通过 `prisma/check-baseline.sql` 对旧版 15 张表及字段的读取检查。通过后只将该基线登记为已应用。残缺的旧库会停止发布。
- `20261217000000_reading` 在一个事务内补齐 11 张表、`books.is_private` 和索引。已按十二月最终结构手工修复的库会保留原表和数据。
- 共享库中的 5 张 `chat_*` 表由聊天服务维护。部署前会拒绝直接引用该前缀的迁移文件。不要从共享库反向生成要执行的删除语句，也不要对它执行 Prisma 强制同步或重置。前缀检查不能替代 SQL 审查，尤其要检查级联操作和动态 SQL。

## 后续改表

在独立开发库中更新 `prisma/schema.prisma`，运行 `pnpm exec prisma migrate dev --create-only --name <变更名>` 生成新的迁移目录。检查 SQL，优先采用兼容旧应用的增量操作。对可事务化的 PostgreSQL 迁移显式使用 `BEGIN` 和 `COMMIT`。不要修改已成功执行的文件，部署会验证历史校验和。

本地安装 PostgreSQL 服务端工具后运行 `pnpm test:deploy`。测试启动临时实例，只监听私有 Unix socket。空库最终结构与 Prisma 模型不同也会测试失败。随代码提交完整的 `prisma/migrations/`、部署脚本、检查文件、工作流和相应测试。`prisma/changes/` 保留为历史资料，不参与自动部署。`pnpm db:migrate` 用于导入 Markdown 文章。

## 发布失败时

先查看 Actions 中第一条错误。迁移失败时本次事务会回滚，先前已提交的迁移不会随应用文件回退。不要直接跳过失败记录。用同一版本的迁移文件核对数据库、Prisma 历史和实际对象，再按结果处理。

- 基线检查失败时，核实目标数据库、schema、权限和旧字段。不要手工将未确认的基线标为已执行。
- 若有失败记录且已确认该迁移完全回滚，在包含该迁移的版本目录中执行 `pnpm exec prisma migrate resolve --rolled-back <迁移目录名>`，修正原因后重新发布。部分执行的迁移需要先核对并修复实际结构。
- 迁移已成功但读取检查失败时，排查缺列、缺表或权限，必要时新增修复迁移。不要重置生产库。

## 排查登录后的加载失败

首页和最近记录共用 `/api/journal`，私人书架读取 `/api/library/list`。旧页面收到空的 500 响应时可能显示 JSON 解析错误。使用管理 PM2 的账号进入实际部署目录。新版首次发布前，旧包中可能没有以下迁移文件和检查命令。

```bash
cd /ptc/ink-and-code
pm2 status ink-and-code
pm2 logs ink-and-code --err --lines 100 --nostream | grep -Ei 'P2021|P2022|does not exist|is_private|journal_entries|reading_reflections|reference_tracks'
pnpm exec prisma migrate status
pnpm db:check-reading
```

发布后刷新登录页面，确认 `/api/journal`、`/api/library/list` 和 `/api/library/changes` 返回 200 和 JSON。已有资料的账号应能看到原有书籍与阅读进度。排查时不要公开连接串、令牌或完整环境变量。
