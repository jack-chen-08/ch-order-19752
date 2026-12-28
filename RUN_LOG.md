# 运行日志（RUN_LOG）· 19752

运行时刻：2026-12-28（本机，WSL）· 运行人：交付方 · 环境：Node v22.24.0 / Python 3.12.13

## 机器行（机读，勿改格式）

```
reference  55 assertions, 0 failed, 55 passed   (score=100 resolved=YES)
starter  55 assertions, 35 failed, 20 passed   (score=34.22 resolved=NO)
empty_submission  55 assertions, 55 failed, 0 passed   (score=0 resolved=NO)
matrix  14 cases, 0 mismatched, all_matched=True
mutants  6 total, 6 caught
variants  2 total, 0 failed, 2 passed
smoke_tests  solution 0 failed, 9 passed | starter 0 failed, 3 passed
package_gate  13/13 PASS, 0 MISSING
test_package  10/10 PASS, 0 FAILED
```

## 复跑顺序（复算本文件全部数字）

```bash
python3 scripts/run_evidence.py              # → all_matched=True  cases=14
node verifier/run_verifier.js solution       # → total=55 passed=55 failed=0 score=100 resolved=YES
node verifier/run_verifier.js starter        # → total=55 passed=20 failed=35 score=34.22 resolved=NO
(cd solution && node --test tests/*.test.js) # → # tests 9 / # pass 9 / # fail 0
(cd starter  && node --test tests/*.test.js) # → # tests 3 / # pass 3 / # fail 0
python3 test_package.py                      # → == 10/10 PASS, 0 FAILED ==
sha256sum -c SHA256SUMS.txt                  # → 全 OK
```

> 稳定性说明：`scripts/run_evidence.py` 只把「passed/failed/expect_fail/failed_ids/matched」写入
> `evidence/` 与 `matrix.json`，**不写耗时等易变字段**，故重跑 14 例产出逐字节一致（已实测两次
> 运行 md5 全同），`SHA256SUMS.txt` 因此可逐文件复算。

## 正文数字溯源（文档里的每个数字 → 出自哪次运行）

| 文档处 | 数字 | 来源命令 | 落盘文件 |
| --- | --- | --- | --- |
| `README.md` 30 秒复核 | `all_matched=True cases=14` | `python3 scripts/run_evidence.py` | `verification-artifacts/matrix.json` |
| `docs/orders/19752.md` §4.2 | 参考解 `55/55 score=100` | `node verifier/run_verifier.js solution` | `evidence/verifier_reference.txt` |
| `docs/orders/19752.md` §4.2 | 初始工程 `20/35 score=34.22` | `node verifier/run_verifier.js starter` | `evidence/verifier_initial_starter.txt` |
| `docs/orders/19752.md` §4.2 | 断言总数 `55`、回归 `14` | `node verifier/run_verifier.js solution --json` | `verification-artifacts/matrix.json`（`assertions_total`） |
| `docs/orders/19752.md` §4.2 / §8 | 半成品 `6/6` 捕获 | `verifier/mutants_summary.json` 的 `caught` | `verifier/mutants_summary.json` |
| `docs/orders/19752.md` §8 | 等价实现 `55/0`×2 | `python3 scripts/run_evidence.py --only variant_alt_1_slice_accumulate` 等 | `evidence/verifier_variant_*.txt` |
| `docs/orders/19752.md` §8 | 作弊样本红 `5/7/4` 条 | 矩阵 `cheat_*` 行 | `evidence/verifier_cheat_*.txt` |
| `docs/orders/19752.md` §5 | 金额字面量 `0` 命中 | `grep -nE '\b(300\|200\|1200\|600)\b' solution/utils/pricing.js`（exit 1） | 本文件（可复跑） |
| `docs/orders/19752.md` §7.4 | `smoke_identical` | `diff starter/tests/smoke.test.js solution/tests/smoke.test.js` | 本文件（可复跑） |
| `docs/orders/19752.md` §1 | 目录件数（starter 26 / solution 29 / verifier 14 等） | `find <目录> -type f \| wc -l` | `SHA256SUMS.txt`（逐文件可数） |

## 出包前检查（顺序固定）

1. `python3 scripts/run_evidence.py` → `all_matched=True`
2. `python3 test_package.py` → `10/10 PASS`
3. 清缓存：包内不得有 `__pycache__` / `node_modules` / `.git`
4. 生成哈希：`find . -type f ! -name SHA256SUMS.txt | sort | xargs sha256sum > SHA256SUMS.txt`
5. `sha256sum -c SHA256SUMS.txt` → 全 OK
6. 交付方自检闸 `package_gate.py .` → `13/13 PASS, 0 MISSING`
