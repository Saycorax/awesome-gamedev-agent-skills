# NEON VICE — Godot 4.7 sürümü

Küçük ama **bütün** bir üçüncü şahıs araç sürüş dilimi: tek mahalle, trafik,
5 görevlik zincir, HUD, kayıt ve duraklatma menüsü. Harici asset yok — her şey
kodla (primitive mesh + materyal) üretiliyor, yani indirdiğin gibi çalışır.

```
Godot 4.7.2 (stable)  →  Project > Open  →  bu klasördeki project.godot
```

## İlk 5 dakika

1. Projeyi aç, **F5**. Başlangıç menüsü gelir → **START THE NIGHT**.
2. `W A S D` sür, `SPACE` el freni (drift), `E` parlayan işaretçide görev,
   `R` arabayı yola geri koy, `ESC` duraklat.
3. Görev zinciri: ısınma → kurye → takip → şehir turu → son teslimat.
   Ödüller 300 $ → 2500 $, ilerleme `user://neon_vice_save.cfg`'ye kaydedilir.

## Ne nerede

| Dosya | İş |
| --- | --- |
| `autoload/game_state.gd` | Para, ilerleme, kayıt/yükleme, tüm sinyaller |
| `autoload/jobs.gd` | Görev durum makinesi, işaretçi, süre, ödül |
| `scripts/vehicles/car.gd` | `VehicleBody3D` üstüne arcade sürüş (gaz/fren/drift) |
| `scripts/vehicles/traffic_car.gd` | Aynı araba + yol takip eden basit trafik AI'ı |
| `scripts/vehicles/player_controller.gd` | Girdi → araba, takip kamerası |
| `scripts/world/city_builder.gd` | Mahalleyi kodla kurar (yol, bina, lamba) |
| `scripts/world/atmosphere.gd` | Gün batımı gökyüzü, sis, glow |
| `scripts/world/main_world.gd` | Parçaları birleştirir, `E`/`R` aksiyonları |
| `scripts/ui/hud.gd` | Sadece sinyal dinler: para, hız, hedef, süre |
| `tests/test_runner.gd` | Headless testler |

Tasarım kuralı: **araba kimin sürdüğünü bilmez.** Oyuncu da AI da aynı üç alanı
(`throttle_input`, `steer_input`, `handbrake`) yazar. Bu yüzden ileride bir
"taksi görevi" ya da "polisten kaçış" eklemek tek bir script yazmak demek.

## Test

```bash
godot --headless --path . --import                     # ilk seferde
godot --headless --path . --script res://tests/test_runner.gd
echo $?                                                # 0 = hepsi geçti
```

Test 8 bölümde 25+ kontrol yapar: sahne kurulumu, trafik, hızlanma/direksiyon,
görev tamamlama + ödeme, HUD sinyalleri, duraklatma, kayıt/yükleme ve 300 kare
fizik soak testi.

## 15 saatlik geliştirme planı (buradan devam)

| Saat | İş | Nerede |
| --- | --- | --- |
| 0–2 | Projeyi çalıştır, ayarları kurcala | `city_builder.gd` başındaki `@export`'lar |
| 2–4 | Kendi arabanı ekle: `data/vehicle_*.tres` kopyala, renk/boyut/güç değiştir | `data/` |
| 4–6 | Ses: motor (`AudioStreamPlayer3D`), çarpışma, müzik | `car.gd` + `EngineAudio` node |
| 6–9 | Yeni görev tipi: kurye teslimi + teslim noktası, polis takibi | `autoload/jobs.gd` |
| 9–11 | Minimap (`SubViewport` + `Camera3D`) ve yol tarifi oku | `scenes/ui/hud.tscn` |
| 11–13 | Yaya NPC'leri: `CharacterBody3D` + `NavigationAgent3D` | yeni sahne |
| 13–15 | Menü/ayarlar, export (Web + Windows), itch.io'ya yükle | `godot-export` skill |

## Bilinen sınırlar (dürüst)

- Araç fiziği `VehicleBody3D` tabanlı: arcade, simülasyon değil. Raylı, hızlı
  ve affedici; ama gerçek süspansiyon/ABS yok.
- Trafik AI'ı yol ızgarasını takip eder, pathfinding yapmaz.
- Yaya, silah ve polis yok — bunlar sıradaki adımlar.
- Bu ortamda Godot çalıştırılamadı (binary indirmesi engelli), bu yüzden kod
  **headless test ile sizin tarafınızda** doğrulanmalı: yukarıdaki iki komut.
  Proje yapısı resmi `check_godot_project.py` ile 0 hata/0 uyarı verdi.
