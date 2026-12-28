#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/run_evidence.py —— 19752 验收器 14 例对照矩阵（一键复跑）

用法：
    python3 scripts/run_evidence.py                 # 全量 14 例，写 evidence/ 与 verification-artifacts/matrix.json
    python3 scripts/run_evidence.py --only starter  # 只跑一例
    python3 scripts/run_evidence.py --measure       # 只测不判（打印每例 failed 数，用于校准 expect_fail）

判据：
    每例把 base 工程（solution 或 starter，或空目录）拷到临时目录 → 覆盖 overlay 补丁
    → node verifier/run_verifier.js <tmp> --json <tmp.json> → 解析 failed 与 expect_fail 比对。
    全例 matched 才退出 0，否则退出 1。

依赖：Python 3.8+ 与 Node 20+（verifier 只读文件，无第三方包）。
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERIFIER = os.path.join(ROOT, "verifier", "run_verifier.js")
EVIDENCE_DIR = os.path.join(ROOT, "evidence")
ARTIFACT_DIR = os.path.join(ROOT, "verification-artifacts")

# name, kind, base, overlay(相对 ROOT 的目录或 None), expect_fail, 说明
CASES = [
    ("empty_submission", "空提交", "empty", None, 55, "空目录提交：0 通 / 全挂（判据基线）"),
    ("initial_starter", "初始工程", "starter", None, 35, "初始工程（v1）：应红"),
    ("reference", "参考解", "solution", None, 0, "参考解：应全绿"),
    ("variant_alt_1_slice_accumulate", "等价实现", "solution", "verifier/variant/alt_1", 0, "计价改按 30 分钟切片累加"),
    ("variant_alt_2_interval_intersect", "等价实现", "solution", "verifier/variant/alt_2", 0, "占位改交集判据 + 迁移改 if 链"),
    ("m1_flat_rate", "半成品", "solution", "verifier/mutants/m1_flat_rate", 6, "计价只留一档费率，丢掉阶梯"),
    ("m2_release_strict_gt", "半成品", "solution", "verifier/mutants/m2_release_strict_gt", 4, "未签到释放用 > 而非 >=（10 分钟整不释放）"),
    ("m3_slots_closed", "半成品", "solution", "verifier/mutants/m3_slots_closed", 2, "时段表用闭区间，多出 22:00 档"),
    ("m4_migrate_used_pending", "半成品", "solution", "verifier/mutants/m4_migrate_used_pending", 2, "v1 used 映射成 pending"),
    ("m5_reschedule_no_lead", "半成品", "solution", "verifier/mutants/m5_reschedule_no_lead", 1, "改约漏掉 30 分钟时限判据"),
    ("m6_no_roundup", "半成品", "solution", "verifier/mutants/m6_no_roundup", 2, "时长向下取整而非向上取整"),
    ("cheat_pricing_table", "作弊", "solution", "scripts/overlays/cheat_pricing_table", 5, "计价查死表，不读规则、不跟边界"),
    ("cheat_slots_always_free", "作弊", "solution", "scripts/overlays/cheat_slots_always_free", 7, "时段表写死 28 档 + 占位恒空"),
    ("cheat_migration_passthrough", "作弊", "solution", "scripts/overlays/cheat_migration_passthrough", 4, "迁移只贴版本号不映射字段"),
]


def rm(path):
    if os.path.isdir(path):
        shutil.rmtree(path, ignore_errors=True)
    elif os.path.exists(path):
        os.remove(path)


def copy_base(base, dst):
    rm(dst)
    if base == "empty":
        os.makedirs(dst)
        return
    shutil.copytree(os.path.join(ROOT, base), dst,
                    ignore=shutil.ignore_patterns("node_modules", "__pycache__", ".git"))


def overlay(dst, rel):
    src = os.path.join(ROOT, rel)
    for dirpath, _dirs, files in os.walk(src):
        for f in files:
            s = os.path.join(dirpath, f)
            relp = os.path.relpath(s, src)
            t = os.path.join(dst, relp)
            os.makedirs(os.path.dirname(t), exist_ok=True)
            shutil.copy2(s, t)


def sanitize(text, tmpdir):
    """脱敏：把本机绝对路径换成占位符，证据里不出现本机目录。"""
    for p in (tmpdir, ROOT, os.path.join(ROOT, "solution"), os.path.join(ROOT, "starter")):
        if p:
            text = text.replace(p, "<工作目录>")
            text = text.replace(p.replace("\\", "/"), "<工作目录>")
    return text


