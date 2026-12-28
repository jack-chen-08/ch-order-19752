# 任务说明：邻座自习室 · 座位预约小程序 v1 → v2 需求变更

## 0. 背景与目标

「邻座自习室」是微信小程序原生工程（**无第三方依赖、不联网、不读系统时钟**），
`starter/` 是线上 v1 的全部代码：三个页面（选座 / 确认 / 我的预约）、纯逻辑层在 `utils/`、
规则参数集中在 `config/rules.js`、演示数据在 `mock/seed.js`。

运营方在 v1 上线两个月后提出**一次需求变更**（共 5 条，编号 C1–C5）：

| 编号 | 变更点 | 业务原话 |
| --- | --- | --- |
| C1 | 计费规则调整 | 「首 2 小时 3 元/小时，超出部分 2 元/小时，单次封顶 12 元；不足 30 分钟按 30 分钟算。」 |
| C2 | 支持改约 | 「下单后开始前 30 分钟（含）可以改约，每单只能改 1 次，改约不重新计时。」 |
| C3 | 未签到自动释放 | 「下单后满 10 分钟没签到，自动释放该时段，别人可以订。」 |
| C4 | 我的预约页改造 | 「展示前先跑自动释放；页面上要多一个『已释放』分区，能看到哪几单被释放了。」 |
| C5 | 历史订单迁移 | 「v1 老订单的字段和状态名跟现在不一样，要能读进来、按新规则重算价。」 |

你的任务：**在 `starter/` 基础上完成 v1 → v2 的全部变更**，交付一份可直接运行、
可离线验收的 v2 工程。所有业务规则必须落在 `utils/` 与 `config/rules.js` 里，
页面只做展示与编排（不在页面里算钱、不写死费率）。

## 1. 硬性工程约束

1. 只用 Node 内置模块（`node:test` 做测试），**不装包、不联网、不读 `Date.now()` / `new Date()`**，
   所有时间一律由入参传入（`now = { date: "YYYY-MM-DD", minutes: 分钟数 }`）。
2. 金额一律用「分」（整数），时刻一律 `"HH:MM"`，日期一律 `"YYYY-MM-DD"`。
3. 费率 / 上限 / 窗口一律从 `config/rules.js` 读，`utils/pricing.js` 源码里不得出现金额字面量
   （`300` / `200` / `1200` / `600` 这些数字不能硬编码在计价逻辑里）。
4. 保持 v1 的既有行为与导出签名不变（`utils/time.js`、`utils/validate.js`、`utils/orders.js`、
   `mock/seed.js`、`pages/seats/*`、`app.json` 的 3 页 2 tab 结构），既有冒烟测试 3 条继续通过。
5. 错误处理统一用 `Error` 且带 `err.code`（见 §2 错误码表）；校验函数 `validateBooking` 不抛异常，
   返回错误码数组；`utils/booking.js` 的生命周期函数失败时 `throw` 带码错误。
6. 不引入真实数据：`mock/seed.js` 的座位 / 订单 / 历史订单全部为合成数据（保持 6 座位、3 条 v2 示例单、3 条 v1 历史单）。

## 2. 错误码表（全量）

下单校验（`validateBooking` 返回数组，按此顺序追加，**去重**，不短路）：

`BAD_DATE`（日期不是 `YYYY-MM-DD`）· `BAD_SEAT`（座位 id 非空字符串才合法）·
`BAD_SLOT_COUNT`（不是整数或不在 `[minSlotCount, maxSlotCount]`）· `BAD_SLOT`（时刻格式非法）·
`DATE_IN_PAST`（早于 now 当日）· `SLOT_IN_PAST`（当日且开始时刻 ≤ now 的分钟数）·
`UNALIGNED_SLOT`（开始时刻不是 `stepMinutes` 的整倍）· `OUT_OF_HOURS`（开始早于 `HOURS.open`
或 `start + slotCount × step > HOURS.close`）。

生命周期 / 占位：`SEAT_TAKEN` · `ORDER_NOT_FOUND` · `ORDER_NOT_PENDING` ·
`CHECKIN_TOO_EARLY` · `CHECKIN_TOO_LATE` · `CANCEL_NOT_ALLOWED` · `ORDER_ALREADY_CLOSED` ·
`RESCHEDULE_LIMIT` · `RESCHEDULE_TOO_LATE` · `RESCHEDULE_NOOP`。

迁移：`MIGRATE_UNKNOWN_VERSION` · `MIGRATE_MISSING_ID` · `MIGRATE_BAD_RECORD`。

