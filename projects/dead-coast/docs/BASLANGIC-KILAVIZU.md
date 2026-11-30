# DEAD COAST — Sıfırdan Başlangıç Kılavuzu (hiç kod bilmeyenler için)

Son güncelleme: 2026-11-30 · Dil: sade Türkçe · Bütçe: ₺0

> Bu kılavuzu okurken unutma: **Kod yazmayacaksın, dokunmayacaksın bile.**
> Ben kodu yazarım; sen kurar, tıklar, dener ve bana hata çıktısını kopyala-yapıştır edersin.
> Bir şey anlamadığında sormaktan çekinme — "bu ekran ne?" dahil her soru makbuldür.

---

## 0. Önce dürüst bir konuşma (önemli!)

- Bu oyun, **bitmiş** bir Dead Island 2 değil; "ücretsiz deneme → ciddi üretim" yolculuğumuz.
- Kod bilmeden **tek başına** bunu bitiremezsin; ben senin "kod yazan ortağınım". Sen UE penceresinde çalışan ellerin, ben kafan.
- İlk gün oyun göremeyeceksin. İlk hafta: kurulumlar + boş şehirde yürümek. Bu normal. Oyun, parça parça pişer.
- Takılırsan **ekran görüntüsü veya hata mesajının tamamını** bana yapıştır. Hata mesajını okuman gerekmez; kopyalaman yeter.

## 1. Bilgisayarın bu işi kaldırır mı?

Gereksinimler (minimum → önerilen):

