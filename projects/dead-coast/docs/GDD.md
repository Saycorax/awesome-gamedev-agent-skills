# DEAD COAST — Oyun Tasarım Dokümanı (GDD) v0.1

Durum: Taslak · Tarih: 2026-11-30 · Motor: Unreal Engine 5.8.4 · Bütçe: **₺0 / $0**

## 1. Vizyon (tek cümle)

Ege kıyısındaki kurgusal tatil kasabası **Poyraz Körfezi**'nde, tatil bitti, deniz çekildi, geriye sadece aç olanlar kaldı: **sokak arasında hayatta kal, ele geçirdiğin silahla kasabayı geri al.**

His hedefi: Dead Island 2'nin **"her vuruş vücutta hissedilir"** gore'u + Dying Light'ın **"şehir açık, her dam üstünde her fırsat var"** parkur döngüsü. PC, birinci şahıs, tek oyunculu (co-op 2. faz).

## 2. Referanslardan ne alınır / ne alınmaz

| | Dead Island 2 | Dying Light 2 | Biz (Dead Coast) |
|---|---|---|---|
| Perspektif | FPP, body-horror gore ("FLESH") | FPP, parkur | FPP + basit mantle/vault |
| Dünya | ~5 mahalle, sıkıştırılmış LA, el yapımı | ~2 km², el yapımı | **10 km² WP+PCG, 3 el yapımı "mahalle çekirdeği"** |
| Beden hasarı | Uzuv koparma (özel FK) | Yok | **"FLESH-lite"**: yara bölgesi çarpanları + decal + Niagara kan + ragdoll; gerçek uzuv koparma **yok** (kapsam sınırı, §9) |
| Elementler | Ateş/Elektrik/Kostik | — | **Var**: 3 element × silah modları (§7) |
| Co-op | 3 oyuncu | 4 oyuncu | 2. fazda 3 oyuncu listen-server (§11) |
| Ekonomi | Para + workbench | Para | Para **yok**; silah "bul/yükselt" döngüsü (DI2 sadeliği) |

**Alınmayanlar (bilinçli):** Dead Island IP'si, FLESH'in kopyası, AAA uzuv sistemi, el yapımı 10 km² (fiziksel olarak tek ekibe sığmaz), first-day co-op.

## 3. Tür, ton, kitle

- Tür: Açık dünya hayatta kalma + FPP melee/shooter. R18 kan dozu — mağaza etiketi **Mature/18+**.
- Ton: Güneş her yeri kavuruyor, şaka yok, kayıt yok. DI2'deki kara mizah az, hayatta kalma ağırlığı çok.
- Hedef donanım: 60 FPS @ 1600p / RTX 3060 sınıfı, RT kapalı; Lumen + Nanite açık. (PCG ve World Partition bütçesi için TECH-PLAN §6.)
- Oynanış süresi: ana döngü ~20–30 saat hedef (tam haritayla), dikey dilimde 45–60 dk.

## 4. Kamera ve kontrol

- FPP kamera, göz hizası ~160 cm; hip-fire zoom ADS; mevcut FOV varsayılanı **90° yatay** PC (fps-shooter skill: FOV tablosu).
- Kontroller: WASD, Shift=sprint (stamina), Space=zıpla / duvara zıpla (faz 2), E=etkileşim/tırman, R=reload, LMB/RMB=attack/ADS, 1-0=silah tekerleği yerine **hızlı slotlar (4)** + Q=son silah, F=el feneri.
- Parkur seti (kapsam kontrollü): **mantle/vault (alçak engel)**, **tırmanma (kuşak/kanalizyon borusu)**, **damdan dama atlama**. Dying Light seviyesinde serbest parkur (grappling vb.) **kapsam dışı**.

## 5. Oyun döngüsü (core loop)

```
Keşif (sektör seç) → Tehdit (zombi yoğunluğu) → Savaş (melee + ateşli) 
   → Loot (silah parçası / mod / yiyecek) → Güvenli Nokta (generator tamir, ışıkla savun)
   → Kasaba haritada yeni sektör açılır
```

