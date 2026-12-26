---
title: "Python 批量文件重命名工程化实践：支持 Dry-Run、冲突保护与回滚日志"
published: 2024-12-12
updated: 2026-12-26
description: "用 pathlib 实现自然排序、预览与两阶段重命名。用缺失文件和同名冲突两个反例检查回滚是否会提前动到文件。"
tags: ["Python", "自动化", "CLI", "脚本"]
category: "Python"
---

## 复盘背景

以前写过一个 30 行 `os.rename` 批量重命名小脚本，看似 5 分钟搞定，真拿去整理几百张博客配图和扫描件时却差点把数据搞丢：

1. 目标目录里已经存在 `photo_001.jpg` 时，`os.rename` 在 POSIX/macOS 上会**直接覆盖且没有任何提示**；
2. 碰到 `a.jpg -> b.jpg` 和 `b.jpg -> a.jpg` 这种环状重命名，单步改名会直接撞车；
3. 改完发现排序错了想还原，因为没有映射日志，只能对着文件名一条条手动猜。

这次重写不引入任何第三方包，只用 Python 3.11+ 标准库（`pathlib`、`argparse`、`json`、`uuid`），把脚本改造成带 `--dry-run` 预览、两阶段安全改名和 `--rollback` 回滚的命令行示例。请先在副本上试用。

## 前置条件与输入参数

- **运行环境**：Python 3.11+（macOS / Linux / Windows 通用，无需 `pip install`）。
- **核心参数**：
  - `directory`：目标文件夹路径（只处理当前层级普通文件，不递归子目录、跳过点开头的文件和符号链接）。
  - `--prefix`：新文件名前缀（默认 `asset`）。
  - `--ext`：扩展名白名单过滤（如 `.jpg,.png,.webp`）。
  - `--apply`：显式确认执行落盘；**未传 `--apply` 时默认进入 dry-run 预览模式**。
  - `--rollback <manifest.json>`：只使用自己生成且未改动的清单，核对清单中的绝对路径后恢复原名。

## 操作步骤（SOP）

### 1. 编写带两阶段重命名与回滚机制的 `safe_rename.py`

```python
#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path


def natural_sort_key(path: Path) -> list[int | str]:
    """按数字自然序排序，避免 img_10 排在 img_2 前面。"""
    parts = re.split(r"(\d+)", path.name.lower())
    return [int(p) if p.isdigit() else p for p in parts]


def collect_files(target_dir: Path, extensions: set[str] | None) -> list[Path]:
    files = []
    for entry in target_dir.iterdir():
        if entry.is_symlink() or not entry.is_file() or entry.name.startswith("."):
            continue
        if entry.name.startswith("rename-manifest-") and entry.suffix == ".json":
            continue
        if extensions and entry.suffix.lower() not in extensions:
            continue
        files.append(entry)
    return sorted(files, key=natural_sort_key)


def build_plan(files: list[Path], prefix: str, start: int, width: int) -> list[tuple[Path, Path]]:
    plan: list[tuple[Path, Path]] = []
    for index, src in enumerate(files, start=start):
        dst = src.with_name(f"{prefix}_{index:0{width}d}{src.suffix.lower()}")
        if src != dst:
            plan.append((src, dst))
    return plan


def validate_plan(plan: list[tuple[Path, Path]]) -> None:
    sources = {src for src, _ in plan}
    targets = {str(dst).casefold() for _, dst in plan}
    if not plan or len(sources) != len(plan) or len(targets) != len(plan):
        raise ValueError("清单为空、源重复或目标名冲突")
    for src, dst in plan:
        if src.is_symlink() or not src.is_file():
            raise FileNotFoundError(f"找不到普通源文件: {src}")
        if dst not in sources and (dst.exists() or dst.is_symlink()):
            raise FileExistsError(f"目标已被占用: {dst}")


def move_files(plan: list[tuple[Path, Path]]) -> None:
    batch = uuid.uuid4().hex
    staged = []
    for idx, (src, dst) in enumerate(plan):
        tmp = src.with_name(f".tmp_rename_{batch}_{idx}")
        src.rename(tmp)
        staged.append((tmp, dst))
    for tmp, dst in staged:
        tmp.rename(dst)


def rollback(manifest_path: Path) -> int:
    records = json.loads(manifest_path.read_text(encoding="utf-8"))
    plan = [(Path(item["to"]), Path(item["from"])) for item in records]
    validate_plan(plan)
    move_files(plan)
    return len(plan)


def main() -> int:
    parser = argparse.ArgumentParser(description="安全批量重命名工具（默认 dry-run）")
    parser.add_argument("directory", nargs="?", type=Path, help="目标目录")
    parser.add_argument("--prefix", default="asset", help="输出文件名前缀")
    parser.add_argument("--start", type=int, default=1, help="起始序号")
    parser.add_argument("--width", type=int, default=3, help="序号零填充位数")
    parser.add_argument("--ext", default="", help="允许的扩展名，逗号分隔，例如 .jpg,.webp")
    parser.add_argument("--apply", action="store_true", help="确认落盘执行（不加则仅预览）")
    parser.add_argument("--rollback", type=Path, help="指定回滚清单 JSON 路径")
    args = parser.parse_args()

    if args.rollback:
        restored = rollback(args.rollback)
        print(f"已回滚 {restored} 个文件。")
        return 0

    if not args.directory or not args.directory.is_dir():
        print("错误：请提供有效的目标目录。", file=sys.stderr)
        return 2

    exts = {e.strip().lower() for e in args.ext.split(",") if e.strip()} or None
    directory = args.directory.resolve()
    files = collect_files(directory, exts)
    plan = build_plan(files, args.prefix, args.start, args.width)
    if not plan:
        print("没有需要重命名的文件。")
        return 0

    validate_plan(plan)
    for src, dst in plan:
        print(f"{'[APPLY]' if args.apply else '[DRY-RUN]'} {src.name} -> {dst.name}")

    if not args.apply:
        print(f"\n预览完成（共 {len(plan)} 个文件）。确认无误请追加 --apply 执行。")
        return 0

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    manifest = directory / f"rename-manifest-{stamp}.json"
    records = [{"from": str(src), "to": str(dst)} for src, dst in plan]
    with manifest.open("x", encoding="utf-8") as out:
        json.dump(records, out, ensure_ascii=False, indent=2)
    move_files(plan)
    print(f"\n执行完成，共重命名 {len(plan)} 个文件。回滚清单：{manifest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
```

