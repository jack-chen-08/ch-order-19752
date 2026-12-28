# 素材来源与授权说明（SOURCES AND LICENSES）· 19752

对应 AC5「附来源与授权说明」。

## 1. 一页结论

| 项 | 结论 |
| --- | --- |
| 代码来源 | 全部为本单原创编写（初始工程 26 个文件 + 参考解 29 个文件 + 验收器 14 个文件） |
| 第三方代码 / 依赖 | **无**。没有 `package.json`、没有 `node_modules`、没有外链脚本；仅用 Node 内置模块与微信小程序原生框架的纯 JS 子集 |
| 真实数据 | **无**。`mock/seed.js` 里的门店、车位、订单、手机号均为合成占位值 |
| 真实凭证 | **无**。无 AppID 密钥、无支付证书、无接口令牌（`project.config.json` 里的 appid 为无意义占位串） |
| 第三方素材（图片/字体/音频） | **无**。页面样式全部为 wxss 手写；无位图、无字体文件、无音频 |
| 个人隐私 | **无**。seed 里的手机号为 `138****0001` 形态的合成号，姓名与车牌为构造值 |
| 授权范围 | 原创作品，授权客户用于 **AI 模型训练与评测**，并允许改写、加工、二次分发；可随交付包整体转让 |
| 数字口径 | 所有断言数字由 `verifier/oracle.js` 按 `task/TASK.md` 的规则独立推算，不取自任何外部成品 |

## 2. 逐目录来源

| 目录 | 件数 | 来源 | 授权 |
| --- | ---: | --- | --- |
| `task/` | 1 | 本单原创（题面改写自客户需求要点，已脱敏） | 随包转让 |
| `starter/` | 26 | 本单原创；v1 初始工程，故意保留 5 个待变更点与 35 条应红断言 | 随包转让 |
| `solution/` | 29 | 本单原创；参考解，含 `CHANGES.md` 逐条列出 5 个变更点的根因与修法 | 随包转让 |
| `verifier/` | 14 | 本单原创；`oracle.js` 为独立重算实现（不 import 候选代码） | 随包转让 |
| `verifier/mutants/` | 6 | 本单原创；6 个半成品覆盖层（逐个回退一个修复点） | 随包转让 |
| `verifier/variant/` | 3 | 本单原创；2 个等价实现（换写法、换数据结构） | 随包转让 |
| `scripts/overlays/` | 3 | 本单原创；3 个作弊样本（查表 / 恒空 / 只贴版本号） | 随包转让 |
| `scripts/run_evidence.py` | 1 | 本单原创 | 随包转让 |
| `evidence/` | 14 | 由 `scripts/run_evidence.py` 实跑产出，一例一份原始输出 | 随包转让 |
| `verification-artifacts/matrix.json` | 1 | 同上，14 例矩阵的机器可读汇总 | 随包转让 |
| `docs/` | 5 | 本单原创（RUBRIC / BLOCKING_CRITERIA / SOURCES_AND_LICENSES / VERIFIER_REVIEW / orders/19752.md） | 随包转让 |

> 目录件数以出包时刻 `find` 计数为准；`SHA256SUMS.txt` 给出逐文件哈希，件数变动可由哈希清单核对。

## 3. 合成数据清单（可核查）

- `mock/seed.js`：6 个座位（`A-01`/`A-02`/`A-03`/`B-01`/`B-02`/`C-01`，分区为静音区 / 讨论区 / 沉浸区）；
  用户仅在订单里以 `U01`/`U02` 代号出现；v2 结构示例订单 3 单（`pending` / `checked_in` / `cancelled`）；
  v1 历史订单 3 条（`LEGACY_ORDERS`：旧键 `user`/`seat`（其中一条写的是 `desk`）/`start`/`duration`/`state`，
  `state` 取 `booked` / `used` / `cancel`，`createdAt` 为字符串）。
- 价格与规则参数**只**存在于 `config/rules.js`（v1/v2 同结构）：
  `HOURS.open` / `HOURS.close` / `HOURS.stepMinutes`、`BOOKING.minSlotCount` / `maxSlotCount` /
  `checkinEarlyMinutes` / `checkinLateMinutes`、`PRICING.firstTierMinutes` / `firstTierRate` /
  `extraRate` / `cap` / `roundUpMinutes`、`RESCHEDULE.minLeadMinutes` / `maxTimes`、
  `AUTORELEASE.noShowMinutes`；改这些键即改行为，无需改代码。
- `project.config.json` 的 `appid` 为占位串 `touristappid`（非真实 AppID）。
- 无任何字段来自真实生产库、真实支付流水或第三方数据商。

## 4. 合规自查（对应客户合规条款）

| 条款 | 自查 | 结论 |
| --- | --- | --- |
| 素材/代码/成品来源可追溯 | 全部本单原创，本文件逐目录列明件数与来源 | 符合 |
| 授权覆盖 AI 训练与评测、允许改写加工 | 本文件第 1 节明示授权范围 | 符合 |
| 不含真实生产数据 | `mock/seed.js` 全合成，无真实库导出 | 符合 |
| 不含有效凭证 | 无密钥 / 无令牌 / 无证书；`appid` 为占位串 | 符合 |
| 不含个人隐私 | 无真实姓名 / 手机号 / 车牌 / 地址 | 符合 |
| 开源或购买素材附来源与许可证 | 本包**未使用**任何开源或购买素材，故无第三方许可证需附 | 符合 |

## 5. 署名与许可

- 出品：本交付包由交付方原创编写并自验，署名见 `docs/orders/19752.md` 抬头。
- 许可：随交付包向客户授予永久、非独占、可再许可（含转授第三方模型训练用途）的使用权；
  原作者保留署名权。
- 第三方商标：包内不出现任何第三方商标或品牌名（门店名为通用示例名）。
