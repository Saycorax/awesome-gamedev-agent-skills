# DEAD COAST — $0 Asset Manifest (ücretsiz ve lisanslı)

Tarih: 2026-11-30 · Bütçe kuralı: **₺0** · Yalnız yasal ücretsiz kaynaklar

## 0. Kurallar (önce bunlar)

1. **Yasaklı:** korsan "ücretsiz asset" siteleri (gfx-hub gibi warez aynalar), torrent pack'ler, "ücretsiz ama lisansı belirsiz" her şey. Lisans ihlali hem hukuki risk hem malware riski.
2. **Kaynak izin listesi:** Fab (fab.com, filtre: *Free*) · Epic resmî örnek projeler · Quixel/Megascans (Fab üzerinden — §6 notu) · Mixamo · Poly Haven · ambientCG · Kenney · OpenGameArt (CC0/CC-BY filtreli) · Sketchfab (yalnız CC0 / CC-BY filtreli) · freesound.org (CC0 filtreli) · Mixkit · Pixabay ses efektleri · Google Fonts (OFL).
3. **Her indirilen asset bu tabloya "alındığı tarih" ile işlenir.** Lisans CC-BY ise `CREDITS.md` oluşturulur ve kredilerine yazılır.
4. **Doğrulama kolonu:** `onaylı` = lisansı metin olarak repo'ya kopyalandı; `fabrikasyon` = var ama ücretsiz olduğunu/sayfasını sen kontrol et; `kendi üretimim` = bizim yaptık, CC0 sayılır.
5. Fab "ücretsiz" listeleri **haftalık değişir**; bugün ücretsiz olan yarın olmayabilir — projede kullanacaksan o gün indir ve lisansı kaydet.

## 1. Hayatın ta kendisi: karakterler ve zombi animasyonları