### 2. 先预览，确认映射无误再落盘

```bash
# 默认 dry-run，不会改动磁盘文件
python3 safe_rename.py ./tmp_photos --prefix trip --ext .jpg,.webp

# 确认输出后加上 --apply 执行并生成 manifest
python3 safe_rename.py ./tmp_photos --prefix trip --ext .jpg,.webp --apply
```

### 3. 按本次执行打印的清单回滚

把示例中的清单名换成本次输出的确切文件名。不要对同一个清单重复回滚，也不要在文件已被编辑或替换后直接回滚。

```bash
python3 safe_rename.py --rollback ./tmp_photos/rename-manifest-20261226T100000123456Z.json
```

## 为什么要先检查完整清单

假设 `a.jpg`、`b.jpg` 已改名为 `trip_001.jpg`、`trip_002.jpg`。旧版回滚逐条检查，处理第一条时就把文件改成了点开头的临时名。如果第二张已经移走，回滚报错后，第一张也会从普通的文件列表里消失。

另一个问题出在原名被占用时。在 Unix 上，目标文件存在且有足够权限时，[Path.rename](https://docs.python.org/3.11/library/pathlib.html#pathlib.Path.rename) 可以直接替换它。因此正向和回滚都要先检查整批路径。对 `a → b`、`b → a` 这样的交换，目标本身在本批源文件里，可以先暂存再落位。

脚本按大小写折叠后的名字检查重复目标，在大小写敏感的目录里可能保守地拒绝一组名字。清单会在移动前写入，只记录计划，不记录每一步是否完成。它无法识别文件内容被替换，也无法防止其他程序同时写入、中途断电或磁盘故障。遇到中断要先核对目录、临时文件和备份，不能盲目执行回滚。

## 用两个反例验收

在 `safe_rename.py` 旁运行以下命令。它在临时目录里写入测试数据，分别模拟第二个文件缺失、原名被其他文件占用，最后再还原。两次失败后都比较所有文件的名称与内容，包括点开头的临时文件。

```bash
python3 - <<'PY'
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
import sys

script = Path("safe_rename.py").resolve()
with TemporaryDirectory() as temp:
    folder = Path(temp)
    def snapshot():
        return {f.name: f.read_bytes() for f in folder.iterdir()}

    for name in ("a_10.jpg", "a_2.jpg", ".keep.jpg"):
        (folder / name).write_text(name)
    original = snapshot()
    cmd = [sys.executable, str(script), temp, "--prefix", "trip", "--ext", ".jpg"]
    run(cmd, check=True)
    assert snapshot() == original
    run(cmd + ["--apply"], check=True)
    assert (folder / "trip_001.jpg").read_text() == "a_2.jpg"
    manifest, = folder.glob("rename-manifest-*.json")
    undo = [sys.executable, str(script), "--rollback", str(manifest)]

    def should_stop(error):
        before = snapshot()
        result = run(undo, capture_output=True, text=True)
        assert result.returncode != 0 and error in result.stderr
        assert snapshot() == before

    second = folder / "trip_002.jpg"
    held = second.rename(folder / "held.jpg")
    should_stop("FileNotFoundError")
    held.rename(second)
    extra = folder / "a_2.jpg"
    extra.write_text("keep me")
    should_stop("FileExistsError")
    extra.rename(folder / "held.jpg")
    run(undo, check=True)
    assert snapshot() == {**original, "held.jpg": b"keep me",
                          manifest.name: manifest.read_bytes()}
    print("预览、缺失、占名、还原检查通过")
PY
```

## 延伸阅读

- [macOS 终端效率工程化配置：Zsh、fzf、ripgrep 与排错常用命令组合](/posts/macos-terminal-tips/)
- [技术文档写作实战：把一次排错变成别人能复现的解决方案](/posts/developer-documentation-writing-guide/)
