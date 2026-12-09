# -*- coding: utf-8 -*-
"""抓 deck.js 写在页面里的 FIT-REPORT，按页报"有没有被自动缩小/溢出"。

用法：
    python fit_report.py <project_root> [--pages 29] [--chrome PATH]

判读：
    z = 1.000          → 正文没缩放，撑得住（理想）
    0.97 ≤ z < 1.0     → ok*（轻微收缩，可接受）
    0.86 ≤ z < 0.97    → ok（收缩较多，通常因为页眉占用；仍不算错）
    z < 0.86           → TIGHT，几乎一定发生了内容压缩 → 该页要减内容或缩字号

注意：本脚本一次启动浏览器抓一页，29 页约 1 分钟。
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from shot_all import find_browser  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--pages", type=int, default=29)
    ap.add_argument("--chrome", default="")
    a = ap.parse_args()

    root = Path(a.root).expanduser().resolve()
    deck = root / "deck.html"
    if not deck.exists():
        raise SystemExit("缺少 deck.html，先跑 assemble.py")
    browser = find_browser(a.chrome)
    base = deck.as_uri().replace(" ", "%20")

    bad = []
    for n in range(1, a.pages + 1):
        # 深链到该页，触发 fitSlide 后 FIT-REPORT 会覆盖整份 deck 的 z 值
        url = f"{base}?clean=1#s{n:02d}"
        r = subprocess.run([browser, "--headless=new", "--disable-gpu",
                            "--window-size=1600,900", "--virtual-time-budget=3500",
                            "--dump-dom", url], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180)
        m = re.search(r"FIT-REPORT(.*?)</pre>", r.stdout, re.S)
        if not m:
            print(f"s{n:02d} no report")
            continue
        line = next((l for l in m.group(1).splitlines() if l.strip().startswith(f"s{n:02d} ")), "")
        print(line.strip() or f"s{n:02d} ?")
        if "TIGHT" in line:
            bad.append(n)
    if bad:
        print(f"\nTIGHT pages: {bad}  → 减内容/缩字号/调行高后重截")
    return 0


if __name__ == "__main__":
    sys.exit(main())
