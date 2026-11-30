# DEAD COAST — 10 km² Dünya Planı: Poyraz Körfezi

Tarih: 2026-11-30 · Motor: UE 5.8 World Partition + PCG · Bütçe: $0

## 0. Dürüst matematik

- 10 km² ≈ **3.9 km × 2.6 km** (dikdörtgen) veya kıyı şeridi gibi 5 km × 2 km.
- El yapımı AAA açık dünya ~1 dev-yıl/km². Tek kişi + AI agent için 10 km²'nin **tamamı el yapımı olamaz**. Strateji: **3 el yapımı "mahalle çekirdeği" + 3 PCG bölgesi**. Kimse haritayı uçtan uca ölçmez, herkes sokaklarını hisseder.
- Dying Light 2 bile yalnız ~2 km². Dead Island 2 ~5 mahalleye sıkıştırılmış. Bizim 10 km²'miz "var ama dolu" değil, **"var ve yaşanmış hissi veren %15'i oynanabilir yoğunlukta"** — ve bu doğru trade-off.

## 1. Bölgeler (6)

| # | Bölge | Boyut | Üretim | İçerik özü | Güvenli nokta |
|---|---|---|---|---|---|
| A | **Liman** (dikey dilim) | 1.5×1.5 km | El yapımı | Balıkçı barınağı, depolar, feribot iskelesi, soğuk hava deposu | Feribot gişesi |
| B | **Eski Çarşı** | 1.2×1.5 km | El yapımı | Çarşı dükkanları, kafeler, çatı damları, sokak lambaları; generator bulmacası | Kafe ARK |
| C | **Resort Şeridi** | 1.6×1.3 km | PCG + elle vurgu | Otel sırası (boş havuzlar!), beach club, restoranlar; Bloater yuvası | Otel resepsiyon |
| D | **Esentepe** | 1.8×1.3 km | PCG + elle vurgu | Villa sırtı, teraslar, süs bitkileri havuzları; Koşucu sürüleri | Villa jeneratör odası |
| E | **Marina** | 1.3×1.2 km | El yapımı | Yatlar, liman ofisi, marinadaki yakıt tankları; yangın yan-etkisi | Marina ofis |
| F | **Taş Ocağı** | 1.5×1.5 km | PCG | İç bölge; ocak, servis yolu, kamyonlar; Brute yuvası | Taş ocağı bekçi kulübesi |

Toplam ≈ **10.5 km²** (marj dahil). Kıyı çizgisi güney, dağlar kuzey; oyuncu asla denizden giremez.

## 2. Dikey dilim → tam harita sırası

```
Faz 1: Bölge A (Liman) oynanabilir — gri kutu → giydirme
Faz 2: A + B (Eski Çarşı) birbirine yürür, geçiş kapısı "Sahil Yolu" (loading-free WP)
Faz 3: C + D (PCG) — harita hissi büyür; HLOD/perf turu
Faz 4: E + F; gece/gündüz tam döngü; co-op; yayın
```

## 3. World Partition kurulumu (UE'de yapılacaklar)

1. `File > New Level > Empty Open World` → World Partition açık.
2. Landscape: 4 karo (`LandscapeStreamingProxy`), her karo 4096² @ 2 m.
3. Grid: 256 m hücre; `LoadingRange=1536 m`, `EditorLoadingRange=3072 m`.
4. DataLayer: `DL_Story` (ana görev), `DL_Base` (hep açık), `DL_Night` (koyu saatler) — Faz 3'te.
5. HLOD: katman `HLODLayer_256m`; her bölge için build.
6. PCG: `PCG_Vegetation`, `PCG_RoadDebris`, `PCG_Coastline` graph'ları; exclusion = elle yerleştirilen her şey (PCG tag'i `Manual`).

## 4. Dikey dilim greybox checklist (Bölge A)

- [ ] 1.5×1.5 km Landscape (düz + 2 m engebe), su düzlemi deniz seviyesi 0
- [ ] Liman geometrisi: 6 depo, 4 rıhtım vinci (basit blok), 1 feribot gövdesi (blok), 8 konteyner
- [ ] Bağlantılar: 2 sokak (araç), 3 ara yol, 0 çıkıştan fazlası yok (arena hissi)
- [ ] Spawn noktaları: 12 Walker + 6 Runner devri (BT devriyesi), 1 Bloater "tetik kutusu"
- [ ] 1 safe house (Feribot Gişesi): jeneratör + yakıt bidonu + kapı
- [ ] Loot: 4 silah (sopa/balta/pompalı/revolver) + 6 sargı + 3 su

## 5. Ölçek ve sürpriz kararlar

- **Haritayı küçültmek yok:** 10 km²'ye bölen WP hücre maliyetidir; her hücre tek başına ucuz, toplamda değil.
- **Araba yok.** Sınır: 10 km²'yi yürüyerek geçmek 25 dk; harita "gezilecek" değil, "açılan sektörlerle hissedilecek" olarak tasarlandı (hızlı ışınlanma YOK — DL hissi).
- **İç mekanlar geçitlere bağlı:** depolar çift taraflı (ön/arka kapı) parkurlara izin verir.
