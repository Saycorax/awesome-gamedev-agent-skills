# Sıfırdan Başlangıç Rehberi — hiç Godot bilmeyen biri için

Bu rehber **0. adımdan oyunu oynamaya** kadar her tıklamayı anlatır. Toplam süre:
**~25 dakika** (internet hızına göre 15–40 dk). Hiçbir yerde kod yazman gerekmiyor;
kodlar hazır, sen sadece açıyorsun.

---

## 0. Önce şunu bil: dosyalar nerede?

Proje şu klasörde duruyor (bu sohbette oluşturuldu):

```
neon-vice-godot/          ← bu klasörün TAMAMINI bilgisayarına indir
├── project.godot         ← Godot'un "aç" dediği dosya (en önemlisi)
├── autoload/
├── data/
├── scenes/
├── scripts/
├── tests/
├── assets/
└── README.md
```

**İndirme yolu — birini seç:**

### 1) Tek dosya: proje ZIP'i (35 KB) ⭐ en kolay
Aşağıdaki bağlantıyı **kopyala, tarayıcının adres çubuğuna yapıştır, Enter**.
Dosya inmediyse sayfada sağ tık → **Bağlantıyı farklı kaydet**.

https://raw.githubusercontent.com/Saycorax/awesome-gamedev-agent-skills/arena/e30ea79c-awesome-gamedev-agent-skills/neon-vice-godot.zip

### 2) Tüm depo (dal seçili, ZIP)
https://codeload.github.com/Saycorax/awesome-gamedev-agent-skills/zip/refs/heads/arena/e30ea79c-awesome-gamedev-agent-skills

ZIP'in içinde: `awesome-gamedev-agent-skills-arena-.../neon-vice-godot/` → içteki
`neon-vice-godot` klasörünü al.

### 3) Git ile (en sağlam)
```bash
git clone --branch arena/e30ea79c-awesome-gamedev-agent-skills --depth 1 https://github.com/Saycorax/awesome-gamedev-agent-skills.git
```

### 4) GitHub arayüzü
Repoya gir → sol üstteki dal menüsünden **arena/e30ea79c-awesome-gamedev-agent-skills**
seç (**bu adımı atlarsan dosyalar görünmez**) → `neon-vice-godot.zip` → sağ üstteki ↓.

> Not: **Code → Download ZIP** düğmesi `main` dalını indirir; bu proje orada yok.
> Bu yüzden 1., 2. veya 3. yolu kullan.

---

## 1. Godot'yu indir (5–10 dk)

1. `https://godotengine.org/download/windows/` (Mac: `/macos/`, Linux: `/linux/`)
   adresine git.
2. **Godot Engine — .NET sürümü DEĞİL**, normal sürümü indir (yeşil kutu).
   Sürüm **4.7.x** olmalı. (Bu proje 4.7.2 ile yazıldı; 4.6 da çoğunlukla çalışır
   ama 4.7 öner.)
