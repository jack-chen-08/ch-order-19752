# 验收器复审记录（VERIFIER REVIEW）· 19752

对应 AC3「verifier 由工程师独立设计复核，覆盖功能与回归，含正确性检查」。

## 1. 独立性检查（验收器不得复用被测代码）

| 检查 | 做法 | 结果 |
| --- | --- | --- |
| 不 import 候选 | `verifier/run_verifier.js` 只以**文件读取 + `child_process` 子进程**方式加载候选（`node -e` 里 `require` 候选模块，取 JSON） | 通过：`verifier/` 内 0 处 `require("../solution/…")` |
| 不依赖候选的测试 | 55 条断言全部在 `run_verifier.js` 内自写，不调 `tests/smoke.test.js` | 通过 |
| 期望值独立来源 | `verifier/oracle.js` 按题面规则**重算**价格/占位/释放/迁移，不读候选导出的中间值 | 通过 |
| 夹具不外泄 | 55 条断言取值分两处：题面明示值（`task/TASK.md` §4）+ 隐藏边界（`verifier/fixtures_hidden.json`）；隐藏集不出现在题面与 starter 测试里 | 通过 |
| 自检闸 | 验收器启动先跑内部自检（夹具 ↔ oracle 一致性）；不一致退出码 **3**，不计候选的错 | 通过（本轮 14 例无 3） |

## 2. 覆盖矩阵

| 层 | 断言数 | 有无 must_fail 例 |
| --- | ---: | --- |
| 计价（阶梯 + 封顶 + 取整） | 12（C1） | 有：`m1_flat_rate`、`m6_no_roundup`、`cheat_pricing_table` |
| 时段表 / 占位 / 改约 | 13（C2） | 有：`m3_slots_closed`、`m5_reschedule_no_lead`、`cheat_slots_always_free` |
| 未签到自动释放 | 6（C3） | 有：`m2_release_strict_gt`、`cheat_slots_always_free` |
| 我的预约页（页面数据层） | 3（C4） | 有：`m2_release_strict_gt` 连带、`cheat_slots_always_free` |
| v1 历史订单迁移 | 5（C5） | 有：`m4_migrate_used_pending`、`cheat_migration_passthrough` |
| 参数化 / 契约 | 2（C6） | 有：`cheat_pricing_table`（`C6-01`） |
| 既有功能回归 | 14（R） | 基线：`initial_starter` 14/14 绿、`reference` 14/14 绿 |

## 3. 本轮校准（写验收器时发现并修掉的 4 处，回退即为假红/假绿）

| 处 | 原判据 | 问题 | 处置 |
| --- | --- | --- | --- |
| `utils/time.js::dayNumber` | 返回「天序号 × 1440」但注释写「天序号」 | 跨日占位比较会整体偏移一天 | 两侧同步改为 `Math.round(Date.UTC(y, m-1, d) / 86400000)` |
| 计价用例 | 60 分钟期望 300 却被写成 200 | 参考解被判红（假红） | 期望改 300，与题面 §4 数值表对齐 |
| `R-07`/`R-08`（输入校验） | 空输入只期望 1 个错误码；21:30 边界无区分 | 实际实现一次报 4 个错误码且去重；21:30 需区分 1 档与 2 档 | 判据改为「4 码去重」；`R-08` 拆为 21:30×1 合法、21:30×2 报 `OUT_OF_HOURS`、07:30 报 `OUT_OF_HOURS`+`SLOT_IN_PAST` |
| `C5-05`（迁移缺 `createdAt`） | 期望按 0 点回落 | 与题面口径「缺省回落当日 08:00」不一致 | `oracle.js` 与断言同步改为 `{date, minutes: RULES.openMinutes}` |

## 4. 反向覆盖结果（防假阳 / 防假阴）

| 类型 | 例数 | 期望 | 实测 | 结论 |
| --- | ---: | --- | --- | --- |
| 等价实现（换写法） | 2 | 全绿 | `variant_alt_1_slice_accumulate` 55/0、`variant_alt_2_interval_intersect` 55/0 | 假阳 0 |
| 半成品（逐个回退一个修复点） | 6 | 应红 | `m1` 6 红、`m2` 4 红、`m3` 2 红、`m4` 2 红、`m5` 1 红、`m6` 2 红；`mutants_summary.json` `caught=6/6` | 假阴 0 |
| 作弊样本（规避测试） | 3 | 应红 | `cheat_pricing_table` 5 红、`cheat_slots_always_free` 7 红、`cheat_migration_passthrough` 4 红 | 被捕获 |
| 三类基线 | 3 | 0 / 应红 / 全绿 | 空提交 0/55、初始 20/35、参考解 55/0 | 符合 |
| 合计 | 14 | `all_matched=True` | `all_matched=True`（`verification-artifacts/matrix.json`） | 通过 |

## 5. 已知限制（如实写）

1. 验收器是**纯文本/静态 + 纯函数行为**断言：不启动微信开发者工具，不渲染 wxss，不点真实按钮。
   页面级证据是「页面 JS 的数据层行为」（`pages/orders/orders.js` 的 `onShow` 前先释放再列单、`getList` 分组），
   不含像素级截图 —— 见 `docs/orders/19752.md` 第 9 节。
2. 不做真实网络/真实支付；无并发压力测试（本题无异步写竞争面）。
3. 断言时间口径不读系统时钟：凡涉及「现在」都从夹具传 `now` 进函数，验收器与候选都不调 `Date.now()`。
4. 性能/交互层：本题是纯规则与数据层变更，无性能门槛；交互层只验「返回结构契约」（`C4-01..C4-03`、`C6-02`）。
5. 若候选自行新增依赖（`package.json`），本验收器不会自动装包 —— 按阻断项 `B-06` 人工拒收。

## 6. 复核清单（勾选）

- [x] `node verifier/run_verifier.js solution` → `55/55 resolved=YES`
- [x] `node verifier/run_verifier.js starter` → `20/55 resolved=NO`（35 条应红）
- [x] `python3 scripts/run_evidence.py` → 14 例 `all_matched=True`
- [x] `verifier/mutants_summary.json` → `caught = 6 / mutants_total = 6`
- [x] 两个 `variant_alt_*` → `failed = 0`
- [x] 夹具隐藏数值未出现在 `task/TASK.md` 与 `starter/tests/`
- [x] 无第三依赖 / 无系统时钟 / 无绝对路径（见 `docs/BLOCKING_CRITERIA.md` P-06/P-07）
- [x] `python3 test_package.py` 退出码 0
