#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""test_package.py —— 订单 19752 交付包客户侧自检（exit 0 = 全过）

用法：
    python3 test_package.py            # 全量自检（约 2–4 秒）
    pytest test_package.py -q          # 也可以按 pytest 跑（函数名 test_*）

检查项：
    1) 包齐件（task/starter/solution/verifier/docs/evidence/scripts + 包根 4 件）
    2) 参考解 55/55 resolved=YES；初始工程 20/55 resolved=NO；空提交 0/55
    3) 14 例矩阵 all_matched=True；6 半成品 6/6 捕获；2 等价实现 failed=0；3 作弊样本全红
    4) 无第三方依赖（无 package.json / node_modules）、无 __pycache__ 残留
    5) SHA256SUMS.txt 存在且 sha256sum -c 全 OK

不检查（交给人工复核）：验收器判据是否合理、题面难度是否合适、视觉观感。
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
VERIFIER = os.path.join(ROOT, "verifier", "run_verifier.js")
RUN_EVIDENCE = os.path.join(ROOT, "scripts", "run_evidence.py")
MATRIX = os.path.join(ROOT, "verification-artifacts", "matrix.json")
MUTANTS = os.path.join(ROOT, "verifier", "mutants_summary.json")


def run(cmd, cwd=None):
    return subprocess.run(cmd, cwd=cwd or ROOT, capture_output=True, text=True)


def verifier_summary(target):
    """跑验收器，返回 (passed, failed, total, resolved) 与原始 stdout。"""
    out = os.path.join(ROOT, "verification-artifacts", "_selftest_%s.json" % target)
    proc = run(["node", VERIFIER, os.path.join(ROOT, target), "--json", out])
    if proc.returncode == 3:
        raise AssertionError("验收器自检失败（exit 3）：\n" + proc.stdout[-800:])
    with open(out, encoding="utf-8") as f:
        d = json.load(f)
    os.remove(out)
    return d, proc.stdout


# ---------- 1 包齐件 ----------

def test_layout():
    need = ["task/TASK.md", "solution/CHANGES.md", "verifier/DESIGN.md",
            "verifier/oracle.js", "verifier/run_verifier.js", "verifier/fixtures_hidden.json",
            "scripts/run_evidence.py", "docs/RUBRIC.md", "docs/BLOCKING_CRITERIA.md",
            "docs/SOURCES_AND_LICENSES.md", "docs/VERIFIER_REVIEW.md",
            "docs/orders/19752.md", "evidence/INDEX.md", "README.md",
            "ENVIRONMENT.md", "RUN_LOG.md", "SHA256SUMS.txt"]
    for n in ("starter", "solution", "verifier"):
        cnt = sum(len(f) for _, _, f in os.walk(os.path.join(ROOT, n)))
        assert cnt >= 5, "%s 件数过少：%d" % (n, cnt)
    for p in need:
        assert os.path.isfile(os.path.join(ROOT, p)), "缺文件：" + p
    for bad in ("package.json", "node_modules"):
        for dp, dns, fns in os.walk(ROOT):
            assert bad not in dns, "出现第三方依赖目录：%s" % os.path.join(dp, bad)
            if bad == "package.json":
                assert bad not in fns, "出现 package.json：%s" % os.path.join(dp, bad)


def test_no_cache_dirs():
    for dp, dns, _ in os.walk(ROOT):
        assert "__pycache__" not in dns, "残留 __pycache__：" + dp


# ---------- 2 三类基线 ----------

def test_reference_all_green():
    d, _ = verifier_summary("solution")
    assert (d["total"], d["passed"], d["failed"]) == (55, 55, 0), d["score"]
    assert d["resolved"] is True and d["score"] == 100


def test_initial_expected_red():
    d, _ = verifier_summary("starter")
    assert (d["total"], d["failed"]) == (55, 35), "初始工程应红 35 条，实测 failed=%d" % d["failed"]
    assert d["resolved"] is False
    # 14 条回归在初始工程必须全绿（回归基线）
    r_fail = [a["id"] for a in d["assertions"] if a["cat"] == "R" and not a["pass"]]
    assert not r_fail, "初始工程回归断言不应红：" + ",".join(r_fail)


