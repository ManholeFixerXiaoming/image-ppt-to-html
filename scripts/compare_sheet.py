# -*- coding: utf-8 -*-
"""参考图 vs 当前 HTML 的左右并排对照表（每张 5 页），逐页验收用。

用法：
    python compare_sheet.py <project_root> --ref <原 PPT 图片目录> [--per 5] [--pattern slide_{n}.png]

典型：
    python compare_sheet.py .\\html-deck --ref .\\cq-flood-command\\origin_image
输出：
    <root>/compare/compare_1.png, compare_2.png, ...
"""
import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw

CW, CH, PAD, LBL = 760, 428, 24, 30


def panel(path: Path, label: str, color):
    im = Image.open(path).convert("RGB").resize((CW, CH), Image.LANCZOS)
    canvas = Image.new("RGB", (CW, CH + LBL), "white")
    canvas.paste(im, (0, LBL))
    ImageDraw.Draw(canvas).text((6, 8), label, fill=color)
    return canvas


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--ref", required=True)
    ap.add_argument("--pattern", default="slide_{n:02d}.png")
    ap.add_argument("--per", type=int, default=5)
    a = ap.parse_args()

    root = Path(a.root).expanduser().resolve()
    ref = Path(a.ref).expanduser().resolve()
    out = root / "compare"
    out.mkdir(exist_ok=True)

    pages = []
    for f in sorted((root / "shots").glob("s[0-9][0-9].png")):
        n = int(f.stem[1:])
        if (ref / a.pattern.format(n=n)).exists():
            pages.append(n)
    if not pages:
        raise SystemExit("没有可比对的页：检查 shots/ 与 --ref/--pattern")

    made = 0
    for si in range(0, len(pages), a.per):
        chunk = pages[si:si + a.per]
        sheet = Image.new("RGB", (CW * 2 + PAD * 3, (CH + LBL) * len(chunk) + PAD * (len(chunk) + 1)), "#EEF1F6")
        for ri, n in enumerate(chunk):
            y = PAD + ri * (CH + LBL + PAD)
            sheet.paste(panel(ref / a.pattern.format(n=n), f"P{n:02d}  reference image", (180, 20, 20)), (PAD, y))
            sheet.paste(panel(root / "shots" / f"s{n:02d}.png", f"P{n:02d}  current HTML", (20, 60, 140)),
                        (PAD * 2 + CW, y))
        p = out / f"compare_{si // a.per + 1}.png"
        sheet.save(p, quality=90)
        made += 1
        print("wrote", p, sheet.size)
    print(f"{made} sheet(s), pages={len(pages)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