| Asset | Kaynak | Lisans | Durum |
|---|---|---|---|
| Y–X Bot humanoid (player body FPP) | [Mixamo](https://www.mixamo.com/) (Adobe hesabı ücretsiz) | Mixamo royalty-free; oyunda serbest, ham içerik yeniden dağıtılmaz | onaylı |
| Zombie Walk / Attack / Idle / Mutant setleri | Mixamo (arama: "zombie") | Aynı | onaylı |
| 10 km koşu/yaralanma/ölüm klipsleri (oyuncu) | Mixamo | Aynı | onaylı |
| UE5 Manny/Quinn referans iskelet | UE 5.8 yerleşik + IK Retargeter | Epic EULA (UE projesinde serbest) | onaylı |
| Hero zombi varyantları (yüz detayı) | [MetaHuman](https://www.unrealengine.com/metahuman) Creator | Ücretsiz (UE lisanslı) | onaylı |

**Yöntem:** Mixamo'dan FBX (Y-Bot) → UE'ye import → IK Retargeter ile Manny iskeletine bağla → zombi varyantı için materyal (soluk deri + yara decal'lı). Para harcanmaz, 1 öğleden sonra.

## 2. Çevre (deniz, kara, bitki, taş, yol)

| Asset | Kaynak | Lisans | Durum |
|---|---|---|---|
| Ege gün batımı HDRI (gökyüzü + yansıma) | [Poly Haven](https://polyhaven.com/) | CC0 | onaylı |
| Beton / asfalt / tuğla / sıvanmış duvar PBR (2K) | [ambientCG](https://ambientcg.com/) | CC0 | onaylı |
| Palmiye, çalı, agav, kaya taramaları | Fab → Quixel **Megascans** (§6 notu) | Fab EULA — indirdiğinde sayfadaki lisansı kaydet | fabrikasyon |
| Güneşli Mediterranean sokak dokuları | Poly Haven / ambientCG | CC0 | onaylı |
| Sahil kumu / çakıl | ambientCG | CC0 | onaylı |
| Okyanus plane materyali | UE Engine materyalleri + Poly Haven normal haritası | Epic EULA / CC0 | onaylı |
| Şehir/bina modüler kitleri (Liman depoları) | Fab arama: `modular building`, `warehouse` → **filtre: Free**; en sık çıkanlar Fab'ın düzenli ücretsiz haftalıklarıdır | Fab lisansı — kontrol et | fabrikasyon |
| Epic resmî örnek: **Content Examples** (görsel referans + bazı meshler) | Fab | Ücretsiz (UE lisanslı) | onaylı |

## 3. Silahlar (10)

Sıfır risk yolu: **greybox'ları Blender'da kendimiz modelleyeceğiz** (bevel + ambientCG PBR). Bu, lisans derdi olmayan ve 1–2 haftalık iş. Acele edilirse:

| Asset | Kaynak | Lisans | Durum |
|---|---|---|---|
| Pistol / SMG / Shotgun / Revolver modelleri | [OpenGameArt.org](https://opengameart.org/) (filtre: CC0, 3D models) | Çoğunlukla CC0 — her assetin sayfasını kontrol et | fabrikasyon |
| Basit poligon silahlar (graybox placeholder) | [Kenney](https://kenney.nl/) kit'leri | CC0 | onaylı |
| Melee (sopa/balta/balyoz/katana/orak) | Kenney Blaster/melee kitleri + Blender modif | CC0 + kendi üretimim | onaylı |

Unutma: gri kutu silah + iyi muzzle flash + doğru fire timing = pahalı modelden daha iyi hissiyat (fps-shooter skill: &brk;önce ateş hissi, sonra varlık).

## 4. Gore ve FX (kanıt: para harcanmaz)

| Asset | Kaynak | Lisans | Durum |
|---|---|---|---|
| Kan Niagara sistemleri (sızıntı, sprey, havuz) | **Kendimiz yazarız** (Niagara — bkz. skills/unreal-niagara) | kendi üretimim (CC0) | onaylı |
| Kan decal'ları (alfa splat) | GIMP/Krita ile 6 splat çizeriz | kendi üretimim | onaylı |
| "Kopmuş parça" gib mesh'leri (yalnız Parçalayıcı) | Blender'da 4 düşük-poly chunk | kendi üretimim | onaylı |
| Yara / yanık decal'ları | ambientCG & Poly Haven doku kırpmaları + kendi çizimim | CC0 / kendi üretimim | onaylı |
| Yangın/patlama Niagara | UE Engine içerik örnekleri + kendi sistemimiz | Epic EULA | onaylı |

Not: Fab'da dönem dönem ücretsiz kan VFX paketleri çıkar (örn. "NIAGARA Blood VFX Pack" eski Marketplace kataloğunda ücretsizdi). Fab'da `blood` araması yapıp **Free filtresiyle** yakala — ama listede parlayan hiçbir şeyi projemize bağımlı kılmayız; yoksa Niagara'yı kendimiz yazarız (1 gün).

## 5. Ses

| Asset | Kaynak | Lisans | Durum |
|---|---|---|---|
| Silah atış/impact (silah başına ~4 varyant) | [freesound.org](https://freesound.org/) (filtre: CC0) · [Mixkit](https://mixkit.co/free-sound-effects/) | CC0 / Mixkit Free License | onaylı |
| Zombi guruldama (vocal) | freesound CC0 "zombie growl" · kendi kaydımız (Audacity) | CC0 / kendi üretimim | fabrikasyon |
| Ortam: sahil dalgası, martı, rüzgâr, havalandırma | freesound CC0 / Pixabay [Sound Effects](https://pixabay.com/sound-effects/) | CC0 / Pixabay License | onaylı |
| UI tıkırtıları | Kendi üretimim (Audacity) | kendi üretimim | onaylı |
| Gerilim dronu (müziği yoksa) | Kendi üretimim — yayınlarsak CC0 işaretleriz | kendi üretimim | onaylı |

Müzik satın almayacağız, hazır müzik kullanmayacağız (lisans netliği için).

## 6. Megascans / Fab notu (önemli)

- Quixel içeriği artık **Fab üzerinden** dağıtılıyor; bir kısmı ücretsiz, bir kısmı "Standard License" ile (dijital içerik geliri yıllık belirli eşiğin altındaysa ücretsiz). 2026 itibarıyla kurallar dalgalandı — **her paketi indirirken sayfadaki lisans metnini `docs/licenses/<asset>.txt` olarak kaydet.**
- Emin olamadığın hiçbir şeyi oyuna koyma; şüphede ambientCG/Poly Haven'a dön (kesin CC0).
- Epic'in kendi örnek projeleri (Content Examples vb.) UE projesinde serbesttir.

## 7. Fontlar ve UI grafiği

| Asset | Kaynak | Lisans | Durum |
|---|---|---|---|
| HUD fontu (condensed sans, örn. Oswald) | [Google Fonts](https://fonts.google.com/) | OFL | onaylı |
| Başlık/splash fontu (örn. Bebas Neue) | Google Fonts | OFL | onaylı |
| HUD ikon seti (kan, mermi, jeneratör) | Kendi çizimim (Krita) / Kenney UI pack | kendi üretimim / CC0 | onaylı |

## 8. Toplam indirme yükü

City Sample gibi dev örnekleri **hariç** tutarsak toplam < **12 GB**. Sadece gerektikçe indir.

## 9. Alım günlüğü (her indirdiğinde burası dolar)

| Tarih | Asset | Kaynak URL | Lisans | Onaylayan |
|---|---|---|---|---|
| 2026-11-30 | (örnek satır — sil) | — | — | — |

---

### Lisans özeti (kopyala-yapıştır CREDITS.md için)

- Poly Haven, ambientCG, Kenney — CC0
- Mixamo — Adobe royalty-free (ham içerik yeniden dağıtılmaz)
- Megascans/Fab — sayfa başına değişir; kaydedilen `docs/licenses/*.txt` esastır
- UE Engine içerikleri — Epic EULA
- Mixkit — Free License (ticari serbest)
- Google Fonts — OFL
