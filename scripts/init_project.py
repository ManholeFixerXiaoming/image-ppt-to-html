# -*- coding: utf-8 -*-
"""在目标目录搭好可编辑 HTML deck 的骨架（从本 skill 的 templates 复制）。

用法：
    python init_project.py <project_root> [--force]

生成：
    <root>/assets/deck.css      版式与调色板（不要逐页改，改全局才动）
    <root>/assets/deck.js       放映 / 编辑 / 拖动 / 插入 / 保存
    <root>/shell.html           外壳（HUD、总览容器、{{CSS}}{{SLIDES}}{{JS}} 占位）
    <root>/slides/              每页一个 slide_NN.html
    <root>/shots/               截图（shot_all.py 输出）
    <root>/compare/             参考图对照（compare_sheet.py 输出）
"""
import argparse
import shutil
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--force", action="store_true", help="覆盖已存在的 assets/shell.html")
    a = ap.parse_args()

    root = Path(a.root).expanduser().resolve()
    root.mkdir(parents=True, exist_ok=True)
    (root / "assets").mkdir(exist_ok=True)
    for d in ("slides", "shots", "compare"):
        (root / d).mkdir(exist_ok=True)

    pairs = [
        (SKILL / "assets" / "deck.css", root / "assets" / "deck.css"),
        (SKILL / "assets" / "deck.js", root / "assets" / "deck.js"),
        (SKILL / "shell.html", root / "shell.html"),
        # 顺手放一份 assemble.py 到项目根，worker 直接跑 <root>\assemble.py 即可
        (SKILL / "scripts" / "assemble.py", root / "assemble.py"),
    ]
    for src, dst in pairs:
        if dst.exists() and not a.force:
            print(f"skip (exists): {dst}")
            continue
        shutil.copyfile(src, dst)
        print(f"copied {dst.relative_to(root)}  ({dst.stat().st_size:,} bytes)")

    print(f"\nproject ready: {root}")
    print("next: 每页写 slides/slide_NN.html（单 <section class=\"slide\">），"
          "然后 python assemble.py <root>")
    return 0


if __name__ == "__main__":
    sys.exit(main())