订单状态词表（v2）：`pending`（待签到）· `checked_in`（已签到）· `cancelled`（已取消）· `expired`（已释放）。
**有效占用状态**只有 `pending` 与 `checked_in`。

## 3. 参数契约（`config/rules.js`）

必须保留 `HOURS{open,close,stepMinutes}`、`BOOKING{minSlotCount,maxSlotCount,checkinEarlyMinutes,checkinLateMinutes}`
四组既有键，并新增三组（键名固定）：

```js
PRICING:     { firstTierMinutes: 120, firstTierRate: 300, extraRate: 200, cap: 1200, roundUpMinutes: 30 }
RESCHEDULE:  { minLeadMinutes: 30, maxTimes: 1 }
AUTORELEASE: { noShowMinutes: 10 }
```

v1 的 `PRICING.hourly` 停用（可删）。`HOURS` 仍为 `{ open: "08:00", close: "22:00", stepMinutes: 30 }`，
`BOOKING` 仍为 `{ minSlotCount: 1, maxSlotCount: 12, checkinEarlyMinutes: 30, checkinLateMinutes: 15 }`。

## 4. 逐条变更的验收口径

### C1 阶梯计价 + 单次封顶 + 30 分钟向上取整（`utils/pricing.js`）

新增导出 `normalizeMinutes(minutes)` 与 `quotePrice(minutes)`（v1 只有 `quotePrice`）。

- `normalizeMinutes(m)`：非数字 / 非有限 / `<= 0` → `throw RangeError`；`m > maxSlotCount × stepMinutes`
  （即 360）→ `throw RangeError`；否则按 `roundUpMinutes` **向上取整**到 30 的整数倍
  （`31 → 60`、`45 → 60`、`360 → 360`）。
- `quotePrice(minutes)` 返回 `{ minutes, billedMinutes, raw, total, capped, lines }`：
  - `billedMinutes = normalizeMinutes(minutes)`；
  - 首段 = `min(billedMinutes, firstTierMinutes)` 分钟，金额 `round(首段分钟 / 60 × firstTierRate)`；
  - 溢出段 = `max(0, billedMinutes - firstTierMinutes)` 分钟，金额 `round(溢出分钟 / 60 × extraRate)`；
  - `raw = 首段金额 + 溢出金额`；`capped = raw > cap`；`total = min(raw, cap)`；
  - `lines` 为**明细数组**，每项 `{ label, minutes, amount }`：
    首段一行（`label` 形如 `"首 2 小时内"`）；溢出分钟 > 0 时追加一行（`label` 含 `"超出"`）；
    `capped` 为真时再追加一行，`label` **必须含「封顶」二字**，`minutes: 0`，`amount = total - raw`（负数）。
- 具体数值（金额单位：分）：

| 分钟 | billed | raw | total | capped | 明细行数 |
| --- | --- | --- | --- | --- | --- |
| 30 | 30 | 150 | 150 | false | 1 |
| 45 | 60 | 300 | 300 | false | 1 |
| 60 | 60 | 300 | 300 | false | 1 |
| 90 | 90 | 450 | 450 | false | 1 |
| 120 | 120 | 600 | 600 | false | 1 |
| 150 | 150 | 700 | 700 | false | 2 |
| 180 | 180 | 800 | 800 | false | 2 |
| 210 | 210 | 900 | 900 | false | 2 |
| 300 | 300 | 1200 | 1200 | false | 2（恰好到顶**不**标封顶） |
| 360 | 360 | 1400 | 1200 | true | 3（末行 −200） |

### C2 时段表 / 占位 / 改约（`utils/slots.js` + `utils/booking.js`）

- `buildSlots(opts?)`：`opts` 可含 `{ open, close, stepMinutes }` 覆盖默认；档位为**半开区间**，
  共 `(close - open) / step` 档 —— 默认 `08:00–22:00` 步长 30 分钟即 **28 档**，首档 `08:00–08:30`，
  末档 `21:30–22:00`（**不含** `22:00–22:30`）。自定义 `09:00–11:00` 步长 60 → 2 档。
- `overlaps(aStartMin, aCount, bStartMin, bCount, step)`：左闭右开区间判重叠，
  相邻不重叠（`[09:00,10:00)` 与 `[10:00,11:00)` 不重叠），交叉重叠。
