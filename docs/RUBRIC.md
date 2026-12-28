# 评分细则（RUBRIC）· 19752

> 本文件是 `verifier/run_verifier.js` 的判分口径说明，与 `docs/orders/19752.md` 第 4 节、
> `verifier/DESIGN.md` 第 3 节同源（数字全部来自同一次运行：`verification-artifacts/matrix.json`）。

## 1. 计分公式

- 55 条断言，按 7 个类别加权，权重合计 **100**：

| 类别 | 内容 | 断言数 | 权重 |
| --- | --- | ---: | ---: |
| C1 | 阶梯计价 + 单次封顶 + 30 分钟向上取整 | 12 | 22 |
| C2 | 时段表 / 占位 / 改约 | 13 | 18 |
| C3 | 未签到自动释放 | 6 | 12 |
| C4 | 我的预约页（先释放再列单 + 已释放分区） | 3 | 8 |
| C5 | v1 历史订单迁移 | 5 | 12 |
| C6 | 参数化（无硬编码）与页面/配置契约 | 2 | 6 |
| R | 既有功能回归 | 14 | 22 |

- 类别得分 = `round(该类通过数 / 该类总数 × 权重, 2)`；总分 = 各类别得分之和（满分 100，四舍五入 2 位）。
- **通过线（resolved）**：`failed === 0` 且 `score === 100`。任何一条红即 `resolved = NO`，
  不给「部分通过」的合格判定；`score` 只用于诊断（哪一类弱）。
- 退出码：`0` = 全过 · `2` = 有断言失败 · `3` = 验收器自检失败（夹具与 `oracle.js` 不一致，需先修验收器，不得当候选的错）。
- 断言之间**独立**：每条独立 `try/catch`，一条抛错不影响其余 54 条的计数；
  候选缺文件时 55 条全数照跑（缺的模块相关断言逐条记红），保证分母恒为 55。

## 2. 55 条断言全表

（部分断言描述标「隐藏边界」：隐藏夹具 `verifier/fixtures_hidden.json` 另含 240 / 270 / 330 等题面数值表未列的中间档，以及 28 档时段表与状态词表；候选只能按题面规则口径推算，不能从题面反查答案。）

