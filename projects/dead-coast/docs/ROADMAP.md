# DEAD COAST — Yol Haritası (ROADMAP)

Tarih: 2026-11-30 · Varsayım: 1 geliştirici + AI agent, part-time (hafta = 10–14 odak saati)
Bütçe: **₺0** · Yayın hedefi: itch.io, ücretsiz, "unofficial tribute" notuyla

## Faz 0 — Kurulum ve plan ✅ (bu oturumda yapıldı)

- [x] UE 5.8.4 baseline kararı, `.uproject` iskeleti
- [x] GDD / TECH-PLAN / WORLD / ASSETS / ROADMAP dokümanları
- [x] `data/weapons.json` + `data/zombies.json` + doğrulayıcılar
- [ ] Kullanıcı tarafında: UE 5.8.4 kurulumu, VS 2022, Fab/Mixamo hesapları

## Faz 1 — Dikey Dilim: Bölge A "Liman" (hafta 1–4)

Karar kapısı: **dikey dilim eğlenceli mi?** Hayırsa Faz 1.1 retune; hâlâ hayırsa dur ve yeniden değerlendir (prototype-fast skill'inin ruhu).

| # | İş | Çıktı |
|---|---|---|
| 1.1 | Proje derlenir; `BP_DCCharacter` C++ üstü; Enhanced Input kurulur | Boş limanda yürüyor |
| 1.2 | `DCWeaponActor`: scheduled-clock ateş + reload + 10 silahtan 4'ü (sopa, balta, pompalı, revolver) | Silah hissi |
| 1.3 | `DCHealthComponent` + yara decal + Niagara kan burst ($0, kendimiz yazarız) | "Vuruş vücutta" |
| 1.4 | Yürüyen + Koşucu AI (BT: Patrol→Chase→Attack), 12+6 spawn | Savaş döngüsü |
| 1.5 | Liman greybox giydirme: depolar, konteyner, feribot | Bölge oynanabilir |
| 1.6 | Feribot Gişesi safe house: jeneratör + yakıt + kapı kuralı | DL hissi |
| 1.7 | HUD (can/stamina/mermi/bölge banner) + checkpoint save | Döngü tamam |

**Faz 1 bitiş kriteri (GDD §16):** 7 madde yeşil.

## Faz 2 — Sistemler (hafta 5–8)

- 10 silahın tamamı + `ttk_table.py` çıktısı PR'a eklenir (CI'da koşar)
- 4 zombi: Parçalayıcı (gib'li ölüm) + Şişkin (infilak)
- Element sistemi: Ateş/Elektrik/Kostik modları (veri + 3 Niagara + hasar hook'u)
- XP → 20 seviye → 3 perk ağacı (Şiddet / İsabet / Pariasız)
- Envanter + loot tablosu (`data/loot.json` — Faz 2'de eklenecek)
- Bölge B "Eski Çarşı" el yapımı; Sahil Yolu geçişi

## Faz 3 — 10 km² (hafta 9–12)

- World Partition landscape: 4 karo 4096²; grid 256 m; loading range 1536 m
- Bölge C (Resort Şeridi) + D (Esentepe) **PCG** ile; HLOD build; 60 FPS @ RTX 3060 profili
- Gece/gündüz döngüsü (07–19 / 19–07), koyu saatlerde agresiflik ×1.4
- Taş Ocağı (F) ve Marina (E); tam harita açılır
- `tools/world_report.py` (Faz 3'te yazılacak): haritadaki actor sayısı, hücre istatistiği

## Faz 4 — Co-op + yayın (hafta 13–16)

- Listen-server 3 oyuncu; `DOREPLIFETIME(Health)`; `ServerFire/MulticastFire` RPC
- itch.io ücretsiz paket (unreal-packaging skill); 18+ etiket; CREDITS.md
- "Unofficial fan tribute — not affiliated" notu vitrin metninde

## Riskler

| Risk | Azaltma |
|---|---|
| Kapsam sessizce şişer (10 km²!) | Faz kapısı disiplini; "Faz 3 önce 10 km² yapılmaz" |
| Iteration süresi yorar | Sadece Bölge A açık; diğer DataLayer'lar kapalı |
| Asset lisansı kaçak varlık | ASSETS.md alım günlüğü; haftada 1 lisans denetimi |
| Takılma: parkur sistemi | Mantle/vault dışında hiçbir şey Faz 2'ye girmez |

## Haftalık ritim

- Pazartesi: hedef belirle (≤ 3 iş) · Çarşamba: ortadaki demo · Cuma: `git commit` + `validate_data` + playtest notu (`docs/progress/` — gitignore'da, yerel kalır)