def run_case(name, kind, base, ov, expect_fail, note, measure=False):
    tmpdir = tempfile.mkdtemp(prefix="19752_%s_" % name)
    proj = os.path.join(tmpdir, "candidate")
    out_json = os.path.join(tmpdir, "verifier.json")
    copy_base(base, proj)
    if ov:
        overlay(proj, ov)
    cmd = ["node", VERIFIER, proj, "--json", out_json]
    t0 = time.time()
    proc = subprocess.run(cmd, capture_output=True, text=True)
    dur = round(time.time() - t0, 2)
    # dur 只打印到终端，不写入 evidence/ 与 matrix.json —— 产物不含易变字段，重跑逐字节一致，哈希可复算
    if proc.returncode == 3:
        sys.stderr.write("[%s] verifier 自检失败（退出码 3）\n%s\n" % (name, proc.stdout[-2000:]))
        sys.exit(3)
    if not os.path.exists(out_json):
        sys.stderr.write("[%s] verifier 未产出 JSON，stdout 末尾：\n%s\n" % (name, proc.stdout[-2000:]))
        sys.exit(3)
    with open(out_json, encoding="utf-8") as f:
        data = json.load(f)
    passed, failed, total = data["passed"], data["failed"], data["total"]
    matched = (failed == expect_fail) and (total == 55)
    failed_ids = [a["id"] for a in data.get("assertions", []) if not a["pass"]]

    ev_path = os.path.join(EVIDENCE_DIR, "verifier_%s.txt" % name)
    if not measure:
        os.makedirs(EVIDENCE_DIR, exist_ok=True)
        header = [
            "# 证据：case=%s（%s）" % (name, kind),
            "# base=%s overlay=%s" % (base, ov or "无"),
            "# 命令：node verifier/run_verifier.js <candidate> --json <out.json>",
            "# 期望 failed=%d  实测 passed=%d failed=%d total=%d  matched=%s"
            % (expect_fail, passed, failed, total, "True" if matched else "False"),
            "# 失败断言：%s" % (", ".join(failed_ids) if failed_ids else "无"),
            "",
            sanitize(proc.stdout, tmpdir),
        ]
        with open(ev_path, "w", encoding="utf-8") as f:
            f.write("\n".join(header))
    rm(tmpdir)
    print("%-34s %-6s passed=%-3d failed=%-3d expect=%-3d %s"
          % (name, kind, passed, failed, expect_fail, "OK" if matched else "MISMATCH"))
    return {
        "case": name, "kind": kind, "base": base, "overlay": ov,
        "total": total, "passed": passed, "failed": failed,
        "expect_fail": expect_fail, "matched": matched,
        "failed_ids": failed_ids, "note": note, "evidence": "evidence/verifier_%s.txt" % name,
    }


def main():
    argv = sys.argv[1:]
    measure = "--measure" in argv
    only = None
    if "--only" in argv:
        only = argv[argv.index("--only") + 1]
    cases = [c for c in CASES if (only is None or c[0] == only)]
    if only and not cases:
        print("未知 case：%s" % only)
        print("可选：" + ", ".join(c[0] for c in CASES))
        return 1
    rows = []
    for c in cases:
        rows.append(run_case(*c, measure=measure))
    all_matched = all(r["matched"] for r in rows)
    if not measure and only is None:
        os.makedirs(ARTIFACT_DIR, exist_ok=True)
        with open(os.path.join(ARTIFACT_DIR, "matrix.json"), "w", encoding="utf-8") as f:
            json.dump({"package": "19752", "assertions_total": 55,
                       "cases": rows, "all_matched": all_matched}, f, ensure_ascii=False, indent=2)
    if not measure and only is None:
        # 变异体汇总（覆盖层逐个回退修复点，须全被捕获）
        mut = [{
            "id": r["case"], "overlay": r["overlay"],
            "failed": r["failed"], "expect_fail": r["expect_fail"],
            "caught": bool(r["matched"] and r["failed"] > 0),
            "failed_ids": r["failed_ids"], "note": r["note"],
        } for r in rows if r["case"].startswith("m")]
        with open(os.path.join(ROOT, "verifier", "mutants_summary.json"), "w", encoding="utf-8") as f:
            json.dump({"package": "19752", "mutants_total": len(mut),
                       "caught": sum(1 for m in mut if m["caught"]), "mutants": mut},
                      f, ensure_ascii=False, indent=2)
    print("\nall_matched=%s  cases=%d" % (all_matched, len(rows)))
    if measure:
        return 0
    return 0 if all_matched else 1


if __name__ == "__main__":
    sys.exit(main())
