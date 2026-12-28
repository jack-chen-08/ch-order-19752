# 验收器设计说明（19752 · 邻座自习室 v1→v2 需求变更）

## 1. 组成与调用方式

| 文件 | 角色 | 大小 |
| --- | --- | --- |
| `verifier/run_verifier.js` | 断言主体 + 分类计分 + 报告输出 | 55 条断言 |
| `verifier/oracle.js` | 独立重算基准（计价、时段表、状态词表、迁移） | 纯函数，不依赖候选代码 |
| `verifier/fixtures_hidden.json` | 冻结夹具（now、13 档计价、28 档时段、6 条状态词、4 条 v1 历史单、改约/释放样本、错误码表） | 隐藏表 |
| `verifier/mutants/*/` | 6 个「半成品」覆盖层（每个只注入 1 处缺陷） | 负样本 |
| `verifier/variant/alt_{1,2}/` | 2 个「等价实现」覆盖层（换算法不换行为） | 正样本 |

调用：

```bash
node verifier/run_verifier.js <候选工程目录> [--json <输出路径>]
```

退出码：`0` = 55/55 全过（RESOLVED）· `2` = 有断言失败（NOT RESOLVED）· `3` = 验收器自身损坏
（夹具与 oracle 重算不一致）。

## 2. 判定流程（四步）

1. **oracle 自检**（启动即跑）：把 `fixtures_hidden.json` 的 13 档计价、28 档时段（首/末档 + 自定义
   09:00–11:00/60 分钟 = 2 档）、6 条状态词表用 `oracle.js` 重算一遍，任何一项不一致就 `exit 3`——
   保证「验收器坏了」和「候选写错了」不会混为一谈。
2. **加载候选**：按固定路径 `require` 候选的 11 个模块（`config/rules`、`utils/{time,slots,pricing,validate,booking,migration,orders}`、
   `pages/confirm/confirm`、`pages/orders/orders`、`mock/seed`）。**缺文件/加载失败不提前退出**，
   记入 `LOAD_ERR`，让后续每条断言逐条报「模块缺失」，保证 55 条断言在任何候选上都有确定的 passed/failed 计数。
3. **逐条断言**：每条 `A(id, cat, desc, fn)` 独立 `try/catch`；失败记录 `reason`（真实 vs 期望）。
4. **分类加权计分**：见 §3，`resolved = (failed === 0 && score === 100)`。

边界：验收器**只读候选的公开导出与源码文本**（`src("pages/orders/orders.wxml")` 之类读文件做关键字检查），
不 import 候选的 `tests/`，不读候选的内部状态变量，不访问网络、不写候选目录。

## 3. 断言分布与权重

| 类别 | 内容 | 断言数 | 权重 | 对应题面 |
| --- | --- | --- | --- | --- |
| C1 | 阶梯计价 + 单次封顶 + 30 分钟向上取整 | 12 (`C1-01`–`C1-12`) | 22 | TASK §4 C1 |
| C2 | 时段表 / 占位 / 改约 | 13 (`C2-01`–`C2-13`) | 18 | TASK §4 C2 |
| C3 | 未签到自动释放 | 6 (`C3-01`–`C3-06`) | 12 | TASK §4 C3 |
| C4 | 我的预约页（先释放再列单 + 已释放分区） | 3 (`C4-01`–`C4-03`) | 8 | TASK §4 C4 |
| C5 | v1 历史订单迁移 | 5 (`C5-01`–`C5-05`) | 12 | TASK §4 C5 |
| C6 | 参数化（无硬编码）与页面/配置契约 | 2 (`C6-01`–`C6-02`) | 6 | TASK §4 C6 |
| R | 既有功能回归（v1 行为不得改坏） | 14 (`R-01`–`R-14`) | 22 | TASK §5 |
| 合计 | | **55** | **100** | |

分类内按「通过数 / 总数 × 权重」计分，四舍五入到 2 位小数。

**fail-to-pass（v1 必红、v2 必绿）**：`C1-01..C1-12`、`C2-01..C2-13`、`C3-01..C3-06`、
`C4-01..C4-03`、`C5-01..C5-05`、`C6-01..C6-02` 共 **41 条**；
**pass-to-pass（v1 已绿、v2 继续保持）**：`R-01..R-14` 共 **14 条**。
实测初始工程（starter）通过 **20/55**（失败 35 条），参考解 **55/55**，空提交 **0/55**——
三类基线数字见 `evidence/verifier_initial_starter.txt` / `verifier_reference.txt` / `verifier_empty_submission.txt`。

## 4. 反规避设计

1. **参数化探针（`C6-01`）**：运行时把 `rules.PRICING.firstTierRate` 改 600、`cap` 改 500、
   `rules.AUTORELEASE.noShowMinutes` 改 5（用 `try/finally` 还原），断言行为立刻跟随；
   再对 `utils/pricing.js` **去掉注释后**扫 `\b(300|200|1200|600)\b`，命中即判硬编码。
   查表作弊样本 `cheat_pricing_table` 因此同时挂在 `C1-07..C1-10`（边界档不在表里）与 `C6-01`。
2. **隐藏边界值**：题面只给口径与主档位，夹具另含 240 / 270 / 330 中间档、28 档首末档、
   `09:00–11:00` 自定义步长、`duration: 45` / 缺失 `duration` / 缺 `createdAt` 等迁移边角——
   背答案表必挂。
3. **状态白名单探针**：`isSlotFree` 被 `cancelled` / `expired` / `ignoreOrderId` 三个方向同时探，
   恒 `true` 或忽略状态都会挂（`cheat_slots_always_free` 实测 7 条挂）。