| 断言 | 类别 | 判据（题面口径） |
| --- | --- | --- |
| `C1-01` | C1 | quotePrice(30).total = 150（首 2 小时 3 元/小时，半小时 1.5 元） |
| `C1-02` | C1 | quotePrice(60).total = 300 |
| `C1-03` | C1 | quotePrice(90).total = 450 |
| `C1-04` | C1 | quotePrice(120)：total 600 / capped=false / 明细 1 行 |
| `C1-05` | C1 | quotePrice(150).total = 700（超出 30 分钟按 2 元/小时） |
| `C1-06` | C1 | quotePrice(180).total = 800 |
| `C1-07` | C1 | quotePrice(210).total = 900（隐藏边界） |
| `C1-08` | C1 | quotePrice(300)：raw = total = 1200 且 capped=false（恰好到顶不标记封顶） |
| `C1-09` | C1 | quotePrice(360)：raw 1400 / total 1200 / capped=true |
| `C1-10` | C1 | quotePrice(360) 明细 3 行，末行为封顶抵扣 −200 分 |
| `C1-11` | C1 | quotePrice(45)：billedMinutes 60（不足 30 分钟按 30 分钟向上取整）、total 300 |
| `C1-12` | C1 | 非法时长一律拒绝：0 / -30 / 390 / "60" 抛错；normalizeMinutes(31)=60、normalizeMinutes(360)=360 |
| `C2-01` | C2 | buildSlots() 共 28 档，首档 08:00-08:30，末档 21:30-22:00（半开区间不含越界档） |
| `C2-02` | C2 | buildSlots 跟随入参：09:00-11:00 步长 60 分钟 = 2 档（09:00 / 10:00） |
| `C2-03` | C2 | isSlotFree 半开区间相邻不重叠：09:00×2 档的订单不挡 10:00，也不误放 09:30；他座位不受影响 |
| `C2-04` | C2 | isSlotFree 只认 pending / checked_in：cancelled 不占位、checked_in 占位 |
| `C2-05` | C2 | isSlotFree：expired（未签到释放）不占位 |
| `C2-06` | C2 | isSlotFree 支持 ignoreOrderId：传自身 id 时忽略自己的占用，不传则算占用 |
| `C2-07` | C2 | rescheduleOrder 成功：changeCount=1、座位/时段/档数更新、rescheduleLog 记 from/to、createdAt 不重置 |
| `C2-08` | C2 | 改约后 price 按新档数重算：2 档 300 分 → 4 档 600 分 |
| `C2-09` | C2 | 改约后原时段自动释放：旧时段 isSlotFree=true、新时段 isSlotFree=false |
| `C2-10` | C2 | 改约占位：目标被他人占用 → SEAT_TAKEN；目标与自己原时段重叠（忽略自身）→ 放行 |
| `C2-11` | C2 | 每单只允许改约 1 次：第二次改约 → RESCHEDULE_LIMIT |
| `C2-12` | C2 | 改约时限：距开始恰好 30 分钟允许，29 分钟 → RESCHEDULE_TOO_LATE |
| `C2-13` | C2 | 改约其它拒绝分支：目标与自身完全相同 → RESCHEDULE_NOOP；非 pending → ORDER_NOT_PENDING；目标越界 / 档数越界 → OUT_OF_HOURS / BAD_SLOT_COUNT |
| `C3-01` | C3 | 下单后 9 分钟未签到：不释放（状态仍 pending、released 为空） |
| `C3-02` | C3 | 下单后恰好 10 分钟未签到：释放为 expired 并写 expiredAt |
| `C3-03` | C3 | 已签到 / 已取消的单不释放（放很久也不动） |
| `C3-04` | C3 | 自动释放幂等：二次调用不重复释放、不改写 expiredAt |
| `C3-05` | C3 | releaseExpired 不修改入参：原数组原对象仍是 pending，返回新数组 |
| `C3-06` | C3 | 释放后座位可约：释放前 isSlotFree=false，释放后 isSlotFree=true |
| `C4-01` | C4 | buildOrdersPage 先跑自动释放再列有效单：返回 released / releasedCount / 已回写的 all |
| `C4-02` | C4 | buildOrdersPage：pending + checked_in 都展示，statusText 中文、priceText 金额、按时间升序 |
| `C4-03` | C4 | buildOrdersPage 空输入不崩：orders/released 空数组、releasedCount 0 |
| `C5-01` | C5 | migrateV1Order 基础映射：user→userId / seat→seatId / start→startSlot / duration 90→slotCount 3 / state booked→pending / createdAt 字符串归一 / 价格按 v2 重算 |
| `C5-02` | C5 | state 词表全覆盖：booked/pending→pending、used/checked_in→checked_in、cancel/cancelled→cancelled |
| `C5-03` | C5 | 迁移幂等：已是 v2 的对象原样返回，不重算价格、不改字段 |
| `C5-04` | C5 | 迁移错误码：未知版本 → MIGRATE_UNKNOWN_VERSION；缺 id → MIGRATE_MISSING_ID；非对象 → MIGRATE_BAD_RECORD |
| `C5-05` | C5 | 迁移边界：duration 45→slotCount 2；duration 缺失→1；desk 可当 seat；createdAt 缺失回落当日 08:00 不崩 |
| `C6-01` | C6 | 无硬编码：改 rules.PRICING 费率/封顶、改 AUTORELEASE.noShowMinutes 后行为立刻跟随（且 pricing.js 源码不含金额字面量） |
| `C6-02` | C6 | 配置与页面契约：rules 五组键齐备、app.json 3 页 2 tab、confirm.wxml 有 feeLines、orders.wxml 有已释放分区 |
| `R-01` | R | time 往返一致 16 组，非法时刻抛错 |
| `R-02` | R | minutesBetween 跨天差值正确（2031-03-09 23:30 → 2031-03-10 00:15 = 45） |
| `R-03` | R | formatDurationText：90 → 1 小时 30 分；60 → 1 小时；30 → 30 分钟 |
| `R-04` | R | overlaps 半开区间：[09:00,10:00) 与 [10:00,11:00) 不重叠，与 [09:30,10:30) 重叠 |
| `R-05` | R | createOrder 返回字段齐全：id/userId/seatId/date/startSlot/slotCount/status/createdAt/price.total |
| `R-06` | R | createOrder 拒绝非法参数：缺 date → BAD_DATE；slotCount 0/13 → BAD_SLOT_COUNT；startSlot 08:15 → UNALIGNED_SLOT；"7:30" → BAD_SLOT |
| `R-07` | R | validateBooking 并报多错且去重：空输入给 4 个码（BAD_DATE / BAD_SEAT / BAD_SLOT_COUNT / BAD_SLOT） |
| `R-08` | R | validateBooking 时段边界：21:30×1 合法；21:30×2 → OUT_OF_HOURS；07:30 含 OUT_OF_HOURS（并在当日 now 之后另记 SLOT_IN_PAST） |
| `R-09` | R | validateBooking 过去值：昨天 → DATE_IN_PAST；当日 08:00 当 now=08:00 → SLOT_IN_PAST；08:30 合法 |
| `R-10` | R | 签到窗口：提前 30 分钟可签、提前 31 分钟 → CHECKIN_TOO_EARLY；迟到 15 分钟可签、迟到 16 分钟 → CHECKIN_TOO_LATE |
| `R-11` | R | checkInOrder 非 pending → ORDER_NOT_PENDING；cancelOrder 已签到 → CANCEL_NOT_ALLOWED |
| `R-12` | R | cancelOrder：pending → cancelled 且带 cancelledAt；已取消单再取消 → ORDER_ALREADY_CLOSED |
| `R-13` | R | listMyOrders：只列同 userId 的 pending/checked_in，按 date → startSlot 升序 |
| `R-14` | R | 演示数据完整：6 座位（id/name/zone 齐全）、3 条 v2 示例订单、3 条 v1 历史订单 |

## 3. 判定读数口径

1. 只看 `verifier/run_verifier.js <候选目录>` 的 `## 汇总` 行：`total=55 passed=? failed=? score=? resolved=?`。
2. 分类得分表用于定位弱项；单条失败原因看 `## 失败断言` 段的 `id — reason`（含真实值 vs 期望值）。
3. 机器可读：`--json <path>` 输出 `{total, passed, failed, score, resolved, categories[], assertions[]}`。
4. 矩阵口径（14 例）见 `verification-artifacts/matrix.json`：`all_matched: true` 才算出包；
   任一份 `expected` 与 `expect_fail` 不符即说明验收器或覆盖层有问题，须先修再交付。

## 4. 与 AC 的对应

AC1（题目齐全）→ 包内 `task/` `starter/` `solution/` `verifier/` 四层齐件（见 `package_gate`）；
AC2（环境可独立启动稳定复现）→ `scripts/run_evidence.py` 一次跑完 14 例、`test_package.py` 一条命令复跑；
AC3（verifier 独立设计复核、覆盖功能与回归）→ 本表 41 条变更断言 + 14 条回归断言，`oracle.js` 独立重算；
AC4（不完整实现与规避测试不通过；不同正确实现均通过）→ 矩阵 6 个半成品 + 3 个作弊样本全红、2 个等价实现全绿；
AC5（来源与授权）→ `docs/SOURCES_AND_LICENSES.md`。