3. İnen dosya bir `.zip` (Windows'ta ~100 MB). **Kurulum yok**: zip'i aç,
   içindeki `Godot_v4.7.2-stable_win64.exe` dosyasını `C:\oyunlar\Godot\` gibi bir
   yere koy. Çift tıkla → açılır.
   - Windows "Bilinmeyen yayıncı" uyarısı verirse: **Ek bilgi → Yine de çalıştır**.
     (Godot açık kaynak ve imzalı değil, normal.)
   - Mac'te: `.dmg` içindeki Godot'yu Applications'a sürükle. "Açılamıyor" derse:
     sağ tık → **Aç** → **Aç**.
   - Linux'ta: `.zip` içindeki binary'yi çıkar, `chmod +x Godot_v4.7.2-stable_linux.x86_64`,
     sonra çalıştır.

---

## 2. Projeyi aç (2 dk)

1. Godot açılınca **Project Manager** gelir.
2. Sağ üstte **Import** (İçe Aktar) düğmesine bas.
3. **Browse** → `project.godot` dosyasını seç (adım 0'daki klasörde).
4. **Import & Edit** → proje açılır.

İlk açılışta Godot 1–2 dakika "Importing assets…" yapar, normal. Alt köşede
işlem bitince hazır olur.

### Göreceğin ekran (korkma)
- Sol üst: **Scene** paneli — sahne ağacı (`Main → City → District ...`).
- Ortada: **3D görünüm** (boş görünebilir; oyun çalışınca dolacak).
- Sağ: **Inspector** — seçtiğin şeyin ayarları.
- Alt: **FileSystem** — klasörler (`scenes`, `scripts`, `data`…).
- Üst orta: ▶ **Play** düğmesi (F5).

---

## 3. İlk çalıştırma (1 dk)

**F5**'e bas (veya sağ üstteki ▶).

Beklenen: koyu bir arka plan üzerinde ortada **NEON VICE** yazısı, altında
**START THE NIGHT** düğmesi.

- **START THE NIGHT** → oyun başlar.
- Kontroller: `W A S D` sür · `SPACE` el freni · `E` parlayan işaretçide görev ·
  `R` arabayı yola geri koy · `ESC` duraklat.
- Oyun penceresini kapatmak: **F8** (veya pencereyi kapat).

> Araba artık yolun üstünde doğuyor (ray süspansiyon kendini ayarlıyor),
> "havadan düşme" yok. Yine de bir tuhaflık olursa `R` arabayı toparlar.

---

## 3.5. Ekranda ne görmen gerekiyor? (kontrol noktası)

Oyun açılınca **aynen bunları** görmelisin. Görüyorsan devam et; görmüyorsan
alttaki tabloya bak.

| Nerede | Ne görünür | Değilse |
| --- | --- | --- |
| Sol üst | `$500` yazısı | HUD gelmedi → `ESC`'ye bas, menü kapanmıyorsa F5 ile yeniden başlat |
| Sağ alt | Koyu panel içinde büyük `0 km/h` + `D` | HUD yok → aynı sorun |
| Sol üst altında | `SENTINEL` (araba adı) | Yoksa `data/vehicle_sentinel.tres` okunmamış |
| Üst orta | "Drive to the glowing marker and press E" hedefi | Görev sistemi yüklenmedi |
| Ortada | Altın renkli **ışık sütunu** (görev işaretçisi) | Uzaktaysa görünmez → `W` ile ilerle |
| Dünya | Mor/turuncu gün batımı, neon binalar, sarı taksiler | Sahne boşsa → Rendering = Forward+ |
| Alt | `Output` paneli, kırmızı satır **yok** | Kırmızı varsa satırı kopyala, bana yapıştır |

### Kontrol sırası (2 dakika)
1. `W` basılı tut → araba **ilerlemeli**, hız paneli artmalı (2 s'de ~50 km/h).
2. `A`/`D` → dönmeli. Dönmüyorsa oyun penceresine bir kez tıkla (klavye odağı).
3. `S` basılı tut → önce **fren** (hız 0'a iner), sonra durunca **geri gitmeli**.
   Vites göstergesi `D` ↔ `R` diye değişmeli.
4. `SPACE` + `A`/`D` → araba yan kaymalı (drift). Düz gidiyorsa sorun yok:
   el freni kaymayı sadece hız varken hissettirir.
5. Işık sütununa yaklaş → üstte uyarı çıkmalı → `E` → ekranda **JOB 1/5 — WARM UP**.
6. İşaretçinin içine gir (7 m) → **JOB COMPLETE** ve para `$500 → $800`.
7. `ESC` → **PAUSED** menüsü → **CONTINUE** ile geri dön.

Bu 5 adımın hepsi olduysa oyun doğru kurulmuş. Olmadıysa hangi adımda takıldığını
yaz; dosya:satır bilgisiyle birlikte düzeltirim.

## 4. Bir şey ters giderse (en sık 6 sorun)

| Belirti | Sebep ve çözüm |
| --- | --- |
| **"Cannot open file res://..."** veya pembe/boş sahne | Dosyalar eksik indi. ZIP'i tekrar çıkar; `scenes`, `scripts`, `data` klasörleri `project.godot` ile **aynı** klasörde olmalı. |
| **"Parse Error: ... .gd"** satırı | Godot sürümün eski (4.7'den küçük) ya da dosya yarım kopyalanmış. 4.7 indir. |
| **F5'e bastım, pencere açılmıyor** | Proje ayarlarında ana sahne yok. **Project → Project Settings → Application → Run → Main Scene** → `res://scenes/main.tscn` seç, kaydet. |
| **Ekran tamamen siyah, HUD yok** | Menü açık olabilir: `ESC`'ye bas. Hâlâ siyahsa **Project → Project Settings → Rendering → Renderer** = `Forward+` olsun. |
| **Araba hiç hareket etmiyor** | Oyun penceresine bir kez tıkla (klavye odağı pencerede olmalı), sonra `W`. Hâlâ duruyorsa `R`'ye bas (araba bir binaya/kaldırıma sıkışmış olabilir). |
| **Araba takla attı / ters döndü** | 2 saniye bekle: otomatik toparlanır. Olmazsa `R`. |
| **Pencere 1920×1080'den küçük** | Project Settings → Display → Window → Size → Viewport Width/Height = 1920 / 1080. |
| **Hata penceresi: "Invalid call ... in base 'null instance'"** | Bunu bana yapıştır; ilk satırdaki dosya:satır numarası bana yeter. |

**Hata mesajını nasıl kopyalarım?** Oyun penceresinin altında **Output** paneli var;
oradan satırı seç → `Ctrl+C`. Ya da **Debugger** panelindeki kırmızı satırı sağ tık →
**Copy**. Bu sohbete yapıştır.

---

## 5. Oyunu değiştirmeye başla (kolaydan zora)

Hiç kod bilmeden yapabileceğin ilk değişiklikler — hepsi **Inspector** panelinde:

### A) Şehri büyüt / küçült (1 dk)
1. Solda **Scene** panelinden `City → District` seç.
2. Sağ **Inspector**'da şu alanlar var:
   - **Grid Size** = 4 → 6 yaparsan mahalle büyür (blok sayısı).
   - **Block Size** = 56 → bloklar büyür.
   - **Building Height Range** = 10–46 → gökdelenler yükselir.
3. **F5** → yeni şehir. (Değişiklik sadece çalışma anında; kaydetmek için `Ctrl+S`.)

### B) Arabanın rengini ve gücünü değiştir (2 dk)
Dosya: `data/vehicle_sentinel.tres` (Project panelinde `data` klasörü → çift tık).
Inspector'da gruplar var: **Engine** (engine_force, brake_force, top_speed_ms),
**Tyres** (friction_mu = viraj tutunması, handbrake_grip = drift kolaylığı),
**Look** (body_color = renk, body_size = boyut). Bir değeri değiştir → `Ctrl+S` → F5.
Daha güçlü bir araba için `engine_force = 14000`, daha kaygan bir araba için
`friction_mu = 0.85` dene. Adımlar:

1. **FileSystem** panelinde `data/vehicle_sentinel.tres` dosyasına çift tıkla.
2. Sağdaki Inspector'da **Look → Body Color**'dan rengi seç; **Engine → Engine
   Force** 10000 → 14000 yaparsan araba belirgin şekilde hızlanır.
3. Aynı dosyayı sağ tık → **Duplicate** ile kopyala, adını `vehicle_muscle.tres`
   yap; sonra `scenes/vehicles/car.tscn`'i aç, `Car` düğümünü seç, Inspector'da
   **Data** alanına yeni dosyayı sürükle.

### C) Görev sayısını / ödülleri değiştir (2 dk)
1. **FileSystem** → `scripts/systems/job_ids.gd` çift tıkla (kod açılır).
2. En altta `REWARDS = { ... }` ve `LIMITS = { ... }` tabloları var.
   `WARM_UP: 300` → `1500` yaz. `Ctrl+S`, **F5**.
3. Kodu bozarsan `Ctrl+Z` ile geri al.

### D) Yeni görev noktası ekle (3 dk)
- `City → District` altında `JobPoint` düğümleri var. Birini seç → `Ctrl+D`
  (kopyala) → Inspector'da **Position** değerini değiştir. Görev sistemi bu
  noktaları otomatik bulur.

> **Her değişiklikten sonra:** `Ctrl+S` (kaydet) → **F5** (dene).
> Beğenmediysen `Ctrl+Z`.

---

## 6. Gerçek bir kod dosyasını açmak (korkma)

`scripts/vehicles/car.gd` dosyasına **FileSystem**'den çift tıkla. Şunu göreceksin:

```gdscript
@export_range(600.0, 4000.0, 10.0) var mass: float = 1050.0
```

Bunun anlamı: "bu değer Inspector'da görünsün, 600 ile 4000 arasında olsun,
başlangıç değeri 1050". Yani **kodu okumadan** çoğu şeyi Inspector'dan
değiştirebilirsin — `@export` ile başlayan satırların hepsi bunun için.

İşine yarayacak 3 kısayol:
- `Ctrl+S` kaydet · `Ctrl+Z` geri al · **F5** çalıştır
- Bir kelimeye tıklayıp **F1** → o fonksiyonun dokümantasyonu açılır (Godot'nun
  en güzel özelliği; offline çalışır)
- Hata yaparsan dosyayı bozmanın kalıcı bir zararı yok: `Ctrl+Z` ya da
  `git`/ZIP'ten geri kopyalarsın.

---

## 7. Kontrol listesi (hepsi bitti mi?)

- [ ] Godot 4.7 indirdim, çift tıklayınca açılıyor
- [ ] **Import** ile `project.godot` ekledim
- [ ] **F5** → NEON VICE menüsü geldi
- [ ] START THE NIGHT → araba `W` ile gidiyor
- [ ] `E` ile ilk görev başladı, para arttı
- [ ] (İsteğe bağlı) `District` → Grid Size'ı değiştirdim, şehir değişti

Bu 5 madde tamamsa **Godot kullanmayı biliyorsun** demektir; gerisi sadece
deneme.

---

## 8. Sırada ne var?

Kolay → zor sırası (her biri 1–3 saat):
1. **Ses ekle**: `car.tscn` içindeki `EngineAudio` düğümüne bir motor sesi dosyası
   (`.wav`/`.ogg`) sürükle, `autoplay` işaretle. Ücretsiz sesler: `freesound.org`.
2. **Minimap**: `scenes/ui/hud.tscn`'e `SubViewport` + ikinci `Camera3D` ekle.
3. **Yaya NPC**: yeni sahne, `CharacterBody3D` + basit yürüme; bakınız
   `godot-2d-movement` / `godot-animation` bilgi dosyaları (repoda).
4. **Web'e export**: **Editor → Manage Export Templates → Download**,
   sonra **Project → Export → Web**.

Hangisinde takılırsan bana o adımı yaz; o kısmın kodunu/adımlarını ben yazarım.

---

## Ek: Testleri çalıştırmak (isteğe bağlı)

Projede `tests/test_runner.gd` var: oyunu açmadan 25+ kontrolü çalıştırır
(sahne kurulumu, araba hızlanması, görev ödemesi, kayıt/yükleme…).

**En kolay yol (Windows):** proje klasöründe boş bir yere `Shift + sağ tık` →
**"PowerShell penceresini burada aç"**, sonra:

```powershell
& "C:\oyunlar\Godot\Godot_v4.7.2-stable_win64.exe" --headless --path . --import
& "C:\oyunlar\Godot\Godot_v4.7.2-stable_win64.exe" --headless --path . --script res://tests/test_runner.gd
```

**Mac / Linux:** Godot binary'sinin adını kendi yolunla değiştir:

```bash
/Applications/Godot.app/Contents/MacOS/Godot --headless --path . --import
/Applications/Godot.app/Contents/MacOS/Godot --headless --path . --script res://tests/test_runner.gd
```

İkinci komut **0** dönerse hepsi geçti. Hata çıkarsa çıktıyı buraya yapıştır,
düzeltirim. (`exit code` görünmezse: komutun hemen ardından `echo $LASTEXITCODE`
(PowerShell) veya `echo $?` (Mac/Linux).)