- **Safe house döngüsü:** her sektörde 1 jeneratör voltajı açılınca "safe zone" (DI2: safe house + DL: safe zones). Jeneratörü çalıştırmak için yakıt bidonu + 30 sn tamir — voltaj açıkken zombiler yaklaşamaz.
- **Envanter:** silah başına 1 aktif + 4 yedek; sarf malzemesi 8 slot (yiyecek/sargı/yakıt). Ağırlık yok; DI2 sadeliği.
- **İlerleme:** XP → seviye → **3 perk ağacı**: Şiddet (melee), İsabet (ateşli), Pariasız (parkur/stamina). Seviye başına 1 puan, 20 seviye tavan.
- **Ölme:** checkpoint'ten doğ (son safe house), ekipman kaybı yok, can sonsuz deneme. Hardcore modu **kapsam dışı**.

## 6. Zombi türleri (4) — detay `data/zombies.json`

| # | Ad | HP | Hız | Davranış | Kimliği bir cümlede |
|---|---|---|---|---|---|
| 1 | **Yürüyen** (Walker) | 70 | 1.1 m/s | Kuşatır, tek tek | Kalabalık baskısı |
| 2 | **Koşucu** (Runner) | 55 | 3.6 m/s | Sürü hâlinde, atlar | Mesafeyi kapatır, panik |
| 3 | **Parçalayıcı** (Brute) | 480 | 1.6 m/s | Önden iter, yumruklar | "Kapıyı kır" tehdidi |
| 4 | **Şişkin** (Bloater) | 120 | 1.3 m/s | Yaklaşıp infilak eder | Alan inkârı + gore patlaması |

