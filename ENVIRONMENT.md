# 环境说明（ENVIRONMENT）· 19752

## 1. 必需环境

| 组件 | 版本 | 获取路径 | 说明 |
| --- | --- | --- | --- |
| Node.js | v22.24.0（实测） | 官方发行包 / 系统包管理器 | 代码无语法新特性依赖，Node 18+ 可跑；只用到内置 `assert` / `fs` / `path` / `child_process` / `node --test` |
| Python | 3.12.13（实测） | 系统自带 | 仅标准库（`json/os/shutil/subprocess/sys/tempfile/time`）；3.8+ 可跑 |
| 操作系统 | 任意（Linux / macOS / Windows + WSL 均可） | — | 路径全部用 `os.path.join` / `path.join` 拼接，无硬编码分隔符 |

## 2. 不需要的环境

| 组件 | 为什么不需要 |
| --- | --- |
| `npm install` / `node_modules/` | 零第三方依赖：包内无 `package.json`、无 lockfile、无 `node_modules/` |
| 微信开发者工具 / 微信 App | 验收器不渲染 wxss、不启动模拟器，只对页面 JS 的数据层做断言 |
| 数据库 / Redis / 消息队列 | 数据在 `mock/seed.js` 内存数组里，`config/rules.js` 是唯一参数载体 |
| 网络 | 全程离线；无 `fetch` / `http` / 外部脚本标签 |
| 系统时钟 | 代码与验收器都不调 `Date.now()` / `new Date()`；「现在」由夹具显式传入 |

## 3. 冒烟三行

```bash
node -v                        # 期望 v22.24.0（或任意 ≥18）
python3 -V                     # 期望 Python 3.12.x（或任意 ≥3.8）
python3 scripts/run_evidence.py   # 期望 all_matched=True  cases=14（约 1.7 秒）
```

## 4. 离线降级路径（无微信开发者工具 / 无真机时）

| 验什么 | 无工具时怎么验 | 标注 |
| --- | --- | --- |
| 计价 / 时段表 / 占位 / 释放 / 改约 / 迁移 / 参数化 / 回归（55 条） | `node verifier/run_verifier.js <目录>`，或 `python3 scripts/run_evidence.py` 全量 14 例 | 可完整复现 |
| 页面数据层（`pages/orders/orders.js` 先释放再列单、分组返回） | 同 55 条断言里的 `C4-01..C4-03`（子进程 require 页面 JS，调其数据函数 `buildOrdersPage`，`onShow` 只是对它的薄封装） | `mode=static_precheck` |
| wxml / wxss 渲染、真机点击、样式观感 | **不可验**（无渲染引擎），如实声明，不冒充实机截图 | 不可验 |
| 真实支付 / 网络 / 并发 | **不可验且本题不涉及**（虚拟数据、同步纯函数） | 不适用 |

## 5. 目录与权限

- 全程只读包内文件；`scripts/run_evidence.py` 只在系统临时目录（`tempfile.mkdtemp`）里合成候选副本，
  跑完即删，不改动 `starter/`、`solution/`、`verifier/` 原件。
- 唯一会写的包内路径：`evidence/verifier_<case>.txt`、`verification-artifacts/matrix.json`、
  `verifier/mutants_summary.json`（均为可重建产物，重跑覆盖）。
- Windows 上请在 WSL 或 Git Bash 内运行；`sha256sum -c SHA256SUMS.txt` 需用含 `sha256sum` 的环境。
