# 邻座自习室 · 座位预约小程序（v1 初始工程）

微信小程序原生工程（无第三方依赖、不联网、不读系统时钟）。业务规则全部落在 `utils/` 纯逻辑层，
页面只做展示与编排，便于离线用 Node 复跑。

## 目录

| 路径 | 说明 |
| --- | --- |
| `app.json` / `app.js` / `app.wxss` | 全局配置、全局演示上下文、基础样式 |
| `config/rules.js` | 规则与费率参数（唯一参数载体） |
| `utils/time.js` | 时刻/日期换算（分钟制，显式传参） |
| `utils/slots.js` | 时段表生成、可约判据 |
| `utils/pricing.js` | 服务费计价 |
| `utils/validate.js` | 下单参数校验（返回错误码数组） |
| `utils/booking.js` | 订单生命周期：下单 / 签到 / 取消 |
| `utils/orders.js` | 我的预约列表（过滤 + 排序） |
| `mock/seed.js` | 合成演示数据（座位、示例订单、v1 历史订单） |
| `pages/seats` `pages/confirm` `pages/orders` | 选座 / 确认 / 我的预约 |
| `tests/smoke.test.js` | 既有冒烟测试 |

## 本地复跑

```bash
node --test tests/*.test.js
```

只依赖 Node 18+（内置 `node:test`），不装包、不联网。