AI: **Behavior Tree + EQS** (unreal-behavior-trees skill'i): hedef seçimi (en yakın/en yaralı/ses), grup taktikleri, Bloater için EQS "patlatmak için yakın hedef" sorgusu. Koşucu paniği: oyuncunun silah sesi EQS'te tehdit olarak işaretlenir → koşucular flanking yapar.

## 7. Silahlar (10) — detay `data/weapons.json`, TTK tablosu `tools/ttk_table.py`

**6 yakın dövüş** (DI2'nun ruhu): Alüminyum Sopa, Kurşun Boru, Paslı Balta, Kırık Katana, Balyoz, Orak
**4 ateşli**: .357 Revolver, Pompalı, Hafif Makineli (SMG), Arbalet

- Her silah: hasar, vuruş/atış hızı, şarjör, reload, falloff (ateşliler), yayılım (hip/ADS), geri tepme, kafa × limb çarpanı.
- **Element yuvaları** (DI2 "curveball" fikrinin sadeleştirilmiş hâli): her silaha 1 element modu takılır:
  - 🔥 **Ateş** → 4 sn yanma (saniyede 6 hasar + görsel), yağ/benzin birikintisinde AoE
  - ⚡ **Elektrik** → 0.8 sn sersemletme (ilkyardım zinciri keser), su birikintisinde zincir zıplama
  - ☠️ **Kostik** → 6 sn zehir (saniyede 4 + zırh/sersem direnci %25↓)
- Element kaynakları: voltaj kutusu, jeneratör, yakıt bidonu, tarım ilacı (kostik) — haritada mantıklı konumlarda.
- **TTK bandı hedefi** (fps-shooter skill): Walker 2 gövde isabet / 1 kafayla ölür (sopa/balta sınıfı); Brute ateşliyle ~6–8 mermi; SMG spam'i Brute'u ~1.5 sn'de eritmez (kapsama sınırı: kafa ×2.2). Tablo testle doğrulanır: `python3 tools/ttk_table.py`.

## 8. Hasar ve gore modeli — "FLESH-lite"

| Bölge | Çarpan | Not |
|---|---|---|
| Kafa | ×2.0–3.0 (silah verisine göre) | Critical + kafatası çatlağı decal + daha şiddetli Niagara patlaması |
| Gövde | ×1.0 | Temel |
| Uzuv | ×0.75 | Vurma hissi: flinch katsayısı yüksek, sersemleme eşiği düşük |

- **Yara sistemi:** her vuruş, isabet noktasına (kemik değil **et**) decal + kan Niagara burst'ü; kan zemine birikir (decal fade, perf sınırı 200 aktif).
- **Ölüm:** ragdoll + kuvvet; kafadan ölümlerde "ağır düşme" (hit-stop + kamera sarsıntısı 80–120 ms).
- **Uzuv koparma YOK.** Neden: Mixamo tek-parça mesh'ler uzuv içermez; gerçek koparma özel FK ve modelleme gerektirir ($0 ile satın alınamaz, üretilemez). Yerine: kopmuş-uzuv **gib** mesh'leri yalnız Parçalayıcı ölümlerinde spawn edilir (hazır 4 gib için ücretsiz arama). Bu tavan, yayın metninde dürüstçe belirtilir.
- **Kan:** decal + Niagara; performans için "kan havuzu" spawn limiti ve LOD.

## 9. Gore'un kapsam sınırı (söz)

Yapılacak: decal yaralar, Niagara kan/saçılım, ragdoll, hit-stop, kamera sarsıntısı, element yanıkları (emissive material), Bloater patlaması (mesh gizle + gib + decal).
**Yapılmayacak:** gerçek uzuv FK, FLESH klonu, fontta/örtüde kemik kırılması simülasyonu.

## 10. Dünya ve alan — detay `docs/WORLD.md`

- 10 km² = kabaca **3.9 km × 2.6 km** kıyı şeridi. Bölgeler: **Liman (dikey dilim, 1.5×1.5 km)**, Eski Çarşı, Resort Şeridi (otel sırası), Esentepe (villa sırtı), Marina, Taş Ocağı (iç bölge). 6 bölge × ~1.7 km².
- 3 bölge el yapımı (Liman, Eski Çarşı, Marina), 3 bölge **PCG + World Partition** ile doldurulur.
- Gündüz/gece: 07:00–19:00 gündüz agresiflik 1.0; 19:00–07:00 "koyu saatler" (zombiler %40 hızlı, görüş düşük, generator'a ihtiyaç) — DL hissinin ana taşıyıcısı.

## 11. Co-op (2. faz)

- 3 oyuncu listen-server, drop-in/drop-out; host sektör otoritesidir.
- Replikasyon baştan doğru: `UDeadCoastHealthComponent` → `DOREPLIFETIME`; silah atışı Server RPC → Multicast Niagara. Faz 1'de tek oyunculu ama **hiçbir sınıf replikasyona kapalı yazılmaz** (ileride retro-fit pahalıdır).
- Faz 4: sandbox coop test → itch.io ücretsiz yayın.

## 12. Arayüz

HUD: sol-alt can + stamina; sağ-alt silah ikonu + mermi (büyük, DI2 okunaklılığı); üst-orta bölge ismi geçiş banner'ı; minimap yok (DL açık dünya keşif). Menüler: yüklemeden-oyuna ≤ 20 sn hedefi; duraklat = "safehouse kapısı" arayüz metaforu yok, sade pause.

## 13. Ses

- Kaynak sırası: freesound.org (filtre: CC0) → mixkit.co → pixabay.com/sound-effects → kendiyazımı foley (Blender + mic) silah vuruşları için.
- Zombi vocal: piper TTS ile üretilmiş guruldama **kullanılmaz** (uncanny); Mixamo demo sesleri / cc0 vocal pack arama.
- Müzik: şimdilik gerilim dronu (kendi üretimimiz, Audacity, CC0) — yayınlamazsak kullanmayız.

## 14. Yayın ve vitrin

- itch.io, **ücretsiz** oyun, 18+ etiketi, "fan tribute / unofficial" notu, hiçbir DI/DL logosu.
- Store sayfası metinleri özgün; ekran görüntüleri kendi derlememizden.

## 15. IP / hukuki

- "Dead Island", "Dying Light", "FLESH" ticari kullanımında **kullanılmaz**; yalnız GDD/dokümanda referans.
- Asset lisansları `docs/ASSETS.md` tablosunda tek tek; CC-BY olanlara krediler `CREDITS.md`'ye.
- Korsan "ücretsiz asset" dağıtımı yok (lisans ihlali + malware riski).

## 16. Başarı ölçütleri (dikey dilimin bitme kriteri)

1. Liman greybox'ında 10 dk oynanır, crash yok.
2. Sopa ile Yürüyen 2 vuruşta ölür; kafadan 1 vuruş yeter (veri `ttk_table.py` ile doğrulanır).
3. Bloater patlaması ekranı kaplar ve 500 ms hit-stop verir.
4. Generator tamir → safe zone → 3 Koşucu saldırısı geri itilir.
5. `python3 tools/validate_data.py` yeşil; `git status` temiz; hiçbir dış lisans ihaleliği yok.
