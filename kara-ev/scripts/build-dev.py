#!/usr/bin/env python3
"""Geliştirme sürümünü TEK bir klasik script olarak derler.

Neden? `import * as THREE from 'three'` bir import map ister; import map ise
tarayıcı/iframe/dosya protokolünde sorun çıkarabilir. Bu script oyunu tek bir
IIFE'ye paketler ve `dev.html` içine gömer. Sonuç: hiçbir modül, import map,
CORS veya sunucu ayarı gerekmez — dosyayı açar açmaz çalışır.

    python3 scripts/build-dev.py

Çıktı: dev.html (geliştirme/test kabuğu, gömülü script ile)
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEV = ROOT / "dev.html"
TEMPLATE = ROOT / "dev.template.html"
START = "<!-- KARA-EV-SCRIPT:BEGIN -->"
END = "<!-- KARA-EV-SCRIPT:END -->"


def build_js():
    p = subprocess.run(
        ["npx", "esbuild", "src/main.js", "--bundle", "--format=iife",
         "--target=es2020", "--legal-comments=inline"],
        cwd=ROOT, capture_output=True, text=True,
    )
    if p.returncode != 0:
        sys.exit("esbuild hatası:\n" + p.stderr)
    return p.stdout


def main():
    js = build_js()
    if not TEMPLATE.exists():
        sys.exit("dev.template.html bulunamadı")
    html = TEMPLATE.read_text()
    if START not in html or END not in html:
        sys.exit("dev.template.html içinde KARA-EV-SCRIPT işaretleri yok")

    # Modül script'ini kaldır (artık gömülü IIFE var)
    html = re.sub(r'\s*<script type="module" src="[^"]*main\.js"></script>', "", html)
    # import map'ine de gerek yok
    html = re.sub(r'\s*<script type="importmap">[\s\S]*?</script>', "", html)

    block = f'{START}\n<script id="karaev-game">\n{js}\n</script>\n{END}'
    html = re.sub(re.escape(START) + r"[\s\S]*?" + re.escape(END), lambda _m: block, html)

    DEV.write_text(html)
    size = len(html.encode())
    print(f"✓ dev.html derlendi ({size/1024:.0f} KB, gömülü IIFE — modül/import map yok)")


if __name__ == "__main__":
    main()