- `isSlotFree(seatId, date, startSlot, slotCount, orders, ignoreOrderId?)`：
  只把 `pending` / `checked_in` 的单当占用（`cancelled`、`expired` 不占位）；
  传 `ignoreOrderId` 时忽略该 id 自身的占用（改约时用）。
- `rescheduleOrder(order, target, now, orders)`：`target = { seatId, date, startSlot, slotCount }`。
  依次判 `ORDER_NOT_FOUND` → `ORDER_NOT_PENDING` → `RESCHEDULE_LIMIT`（`changeCount >= maxTimes`）→
  `RESCHEDULE_TOO_LATE`（`距开始分钟数 < minLeadMinutes`，**恰好 30 分钟允许**）→
  目标参数校验（`validateBooking` 的第一个错误码）→ `RESCHEDULE_NOOP`（目标三字段与原单完全相同）→
  `SEAT_TAKEN`（目标时段被他人占用，判占位时忽略自身 id）。
  成功后返回新对象：`seatId/date/startSlot/slotCount` 更新、`changeCount + 1`、`price` 按新档数重算、
  `rescheduleLog` 追加一条 `{ at: now, from: {seatId,date,startSlot,slotCount}, to: {...} }`。
  **`createdAt` 不重置**（自动释放计时照旧从下单时刻算），原时段因此单搬走而自动释放。
- `createOrder(input, now, orders?)`：v1 已有，v2 需带 `price`（`quotePrice(slotCount × stepMinutes)`）、
  `status: "pending"`、`createdAt: now`、`changeCount: 0`；传了 `orders` 时还要判占位，被占抛 `SEAT_TAKEN`。

### C3 未签到自动释放（`utils/booking.js`）

新增 `releaseExpired(orders, now)` → `{ orders, released }`：

- 只对 `status === "pending"` 且 **`elapsedSinceCreated(order, now) >= noShowMinutes`** 的单生效
  （`>=` 含端点：下单后恰好 10 分钟即释放；9 分钟不释放）；
- 释放 = 状态改 `expired` 并写 `expiredAt: now`；`released` 是本次释放的 id 数组；
- 幂等：非 `pending` 一律原样返回（不重写 `expiredAt`），二次调用 `released` 为空；
- **不修改入参数组与原对象**，返回新数组；
- 释放后该单不再占位（`isSlotFree` 变 `true`）。
- 另导出 `elapsedSinceCreated(order, now)` 与 `leadMinutes(order, now)`（距开始分钟数，可为负）。

### C4 我的预约页（`pages/orders/orders.js` + `.wxml`）

`buildOrdersPage(orders, userId, now)` → `{ orders, released, releasedCount, all }`：

- 先 `releaseExpired` 再 `listMyOrders`；`all` 是释放后的全量数组（页面会回写，**入参原数组不得被改**）；
- `orders` 为行数据：`id/seatId/date/startSlot/slotCount/status/changeCount` +
  `statusText` 中文（`待签到` / `已签到` / `已取消` / `已释放`）+ `priceText` 形如 `"¥3.00"`；
- 排序按 `date` 再 `startSlot` 升序；空输入返回空数组不崩；
- `orders.wxml` 增加**已释放分区**（用 `releasedCount` 控制显示、`wx:for` 列出被释放的单）。

### C5 v1 历史订单迁移（新增 `utils/migration.js`）

导出 `migrateV1Order(record)`（及 `V1_STATE`、`migrateOrders`）：

- `record.schemaVersion === 2` → 原样返回（幂等，不重算价格、不改字段）；
- `schemaVersion` 既非 1 也非 2 → `MIGRATE_UNKNOWN_VERSION`；缺 `id` → `MIGRATE_MISSING_ID`；
  非对象 / `null` / 字符串 / 数字 → `MIGRATE_BAD_RECORD`（均 `throw` 带码 Error）；
- 字段映射：`user → userId`、`seat` 或 `desk → seatId`、`start → startSlot`、
  `duration → slotCount`（`ceil(duration / stepMinutes)`，最小 1；缺 `duration` 视为 1 档）、
  `state` 词表 `booked/pending → pending`、`used/checked_in → checked_in`、`cancel/cancelled → cancelled`，
  未知词回落 `pending`；
- `createdAt`：`"YYYY-MM-DDTHH:MM"` 字符串 → `{ date: "YYYY-MM-DD", minutes: 分钟数 }`；
  已是 `{date, minutes}` 对象则沿用；**缺失或解析不到时回落 `{ date: record.date, minutes: 480 }`（当日 08:00），不抛不崩**；
