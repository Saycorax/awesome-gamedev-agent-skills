# NEON VICE — Godot 4.7 sürümü

Küçük ama **bütün** bir üçüncü şahıs araç sürüş dilimi: tek mahalle, trafik,
5 görevlik zincir, HUD, kayıt ve duraklatma menüsü. Harici asset yok — şehir,
binalar, arabalar ve gökyüzü kodla üretiliyor, yani indirdiğin gibi çalışır.

```
Godot 4.7.2 (stable)  →  Project > Open  →  bu klasördeki project.godot
```

Pencere **1920×1080** açılır (ölçeklenebilir; HUD 1080p'ye göre yerleştirildi).

## İlk 5 dakika

1. Projeyi aç, **F5**. Başlangıç menüsü gelir → **START THE NIGHT**.
2. `W A S D` sür, `SPACE` el freni (drift), `E` parlayan işaretçide görev,
   `R` arabayı yola geri koy, `ESC` duraklat.
3. Görev zinciri: ısınma → kurye → takip → şehir turu → son teslimat.
   Ödüller 300 $ → 2500 $, ilerleme `user://neon_vice_save.cfg`'ye kaydedilir.

## Araba nasıl sürüyor? (bu sürümün ana işi)

`VehicleBody3D` kaldırıldı: onun gizli tekerlek modeli yanlış ayarlanınca
"araba hiç gitmiyor" sonucunu veriyor ve elde bakacak bir şey kalmıyordu.
Yerine `CharacterBody3D` üzerine **elle yazılmış** bir model geldi
(`scripts/vehicles/car.gd`, ~400 satır, her kuvvet tek satır):

| Parça | Ne yapıyor |
| --- | --- |
| 4 ray tekerlek | askı uzunluğunu ölçer, yay (34000 N/m) + amortisör (4200 Ns/m) kuvveti üretir |
| Bisiklet modeli | `yaw = v / dingil_mesafesi · tan(direksiyon)` → hızla doğru orantılı dönüş |
| Tutunma sınırı | lastik en fazla `μ·g` yanal ivme verebilir (μ = 1.05 ≈ 1.05 g) |
| Kayma sönümü | gövde yönü ile hız yönü arasındaki fark (slip) saniyede `μ·g` kadar kapanır |
| El freni | arka tutunmayı %25'e düşürür + %25 fazla dönüş → drift |
| Direnç | `F = 0.80·v²`, yuvarlanma 120 N, viraj aşınması |

Bu sayılar tahmin değil: `tools/vehicle_tuning_sim.mjs` aynı denklemleri 60 Hz
çalıştırır (`node tools/vehicle_tuning_sim.mjs`). Ölçülen davranış:

```
0-100 km/h : 5.5 s        100-0 : 35.8 m / 2.7 s
en yüksek  : 143 km/h     viraj : 1.08 g
drift      : 2 s'de 95°   geri  : 23 km/h
rölanti    : 18 → 14 km/h (5 s)
```

Yani araba "kayıyor gibi" değil, gerçekten kayarak dönüyor; gazı bırakınca
yavaşlıyor, frene basınca duruyor, dururken `S`'ye basınca geri gidiyor.

## Ne nerede

| Dosya | İş |
| --- | --- |
| `autoload/game_state.gd` | Para, ilerleme, kayıt/yükleme, tüm sinyaller |
| `autoload/jobs.gd` | Görev durum makinesi, işaretçi, süre, ödül |
| `scripts/vehicles/car.gd` | **Araba**: ray süspansiyon, bisiklet modeli, tutunma |
| `scripts/vehicles/vehicle_data.gd` | Araba ayarları (motor, lastik, süspansiyon, görünüm) |
| `data/vehicle_sentinel.tres` | Oyuncu arabası SENTINEL |
| `data/vehicle_taxi.tres` | Trafik taksisi CABBIE |
| `data/vehicle_sports.tres` | Trafik spor arabası INFERNUS |
| `scripts/vehicles/traffic_car.gd` | Aynı araba + şerit takip eden basit trafik AI'ı |
| `scripts/vehicles/player_controller.gd` | Klavye → araba, takip kamerası (hıza göre FOV) |
| `scripts/world/city_builder.gd` | Mahalleyi kodla kurar (yollar, binalar, yaya geçitleri, silüet) |
| `scripts/world/traffic_manager.gd` | Şeride uygun trafik doğurur, uzaklaşanı siler |
| `scripts/world/atmosphere.gd` | Gün batımı gökyüzü, sis, glow, ıslak asfalt yansıması |
| `scripts/world/main_world.gd` | Parçaları birleştirir, `E`/`R` aksiyonları |
| `scripts/ui/hud.gd` | Sadece sinyal dinler: para, hız, hedef, süre |
| `tests/test_runner.gd` | Headless oyun testleri |
| `tests/test_physics_math.gd` | Ayar dosyalarının fiziksel akıl kontrolü |
| `tools/vehicle_tuning_sim.mjs` | Araba ayar simülatörü (Node) |

Tasarım kuralı: **araba kimin sürdüğünü bilmez.** Oyuncu da AI da aynı üç alanı
(`throttle_input`, `steer_input`, `handbrake`) yazar. Bu yüzden ileride bir
"taksi görevi" ya da "polisten kaçış" eklemek tek bir script yazmak demek.

## Test

```bash
godot --headless --path . --import                            # ilk seferde
godot --headless --path . --script res://tests/test_runner.gd  # oyun testleri
godot --headless --path . --script res://tests/test_physics_math.gd
echo $?                                                        # 0 = hepsi geçti
node tools/vehicle_tuning_sim.mjs                              # araba ölçümleri
```

Oyun testi 9 bölümde 30+ kontrol yapar: sahne kurulumu, dört tekerleğin yola
basması, gaz/fren/geri vites, sağa dönüş yönü, trafik AI'ının gerçekten
gitmesi, görev tamamlama + ödeme, HUD sinyalleri, duraklatma, kayıt/yükleme ve
300 karelik fizik soak testi.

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

- Araç fiziği **arcade**: ray süspansiyon gerçek, lastik modeli tek noktalı ve
  basitleştirilmiş. ABS/ESP, vites kutusu, ağırlık transferi animasyonu yok.
- Gövde devrilmesi (roll) simüle edilmiyor; araba ray süspansiyonla yalnızca
  yükselip alçalıyor. Takla atarsa `_recover_if_flipped()` düzeltiyor.
- Trafik AI'ı yol ızgarasını takip eder, pathfinding yapmaz; kavşakta rastgele döner.
- Yaya, silah ve polis yok — bunlar sıradaki adımlar.
- Bu ortamda Godot çalıştırılamadı (binary indirmesi engelli), bu yüzden kod
  **headless test ile sizin tarafınızda** doğrulanmalı: yukarıdaki komutlar.
  Proje yapısı resmi `check_godot_project.py` ile 0 hata/0 uyarı verdi.
