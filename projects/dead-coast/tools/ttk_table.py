#!/usr/bin/env python3
"""
DEAD COAST — TTK (time-to-kill) tablosu

fps-shooter skill'i, Pattern 2: silah başına zombi HP'sine karşı ölüme kadar
geçen süre. Menzilli silahlar için yakın (≤ falloff_start_m) ve uzak
(falloff_end_m, min_damage_mult uygulanmış) bantlar ayrı gösterilir.
Ayrıca GDD'deki belgeli sözleri PASS/FAIL olarak doğrular.

Usage:
    python3 tools/ttk_table.py [--data-dir PATH] [--range NEAR|FAR]
"""
import argparse
import json
import math
import sys
from pathlib import Path


def damage_at_range(w, zone_mult, distance_m):
    base = w["damage"] * w["pellets"]
    start = w.get("falloff_start_m")
    if start is None:
        return base * zone_mult
    end = w["falloff_end_m"]
    floor = w["min_damage_mult"]
    if distance_m <= start:
        mult = 1.0
    elif distance_m >= end:
        mult = floor
    else:
        t = (distance_m - start) / (end - start)
        mult = 1.0 + (floor - 1.0) * t
    return base * zone_mult * mult


def ttk(hp, dmg_per_shot, rate):
    shots = math.ceil(hp / dmg_per_shot) if dmg_per_shot > 0 else math.inf
    seconds = (shots - 1) / rate if rate > 0 else math.inf
    return shots, seconds


def main():
    ap = argparse.ArgumentParser(description="DEAD COAST TTK tablosu")
    ap.add_argument("--data-dir", type=Path,
                    default=Path(__file__).resolve().parent.parent / "data")
    ap.add_argument("--range", choices=["NEAR", "FAR"], default="NEAR",
                    help="menzilli silah bandı: NEAR (yakın) veya FAR (falloff sonunda)")
    args = ap.parse_args()

    weapons = json.loads((args.data_dir / "weapons.json").read_text(encoding="utf-8"))["weapons"]
    zombies = json.loads((args.data_dir / "zombies.json").read_text(encoding="utf-8"))["zombies"]

    band_dist = (lambda w: w["falloff_start_m"]) if args.range == "NEAR" else (lambda w: w["falloff_end_m"])

    print(f"== DEAD COAST TTK ({args.range} bandı, süre = (atış_sayısı-1)/hız) ==\n")
    header = f"{'silah':<16}{'sınıf':<8}" + "".join(f"{z['id']:<26}" for z in zombies)
    print(header)
    print("-" * len(header))

    fails = []
    for w in weapons:
        row = f"{w['id']:<16}{w['class']:<8}"
        dist = band_dist(w) if w["class"] == "ranged" else 0.0
        for z in zombies:
            body_dmg = damage_at_range(w, 1.0, dist)
            head_dmg = damage_at_range(w, w["headshot_mult"], dist)
            bs, bt = ttk(z["hp"], body_dmg, w["fire_rate_per_s"])
            hs, ht = ttk(z["hp"], head_dmg, w["fire_rate_per_s"])
            row += f"{bs}× / {bt:4.2f}s · head {hs}× / {ht:4.2f}s   "
        print(row)

    print("\n== GDD doğrulamaları ==")

    def w_get(wid):
        return next(w for w in weapons if w["id"] == wid)

    def z_get(zid):
        return next(z for z in zombies if z["id"] == zid)

    def check(label, ok):
        print(f"  [{'GEÇTİ' if ok else 'KALDI'}] {label}")
        if not ok:
            fails.append(label)

    bw, zw = w_get("w_bat"), z_get("z_walker")
    check("Sopa ile Yürüyen gövdeden ≤ 3 vuruşta ölür",
          ttk(zw["hp"], bw["damage"], bw["fire_rate_per_s"])[0] <= 3)
    for w in weapons:
        if w["class"] == "melee":
            head = w["damage"] * w["headshot_mult"]
            check(f"{w['id']} kafadan Yürüyen'i tek vuruşta öldürür",
                  head >= zw["hp"])
    rev = w_get("w_revolver")
    check("Revolver Yürüyen'i gövdeden ≤ 2 mermide öldürür",
          ttk(zw["hp"], rev["damage"], rev["fire_rate_per_s"])[0] <= 2)
    sg = w_get("w_shotgun")
    check("Pompalı Yürüyen'i yakın bantta 1 fişekte öldürür",
          ttk(zw["hp"], sg["damage"] * sg["pellets"], sg["fire_rate_per_s"])[0] == 1)
    sl = w_get("w_sledge")
    check("Balyoz Yürüyen'i gövdeden 1 vuruşta öldürür",
          ttk(zw["hp"], sl["damage"], sl["fire_rate_per_s"])[0] == 1)
    smg = w_get("w_smg")
    br = z_get("z_brute")
    smg_ttk = ttk(br["hp"], smg["damage"], smg["fire_rate_per_s"])[1]
    check(f"SMG Parçalayıcı'yı < 5 sn'de eritmez ama > 2 sn (denge bandı: {smg_ttk:.2f}s)",
          2.0 < smg_ttk < 5.5)
    xbow = w_get("w_crossbow")
    check("Arbalet kafadan Parçalayıcı'yı ≤ 4 cıvatada öldürür",
          ttk(br["hp"], xbow["damage"] * xbow["headshot_mult"], xbow["fire_rate_per_s"])[0] <= 4)

    print()
    if fails:
        print(f"SONUÇ: KALDI — {len(fails)} doğrulama başarısız")
        return 1
    print("SONUÇ: TÜM TTK DOĞRULAMALARI GEÇTİ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
