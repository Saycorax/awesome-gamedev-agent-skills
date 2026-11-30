# DEAD COAST (Ölü Kıyı) — çalışma adı

> Unreal Engine **5.8.4** ile yapılacak, tamamen **ücretsiz asset**'lerle ilerleyen açık dünya zombi hayatta kalma oyunu.
> **Dead Island 2**'nin gore/beden hasarı hissi + **Dying Light**'ın açık dünya parkur/hayatta kalma döngüsü.
> Hedef: **≥ 10 km²** açık dünya · **4 zombi türü** · **10 silah** · önce dikey dilim (liman mahallesi), sonra tam harita.

> ⚠️ Bu proje Deep Silver / Dambuster Studios (Dead Island) veya Techland (Dying Light) ile **hiçbir bağlantısı olmayan**, ilhamını açıkça kabul eden özgün bir oyundur. "Dead Island" adı hiçbir yerde kullanılmaz; isim çalışma adıdır, değiştirmek serbesttir.

> 🧑‍🎓 **Kod bilmiyorsan önce bunu oku:** [`docs/BASLANGIC-KILAVIZU.md`](docs/BASLANGIC-KILAVIZU.md) — hiç kod yazmadan, düğmelere tıklayarak kurulur. Ben kodu yazarım, sen kurar ve oynarsın.

## Bu klasörde ne var

| Yol | İçerik |
|---|---|
| `docs/GDD.md` | Oyun tasarım dokümanı (vizyon, döngü, sistemler, 4 zombi, 10 silah, gore) |
| `docs/TECH-PLAN.md` | UE 5.8 teknik mimarisi: World Partition + PCG, C++/Blueprint bölünmesi, gore tekniği |
| `docs/WORLD.md` | 10 km² dünyanın bölge planı ve dikey dilim → tam harita stratejisi |
| `docs/ASSETS.md` | **$0 asset manifest'i**: kaynak, lisans, kurulum — her satır izlenebilir |
| `docs/ROADMAP.md` | Faz 0–4, haftalık plan, riskler |
| `data/weapons.json` · `data/zombies.json` | Silah/zombi verileri (tek doğruluk kaynağı) |
| `tools/validate_data.py` | Veri doğrulayıcı (şema, aralık, tutarlılık) |
| `tools/ttk_table.py` | Silah × zombi TTK (ölüme kadar geçen süre) tablosu — fps-shooter skill'inin Pattern 2'si |
| `Source/DeadCoast/` | UE 5.8 C++ iskelet: karakter, silah, zombi AI, can bileşeni |
| `Config/` · `DeadlineCoast.uproject` | Proje iskeleti (UE 5.8.4'te açılmaya hazır) |

## Durum ve önemli sınır

- UE 5.8 bu geliştirme sandbox'ında **kurulu değil**; C++ kodu burada **derlenemez**. Doğrulanan: JSON veri + araçlar (`python3 tools/validate_data.py && python3 tools/ttk_table.py`). Derleme ve Play senin makinendedir: **Windows 11 + Visual Studio 2022 (Game Dev with C++) + UE 5.8.4 + 16 GB+ RAM (harita için 64 GB önerilir), 150+ GB boş disk**.
- Para harcanmaz: sadece CC0 / ücretsiz-Fab / Epic-ücretsiz kaynaklar. Korsan "ücretsiz asset" siteleri (warez) **kullanılmaz** — kötü amaçlı yazılım ve lisans ihlali. Bkz. `docs/ASSETS.md §0`.

## Hızlı başlangıç (kendi makinende)

1. UE 5.8.4'ü kur (Epic Games Launcher → Library → Unreal Engine → 5.8).
2. `DeadlineCoast.uproject`'e çift tıkla → C++ projesi olarak açılır (VS 2022 çözümü üretilir) → **Build**.
3. `docs/ASSETS.md`'deki listeyi Fab/repo'larından **ücretsiz** indir, `Content/` altına yerleştir.
4. Enhanced Input aksiyonlarını oluştur (`docs/TECH-PLAN.md §Input`), `BP_DCCharacter`'ı `Source` C++ sınıfından türet.
5. Veriyi değiştirdiğinde doğrula:

   ```bash
   python3 tools/validate_data.py
   python3 tools/ttk_table.py
   ```

## İsim ve marka notu

"DEAD COAST / Ölü Kıyı" geçici çalışma adıdır. Yayınlanırsa özgün bir isim seçilir; "Dead Island 2" ve "Dying Light" yalnızca referans olarak anılır.
