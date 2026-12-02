# KARA EV — Yol Haritası ve Kararlar

## 1. Aşama: SOLO OYNANABİLİR SÜRÜM ✅ (tamamlandı)

**Hedef:** "Bu gerçekten bir oyun mu?" sorusuna evet diyebileceğimiz, baştan sona
oynanabilen bir sürüm.

**Teslim edilenler:**
- 10 odalı ev, 3 anahtar, 3 kilitli ana kapı, kilitli kiler
- Granny AI: devriye → şüphe → arama → kovalama → yakalama
- Ses ve görme duyuları, saklanma + nefes tutma
- 3 zorluk, can sistemi, yeniden doğma
- Mobil + PC kontrolleri
- Tek `.html` çıktı
- 64 otomatik test

---

## 1.5 Aşama: "MEGA SÜRÜM" ✅

**Kullanıcı isteği:** ev çok büyük olsun (3 kat, geniş), oyun kolay olmasın
("anahtarı al kaç" kabul edilemez), **5 farklı kaçış yolu** olsun ve hiçbiri basit
olmasın; zorluk anahtarın ötesinde — zincir, çivili tahta, PIN, yakıt, pim...
Granny daha korkunç olsun ve **tahta beyzbol sopası** taşısın; yakalanma
**sinematik** olsun; Granny **ragdoll fizikli** olsun; **pompalı tüfek** olsun
(zor elde edilsin) ve vurunca gerçek zamanlı yere serilsin.

**Teslim edilenler:**
| İstek | Nasıl karşılandı |
|---|---|
| 3 kat, geniş ev | 36×28 m, 31 oda, iki şeritli merdiven |
| Oyun kolay olmasın | Her rota 3 adımlı; malzeme + anahtar + şifre zinciri |
| 5 kaçış, hiçbiri basit değil | Kapı (zincir+tahta+PIN), araba (kelepçe+anahtar+PIN), bot (yakıt+anahtar+halat), helikopter (çatı anahtarı+pim+anahtar), rögar (kapak+vana+sigorta) |
| Anahtar hemen bulunmasın | 8 küçük anahtar kilitli odaların arkasında; 3 not 3 kata dağıtıldı |
| Granny daha korkunç | Kambur, çökmüş göz çukuru, **parlayan gözler + göz ışıkları**, öfkeli kaş, çürük ağız/dişler, kanlı önlük |
| Tahta beyzbol sopası | Kan lekeli sopa sağ elde; kovalarken havaya kalkar, saldırıda sallanır |
| Sinematik jumpscare | 2.1 sn: sinema barı → kamera lunge → yüz ekranı doldurur → sarsıntı + FOV daralma → kırmızı flaş |
| Ragdoll fizik | 11 parçalı Verlet iskelet; yer, duvar ve sürtünme; pompalı darbesiyle savrulur |
| Pompalı tüfek | Kilitli cam dolap + kendi anahtarı; gerçekçi model, namlu ışığı, pompa animasyonu, geri tepme, 8 fişek |
| Vurunca yere serilir | 3 isabet → ragdoll düşüş; 12–26 sn sonra homurdanarak kalkar (ölmez) |

**Doğrulama:** 126 otomatik kontrol (38 DOM + 21 AI/ragdoll + 7 dokunmatik +
28 bot koşusu + 22 çift-tıkla-aç + 10 tek dosya). Bot 3 rotayı gerçekten bitirdi.

---

## 2. Aşama: MULTIPLAYER (2–4 kişi)

### Neden server gerekiyor?

Bir HTML dosyası **kendi başına** diğer oyunculara bağlanamaz. Oyuncuların
buluşacağı bir adres ve canavarın/eşyaların tek bir "doğru" halini tutan bir
hakem gerekir.

### Server ne kadar zor?

Sandığın kadar zor değil. **Node.js + WebSocket** ile küçük bir oda sunucusu
yeterli. İşin zor kısmı oyun mantığı değil, **gecikme (lag) yönetimi**.

### Planlanan mimari

```
  Oyuncu 1 (PC)      Oyuncu 2 (Telefon)     Oyuncu 3 (PC)
       │                    │                    │
       └────────── WebSocket ────────────────────┘
                            │
                    ┌───────▼────────┐
                    │  ODA SUNUCUSU  │  (Node.js, 30 Hz tick)
                    │  - yetkili     │
                    │  - canavar AI  │
                    │  - eşya/kilit  │
                    └────────────────┘
```

- **Sunucu otoritesi:** Kapı, anahtar, canavar ve can durumu sunucuda.
  Böylece hile yapılamaz.
- **İstemci tahmini:** Hareket anında yapılır, sunucu 100 ms'de bir doğrular.
- **Oda kodu:** 4 haneli kod ile arkadaşını davet et (`KARA-7F2Q`).
- **Solo mod:** Sunucu oyuncunun tarayıcısında yerel çalışır — internet gerekmez.

### Sunucuyu nerede barındırırız?

| Seçenek | Maliyet | Uygunluk |
|---|---|---|
| **Render / Railway / Fly.io** | Ücretsiz katman var | WebSocket destekliyor, en kolay |
| Oyuncunun kendi PC'si | 0 | Sadece arkadaşlar, port yönlendirme gerekir |
| VPS (Hetzner/Contabo) | ~4 €/ay | 4 kişi için fazlasıyla yeterli |

**Önerim:** Render'ın ücretsiz katmanı ile başla. 4 oyuncu ve 30 Hz tick,
tek bir küçük sunucuda rahat döner.

### Yapılacaklar listesi (2. Aşama)

1. `server/` klasörü, Node.js + `ws`
2. Oda oluşturma / katılma / lobby
3. Oyuncu pozisyonu + bakış senkronizasyonu (10–20 Hz)
4. Kapı/eşya/kilit etkileşimlerinin sunucudan onaylanması
5. Canavar AI'ı sunucuya taşıma
6. Yeniden bağlanma (düşen oyuncu 30 sn içinde geri dönebilir)
7. Sesli sohbet (opsiyonel, WebRTC)

---

## 3. Aşama: GÖRSEL KALİTE

- **Gerçekçi Granny modeli:** Blender'da modelle, GLB olarak dışa aktar.
  PC'de 60k üçgen, mobilde 12k LOD.
- **Evin dokuları:** 2K fotoğraf dokuları, normal map.
- **Post-process:** Film greni, kromatik sapma, motion blur (koşarken).
- **Ses:** Gerçek kayıtlardan ambiyans ve korku efektleri.
- **Işıklar:** Baked lightmap (PC), basitleştirilmiş (mobil).

## 4. Aşama: PAKETLEME

- **Windows:** Electron ya da NW.js ile `.exe` (~80 MB)
- **Android:** Capacitor ile `.apk`
- **iOS:** Capacitor + macOS gerekir

---

## Alınan Kararlar

| Karar | Seçim | Neden |
|---|---|---|
| Motor | Kendi kodumuz + three.js | Unity/Unreal yok; kontrol bizde |
| Platform | Tarayıcı (PC + mobil) | Kurulum yok, link ile paylaşılır |
| Grafik kalitesi | Prosedürel, stilli korku | Sanat ekibi gerektirmez, hızlı |
| Multiplayer | Node.js + WebSocket, sunucu otoritesi | Hile önlenir, senkron sağlanır |
| Ses | Web Audio sentezi | Tek dosya, telif sorunu yok |
| Dokular | Canvas sentezi | Tek dosya, indirme yok |
| Kamera | Birinci şahıs | Korku için en etkili, en basit |
