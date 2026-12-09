# -*- coding: utf-8 -*-
"""把 shots/sNN.png 合成图像型 PDF（每页 1200x675pt = 16:9）。

为什么不用浏览器 print-to-pdf：Chrome 打印 @page 1600x900 的本套页面时会多出
一页空白（已实测），因此交付 PDF 一律走"截图合成"这条稳定路线。

用法：
    python make_pdf.py <project_root> [--out deck.pdf] [--width 1200]
"""
import argparse
import sys
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--out", default="deck.pdf")
    ap.add_argument("--width", type=float, default=1200.0)
    a = ap.parse_args()

    try:
        import fitz  # PyMuPDF
    except ImportError:
        raise SystemExit("缺少 PyMuPDF(fitz)：请用已装它的环境（本机 d2l），不要新装包")

    root = Path(a.root).expanduser().resolve()
    files = sorted((root / "shots").glob("s[0-9][0-9].png"))
    if not files:
        raise SystemExit("shots/ 里没有截图，先跑 shot_all.py")

    w = a.width
    h = round(w * 9 / 16, 2)
    doc = fitz.open()
    for f in files:
        page = doc.new_page(width=w, height=h)
        page.insert_image(fitz.Rect(0, 0, w, h), filename=str(f))
    out = root / a.out
    doc.save(out, deflate=True, garbage=3)
    doc.close()

    d = fitz.open(out)
    print("pages", d.page_count, d[0].rect, round(out.stat().st_size / 1e6, 2), "MB ->", out)
    d.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
