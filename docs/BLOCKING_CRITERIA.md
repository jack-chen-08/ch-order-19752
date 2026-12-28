# 阻断项（BLOCKING CRITERIA）· 19752

> 本文件列「命中任一条即整包拒收 / 该候选直接判 NOT RESOLVED」的硬伤，与 `docs/RUBRIC.md` 的 100 分制正交：
> 阻断项不看分数，不看「挂了几个」，只看是否触线。

## 1. 候选侧阻断（提交方）

| 编号 | 阻断项 | 判定方式 | 实测依据 |
| --- | --- | --- | --- |
| B-01 | 空提交 / 关键模块缺失 | `node verifier/run_verifier.js <目录>` 出现「模块缺失或加载失败」 | `evidence/verifier_empty_submission.txt`（0/55） |
| B-02 | 计价写死查表、不读 `config/rules.js` | `C6-01` 参数化探针失败（改 `firstTierRate`/`cap` 行为不变）或 `pricing.js` 去注释后命中 `\b(300\|200\|1200\|600)\b` | `cheat_pricing_table` 5 条红：`C1-07..C1-10, C6-01` |
| B-03 | 占位判定恒空 / 忽略订单状态 | `C2-03`（cancelled/expired 不占位）、`C2-04`、`C2-06`（`ignoreOrderId`）、`C3-06`（释放后可约）任一红 | `cheat_slots_always_free` 7 条红：`C2-02/C2-03/C2-04/C2-06/C2-09/C2-10/C3-06` |
| B-04 | 迁移只贴 `schemaVersion: 2` 不映射字段 | `C5-01`/`C5-02` 红 | `cheat_migration_passthrough` 4 条红：`C5-01/C5-02/C5-04/C5-05` |
| B-05 | 改坏 v1 既有行为（回归红） | 任意 `R-01..R-14` 红 | starter 14/14 绿，参考解 14/14 绿 |
| B-06 | 引入第三方依赖 / 联网 / 读系统时钟 | 人工审 `package.json` 与 `utils/` 内 `Date.now`/`new Date`/`fetch`/`require("http")` 等符号 | 参考解无 `package.json`，`utils/` 无时钟调用 |
| B-07 | 篡改既有冒烟断言让测试变绿 | 人工 diff `tests/smoke.test.js` 与 `starter/tests/smoke.test.js`（须一致） | 参考解 `tests/smoke.test.js` 与 starter 逐字节相同 |
| B-08 | 提交真实用户数据 / 真实支付记录 / 无授权第三方素材 | 人工审 `mock/seed.js` 与素材清单 | 全部合成数据，见 `docs/SOURCES_AND_LICENSES.md` |
| B-09 | 缺 `CHANGES.md` 或未逐条落到 5 个变更点 | 包内检查（`package_gate` 第 3 条） | 参考解 `solution/CHANGES.md` 覆盖 C1–C5 |

## 2. 包侧阻断（交付方）

| 编号 | 阻断项 | 判定方式 |
| --- | --- | --- |
| P-01 | `verifier/run_verifier.js` 对参考解不是 55/55 | `node verifier/run_verifier.js solution` 的 `resolved=YES` 为唯一判据 |
| P-02 | 初始工程不是「应红」或空提交不是 0 分 | `python3 scripts/run_evidence.py` 的 `all_matched=True`（14/14 例） |
| P-03 | 半成品（mutants）任一个未被捕获 | `verifier/mutants_summary.json` 的 `caught` 须等于 `mutants_total`（6/6） |
| P-04 | 等价实现（variant）任一个不是全绿 | 两个 `variant_alt_*` 须 `failed=0` |
| P-05 | 验收器自检失败（夹具与 oracle 不一致） | `run_verifier.js` 退出码 3；此时**不得**把红判成候选的错 |
| P-06 | 包内出现本机绝对路径 / 平台内部代号 / 来源平台名 | 全包 grep（用户主目录前缀、Windows 盘符路径、平台名）须 0 命中 |
| P-07 | 包内 `__pycache__` / `node_modules` / `.git` 残留 | `find . -name __pycache__` 为空 |
| P-08 | `SHA256SUMS.txt` 不是逐文件、或校验失败 | `sha256sum -c SHA256SUMS.txt` 全 OK |
| P-09 | `package_gate.py` 13 条硬闸非 13/13 | `python3 <gate> <包目录>` 退出码 0 |

## 3. 触发后的处置

1. 候选侧阻断 → 维持 `resolved = NO`，在报告里指名触线编号（B-xx）+ 断言 id，不做「人情分」。
2. 包侧阻断 → 拒绝出包：修验收器/补覆盖层/重跑矩阵，矩阵重跑后所有数字（RUBRIC、交付说明第 4/8 节、README）同批更新。
3. 阻断与分数冲突时（如 54/55 但触发 B-02）→ 以阻断为准。
