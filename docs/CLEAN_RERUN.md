# 干净目录重跑留痕（CLEAN RERUN）· 19752

目的：证明交付包在**另一台干净目录**（无历史缓存、无本机状态）里能独立复现全部数字。

- 时刻：2026-12-28
- 环境：Node v22.24.0 / Python 3.12.13（Linux）
- 做法：整包 `cp -r` 到临时目录（101 文件，包内无 `__pycache__` / `node_modules` / `.git`），在该目录内重跑，不改任何源文件
- 源路径与本机路径不写入本文件（脱敏）

## 原始输出

```
$ cd <干净副本目录> && find . -type f | wc -l
101

$ python3 test_package.py
PASS  包齐件
PASS  无缓存残留
PASS  参考解全绿 55/55
PASS  初始工程应红 35 条
PASS  空提交 0/55
PASS  矩阵 14 例 all_matched
PASS  变异体 6/6 捕获
PASS  等价实现 2/2 全绿
PASS  作弊样本 3/3 被捕获
PASS  SHA256SUMS 逐文件且校验通过

== 10/10 PASS, 0 FAILED ==
exit=0

$ sha256sum -c SHA256SUMS.txt | grep -vc ': OK'
0                       # 0 行非 OK

$ python3 <交付方自检闸> .
== 13/13 PASS, 0 MISSING ==
```

## 结论

| 指标 | 干净目录实测 | 与原目录一致？ |
| --- | --- | --- |
| 件数 | 101 | 是 |
| `test_package.py` | 10/10 PASS，exit 0 | 是 |
| 哈希逐文件 | 100/100 OK | 是（`run_evidence.py` 不写易变字段，产出逐字节可复算） |
| 自检闸 | 13/13 PASS，0 MISSING | 是 |
