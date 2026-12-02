# KARA EV

> Üç katlı kara evde **beş** kaçış yolu. Zincir, çivi, şifre, yakıt, rotor…
> Ve elinde **tahta beyzbol sopası** olan bir ev sahibi.

**Hemen oyna:** `KARA-EV.html` dosyasına çift tıkla. Bitti.
Sunucu yok, internet yok, kurulum yok, hiçbir dosya indirmen gerekmiyor.

---

## 🆕 2. AŞAMA — "Mega Sürüm"

### Ev
- **36 × 28 m**, **3 kat** (zemin + 1. kat + çatı katı), ~31 oda.
- Kat başına 7–11 oda: mutfak, oturma odası, kütüphane, yemek odası, kiler,
  depo, çamaşır odası, garaj, giriş salonu; üstte yatak odaları, banyolar,
  çocuk odası, çalışma odası, giyinme odası; en üstte tavan arası, atölye,
  mihrap odası ve çatı kapısı.
- **İki şeritli merdiven**: batı şeridi 0↔1, doğu şeridi 1↔2.
  Yön okları zemin üzerinde parlar — `E` ile kullan.

### 🚪 5 Kaçış Yolu — hiçbiri "anahtarı al ve çık" değil

| # | Rota | Adımlar |
|---|------|---------|
| 1 | **Ana Kapı** | Demir makasıyla **zinciri kes** → levye ile **çivili tahtaları sök** → **6 haneli şifre** gir |
| 2 | **Garaj / Araba** | Demir makasıyla **teker kelepçesini kes** → **araba anahtarı** → **garaj kodu** |
| 3 | **İskele / Bot** | **Yakıt bidonu** ile depoyu doldur → **bot anahtarı** → makasla **halatı çöz** |
| 4 | **Çatı / Helikopter** | **Çatı kapısı anahtarı** → **rotor pimi** → **helikopter anahtarı** |
| 5 | **Rögar / Kanal** | İngiliz anahtarıyla **kapağı sök** → **vana çarkını tak** → **sigortayı tak, pompayı çalıştır** |

**Şifreler notlarda.** Ana kapı şifresi (739146) üç nota bölünmüş:
biri zeminde, biri 1. katta, biri çatı katında. Garaj kodu (2846) garajdaki notta.
Kodları öğrendiğinde HUD'un sağ üstündeki **KODLAR** defterine düşer — unutmazsın.

### 🔫 Pompalı Tüfek
- Oturma odasında **kilitli cam dolap** var.
- **Silah dolabı anahtarı** evde bir yerde saklı (depo raflarında).
- Dolabı aç → tüfeği al → **6 fişek dolu** gelir, yedek fişekler sahnede.
- **Sol tık**: ateş · **R**: şarjör doldur · **1**: tüfeği çıkar/indir
- 3 isabet Granny'yi **gerçek fizikle yere serer** (ragdoll) — 12–26 sn kalkamaz
  (zorluğa göre). Ölmez, sadece sersemler. Fişeğini boşa harcama.

### 🪵 Tahta Beyzbol Sopası
Granny artık **kan lekeli tahta bir beyzbol sopası** taşıyor ve kovalarken
havaya kaldırıyor. Kolları oyuncuya sallanır.

### 👵 Yeni Granny
- Kambur gövde, **çürük solgun ten**, **çökmüş göz çukurları** ve içinde
  **parlayan gözler** (her biri kendi ışığını yayar), öfkeli kaş çıkıntısı,
  çürük ağız ve dişler, kanlı önlük, uzun dağınık saç (yüzü kapatmayacak
  şekilde arkadan ve yanlardan).
- Kovalarken üstüne soğuk bir aura ışığı düşer.

### ☠ Sinematik Jumpscare
Yakalandığında normal bir "öldün" ekranı yok:
1. Ekran **sinema barlarıyla** kararır, kamera Granny'ye kilitlenir.
2. Granny kollarını kaldırır, sopa sallanır, kamera **hızla yüzüne dalar**.
3. Yüz ekranı doldurur — kafa çılgınca sallanır, kamera sarsılır, FOV daralır.
4. Kırmızı flaş + "YAKALANDIN".

---

## 1. Aşama'dan beri olanlar (hâlâ çalışıyor)

- Birinci şahıs hareket, koşma, eğilme, el feneri + pil
- Granny AI: devriye → şüphe → arama → kovalama → saldırı; görme konisi,
  duyma, A* yol bulma, kapı açma, **katlar arası merdiven kullanımı**
- Saklanma yerleri (gardırop, oyuncak sandığı, küvet, sandık) + nefes tutma
- Can sistemi, yeniden doğma, 3 zorluk seviyesi
- Mobil: sanal joystick + dokunarak bakma + ateş/şarjör/tüfek düğmeleri
- **Sıfır harici dosya**: tüm sesler Web Audio ile, tüm dokular canvas ile üretilir
- Tek HTML dosyası: **812 KB** (three.js dahil)

---

## Nasıl oynanır

