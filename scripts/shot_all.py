# -*- coding: utf-8 -*-
"""用无头 Chrome 把每一页截成 shots/sNN.png（1600x900）。

用法：
    python shot_all.py <project_root> [--pages 29] [--only 5,12,19] [--chrome PATH]

说明：
  - URL 必须带 ?clean=1，否则页面底部的工具条会进截图；每次都带随机 v=，避免缓存。
  - 截图前先跑 assemble.py。
  - 单页耗时约 1–3 秒；29 页约 1 分钟。
"""
import argparse
import shutil
import subprocess
import sys
import time
from pathlib import Path

CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


def find_browser(explicit: str) -> str:
    if explicit:
        return explicit
    for c in CANDIDATES:
        if Path(c).exists():
            return c
    for name in ("chrome", "google-chrome", "msedge"):
        p = shutil.which(name)
        if p:
            return p
    raise SystemExit("找不到 Chrome/Edge，请用 --chrome 指定可执行文件路径")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--pages", type=int, default=0)
    ap.add_argument("--only", default="", help="只截这些页，如 5,12,19")
    ap.add_argument("--chrome", default="")
    ap.add_argument("--budget", type=int, default=4500, help="virtual-time-budget 毫秒")
    a = ap.parse_args()

    root = Path(a.root).expanduser().resolve()
    deck = root / "deck.html"
    if not deck.exists():
        raise SystemExit(f"缺少 {deck}，先跑 assemble.py")
    browser = find_browser(a.chrome)
    shots = root / "shots"
    shots.mkdir(exist_ok=True)

    if a.only:
        pages = [int(x) for x in a.only.replace("，", ",").split(",") if x.strip()]
    else:
        pages = list(range(1, (a.pages or 29) + 1))

    url_base = deck.as_uri().replace(" ", "%20")
    ok, fail = 0, []
    t0 = time.time()
    for n in pages:
        out = shots / f"s{n:02d}.png"
        url = f"{url_base}?clean=1&v={int(time.time()*1000)}#s{n:02d}"
        cmd = [browser, "--headless=new", "--disable-gpu", "--hide-scrollbars",
               "--window-size=1600,900", f"--virtual-time-budget={a.budget}",
               f"--screenshot={out}", url]
        r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=180)
        if out.exists() and out.stat().st_size > 5000:
            ok += 1
        else:
            fail.append(n)
            print(f"  !! s{n:02d} failed: {(r.stderr or '').strip()[:160]}")
    print(f"shots ok={ok} fail={fail} in {time.time()-t0:.1f}s -> {shots}")
    return 0 if not fail else 2


if __name__ == "__main__":
    sys.exit(main())
