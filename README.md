# 交付包 19752 · 微信小程序·需求变更·中等（邻座自习室 v1→v2）

订单索引（赢家外壳 · 附 A 口径）：

| 订单 | 标题 | 分支 | 交付说明 |
| --- | --- | --- | --- |
| **#19752** | 微信小程序·需求变更·中等（邻座自习室 v1→v2 计价与规则重构） | `order-19752` | [docs/orders/19752.md](docs/orders/19752.md) |

## 一句话

一道「在既有微信小程序工程上做需求变更」的题：v1 是「按小时整单计价 + 简单占位」的共享自习室预约小程序，
v2 要求把计价改造成「首 2 小时 3 元/小时 + 超出 2 元/小时 + 单次封顶 12 元 + 30 分钟向上取整」，
并联动改造时段表（半开区间 28 档）、占位判定（状态 + 忽略自身订单）、未签到 10 分钟自动释放、
我的预约页（先释放再列单 + 已释放分区）、v1 历史订单迁移（旧键 `user/seat/start/duration/state` → v2 结构），
同时保住 14 条既有回归行为。验收器 55 条断言 / 7 类加权 / 满分 100，`failed=0` 才算 `resolved=YES`。

## 包内导航

| 想干什么 | 看哪里 |
| --- | --- |
| 读题面 | `task/TASK.md` |
| 看初始工程（应红 35 条） | `starter/README.md` |
| 看参考解与 5 个变更点 | `solution/CHANGES.md` |
| 看验收器设计（独立 oracle / 覆盖层 / 口径） | `verifier/DESIGN.md` |
| 一键复跑 14 例矩阵 | `python3 scripts/run_evidence.py` |
| 逐例原始输出 | `evidence/INDEX.md` |
| 评分细则（55 条断言全表） | `docs/RUBRIC.md` |
| 阻断项（硬伤清单） | `docs/BLOCKING_CRITERIA.md` |
| 来源与授权 | `docs/SOURCES_AND_LICENSES.md` |
| 验收器复审记录 | `docs/VERIFIER_REVIEW.md` |
| 需求要点（脱敏版） | `docs/REQUIREMENTS.md` |
| 十节交付说明 | `docs/orders/19752.md` |
| 环境与离线降级 | `ENVIRONMENT.md` |
| 运行日志与数字溯源 | `RUN_LOG.md` |
| 客户侧自检 | `python3 test_package.py` |

## 30 秒复核（三条命令）

```bash
python3 scripts/run_evidence.py            # 期望：all_matched=True  cases=14
node verifier/run_verifier.js solution     # 期望：total=55 passed=55 failed=0 score=100 resolved=YES
python3 test_package.py                    # 期望：== 10/10 PASS, 0 FAILED ==
```

## 四态矩阵（AC4 落点）

| 态 | 目录 | 期望 | 实测 passed/failed |
| --- | --- | --- | --- |
| starter（初始工程） | `starter/` | 应红 | 20 / 35 |
| reference（参考解） | `solution/` | 全绿 | 55 / 0 |
| mutants（半成品 6）+ 作弊样本（3） | `verifier/mutants/`、`scripts/overlays/` | 应红 | 6 例红 1–6 条；3 例红 4–7 条 |
| variants（等价实现 2） | `verifier/variant/` | 全绿 | 55 / 0、55 / 0 |
| 空提交（基线） | 空目录 | 0 分 | 0 / 55 |

## 模型试做与已知边界

- **模型试做**：本轮**未做**盲做模型试做（时间窗内优先保矩阵与验收器可靠性），因此本包不含「模型盲做得分」参考值；
  替代证据是 14 例对照矩阵（6 半成品 + 3 作弊 + 2 等价实现 + 3 基线）。如实写，不编造试做分数。
- **已知边界**：
  1. 无微信开发者工具 / 无真机：页面层只验 JS 数据层与返回结构契约，不渲染 wxml/wxss、无截图（标 `mode=static_precheck`）。
  2. 验收器为纯函数 + 文件层断言（子进程 `require` 候选模块），不点按钮、不联网、不读系统时钟。
  3. 本题不含性能门槛断言（纯规则与数据层变更，无并发竞争面）。
  4. 覆盖层是「覆盖 1–2 个文件」的补丁式样本，不是整包拷贝（便于单点归因）；由 `scripts/run_evidence.py` 在临时目录合成。
  5. 若候选自带 `package.json` 引入第三方依赖，验收器不自动装包，按阻断项 `B-06` 人工拒收。
- **口径声明**：本包所有数字来自 `verification-artifacts/matrix.json` 的同一次运行；文件件数以出包时刻计数，哈希见 `SHA256SUMS.txt`。