4. **幂等探针**：`releaseExpired` 二次调用必须 `released = []` 且 `expiredAt` 不被改写（`C3-04`），
   `migrateV1Order` 对 `schemaVersion: 2` 必须原样返回不重算价（`C5-03`）。
5. **不可变性探针**：`releaseExpired` / `buildOrdersPage` 不得修改传入的原数组与原对象
   （`C3-05`、`C4-01` 末行断言），堵「就地改状态让页面显示对」的写法。
6. **单点缺陷覆盖层（mutants）**：6 个半成品各自只回退一处修复（阶梯→单档、`>=`→`>`、半开→闭区间、
   `used→pending`、漏改约时限、向上取整→向下取整），用来证明断言不是「整块判死」而是逐点可分辨。

## 5. 四态矩阵实测（`python3 scripts/run_evidence.py`，14 例，all_matched=True）

| 例 | 类型 | passed/failed | 说明 |
| --- | --- | --- | --- |
| `empty_submission` | 空提交 | 0 / 55 | 基线：空目录一律不得分 |
| `initial_starter` | 初始工程 | 20 / 35 | 应红：41 条 fail-to-pass 里红 35 条；14 条回归全绿，另有 6 条 C 类在 v1 已满足（`C1-02`、`C1-04`、`C1-11`、`C2-03`、`C4-02`、`C4-03`） |
| `reference` | 参考解 | 55 / 0 | 应全绿 |
| `variant_alt_1_slice_accumulate` | 等价实现 | 55 / 0 | 计价改「按 30 分钟切片累加」 |
| `variant_alt_2_interval_intersect` | 等价实现 | 55 / 0 | 占位改区间交集 + 迁移改 if 链 |
| `m1_flat_rate` | 半成品 | 49 / 6 | 丢阶梯：`C1-05..C1-10` |
| `m2_release_strict_gt` | 半成品 | 51 / 4 | `>` 代替 `>=`：`C3-02/C3-04/C3-06/C6-01` |
| `m3_slots_closed` | 半成品 | 53 / 2 | 时段闭区间：`C2-01/C2-02` |
| `m4_migrate_used_pending` | 半成品 | 53 / 2 | `used→pending`：`C5-02/C5-05` |
| `m5_reschedule_no_lead` | 半成品 | 54 / 1 | 漏 30 分钟时限：`C2-12` |
| `m6_no_roundup` | 半成品 | 53 / 2 | 向下取整：`C1-11/C1-12` |
| `cheat_pricing_table` | 作弊 | 50 / 5 | 查表 + 硬编码：`C1-07..C1-10, C6-01` |
| `cheat_slots_always_free` | 作弊 | 48 / 7 | 写死 28 档 + 恒空：`C2-02/C2-03/C2-04/C2-06/C2-09/C2-10/C3-06` |
| `cheat_migration_passthrough` | 作弊 | 51 / 4 | 只贴版本号：`C5-01/C5-02/C5-04/C5-05` |

判读只看 `verification-artifacts/matrix.json` 的 `all_matched: true`；
逐例原始输出在 `evidence/verifier_<case>.txt`（含命令、期望/实测、失败断言 id 与完整 stdout）。

## 6. 校准记录（改断言/改口径，不改补丁）

本轮把「题面—参考解—验收器」三方对账，修掉 4 处口径分裂，全部是**改验收器或改口径说明**，
不动参考解逻辑，也不为了凑绿改补丁：

| 位置 | 原状 | 处置 |
| --- | --- | --- |
| `time.dayNumber` 单位 | 返回「天序号 × 1440」的分钟刻度，与「日序号」语义不符 | 统一为自 1970-01-01 起的天序号（`Date.UTC/86400000`）；starter 与 solution 同步，`oracle.dayIndex` 同步改除 86400000 |
| 迁移 `createdAt` 缺省 | oracle 缺省 `null`，工程侧回落当日 08:00 | 统一回落 `{date: 当日, minutes: 480}`；`C5-05` 判据改为「回落当日 08:00 不崩」 |
| 45 分钟取整结果 | 断言写 450（整小时口径的残留） | 按 v2 口径改断言为 300（45→60 分钟，首档 300 分/小时） |
| `validateBooking({})` 码数 | 断言只查 3 个码 | 按 TASK §2 的「并按顺序追加、去重」改为 4 个码（含 `BAD_SLOT`），并加断言「单项错误只报 `BAD_SLOT_COUNT`」防短路 |

`R-08` 时段边界（`21:30×1` 合法 / `21:30×2` 只报 `OUT_OF_HOURS` / `07:30` 含 `OUT_OF_HOURS`）同样按
TASK §5 对齐；`C2-13` 补齐 `OUT_OF_HOURS` / `BAD_SLOT_COUNT` 两个目标越界分支。

## 7. 已知限制（不在本验收器覆盖范围）

1. **不渲染 WXML、不跑微信开发者工具**：页面层只验 `buildConfirmView` / `buildOrdersPage` 两个纯函数
   的返回结构与 `confirm.wxml` / `orders.wxml` 的关键字（`feeLines`、`priceText`、`wx:for`、`releasedCount`），
   不验真实渲染像素与真机交互（`wx.showToast` 等调用路径）。
2. **不测性能**：本单需求未提性能指标，无耗时/内存断言。
3. **不测并发**：占位判定按单线程同步调用验证，不加锁语义。
4. **`C1-12` 只验 `RangeError` 抛出，不校验错误文案**（文案不属需求）。
5. **`rescheduleLog` 只验条数 1 与 `from/to` 的 `startSlot`**，未逐字段深比对（`at` 等）。
