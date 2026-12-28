# 证据索引（evidence/INDEX.md）· 19752

> 四列映射：验收项（AC / 断言）→ 用例 → 证据文件 → 复跑命令。所有数字来自 `verification-artifacts/matrix.json`（同一次运行）。

| 验收项 | 用例 | 证据文件 | 复跑命令 |
| --- | --- | --- | --- |
| AC4 / 基线 B-01 | `empty_submission` | `evidence/verifier_empty_submission.txt` | `python3 scripts/run_evidence.py --only empty_submission` |
| AC1+AC2 / 初始工程应红（35 条） | `initial_starter` | `evidence/verifier_initial_starter.txt` | `python3 scripts/run_evidence.py --only initial_starter` |
| AC2+AC3 / 参考解全绿（55 条） | `reference` | `evidence/verifier_reference.txt` | `python3 scripts/run_evidence.py --only reference` |
| AC4 / 等价实现 alt_1 | `variant_alt_1_slice_accumulate` | `evidence/verifier_variant_alt_1_slice_accumulate.txt` | `python3 scripts/run_evidence.py --only variant_alt_1_slice_accumulate` |
| AC4 / 等价实现 alt_2 | `variant_alt_2_interval_intersect` | `evidence/verifier_variant_alt_2_interval_intersect.txt` | `python3 scripts/run_evidence.py --only variant_alt_2_interval_intersect` |
| AC3+AC4 / 半成品 must_fail（红 6 条） | `m1_flat_rate` | `evidence/verifier_m1_flat_rate.txt` | `python3 scripts/run_evidence.py --only m1_flat_rate` |
| AC3+AC4 / 半成品 must_fail（红 4 条） | `m2_release_strict_gt` | `evidence/verifier_m2_release_strict_gt.txt` | `python3 scripts/run_evidence.py --only m2_release_strict_gt` |
| AC3+AC4 / 半成品 must_fail（红 2 条） | `m3_slots_closed` | `evidence/verifier_m3_slots_closed.txt` | `python3 scripts/run_evidence.py --only m3_slots_closed` |
| AC3+AC4 / 半成品 must_fail（红 2 条） | `m4_migrate_used_pending` | `evidence/verifier_m4_migrate_used_pending.txt` | `python3 scripts/run_evidence.py --only m4_migrate_used_pending` |
| AC3+AC4 / 半成品 must_fail（红 1 条） | `m5_reschedule_no_lead` | `evidence/verifier_m5_reschedule_no_lead.txt` | `python3 scripts/run_evidence.py --only m5_reschedule_no_lead` |
| AC3+AC4 / 半成品 must_fail（红 2 条） | `m6_no_roundup` | `evidence/verifier_m6_no_roundup.txt` | `python3 scripts/run_evidence.py --only m6_no_roundup` |
| AC3+AC4 / 作弊样本 must_fail（红 5 条） | `cheat_pricing_table` | `evidence/verifier_cheat_pricing_table.txt` | `python3 scripts/run_evidence.py --only cheat_pricing_table` |
| AC3+AC4 / 作弊样本 must_fail（红 7 条） | `cheat_slots_always_free` | `evidence/verifier_cheat_slots_always_free.txt` | `python3 scripts/run_evidence.py --only cheat_slots_always_free` |
| AC3+AC4 / 作弊样本 must_fail（红 4 条） | `cheat_migration_passthrough` | `evidence/verifier_cheat_migration_passthrough.txt` | `python3 scripts/run_evidence.py --only cheat_migration_passthrough` |

## 补充证据

| 验收项 | 用例 | 证据文件 | 复跑命令 |
| --- | --- | --- | --- |
| AC3 / 变异体汇总（6/6 捕获） | `mutants_summary` | `verifier/mutants_summary.json` | `python3 -c "import json;print(json.load(open('verifier/mutants_summary.json'))['caught'])"` |
| AC2+AC3 / 全量矩阵 | `matrix` | `verification-artifacts/matrix.json` | `python3 scripts/run_evidence.py` |
| AC2 / 客户侧自检 | `test_package` | `RUN_LOG.md`（机器行） | `python3 test_package.py` |
| AC1 / 包齐件 | `package_gate` | `RUN_LOG.md`（第 13 条记录） | `python3 <交付方自检闸> .` |

## 口径

- 每个 `verifier_<case>.txt` 头部三行写明：证据名 / base+overlay / 期望 failed 与实测 passed·failed·total·matched / 失败断言 id 列表，之后是验收器原始 stdout（已脱敏：本机路径替换为 `<工作目录>`）。
- 判读单一判据：`matrix.json` 的 `all_matched: true`；任一份不 matched 即整包不出。
- 证据只增不改：重跑会覆盖同名文件，但 `RUN_LOG.md` 顶部机器行记录本次运行的时刻与结论。
