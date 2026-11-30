# DEAD COAST — Teknik Plan (UE 5.8.4)

Tarih: 2026-11-30 · Hedef: Windows PC, RTX 3060 sınıfı 60 FPS · Bir geliştirici + AI agent

## 1. Neden UE 5.8.4

- Repo'nun doğrulanmış baseline'ı (docs/VERSION-SUPPORT.md, kontrol 2026-11-11). 5.9 Preview'da, baseline 5.8.
- World Partition + World Partition Landscape (10 km²'ye ölçeklenmenin tek makul yolu), PCG framework, Lumen, Nanite, Chaos, Niagara, MetaHuman — hepsi 5.8'de kararlı.
- Fab "Free" filtresi + Megascans lisansı UE projelerini kapsıyor (ASSETS.md §0'daki uyarıya dikkat: Megascans/Fab standart lisansını kendi şartlarında doğrula).

## 2. Modül ve klasör düzeni

```
Source/DeadCoast/            # C++ runtime modülü (bu repo içinde)
  DeadCoast.Build.cs
  DCGameModeBase.h/.cpp      # GameMode: varsayılan pawn = DCCharacter
  DCTypes.h                  # EElementType, EDamageZone, FWeaponStats
  DCHealthComponent.h/.cpp   # CAN: hasar, bölge çarpanı, element DoT, OnDeath
  DCWeaponDataAsset.h/.cpp   # PrimaryDataAsset — data/weapons.json'un UE karşılığı
  DCWeaponActor.h/.cpp       # Silah actor'ü: scheduled-clock ateş, reload, ammo
  DCCharacter.h/.cpp         # FPP karakter + Enhanced Input + sağlık
  DCZombieCharacter.h/.cpp   # Zombi: hız/attack, HealthComponent, BT başlatır
  DCZombieAIController.h/.cpp# AIController: Behavior Tree + Blackboard
```

Blueprints yalnız **veri/içerik** için: `BP_DCCharacter` (C++ üstü), `BP_DCZombieWalker/Runner/Brute/Bloater`, `WBP_HUD`, `DA_Weapon_*` (DataAsset'ler `data/weapons.json` ile birebir aynı alanlar — UHT expose edilen `USTRUCT` ile senkron).

**Kural:** oyun mantığı C++'ta; Blueprint yalnız wiring + asset ataması. "Blueprint spaghetti" yasağı, dikey dilimden itibaren.

## 3. World Partition + 10 km² stratejisi

- Tek bir seviye: `/Game/Maps/PoyrazKorfezi`. World Partition açık; hücre boyu **256 m**, loading range **1536 m** (başlangıç değeri, profil ile ayarlanır).
- World Partition Landscape: 4 karo × (4096² heightmap, 2 m örnekleme). 10 km² pratikte: **3.9 km × 2.6 km**.
- **Ocean**: Volumetric water/okyanus için Fab'da CC0 değil ücretsiz "Ocean" materyali arama; yoksa `/Engine/EngineMaterials` ile basit plane + normal map. (Kapsam: deniz sadece görsel.)
- **PCG graphs** (`PCG_CoastFill`, `PCG_Vegetation`, `PCG_RoadDebris`): palmiye/çalı/kaya dağılımı, sokak enkazı, sokak lambaları; exclusion zone = el yapımı mahalle çekirdekleri.
- **HLOD**: her 1 km²'ye 1 HLOD katman; Nanite + Virtual Shadow Maps açık; draw call hedefi < 2500.

## 4. Hasar ve gore borusu

```
BulletTrace (LineTraceSingleByChannel, ECC_Visibility)
  → AActor::TakeDamage(Amount*ZoneMult, params)
  → UDCHealthComponent::ApplyDamage(amount, element, zone)
       ├─ OnDamageTaken(bölge, nokta, norm) → Blueprint: decal + Niagara burst + kan izi
       ├─ element == Fire → bBurning (4s, 6/s) ; Electric → stun(0.8s) ; Caustic → poison(6s, 4/s)
       └─ HP ≤ 0 → OnDeath → DCZombieCharacter: ragdoll + kuvvet + (Brute) gib spawn
```

- Yara decal'ları bir `UMaterialInstanceDynamic` havuzunda (max 32 yaralık flood'a karşı LRU).
- Hit-stop: ölümde `CustomTimeDilation = 0.12` → 90 ms sonra 1.0 (DCZombieCharacter, GameModes'a gerekmez).
- Koparma yok (GDD §9). Parçalayıcı gib'leri: 4 adet static mesh (gövde/kol/kafa) physics-enabled, Chaos rigid body — hazır asset bulunamazsa decal+ragdoll yeterli.

## 5. Silah ateşi — scheduled clock (fps-shooter skill, Pattern 1)

`DCWeaponActor::Tick` değil, `TryFire(now)`:

```cpp
const float Interval = 1.0f / Data->FireRate;
if (NextFireTime < Now - Interval) NextFireTime = Now;   // boşta bekler, mermi biriktirmez
while (NextFireTime <= Now && AmmoInMag > 0) { FireShot(ShotIndex++); NextFireTime += Interval; --AmmoInMag; }
```

- Shotgun: `PelletsPerShot=8`, her pellet bağımsız disc-spread (Pattern 2/3).
- Recoil: kalıcı değil, **decaying offset** (kamera üstüne eklenen pitch/yaw ofseti, 0.35 sn'de sönümlenir).
- ADS: FOV 90→62; sensitivity çarpanı `tan(ADS/2)/tan(Hip/2)` (skill formülü).

## 6. Performans bütçesi

| Kalem | Bütçe |
|---|---|
| Draw calls | < 2500 (HLOD + Nanite) |
| Bellek | < 12 GB VRAM-dışı çalışma seti; dokular 4K Megascans yerine 2K stream |
| Kan decal | ≤ 200 eşzamanlı, fade ile döner |
| Niagara burst'leri | ≤ 24 eşzamanlı |
| Landscape | 16-bit heightmap, 4 karo, WP ile stream |
| Zombi havuzu | ≤ 40 aktif, 60+ stream-out |

## 7. Input (Enhanced Input)

UE editöründe oluşturulacak asset'ler (isimlendirme sabit):

- `IMC_Default` (mapping context): WASD/mouse/Space/Shift/E/R/Q/F/1..4
- `IA_Move`, `IA_Look`, `IA_Jump`, `IA_Sprint` (hold), `IA_Fire` (hold), `IA_ADS` (hold), `IA_Reload`, `IA_Interact`, `IA_Slot1..4`, `IA_LastWeapon`, `IA_Flashlight`
- `DCCharacter::SetupPlayerInputComponent` → `UEnhancedInputComponent` cast, `BindAction` ile bağlar; context `BeginPlay`'de `UEnhancedInputLocalPlayerSubsystem::AddMappingContext` ile eklenir.

## 8. Replikasyon (2. faz için shim)

Faz 1 tek oyuncu ama tüm hasar `UDCHealthComponent::ApplyDamage` içinde; attribute set yerine basit float + `GetLifetimeReplicatedProps` (`bReplicates=true`, `DOREPLIFETIME(Health)`). Silah atışı: `ServerFire` RPC (reliable değil, unreliable) → `MulticastFire` (Niagara spawn). Şimdi yazmak 1 saat, retro-fit 1 hafta.

## 9. Derleme ve doğrulama

- Kullanıcı makinesinde: VS 2022 → `Build.bat` veya Rider; `.uproject` çift tık.
- **Bu sandbox'ta derlenemez** (UE yok). Doğrulanabilir olanlar: `tools/validate_data.py`, `tools/ttk_table.py`, `python3 -m json.tool`, kodun gözden geçirimi.
- Test stratejisi (kullanıcı makinesinde): `ProjectName > Automation` sekmesinde `DeadCoast.*` unit'leri? — Şimdilik manuel: Liman greybox'ında playtest checklist (GDD §16).

## 10. Bilinen teknik riskler

| Risk | Olasılık | Azaltma |
|---|---|---|
| 10 km²'nin Iteration süresi | Yüksek | Sadece Liman ile başla; WP hücrelerini küçük tut; editor'da "region streaming" limiti |
| Mixamo rig ↔ UE5 iskelet retarget farkı | Orta | IK Retargeter (UE5 yerleşik); T0 boy 1.8 m'ye normalize |
| Niagara kan performansı | Orta | Burst sayısını bütçe ile sınırla, mesh decal zorunlu değil |
| PCG flora lisans karışıklığı | Düşük | ASSETS.md'de her PCG kaynağı tek tek lisanslı |
| MetaHuman zombi yüzü ürkütücü olmaması | Orta | Buruşuk/hasarlı materyal + yara decal'ları; gerekirse Manny/Quinn + Mesh boyama |
| Fab ücretsiz listelerinin haftalık değişmesi | Yüksek | ASSETS.md'de "alındığı tarih" kolonu; lisans metnini repo'ya kopyala |

## 11. Repo konumu kararı

Bu oyun `awesome-gamedev-agent-skills` repo'sunun **içinde** `projects/dead-coast/` altında durur (kullanıcı seçimi). Not: skills repo'sunun CONTRIBUTING kuralları skill dizinleri için geçerlidir; bu klasör bir oyun projesidir, skill yayın akışının dışındadır — PR'larda karıştırılmamalı. Oyun public yayınlanacaksa **ayrı repo'ya taşınır** (2. faz kararı).
