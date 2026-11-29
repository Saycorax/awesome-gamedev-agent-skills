# Motor seçimi — 10–15 saatte "küçük ama ciddi" bir oyun

Kısa cevap: **Godot 4.7** (GDScript). Aşağıda neden, alternatifler ve senin durumuna göre karar tablosu.

---

## Neden 15 saat işini motor değil, kapsam belirler

10–15 saatte biten bir şey "GTA" değil; ama **ciddi** olabilir. 15 saatte ulaşılabilir
gerçekçi hedefler:

| Kapsam | Süre | Örnek |
| --- | --- | --- |
| Tek mekanik, cilalı | 6–10 s | Drift/yarış oyunu, tek harita, süre tabelası |
| Tek mekanik + ilerleme | 10–15 s | Araç sürüş + 8 görev + garaj/para + kayıt |
| Küçük açık dünya dilimi | 12–18 s | 1 mahalle, 20 NPC, 5 görev, gündüz/gece |

Üç kural: **tek harita**, **kendi ürettiğin veya hazır ücretsiz asset** (Kenney, Poly Haven),
**menü/kayıt/ayarlar için 2 saat ayır** (çoğu kişi bunu unutup 3 saatte tıkanıyor).

---

## Karar tablosu

| Motor | 10–15 saatte ne yapılır | Öğrenme eğrisi | Artıları | Eksileri |
| --- | --- | --- | --- | --- |
| **Godot 4.7** ⭐ | 2B ve 3B küçük oyun, prototip, jam oyunu | Düşük | Ücretsiz, 250 MB, anında çalışır, GDScript = Python'a benzer, sahne sistemi hızlı, tek tık web/masaüstü export, dökümanı çok iyi | Hazır "AAA" asset yok; 3B'de görsel kalite senin elinde |
| **Unity 6.3 LTS** | 3B mobil/masaüstü, asset store'dan hızlı | Orta | Devasa asset store, iş ilanları, C# | 10+ GB kurulum, lisans/hesap, ilk gün kurulumla geçer, 15 saatte "motor öğrenme" riski |
| **Unreal 5.8** | Sinematik görünen 3B | Yüksek | Nanite/Lumen ile hazır güzellik, Blueprint | 100+ GB, derleme süreleri, C++/Blueprint karmaşası — 15 saat için yanlış araç |
| **three.js / Phaser** | Tarayıcıda küçük oyun | Düşük–orta | Kurulum yok, paylaşmak link | Motor değil, kütüphane: editör, sahne, fizik, ses, UI hepsini sen kurarsın (bunu bir kez yaşadık) |
| **Roblox** | Simülatör/economy oyunu | Düşük | Hazır oyuncu kitlesi, hazır karakter/fizik | Platforma bağımlı, "ciddi oyun" algısı zayıf, gelir modeli farklı |
| **Bevy / LÖVE / pygame** | Kod odaklı 2B | Orta | Minimal, öğretici | 15 saatte UI/menü/kayıt işleri elle yazılır |

---

## Neden Godot 4.7 (somut nedenler)

1. **İndirme 250 MB**, kurulum yok (zip'i açıyorsun), 5 saniyede açılıyor. 15 saatin
   ilk 2 saati motora değil oyuna gider.
2. **GDScript** Python'a benziyor: `func _physics_process(delta):` — C# bilmiyorsan da
   ilk gün üretken olursun. İstersen C# de var (`godot-csharp`).
3. **Sahne = dosya**: `car.tscn`, `mission.tscn` ayrı ayrı; bir aracı sahne olarak bir kez
   kurup 50 kez kullanıyorsun. Bu, 15 saatte en çok zaman kazandıran şey.
4. **Tek tuşla export**: Windows/Linux/Web/Android. "Web'e at, link paylaş" 2 dakika.
5. **Ücretsiz**: lisans, gelir payı, hesap yok. Bu proje için de temiz.
6. **Hazır asset**: Kenney (ücretsiz CC0) araç/şehir kitleri, Poly Haven HDRI, %100 uyumlu.

**3B mi 2B mi?** 15 saatte 3B araç sürüşü **yapılabilir** ama 2B top-down (GTA 1/2 tarzı)
aynı sürede **iki kat daha cilalı** çıkar. Görsel hedef "etkileyici" ise 3B + hazır modeller;
"mekanik sağlam" ise 2B öneririm.

---

## Somut 15 saatlik plan (Godot 4.7, 3B araç sürüş dilimi)

| Saat | İş | Çıktı |
| --- | --- | --- |
| 0–1 | Godot kur, proje aç, Forward+ renderer | Boş sahne |
| 1–3 | `VehicleBody3D` araç: 4 tekerlek, motor, direksiyon, kamera takibi | Sürülebilir araba |
| 3–5 | Şehir bloğu: GridMap veya hazır kit ile 1 mahalle, yol + bina collider | Gezilebilir harita |
| 5–7 | Trafik/pedestrian basit AI (`NavigationAgent3D`) | Hareketli dünya |
| 7–9 | Görev sistemi: hedef noktası, timer, para, 5 görev | Oyun döngüsü |
| 9–11 | HUD: hız, para, hedef oku, minimap (Viewport + kamera) | Okunabilir arayüz |
| 11–13 | Ses (motor, çarpışma, müzik), ışık/atmosfer, parçacıklar | Hissiyat |
| 13–15 | Menü, kayıt (`ConfigFile`/`ResourceSaver`), export, test | Paylaşılabilir build |

Referans olarak hazır **Godot 4 şablonları** var: `godot-3d-essentials`,
`godot-physics`, `godot-animation`, `godot-export`.

---

## Ne yapmamı istersin?

Ben bu ortamda Godot'yu **indiremiyorum** (ağ yalnızca birkaç host'a açık ve Godot binary'si
`objects.githubusercontent.com`'dan geliyor; engelli). Yani Godot projesini burada
çalıştırıp ekran görüntüsü veremem. Yapabileceklerim:

1. **Godot 4.7 proje iskeleti yazayım** (sen `git clone` / zip indir, editörde aç): araç,
   şehir bloğu, görev, HUD, kayıt — hepsi `@onready` düzgün, headless test script'leriyle.
2. **Adım adım rehber** yazayım: her saat ne yapılacak, hangi node, hangi kod.
3. **Kendi tarayıcı sürümüne devam edelim** (çalışan bir şey var, anında görüyorsun).

Hangisi? "1" dersen, hangi türle başlayalım: **3B araç sürüş dilimi** mi,
**2B top-down suç oyunu** mu?
