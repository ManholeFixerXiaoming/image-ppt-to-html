# -*- coding: utf-8 -*-
"""把 slides/*.html 片段 + assets 合成单文件 deck.html（自包含、可离线打开）。

用法：
    python assemble.py <project_root> [--pages 29]
"""
import argparse
import re
import sys
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--pages", type=int, default=0, help="期望页数；缺省取已存在页号最大值")
    a = ap.parse_args()

    root = Path(a.root).expanduser().resolve()
    shell = (root / "shell.html").read_text(encoding="utf-8")
    css = (root / "assets" / "deck.css").read_text(encoding="utf-8")
    js = (root / "assets" / "deck.js").read_text(encoding="utf-8")

    files = sorted((root / "slides").glob("slide_*.html"))
    if not files:
        print("no slide fragments found in", root / "slides")
        return 1

    parts, nums, warnings = [], [], []
    for f in files:
        m = re.search(r"slide_(\d+)", f.name)
        if not m:
            warnings.append(f"skip {f.name}: bad name")
            continue
        n = int(m.group(1))
        nums.append(n)
        html = f.read_text(encoding="utf-8").strip()
        if "data-no=" not in html:
            html = html.replace("<section ", f'<section data-no="{n:02d}" ', 1)
        if html.count("<section") != 1:
            warnings.append(f"slide_{n:02d}: section count = {html.count('<section')}")
        if 'class="slide"' not in html:
            warnings.append(f"slide_{n:02d}: missing class=slide")
        parts.append(html)

    expected_max = a.pages or max(nums)
    missing = [n for n in range(1, expected_max + 1) if n not in nums]
    dup = sorted({n for n in nums if nums.count(n) > 1})

    out = shell.replace("{{CSS}}", css).replace("{{SLIDES}}", "\n\n".join(parts)).replace("{{JS}}", js)
    target = root / "deck.html"
    target.write_text(out, encoding="utf-8")

    print(f"slides: {len(parts)}")
    if missing:
        print(f"missing: {missing}")
    if dup:
        print(f"duplicate: {dup}")
    for w in warnings:
        print("warn:", w)
    print(f"wrote {target}  ({target.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
