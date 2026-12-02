# KARA EV

> Büyük bir evde üç kilitli kapı, üç anahtar ve seni arayan bir "ev sahibi".
> Tarayıcıda çalışan, kurulum gerektirmeyen birinci şahıs korku oyunu.

**Hemen oyna:** `KARA-EV.html` dosyasına çift tıkla. Bitti. Sunucu yok, internet yok, kurulum yok.

---

## Şu an ne var? (1. Aşama)

| Özellik | Durum |
|---|---|
| 10 odalı, 26×20 m büyük ev | ✅ |
| Birinci şahıs hareket, koşma, eğilme, el feneri | ✅ |
| Granny AI: devriye, görme, duyma, arama, kovalama, yakalama | ✅ |
| A* yol bulma + canavarın kapı açması | ✅ |
| 3 kilitli ana kapı + 3 renkli anahtar + kilitli kiler | ✅ |
| Saklanma yerleri (yatak altı, gardırop, sandık, küvet, kitaplık) | ✅ |
| Nefes tutma mekaniği | ✅ |
| Can sistemi, yeniden doğma, zorluk seviyeleri | ✅ |
| Mobil: sanal joystick + dokunmatik bakış + butonlar | ✅ |
| Tamamen prosedürel görsel ve ses (0 harici dosya) | ✅ |
| Tek HTML dosyası (765 KB, three.js dahil) | ✅ |
| Multiplayer | ⬜ 2. Aşama |
| Gerçekçi karakter modeli (GLB) | ⬜ 3. Aşama |

## Nasıl oynanır

### Bilgisayar
| Tuş | İşlev |
|---|---|
| `W A S D` | Yürü |
| Fare | Bak (tıklayınca imleç kilitlenir) |
| `Shift` | Koş (gürültü yapar!) |
| `Ctrl` / `C` | Eğil (sessiz) |
| `E` | Kapı aç / eşya al / saklan / çık |
| `F` | El feneri |
| `Esc` | Duraklat |
| `M` | Ses aç/kapa |

### Telefon
- Sol alt: **sanal joystick** — yürü
- Ekranın sağ yarısı: **sürükle** — bak
- **E**: etkileşim · **⚡**: koş · **▼**: eğil · **🔦**: fener

### Hayatta kalma
1. **Kırmızı anahtar** mutfakta (tezgahta).
2. **Mavi anahtar** çalışma odasında (masada).
3. **Sarı anahtar** kilitli kilerde → önce **paslı anahtarı** depoda bul.
4. Üç anahtarı ana kapıya götür, kilitleri tek tek aç, **kaç**.

> Duyarsa gelir. Görürse koşar. Saklanmak işe yarar — ama **nefesini tutmayı unutma**.

## Zorluklar

| | Can | Hız | Görüş | Ses |
|---|---|---|---|---|
| **KOLAY** | 3 | 1.55 | 11 m | zayıf |
| **NORMAL** | 2 | 1.80 | 14 m | normal |
| **KORKU** | 1 | 2.00 | 17 m | keskin |

## Dosya yapısı

```
kara-ev/
├── index.html            ← AÇILACAK SAYFA: oyunu tam ekran gösteren kabuk
├── KARA-EV.html          ← TEK DOSYA OYUN (kurulum/internet gerekmez)
├── dev.html              ← aynı oyun, gömülü test sürümü (derlenmiş)
├── dev.template.html     ← dev.html'in iskeleti
├── src/
│   ├── main.js           sahne + döngü + bağlantılar
│   ├── core/
│   │   ├── input.js      PC + mobil giriş
│   │   ├── audio.js      Web Audio ile üretilen tüm sesler
│   │   └── mathx.js      matematik / çarpışma yardımcıları
│   ├── world/
│   │   ├── blueprint.js  EVİN PLANI (duvarlar, odalar, mobilya, eşyalar)
│   │   ├── house.js      planı 3D'ye döken inşaatçı
│   │   ├── collision.js  2B çarpışma + görüş hattı
│   │   └── textures.js   prosedürel dokular (canvas)
│   ├── entities/
│   │   ├── player.js     oyuncu hareketi, envanter, nefes
│   │   └── granny.js     canavar modeli + durum makinesi
│   ├── systems/
│   │   ├── pathfind.js   A* ızgara yol bulma
│   │   └── game.js       OYUN KURALLARI (kilitler, saklanma, yakalanma)
│   └── ui/
│       ├── hud.js        arayüz mantığı
│       └── style.css     arayüz görünümü
├── tools/preview.cjs     yazılım render önizlemesi (GPU'suz görüntü)
└── tests/                otomatik testler (64 kontrol)
```

## Geliştirme

```bash
npm install
npm run single     # KARA-EV.html üret (TEK dosya sürümü)
npm run devhtml    # dev.html derle (gömülü, test için)
npm run verify     # tüm testler + iki sürümü de derle
npm run shots      # tools/out/ altına önizleme görüntüleri
npm run dev        # (isteğe bağlı) vite ile modül geliştirme
```

> **Neden tek dosya?** Tarayıcının `import`/import-map/modül yüklemesi
> yapmasına hiç gerek yok. Oyun tek bir klasik script olarak gömülü.
> Böylece dosyayı çift tıklamak, sunucudan açmak veya iframe içinde
> göstermek fark etmez: her yerde çalışır.

### Testler
| Komut | Ne yapar | Sonuç |
|---|---|---|
| `npm test` | Dünya + etkileşim + HUD (jsdom) | 26/26 |
| `npm run test:ai` | Canavar görme/duyma/kovalama/kapı | 13/13 |
| `npm run test:touch` | Mobil joystick + bakış | 7/7 |
| `npm run test:bot` | Bot baştan sona kaçış | 11/11 |
| `npm run test:single` | Tek dosya sürümü | 7/7 |
| `node tests/iframe.cjs` | Canlı önizleme (iframe + kilit reddi) | 7/7 |
| `node tests/standalone.cjs` | dev.html + KARA-EV.html beraber | 16/16 |

## Sıradaki aşamalar

### 2. Aşama — Multiplayer (2–4 kişi)
Node.js sunucu (WebSocket) + oda kodu. Bkz. `docs/YOL-HARITASI.md`.

### 3. Aşama — Görsel derinlik
- GLB karakter modeli (Blender) — mobil/PC LOD
- Ses efektleri kayıtları, ambiyans döngüleri
- Post-process: vinyet, film greni, kromatik sapma

### 4. Aşama — Paketleme
- Windows `.exe` (Electron veya NW.js)
- Android `.apk` (Capacitor)

## Teknik notlar

- **Motor:** Yok. three.js bir "render kütüphanesi"; fiziği, yapay zekâsı, ağ
  katmanı ve oyun kuralları bize ait. Unity/Unreal kullanılmıyor.
- **three.js sürümü:** 0.170.0 (tek dosyaya gömülü).
- **Ses:** Tamamen Web Audio ile sentezleniyor; hiç ses dosyası yok.
- **Dokular:** Canvas ile üretiliyor; hiç resim dosyası yok.
- **Işıklandırma:** Gece atmosferi, nokta ışıkları, el feneri spot ışığı.
- **Performans:** Mobilde gölgeler kapalı, piksel oranı 1.4 ile sınırlı.

## Lisans

Bu oyun kodu proje deposunun lisansı altındadır. three.js MIT lisanslıdır.