- Windows 10/11 64-bit
- GPU: GTX 1660 / RX 580 (minimum) → RTX 3060 / RX 6700 XT (önerilen)
- RAM: 16 GB (minimum) → **32–64 GB** (10 km² harita için; dikey dilime 16–32 yeter)
- Disk: **150 GB boş alan** (UE 5.8 + proje + asset'ler)
- İnternet: kurulum dosyaları ~30–40 GB indirilecek

Mac veya Linux'ta da UE çalışır ama bu kılavuz Windows içindir; en sorunsuz yol odur.

## 2. Adım 1 — Epic Games hesabı ve Launcher

1. [epicgames.com](https://www.epicgames.com/site/tr) → sağ üstten **Kayıt Ol** (ücretsiz).
2. **Epic Games Launcher**'ı indir ve kur (oyun launcher'ıdır, oyun değil).
3. Launcher'ı aç, hesabınla giriş yap.

## 3. Adım 2 — Unreal Engine 5.8 kurulumu

1. Launcher'da soldan **Unreal Engine** sekmesi → üstten **Library**.
2. Yanındaki **+** düğmesine bas → sürüm listesinden **5.8** (veya 5.8.4).
3. Kurulum konumu: `C:\Program Files\Epic Games\UE_5.8` bırakabilirsin, disk bol.
4. İndirme uzun sürer (8–12 GB). Bu arada Adım 3'ü yap.

## 4. Adım 3 — Visual Studio 2022 Community kurulumu (bir kez, yorucu ama tıklama işi)

Bu, kodu senin yerine derleyecek olan program. **Topluluk (Community) sürümü ücretsizdir.**

1. [visualstudio.microsoft.com](https://visualstudio.microsoft.com/tr/vs/community/) → **Ücretsiz indir**.
2. Kurulum sihirbazı açılınca **"Game development with C++"** (Oyun geliştirme - C++) kutucuğunu işaretle. Yanında otomatik sabit seçili gelir, dokunma.
3. Sağ tarafta "İsteğe Bağlı" listesinde **hiçbir şeye elle tıklama**; varsayılanlar yeterli.
4. **Kur** de, bilgisayarı yeniden başlatman istenirse başlat.

Kurulum bitince Visual Studio'yu açmana **gerek yok** — UE kendi açar.

## 5. Adım 4 — Projeyi kendi bilgisayarına al

Proje şimdilik bu repo'da duruyor: `projects/dead-coast/`.

1. Git yüklü değilse [gitforwindows.org](https://gitforwindows.org/) → indir, kur (varsayılan ayarlarla).
2. Komut istemcisini (CMD) aç ve çalıştır:
   ```
   git clone https://github.com/Saycorax/awesome-gamedev-agent-skills
   ```
   (veya repo sahibiysen kendi fork'unu.)
3. `awesome-gamedev-agent-skills\projects\dead-coast\` klasörü senin oyunun evi.

## 6. Adım 5 — İlk açılış (en kritik adım)

1. `projects\dead-coast\DeadCoast.uproject` dosyasına **çift tık**.
2. İlk seferinde UE "Module 'DeadCoast' is out of date. Rebuild?" derse → **Yes**. (Kodu senin için derliyor; uzun sürer, sabret.)
3. Visual Studio penceresi açılıp kapanabilir — elle hiçbir şeye basma, kapanmasını bekle.
4. Hata penceresi çıkarsa: **metnini komple kopyala** (kırmızı kısım dahil) → bana yapıştır.
5. Her şey yolundaysa Unreal Editor açılır: karşında boş bir gri dünya. **Bu senin şehrin.**

Açılmıyorsa ve "engine version not found" diyorsa → Adım 3 eksik demektir.

## 7. Editor'da kendini kaybetme — 5 penced

| Pencere | Ne işe yarar |
|---|---|
| **Viewport** (büyük gri kutu) | Dünyanın kendisi; fare ile etrafta dolaşırsın |
| **Content Browser** (alt) | Tüm asset'lerin (model, ses, materyal) durduğu dosya gezgini |
| **World Outliner** (sağ üst) | Dünyadaki her şeyin listesi |
| **Details** (sağ alt) | Seçili şeyin ayarları |
| **Toolbar** (üst) | Play ▶ düğmesi burada |

Fare: **W + sağ tık** basılı tutup hareket = ileri/geri; **Q/E** = yukarı/aşağı; **fare tekerleği** = hız.

## 8. Adım 6 — Benim yazdıklarımı "görmek" (dokunmadan)

Content Browser'da klasör: `C++ Classes / DeadCoast`. İçinde şunlar var (okumaya gerek yok):

- `DeadCoastCharacter` → oyuncu (gözlerimiz)
- `HealthComponent` → can motoru
- `WeaponActor` / `WeaponDataAsset` → silah motoru
- `ZombieCharacter` / `ZombieAIController` → zombiler
- `DeadCoastGameModeBase` → "oyunun kuralları"nı tutan kutu

Dokunma; sadece orada olduklarını bil.

## 9. Adım 7 — Oyuncuyu dünyaya koy (tıklama adımları)

1. Content Browser'da boş alana **sağ tık → Blueprint Class → All Classes** → üst kutuya `DeadCoastCharacter` yaz → seç → **Select** → adını `BP_DCCharacter` yap.
2. `BP_DCCharacter`'a **çift tık** → açılan Blueprint editöründe yalnız **Details** panelinde iki kutuya bak: `IMC Default` (şimdilik boş kalabilir; Adım 8'de dolduracağız) ve `Max Walk Speed` (dokunma).
3. Üst-soldaki **Compile** düğmesine bas; yeşil tik ✅ çıkarsa tamam.
4. Aynı üst çubukta **Save**, pencereyi kapat.
5. Dünyada: **Place Actors** (üst araç çubuğu) → **All Classes** → `BP_DCCharacter` → viewport'a sürükle.
6. Üst menüden **Window → World Settings** → `GameMode Override` → `DeadCoastGameModeBase` seç. Bu ayar dünya dosyasında kalıcı olarak saklanır; pencereyi kapatabilirsin.

Hâlâ anlamadıysan bana ekran görüntüsü at; her pencerenin yerini beraber işaretleriz.

## 10. Adım 8 — Kontroller (Enhanced Input asset'leri)

Bu adım ilk "zor" adım. Coşma; her asset 10 saniye sürüyor.

1. Content Browser'da `Content` altında yeni klasör: `Input`.
2. `Input` içinde boş alana sağ tık → **Input → Input Action** → adını `IA_Move` yap. Aynısını yap: `IA_Look, IA_Jump, IA_Sprint, IA_Fire, IA_ADS, IA_Reload` (toplam 7 dosya).
3. `IA_Move`'a çift tık → **Value Type**'ı `Axis2D (Vector2D)` yap → kaydet. (`IA_Look` da Axis2D. `IA_Jump/Sprint/Fire/ADS/Reload` için Value Type = `Digital (bool)` bırak.)
4. Tekrar boş alana sağ tık → **Input → Input Mapping Context** → adını `IMC_Default` yap.
5. `IMC_Default`'a çift tık → **+** (Mappings) ile sırayla ekle:
   - IA_Move ← `W` `A` `S` `D` (4 ayrı satır, her birine "Swizzle Input Axis Values" gibi modifier'lar gerekmez önce — basit tutalım; Y yönü yanlışsa bana söyle, birlikte düzeltiriz)
   - IA_Look ← **Mouse XY** (Mouse2D değil, "Mouse XY 2D-Axis" der)
   - IA_Jump ← **Space Bar**
   - IA_Sprint ← **Left Shift**
   - IA_Fire ← **Left Mouse Button**
   - IA_ADS ← **Right Mouse Button**
   - IA_Reload ← **R**
6. Kaydet, kapat.
7. `BP_DCCharacter`'ı tekrar aç → Class Defaults (Details paneli) → `IMC Default` = `IMC_Default`; `IA Move` = `IA_Move` … 7 kutuyu da eşle → **Compile** → **Save**.

## 11. Adım 9 — İlk Play!

1. Üst araç çubuğunda **▶ Play**.
2. Ekran griyse: **her şey yolunda.** WASD ile yürü, fare ile bak, Space zıpla, Shift koş. Kamera yok gibi görünüyorsa — panik yok, Adım 7'de kamerayı kapsüle bağlamıştım; siyah ekran alırsın normalde. Bana haber ver.
3. **Esc** → oyundan çık, editöre dön.

## 12. Adım 10 — İlk model (Mixamo'dan ücretsiz karakter)

1. [mixamo.com](https://www.mixamo.com/) → Adobe hesabıyla giriş (ücretsiz).
2. Sağ kenar menüden bir karakter seç (örn. "Zombie" ara) → **Download** → Format: **FBX**, Skin: **With Skin**, Frames: 30.
3. Dosyayı indir; UE'de Content Browser'a **sürükle-bırak**.
4. "FBX Import Options" penceresi çıkar: varsayılan bırak, **Import All**.
5. Karakterin sana bakar hâlde görünmesi yeter; animasyon/girdi sonraki adımların işi.

## 13. Bir hata aldığında ne yapacaksın?

1. Hata penceresindeki **tüm metni kopyala** (kısa ucunu değil, baştan sona).
2. Hangi adımda olduğunu söyle ("Adım 5'te, çift tıklayınca…").
3. Ekran görüntüsü atabilirsen süper.

Sık hatalar ve anlamları:

| Hata | Anlamı | Çözüm |
|---|---|---|
| "Module 'DeadCoast' is out of date" | Kod yeni, derlenmemiş | **Yes** de; bekle |
| "Couldn't find Visual Studio 2022" | Adım 3 eksik | VS 2022 Community + "Game development with C++" kur |
| "Engine version 5.8 not found" | Adım 2 eksik | UE 5.8'i Launcher'dan kur |
| Siyah ekran ama Play çalışıyor | Kamera henüz bağlanmadı/yanlış | Bana yaz; BP_DCCharacter'da kamera ataması |
| "Compile failed" | Kod hatası | Mesajı komple yapıştır; ben düzeltir, sen tekrar ▶ Play |

## 14. Bu projede kim ne yapar?

| Ben (AI) | Sen |
|---|---|
| Tüm C++ kodu, düzeltmeler | Kurulumlar (Adım 1–3) |
| Veri dosyaları (silah/zombi sayıları) | Dosyaları doğru yere koymak |
| Belgeleme, plan, hata ayıklama | Play ▶'a basmak, ekranı izlemek |
| "Şimdi ne yapalım" önerileri | Karar vermek: "evet/hayır, şöyle olsun" |

## 15. Sırada ne var?

1. Bu kılavuzu takip edip oyunu **bir kez ekranda görmek** (yürümek bile yeterli!).
2. Sonra bana "açıldı" ya da hatayı yaz.
3. Birlikte: Bölge A "Liman" greybox'ını kurgulayıp 10 silahın ilk 4'ünü ve 2 zombi türünü (Yürüyen, Koşucu) canlandıracağız — Faz 1 bu.

İpucu: İlk açılışta Windows Defender/antivirüs ilk derlemeyi çok yavaşlatabilir — ilk sefer 15–30 dk sürebilir. Sabırlı ol, ikinci sefer hızlanır.
