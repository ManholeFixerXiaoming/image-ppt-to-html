# -*- coding: utf-8 -*-
"""改动全局 assets（deck.css / deck.js / shell.html）之后，证明"放映画面没变"。

比较两个截图目录里同名的 sNN.png：
    python diff_check.py <dirA> <dirB> [--pages 5,12,19]

任一页出现 DIFF 会打印差异 bbox（便于定位是不是新样式漏进了 clean 模式）。
"""
import argparse
import sys
from pathlib import Path

from PIL import Image, ImageChops


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("a")
    ap.add_argument("b")
    ap.add_argument("--pages", default="")
    a = ap.parse_args()

    da, db = Path(a.a).expanduser().resolve(), Path(a.b).expanduser().resolve()
    pages = [int(x) for x in a.pages.split(",") if x.strip()] if a.pages else None
    if pages is None:
        pages = sorted({int(p.stem[1:]) for p in da.glob("s[0-9][0-9].png")}
                       & {int(p.stem[1:]) for p in db.glob("s[0-9][0-9].png")})

    bad = 0
    for n in pages:
        pa, pb = da / f"s{n:02d}.png", db / f"s{n:02d}.png"
        if not (pa.exists() and pb.exists()):
            print(f"{n:02d} skip (missing)")
            continue
        ia, ib = Image.open(pa).convert("RGB"), Image.open(pb).convert("RGB")
        if ia.size != ib.size:
            print(f"{n:02d} DIFF size {ia.size} vs {ib.size}")
            bad += 1
            continue
        bbox = ImageChops.difference(ia, ib).getbbox()
        if bbox is None:
            print(f"{n:02d} identical")
        else:
            print(f"{n:02d} DIFF bbox={bbox}")
            bad += 1
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