### Bilgisayar
| Tuş | İşlev |
|---|---|
| `W A S D` | Yürü |
| Fare | Bak (tıklayınca imleç kilitlenir) |
| `Shift` | Koş (gürültü yapar!) |
| `Ctrl` / `C` | Eğil (sessiz) |
| `E` | Kapı / eşya / saklan / **merdiven** / kaçış adımı |
| `F` | El feneri |
| **Sol tık** | Ateş (pompalı çıkarılmışken) |
| `R` | Şarjör doldur |
| `1` | Tüfeği çıkar / indir |
| `Esc` | Duraklat · `M` ses |

### Telefon
- Sol alt **joystick**: yürü · Sağ yarıda **sürükle**: bak
- **E** etkileşim · **🔥** ateş · **R** şarjör · **🔫** tüfek
- **⚡** koş · **▼** eğil · **🔦** fener

### İlk 5 dakika (spoiler)
1. Giriş salonundasın. El fenerini al, `F` ile aç.
2. **Notları topla** — şifre parçaları evin üç katına dağılmış.
3. Depodan **levye** ve **demir makası** al, garajdan **demir makası**.
4. Merdiven oklarını gör: `E` ile 1. kata, sonra çatı katına çık.
5. Hangi rotayı seçersen seç: malzeme + anahtar + (şifre) gerekiyor.

> Duyarsa gelir. Görürse koşar. Saklanmak işe yarar — ama **nefesini tut**.
> Vurursan yalnızca yere serilir. **Ölmez.** Süreyi iyi kullan.

---

## Zorluklar

| | Can | Yürüme | Kovalamaca | Görüş | Yere serilme süresi |
|---|---|---|---|---|---|
| **KOLAY** | 2 | 1.75 | 2.95 | 13 m | **26 sn** |
| **NORMAL** | 1 | 1.95 | 3.30 | 16 m | **18 sn** |
| **KORKU** | 1 | 2.15 | 3.60 | 19 m | **12 sn** |

---

## Teknik

| | |
|---|---|
| Motor | three.js 0.170 (gömülü) — Unity/Unreal yok |
| Paket | Tek IIFE script, `<script id="karaev-game">` içinde satır içi |
| Çarpışma | Kat destekli AABB dünyası (`src/world/collision.js`) |
| Yol bulma | Kat başına 0.5 m ızgara A* + merdiven düğümleri |
| Ragdoll | 11 parçalı Verlet iskelet (`src/systems/ragdoll.js`) |
| Ses | 100% Web Audio sentezi |
| Dokular | 100% canvas 2D prosedürel |

### Dosyalar
```
kara-ev/
├─ KARA-EV.html          ← TEK DOSYA SÜRÜM (bunu aç)
├─ dev.html              ← geliştirme sürümü (aynı içerik, okunabilir)
├─ dev.template.html     ← HTML iskeleti (kaynak)
├─ src/
│  ├─ world/plan.js      ← 3 katlı ev verisi, 5 kaçış, eşyalar, notlar
│  ├─ world/mansion.js   ← 3B inşaatçı
│  ├─ world/collision.js ← kat destekli çarpışma
│  ├─ entities/granny.js ← sopalı, kambur, parlayan gözlü AI
│  ├─ entities/player.js ← 3 kat + merdiven takibi
│  ├─ systems/game.js    ← kaçış zincirleri, PIN, silah, ölüm
│  ├─ systems/pathfind.js← katlar arası A*
│  ├─ systems/ragdoll.js ← Verlet ragdoll
│  ├─ systems/weapon.js  ← pompalı modeli + ateş
│  ├─ systems/jumpscare.js← sinematik ölüm
│  └─ ui/hud.js          ← 5 rota takibi, kod defteri, cephane, PIN
└─ tools/preview.cjs     ← GPU'suz yazılım render (24 görüntü)
```

### Komutlar
```bash
npm run dev       # vite geliştirme sunucusu
npm run verify    # 126 kontrol: DOM, AI, dokunmatik, bot koşusu, tek dosya
npm run single    # KARA-EV.html üret
npm run devhtml   # dev.html üret
npm run shots     # tools/out/ altına 24 önizleme görüntüsü
```

### Son doğrulama
```
38/38  DOM + oyun mantığı
21/21  canavar AI + ragdoll
 7/7   dokunmatik
28/28  bot koşusu (3 rota gerçekten bitirildi)
22/22  dev.html + KARA-EV.html çift tıkla-aç
10/10  tek dosya sürümü
─────
126    kontrol, 0 hata
```

---

## Sonraki aşamalar
- ⬜ **3. Aşama:** 2–4 kişilik ortak oyun (oda kodu) — küçük Node.js sunucusu
- ⬜ Daha yüksek detaylı karakter modeli (PC) / hafif model (mobil)
- ⬜ Harita ekranı, sesli notlar, daha fazla saklanma

---

## Sorun giderme
| Belirti | Çözüm |
|---|---|
| Oyun açılmıyor | `KARA-EV.html`'i doğrudan aç (çift tık) |
| Eski sürüm görünüyor | **Ctrl+Shift+R** (sert yenileme) veya gizli sekmede aç |
| Fare bakmıyor | Oyun alanına tıkla; kilitlemezse **fareyle sürükle** |
| Ses yok | Ekrana bir kez tıkla (tarayıcı kuralı). 🎧 önerilir |
| Telefonda yavaş | Menüden **KOLAY** seç; parlaklığı kıs |
