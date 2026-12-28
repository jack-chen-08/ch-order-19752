# 参考解修复点清单（solution / v1 → v2）

本目录是 `starter/` 的参考解：保留 v1 的工程结构、页面与既有测试，按 5 个变更点（C1–C5）
改 6 个文件、新增 1 个文件。全部改动都在纯逻辑层（`utils/`、`config/`），
页面只做展示与编排，不从页面里算钱、不写死费率。

## 改动文件一览

| 文件 | 动作 | 对应变更点 | 改了什么 |
| --- | --- | --- | --- |
| `config/rules.js` | 改 | C1 C2 C3 | `PRICING` 由 `{hourly:300}` 换成阶梯参数 `{firstTierMinutes:120, firstTierRate:300, extraRate:200, cap:1200, roundUpMinutes:30}`；新增 `RESCHEDULE{minLeadMinutes:30,maxTimes:1}`、`AUTORELEASE{noShowMinutes:10}` |
| `utils/pricing.js` | 改 | C1 | 阶梯计价 + 单次封顶 + 30 分钟向上取整；新增 `normalizeMinutes` 上限校验（`maxSlotCount × stepMinutes`）；返回 `lines` 三段明细（首 2 小时 / 超出部分 / 封顶抵扣） |
| `utils/slots.js` | 改 | C2 | `buildSlots` 闭区间 `m <= close` 改半开区间 `m < close`（去掉 22:00–22:30 的越界档）；`isSlotFree` 只认 `ACTIVE_STATUS = ["pending","checked_in"]`；新增 `ignoreOrderId` 形参（改约时忽略自己那张单） |
| `utils/booking.js` | 改 | C2 C3 | 新增 `rescheduleOrder`（5 道校验）、`releaseExpired`（未签到自动释放）、`elapsedSinceCreated`；`createOrder` 增加 `orders` 占位校验（`SEAT_TAKEN`）与 `changeCount:0` |
| `utils/migration.js` | 新增 | C5 | `migrateV1Order`：v1 历史订单 → `schemaVersion:2`（`user→userId`、`seat/desk→seatId`、`start→startSlot`、`duration→slotCount`、`state→status`、`createdAt` 字符串 → `{date,minutes}`），幂等，三个迁移错误码 |
| `pages/confirm/confirm.js` | 改 | C1 | `buildConfirmView` 先跑 `validateBooking`（非法返回 `ok:false` + `errors`），合法时用 `pricing.quotePrice` 生成 `feeLines` 明细文本 |
| `pages/confirm/confirm.wxml` | 改 | C1 | 增加 `结算明细` 区（`wx:for="{{view.feeLines}}"`）与错误码区 |
| `pages/confirm/confirm.wxss` | 改 | C1 | 补 `.fee-lines / .fee-title / .fee-line / .fee-error` 样式 |
| `pages/orders/orders.js` | 改 | C3 C4 | `buildOrdersPage` 先 `booking.releaseExpired` 再列有效单，返回 `released` / `releasedCount` / 已更新的 `all`；行数据带 `changeCount` |
| `tests/changes.test.js` | 新增 | 自检 | 6 条本次变更的自检（不是判分器） |

## 修复点与根因（逐条）

### C1 阶梯计价 + 单次封顶 + 30 分钟向上取整
- 根因：v1 只有 `PRICING.hourly` 一个单价，`Math.ceil(minutes/60)*60` 向上取整到整小时，没有阶梯、没有封顶。
- 修复：`quotePrice(minutes)` 先 `normalizeMinutes` 折到 30 分钟档，`首 2 小时 = 首段分钟/60 × firstTierRate`，
  `超出 = 超出分钟/60 × extraRate`，`total = min(raw, cap)`，`capped = raw > cap`。
- 边界：`300 分钟 → raw = cap = 1200 ⇒ capped=false`；`330 分钟 → raw = 1300 ⇒ capped=true, total=1200`。
- 参数化：费率、档位长度、封顶额一律读 `rules.PRICING`，把 `firstTierRate` 改 600 时 `quotePrice(60)` 立刻变 600 分（verifier 有参数化断言守这条）。

### C2 改约（每单 1 次、开始前 30 分钟含）
- 根因：v1 没有改约入口；`isSlotFree` 不判订单状态，已取消 / 已释放的单永远占着座位，改约后原时段也释放不掉。
- 修复：`isSlotFree` 增加 `ACTIVE_STATUS` 白名单与 `ignoreOrderId`；`rescheduleOrder` 按顺序校验
  `ORDER_NOT_FOUND → ORDER_NOT_PENDING → RESCHEDULE_LIMIT → RESCHEDULE_TOO_LATE → 目标参数（validateBooking 首码）
  → RESCHEDULE_NOOP → SEAT_TAKEN`，通过后搬座位/时段、`changeCount+1`、按新 `slotCount` 重算 `price`、追加 `rescheduleLog`。
- 注意：改约**不重置** `createdAt`（未签到自动释放的计时照常走），这是口径写死的一条，见 TASK.md。

### C3 未签到 10 分钟自动释放
- 根因：v1 的 `pending` 单没有超时出口，占位永远挂着。
- 修复：`releaseExpired(orders, now)` 对 `pending` 且 `elapsedSinceCreated >= noShowMinutes` 的单置 `expired` 并写 `expiredAt`；
  非 `pending`（`checked_in` / `cancelled` / 已是 `expired`）一律不动，因此天然幂等；返回新数组，不改入参。
- 联动：`expired` 不在 `ACTIVE_STATUS` 里，释放后 `isSlotFree` 自动变为 `true`，座位可被再次预约。

### C4 我的预约页（只列有效单 + 已释放分区）
- 根因：v1 页面只列有效单，但没有「已释放」分区，也没有在展示前跑自动释放，用户看不到哪些单被释放了。
- 修复：`buildOrdersPage(orders, userId, now)` 先 `releaseExpired` 再 `listMyOrders`，返回 `released`（本次释放的单 id 数组）、
  `releasedCount`、`all`（状态已更新的全量数组，页面 `this._orders` 会被回写）。

### C5 v1 历史订单迁移
- 根因：v1 线上存量单是旧字段（`user/seat|desk/start/duration/state`，`createdAt` 是 `"YYYY-MM-DDTHH:MM"` 字符串），新逻辑读不到。
- 修复：`migrateV1Order(record)`：
  - `schemaVersion === 2` 原样返回（幂等，不重算价格）；
  - `schemaVersion` 既不是 1 也不是 2 → `MIGRATE_UNKNOWN_VERSION`；缺 `id` → `MIGRATE_MISSING_ID`；非对象 → `MIGRATE_BAD_RECORD`；
  - `state` 词表：`booked/pending→pending`、`used/checked_in→checked_in`、`cancel/cancelled→cancelled`，未知词回落 `pending`；
  - `duration` 非整档向上取整为 `slotCount`（`ceil(duration/stepMinutes)`，最小 1）；`createdAt` 解析不到给 `null` 不抛；
  - 价格按 v2 口径重算（`price = quotePrice(slotCount × stepMinutes)`）。

## 未改动（回归保护）

`utils/time.js`、`utils/validate.js`、`utils/orders.js`、`mock/seed.js`、`pages/seats/*`、`app.json`、`app.js`、
`project.config.json`、`tests/smoke.test.js` 一律保持 v1 原样——既有冒烟 3 条与回归断言必须继续通过。

## 自检

```bash
cd solution && node --test tests/*.test.js     # 9 条全过（3 条既有冒烟 + 6 条本次变更）
```
