#!/usr/bin/env python3
"""KARA EV'yi TEK bir .html dosyasına paketler.

    python3 scripts/bundle-single.py

Çıktı: KARA-EV.html (proje kökünde). three.js, tüm oyun kodu, CSS ve
prosedürel dokular/sesler içeride. Çift tıkla → oyna. Sunucu/internet yok.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "KARA-EV.html"
STUB = "--stub-renderer" in sys.argv
if "--out" in sys.argv:
    OUT = Path(sys.argv[sys.argv.index("--out") + 1])


def run(cmd):
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if p.returncode != 0:
        sys.exit(f"esbuild hatası:\n{p.stderr}")
    return p.stdout


def main():
    print("• JS paketleniyor (three.js + oyun kodu)…")
    cmd = [
        "npx", "esbuild", "src/main.js",
        "--bundle", "--minify", "--format=iife", "--target=es2020",
        "--legal-comments=inline",
    ]
    if STUB:
        cmd.insert(3, "--alias:three=" + str(ROOT / "tests/dom/three-stub.js"))
    js = run(cmd)

    print("• CSS gömülüyor…")
    css = (ROOT / "src/ui/style.css").read_text()

    html = (ROOT / "dev.template.html").read_text()
    html = re.sub(
        r'\s*<link rel="stylesheet" href="[^"]*style\.css"\s*/?>',
        lambda _m: "\n<style>\n" + css + "\n</style>",
        html,
    )
    # Oyun script'ini işaretlerin arasına yerleştir (import map/modül yok).
    block = '<script id="karaev-game">\n' + js + '\n</script>'
    if '<!-- KARA-EV-SCRIPT:BEGIN -->' not in html:
        sys.exit("dev.template.html içinde KARA-EV-SCRIPT işaretleri yok")
    html = re.sub(
        r'<!-- KARA-EV-SCRIPT:BEGIN -->[\s\S]*?<!-- KARA-EV-SCRIPT:END -->',
        lambda _m: '<!-- KARA-EV-SCRIPT:BEGIN -->\n' + block + '\n<!-- KARA-EV-SCRIPT:END -->',
        html,
    )

    banner = (
        "<!--\n"
        "  KARA EV — tek dosyalık sürüm (otomatik üretildi, elle düzenlemeyin).\n"
        "  Kaynak: kara-ev/src · yeniden derle: python3 scripts/bundle-single.py\n"
        "  three.js r170, oyun kodu, arayüz ve tüm dokular/sesler gömülü.\n"
        "  Sadece bu dosyayı tarayıcıda açın: kurulum yok, sunucu yok, internet yok.\n"
        "-->\n"
    )
    html = html.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n" + banner, 1)
    OUT.write_text(html)
    size = OUT.stat().st_size
    print(f"✓ {OUT.name} yazıldı ({size/1024:.0f} KB, {html.count(chr(10)):,} satır)"
          + (" [test, stub renderer]" if STUB else ""))


if __name__ == "__main__":
    main()