- 输出必须带 `schemaVersion: 2`，且 `price = quotePrice(slotCount × stepMinutes)` 按 v2 口径重算；
- 迁移出的订单不参与自动释放/改约（`createdAt` 只作为字段保留）。

### C6 参数化与页面契约

- 改 `rules.PRICING.firstTierRate` 为 600 → `quotePrice(60).total === 600`；改 `cap` 为 500 →
  `quotePrice(360).total === 500 && capped === true`；改 `AUTORELEASE.noShowMinutes` 为 5 →
  下单后 5 分钟即释放。**行为必须随参数立刻变化**（这是"无硬编码"的判据）。
- `utils/pricing.js` 源码（去注释后）不得命中 `\b(300|200|1200|600)\b`。
- `config/rules.js` 五组键齐备（`HOURS/BOOKING/PRICING/RESCHEDULE/AUTORELEASE`）；
  `app.json` 保持 3 页 2 tab；`pages/confirm/confirm.wxml` 渲染 `feeLines` 与 `priceText`；
  `pages/orders/orders.wxml` 有 `wx:for` 与 `releasedCount`。
- `pages/confirm/confirm.js` 的 `buildConfirmView(input, now)`：先 `validateBooking`，
  不合法返回 `{ ok: false, errors, ... }`；合法时用 `quotePrice` 生成 `feeLines`（`["标签 ¥金额"]`）、
  `durationText`、`priceText`、`total`。`confirm.wxml` 增加「结算明细」区（`wx:for="{{view.feeLines}}"`）。

## 5. 回归要求（v1 既有行为不得改坏）

- `utils/time.js`：`toMinutes/fromMinutes` 往返一致、非法时刻 `throw`；`dayNumber(dateStr)`
  返回自 1970-01-01 起的天序号（负数日期不涉及）；`minutesBetween` 可跨天求差；
  `formatDurationText(90) === "1 小时 30 分"`、`(60) === "1 小时"`、`(30) === "30 分钟"`。
- `validateBooking`：空输入 `{}` 给 4 个码（`BAD_DATE`/`BAD_SEAT`/`BAD_SLOT_COUNT`/`BAD_SLOT`）且去重；
  `21:30×1` 合法、`21:30×2` 只报 `OUT_OF_HOURS`；`07:30` 含 `OUT_OF_HOURS`；
  昨天 → `DATE_IN_PAST`；当日 `08:00` 当 `now = 08:00` → `SLOT_IN_PAST`；`08:30` 合法；
  `startSlot: "08:15"` → `UNALIGNED_SLOT`；`slotCount: 0` 或 `13` → `BAD_SLOT_COUNT`；
  `firstError` 返回首码。
- `checkInOrder`：提前 30 分钟可签、提前 31 分钟 `CHECKIN_TOO_EARLY`；迟到 15 分钟可签、迟到 16 分钟 `CHECKIN_TOO_LATE`；
  非 pending → `ORDER_NOT_PENDING`。
- `cancelOrder`：pending → cancelled 并写 `cancelledAt`；已签到 → `CANCEL_NOT_ALLOWED`；已取消 → `ORDER_ALREADY_CLOSED`。
- `listMyOrders(orders, userId)`：只列同 userId 的 `pending`/`checked_in`，按 `date` → `startSlot` 升序。
- `mock/seed.js`：6 个座位（`id/name/zone` 齐全）、3 条 v2 示例订单、3 条 v1 历史订单（`schemaVersion: 1`）。
- `node --test tests/*.test.js` 仍全绿。

## 6. 交付物与自验

1. 改完的 v2 工程（目录结构与 `starter/` 对齐，新增 `utils/migration.js` 与本次变更的测试）。
2. `CHANGES.md`：逐条列出改动文件、变更点、根因、改法。
3. 自验：`node --test tests/*.test.js`；建议另写一个自验脚本对上面数值表逐项核对。

## 7. 禁止事项

- 禁止把测试里的期望值写成查表常量（如"30 分钟 = 150 分"的 switch 表）绕过规则参数；
- 禁止把 `isSlotFree` 写成恒 `true`、把 `buildSlots` 写成写死的 28 项常量数组；
- 禁止在 `utils/` 里读系统时钟或引入外部依赖；
- 禁止改动 `tests/smoke.test.js` 里的既有断言来"让测试过"；
- 禁止提交真实用户数据、真实支付记录或任何外部受版权素材（演示数据一律自造）。
