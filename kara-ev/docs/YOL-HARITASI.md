# KARA EV — Yol Haritası ve Kararlar

## 1. Aşama: SOLO OYNANABİLİR SÜRÜM ✅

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
