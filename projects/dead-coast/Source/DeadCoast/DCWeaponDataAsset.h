#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "DCTypes.h"
#include "DCWeaponDataAsset.generated.h"

/**
 * DEAD COAST silah verisi — data/weapons.json ile birebir aynı alanlar.
 * UDCWeaponDataAsset instanceof'leri editörde data/weapons.json dosyasından
 * elle (veya ileride bir import script'i ile) doldurulur; referans tablo
 * her zaman tools/ttk_table.py çıktısıdır.
 */
UCLASS(BlueprintType)
class DEADCOAST_API UDCWeaponDataAsset : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Weapon")
	FName WeaponId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Weapon")
	FText WeaponName;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Weapon")
	EDCWeaponClass WeaponClass = EDCWeaponClass::Melee;

	/** Temel gövde hasarı. Pompalı'da pellet BAŞINA hasar (bkz. PelletsPerShot). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Damage")
	float Damage = 30.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Damage")
	float FireRatePerSecond = 1.2f;

	/** 0 = sonsuz (melee). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Ammo")
	int32 MagSize = 0;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Ammo")
	float ReloadTime = 2.0f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Damage")
	int32 PelletsPerShot = 1;

	// --- Düşüş (falloff) — melee'de FalloffStartM için -1 kullanın --------------
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Falloff")
	float FalloffStartM = -1.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Falloff")
	float FalloffEndM = -1.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Falloff", meta = (ClampMin = "0.05", ClampMax = "1.0"))
	float MinDamageMult = 1.f;

	// --- İsabet / geri tepme ----------------------------------------------------
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Spread")
	float SpreadHipDeg = 2.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Spread")
	float SpreadADSDeg = 0.5f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Spread")
	float RecoilDeg = 2.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Damage")
	float HeadshotMult = 1.8f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Damage")
	float LimbMult = 0.8f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "ADS")
	float ADSFOV = 70.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "ADS")
	float ADSTimeS = 0.3f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Elements")
	bool bElementSlot = true;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Meta")
	int32 Tier = 1;

	/** v_range'e göre pellet başı hasar (falloff uygulanmış), bölge çarpanı hariç. */
	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	float GetBaseDamageAtRange(float DistanceM) const;

	/** Bölge çarpanı uygulanmış vuruş hasarı. */
	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	float GetDamageForZone(float DistanceM, EDamageZone Zone) const;

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	float GetZoneMultiplier(EDamageZone Zone) const;
};
