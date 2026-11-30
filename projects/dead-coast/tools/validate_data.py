#!/usr/bin/env python3
"""
DEAD COAST — data validator

Checks data/weapons.json and data/zombies.json for structural and gameplay
invariants. No third-party dependencies. Exits non-zero on any failure.

Usage:
    python3 tools/validate_data.py [--data-dir PATH] [--verbose]
"""
import argparse
import json
import sys
from pathlib import Path

WEAPON_REQUIRED = {
    "id": str, "name_tr": str, "name_en": str, "class": str,
    "damage": (int, float), "fire_rate_per_s": (int, float),
    "pellets": int,
    "spread_hip_deg": (int, float), "spread_ads_deg": (int, float),
    "recoil_deg": (int, float),
    "headshot_mult": (int, float), "limb_mult": (int, float),
    "ads_fov_deg": (int, float), "ads_time_s": (int, float),
    "element_slot": bool, "tier": int, "description_tr": str,
}
WEAPON_CLASSES = {"melee", "ranged"}
ZOMBIE_REQUIRED = {
    "id": str, "name_tr": str, "name_en": str,
    "hp": (int, float), "move_speed_ms": (int, float),
    "attack_damage": (int, float), "attack_cooldown_s": (int, float),
    "attack_range_m": (int, float), "stagger_resist": (int, float),
    "xp_reward": (int, float), "description_tr": str,
}


class Report:
    def __init__(self):
        self.errors = []
        self.warnings = []

    def err(self, msg):
        self.errors.append(msg)
        print(f"  [HATA] {msg}")

    def warn(self, msg):
        self.warnings.append(msg)
        print(f"  [uyarı] {msg}")

    def ok(self, msg):
        print(f"  [tamam] {msg}")


def type_ok(value, typ):
    """isinstance check that never lets a bool sneak into a numeric field."""
    if typ is bool:
        return isinstance(value, bool)
    if isinstance(value, bool):
        return False
    return isinstance(value, typ)


def load_json(path: Path, report: Report):
    try:
        with path.open(encoding="utf-8") as fh:
            return json.load(fh)
    except FileNotFoundError:
        report.err(f"dosya bulunamadı: {path}")
    except json.JSONDecodeError as exc:
        report.err(f"geçersiz JSON: {path}: {exc}")
    return None


def check_unique_ids(items, kind, report):
    seen = {}
    for item in items:
        iid = item.get("id", "<id-yok>")
        if iid in seen:
            report.err(f"{kind} id tekrarı: {iid}")
        seen[iid] = True


def check_weapons(doc, report: Report):
    print("== weapons.json ==")
    weapons = doc.get("weapons")
    if not isinstance(weapons, list) or not weapons:
        report.err("'weapons' listesi boş ya da yok")
        return []
    check_unique_ids(weapons, "silah", report)
    for w in weapons:
        wid = w.get("id", "?")
        for key, typ in WEAPON_REQUIRED.items():
            if key not in w:
                report.err(f"{wid}: '{key}' eksik")
            elif not type_ok(w[key], typ):
                report.err(f"{wid}: '{key}' yanlış tip ({type(w[key]).__name__})")
        cls = w.get("class")
        if cls not in WEAPON_CLASSES:
            report.err(f"{wid}: class '{cls}' geçersiz (melee|ranged)")
        dmg = w.get("damage", 0)
        rate = w.get("fire_rate_per_s", 0)
        if not (dmg > 0):
            report.err(f"{wid}: damage > 0 olmalı")
        if not (rate > 0):
            report.err(f"{wid}: fire_rate_per_s > 0 olmalı")
        if w.get("headshot_mult", 0) < 1.0:
            report.err(f"{wid}: headshot_mult < 1 olamaz")
        if not (0 < w.get("limb_mult", 0) <= 1.5):
            report.err(f"{wid}: limb_mult (0, 1.5] aralığında olmalı")
        if w.get("element_slot") is True and cls == "melee":
            pass  # melee elementler DI2'nin core'u, sorun değil
        for key in ("spread_hip_deg", "spread_ads_deg", "recoil_deg"):
            if w.get(key, -1) < 0:
                report.err(f"{wid}: {key} >= 0 olmalı")
        if not (40 <= w.get("ads_fov_deg", 0) <= 110):
            report.err(f"{wid}: ads_fov_deg 40-110 aralığında olmalı")
        if w.get("tier") not in (1, 2, 3):
            report.err(f"{wid}: tier 1..3 olmalı")

        is_ranged = cls == "ranged"
        mag, reload_s = w.get("mag_size"), w.get("reload_s")
        if is_ranged:
            if not isinstance(mag, int) or mag <= 0:
                report.err(f"{wid}: menzilli silahlarda mag_size pozitif int olmalı")
            if not isinstance(reload_s, (int, float)) or reload_s <= 0:
                report.err(f"{wid}: menzilli silahlarda reload_s > 0 olmalı")
            fs, fe, mm = w.get("falloff_start_m"), w.get("falloff_end_m"), w.get("min_damage_mult")
            if not (isinstance(fs, (int, float)) and isinstance(fe, (int, float))):
                report.err(f"{wid}: menzilli silahlarda falloff_start_m/falloff_end_m sayı olmalı")
            elif not (0 < fs < fe):
                report.err(f"{wid}: 0 < falloff_start_m < falloff_end_m olmalı")
            if not (isinstance(mm, (int, float)) and 0 < mm <= 1.0):
                report.err(f"{wid}: min_damage_mult (0, 1] aralığında olmalı")
        else:
            if mag is not None or reload_s is not None:
                report.warn(f"{wid}: melee silahta mag_size/reload_s null olmalı")
            if w.get("pellets", 1) != 1:
                report.warn(f"{wid}: melee silahta pellets=1 beklenir")
        if w.get("pellets", 1) > 1 and not is_ranged:
            report.err(f"{wid}: pellets yalnız menzilli silahlarda")
    report.ok(f"{len(weapons)} silah kontrol edildi")
    return weapons


