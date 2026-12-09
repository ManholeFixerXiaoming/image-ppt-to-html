# -*- coding: utf-8 -*-
"""把 shots/sNN.png 拼成一张总览图（默认 5 列），用来一眼看全 deck 的一致性。

用法：
    python contact_sheet.py <project_root> [--cols 5] [--thumb 480] [--out contact_sheet.png]
"""
import argparse
import sys
from pathlib import Path

from PIL import Image


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--cols", type=int, default=5)
    ap.add_argument("--thumb", type=int, default=480)
    ap.add_argument("--out", default="contact_sheet.png")
    a = ap.parse_args()

    root = Path(a.root).expanduser().resolve()
    files = sorted((root / "shots").glob("s[0-9][0-9].png"))
    if not files:
        raise SystemExit("shots/ 里没有截图，先跑 shot_all.py")

    tw = a.thumb
    th = round(tw * 9 / 16)
    rows = (len(files) + a.cols - 1) // a.cols
    sheet = Image.new("RGB", (a.cols * tw, rows * th), "white")
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGB").resize((tw, th), Image.LANCZOS)
        sheet.paste(im, ((i % a.cols) * tw, (i // a.cols) * th))
    out = root / a.out
    sheet.save(out, quality=92)
    print(f"wrote {out}  {sheet.size}  pages={len(files)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
