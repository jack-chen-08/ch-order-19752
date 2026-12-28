# 邻座自习室 · 座位预约小程序（v2 参考解）

`starter/` 的 v2 参考解：微信小程序原生工程（无第三方依赖、不联网、不读系统时钟）。
业务规则全部落在 `utils/` 纯逻辑层，页面只做展示与编排，便于离线用 Node 复跑。

## 目录

| 路径 | 说明 |
| --- | --- |
| `app.json` / `app.js` / `app.wxss` | 全局配置、全局演示上下文、基础样式 |
| `config/rules.js` | 规则与费率参数（唯一参数载体，v2 阶梯/封顶/改约/自动释放参数） |
| `utils/time.js` | 时刻/日期换算（分钟制，显式传参） |
| `utils/slots.js` | 时段表生成（半开区间）、可约判据（含状态白名单与 `ignoreOrderId`） |
| `utils/pricing.js` | 服务费计价（阶梯 + 封顶 + 30 分钟向上取整） |
| `utils/validate.js` | 下单参数校验（返回错误码数组） |
| `utils/booking.js` | 订单生命周期：下单 / 签到 / 取消 / 改约 / 未签到自动释放 |
| `utils/migration.js` | v1 历史订单 → v2 结构迁移（幂等） |
| `utils/orders.js` | 我的预约列表（过滤 + 排序） |
| `mock/seed.js` | 合成演示数据（座位、示例订单、v1 历史订单） |
| `pages/seats` `pages/confirm` `pages/orders` | 选座 / 确认（含结算明细）/ 我的预约（含已释放分区） |
| `tests/smoke.test.js` `tests/changes.test.js` | 既有冒烟 3 条 + 本次变更自检 6 条 |
| `CHANGES.md` | 修复点清单（逐条根因 + 改法） |

## 本地复跑

```bash
node --test tests/*.test.js     # 9 条全过
```

只依赖 Node 18+（内置 `node:test`），不装包、不联网。