def check_zombies(doc, report: Report):
    print("== zombies.json ==")
    zombies = doc.get("zombies")
    if not isinstance(zombies, list) or not zombies:
        report.err("'zombies' listesi boş ya da yok")
        return []
    check_unique_ids(zombies, "zombi", report)
    for z in zombies:
        zid = z.get("id", "?")
        for key, typ in ZOMBIE_REQUIRED.items():
            if key not in z:
                report.err(f"{zid}: '{key}' eksik")
            elif not type_ok(z[key], typ):
                report.err(f"{zid}: '{key}' yanlış tip ({type(z[key]).__name__})")
        for key in ("hp", "move_speed_ms", "attack_damage", "attack_range_m"):
            if z.get(key, 0) <= 0:
                report.err(f"{zid}: {key} > 0 olmalı")
        cd = z.get("attack_cooldown_s", 0)
        if not (cd > 0):
            report.err(f"{zid}: attack_cooldown_s > 0 olmalı")
        if not (0.0 <= z.get("stagger_resist", -1) < 1.0):
            report.err(f"{zid}: stagger_resist [0, 1) aralığında olmalı")
        explosion = z.get("explosion")
        if zid == "z_bloater":
            if not isinstance(explosion, dict):
                report.err(f"{zid}: patlayan zombi 'explosion' nesnesi taşımalı")
            else:
                for k in ("radius_m", "damage"):
                    if not isinstance(explosion.get(k), (int, float)) or explosion[k] <= 0:
                        report.err(f"{zid}: explosion.{k} > 0 olmalı")
        elif explosion is not None:
            report.warn(f"{zid}: explosion yalnız z_bloater'da beklenir")
        if not isinstance(z.get("ai_tags"), list) or not z["ai_tags"]:
            report.err(f"{zid}: ai_tags boş olmayan liste olmalı")
    by_id = {z["id"]: z for z in zombies}
    if "z_brute" in by_id and "z_walker" in by_id:
        if by_id["z_brute"]["hp"] < 4 * by_id["z_walker"]["hp"]:
            report.err("z_brute hp değeri z_walker'ın en az 4 katı olmalı (tank rolü)")
    report.ok(f"{len(zombies)} zombi kontrol edildi")
    return zombies


def main():
    ap = argparse.ArgumentParser(description="DEAD COAST JSON veri doğrulayıcı")
    ap.add_argument("--data-dir", type=Path,
                    default=Path(__file__).resolve().parent.parent / "data",
                    help="weapons.json ve zombies.json klasörü")
    ap.add_argument("--verbose", action="store_true")
    args = ap.parse_args()

    report = Report()
    wdoc = load_json(args.data_dir / "weapons.json", report)
    zdoc = load_json(args.data_dir / "zombies.json", report)
    if wdoc:
        check_weapons(wdoc, report)
    if zdoc:
        check_zombies(zdoc, report)

    print()
    if report.errors:
        print(f"SONUÇ: BAŞARISIZ — {len(report.errors)} hata, {len(report.warnings)} uyarı")
        return 1
    print(f"SONUÇ: GEÇTİ — 0 hata, {len(report.warnings)} uyarı")
    return 0


if __name__ == "__main__":
    sys.exit(main())
