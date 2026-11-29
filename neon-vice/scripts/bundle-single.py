#!/usr/bin/env python3
"""Bundle NEON VICE into ONE self-contained .html file (no install, no CDN).

    python3 scripts/bundle-single.py

Produces  NEON-VICE.html  next to this project: double-click it and play.
three.js, all game code, CSS and the HUD are inlined; nothing is fetched.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STUB_RENDERER = "--stub-renderer" in sys.argv
OUT_OVERRIDE = None
if "--out" in sys.argv:
    OUT_OVERRIDE = Path(sys.argv[sys.argv.index("--out") + 1])
OUT = OUT_OVERRIDE or (ROOT / "NEON-VICE.html")


def run(cmd):
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if p.returncode != 0:
        sys.exit(f"esbuild failed:\n{p.stderr}")
    return p.stdout


def main():
    print("• bundling JS (three.js + game code, minified)…")
    cmd = [
        "npx", "esbuild", "src/main.js",
        "--bundle", "--minify", "--format=iife", "--target=es2020",
        "--legal-comments=inline",
    ]
    if STUB_RENDERER:
        # headless test build: swap the GPU renderer for a stub (see tests/dom)
        cmd.insert(3, "--alias:three=" + str(ROOT / "tests/dom/three-stub.js"))
    js = run(cmd)

    print("• inlining CSS…")
    css = (ROOT / "src/ui/style.css").read_text()

    html = (ROOT / "index.html").read_text()

    # swap the stylesheet link for a <style> block
    html = re.sub(
        r'\s*<link rel="stylesheet" href="[^"]*style\.css"\s*/?>',
        lambda _m: "\n<style>\n" + css + "\n</style>",
        html,
    )
    # swap the module script for the bundle (keep it classic so file:// works)
    html = re.sub(
        r'\s*<script type="module" src="[^"]*main\.js"></script>',
        lambda _m: "\n<script>\n" + js + "\n</script>",
        html,
    )

    banner = (
        "<!--\n"
        "  NEON VICE — single-file build (generated, do not edit by hand).\n"
        "  Source: neon-vice/src  ·  rebuild: python3 scripts/bundle-single.py\n"
        "  Everything (three.js r170, game code, CSS, audio synthesis) is inlined.\n"
        "  Just open this file in a browser. No server, no install, no internet.\n"
        "-->\n"
    )
    html = html.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n" + banner, 1)

    OUT.write_text(html)
    size = OUT.stat().st_size
    rel = OUT.relative_to(ROOT) if OUT.is_relative_to(ROOT) else OUT
    tag = " [test build, stub renderer]" if STUB_RENDERER else ""
    print(f"✓ wrote {rel}{tag}  ({size/1024:.0f} KB, {html.count(chr(10)):,} lines)")


if __name__ == "__main__":
    main()