def test_empty_scores_zero():
    import tempfile
    tmp = tempfile.mkdtemp(prefix="19752_empty_")
    out = os.path.join(tmp, "v.json")
    run(["node", VERIFIER, tmp, "--json", out])
    with open(out, encoding="utf-8") as f:
        d = json.load(f)
    assert (d["passed"], d["failed"]) == (0, 55), (d["passed"], d["failed"])


# ---------- 3 矩阵 / 变异体 / 等价实现 / 作弊样本 ----------

def test_matrix_all_matched():
    proc = run([sys.executable, RUN_EVIDENCE])
    assert proc.returncode == 0, proc.stdout[-1200:]
    assert "all_matched=True" in proc.stdout, proc.stdout[-400:]
    with open(MATRIX, encoding="utf-8") as f:
        m = json.load(f)
    assert m["all_matched"] is True and len(m["cases"]) == 14
    assert m["assertions_total"] == 55


def test_mutants_caught():
    with open(MUTANTS, encoding="utf-8") as f:
        ms = json.load(f)
    assert ms["mutants_total"] == 6 and ms["caught"] == 6, (ms["caught"], ms["mutants_total"])
    for x in ms["mutants"]:
        assert x["caught"] is True and x["failed"] > 0 and x["failed_ids"]


def test_variants_green():
    with open(MATRIX, encoding="utf-8") as f:
        m = json.load(f)
    va = [c for c in m["cases"] if c["case"].startswith("variant_")]
    assert len(va) == 2
    for c in va:
        assert c["failed"] == 0 and c["passed"] == 55, (c["case"], c["failed"])


def test_cheats_caught():
    with open(MATRIX, encoding="utf-8") as f:
        m = json.load(f)
    ch = [c for c in m["cases"] if c["case"].startswith("cheat_")]
    assert len(ch) == 3
    for c in ch:
        assert c["failed"] > 0 and c["matched"] is True, c["case"]


# ---------- 4 哈希 ----------

def test_sha256sums():
    p = os.path.join(ROOT, "SHA256SUMS.txt")
    assert os.path.isfile(p)
    with open(p, encoding="utf-8") as f:
        lines = [L for L in f if len(L.strip()) > 66]
    total = 0
    disk = set()
    for dp, dns, fns in os.walk(ROOT):
        dns[:] = [d for d in dns if d not in (".git", "__pycache__", ".pytest_cache")]
        for fn in fns:
            rel = os.path.relpath(os.path.join(dp, fn), ROOT).replace(os.sep, "/")
            if rel != "SHA256SUMS.txt":
                disk.add(rel)
        total += len(fns)
    assert len(lines) >= max(5, int(total * 0.5)), "哈希覆盖不足：%d / %d" % (len(lines), total)
    listed = set()
    for L in lines:
        parts = L.strip().split(None, 1)
        if len(parts) == 2:
            listed.add(re.sub(r"^\./", "", parts[1].strip().lstrip("*")))
    missing = sorted(disk - listed)
    assert not missing, "这些文件没进 SHA256SUMS：%s" % missing[:10]
    proc = run(["sha256sum", "-c", "SHA256SUMS.txt"])
    assert proc.returncode == 0, proc.stdout[-800:] + proc.stderr[-400:]


def main():
    tests = [
        ("包齐件", test_layout),
        ("无缓存残留", test_no_cache_dirs),
        ("参考解全绿 55/55", test_reference_all_green),
        ("初始工程应红 35 条", test_initial_expected_red),
        ("空提交 0/55", test_empty_scores_zero),
        ("矩阵 14 例 all_matched", test_matrix_all_matched),
        ("变异体 6/6 捕获", test_mutants_caught),
        ("等价实现 2/2 全绿", test_variants_green),
        ("作弊样本 3/3 被捕获", test_cheats_caught),
        ("SHA256SUMS 逐文件且校验通过", test_sha256sums),
    ]
    bad = 0
    for name, fn in tests:
        try:
            fn()
            print("PASS  %s" % name)
        except AssertionError as e:
            bad += 1
            print("FAIL  %s — %s" % (name, str(e).splitlines()[0][:200]))
        except Exception as e:  # noqa: BLE001
            bad += 1
            print("ERROR %s — %r" % (name, e))
    print("\n== %d/%d PASS, %d FAILED ==" % (len(tests) - bad, len(tests), bad))
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
