#pragma once

#include "CoreMinimal.h"
#include "DCTypes.generated.h"

/** Dead Island 2 tarzı elementler (GDD §7). */
UENUM(BlueprintType)
enum class EElementType : uint8
{
	None     UMETA(DisplayName = "None"),
	Fire     UMETA(DisplayName = "Fire"),
	Electric UMETA(DisplayName = "Electric"),
	Caustic  UMETA(DisplayName = "Caustic")
};

/** Hasar bölgeleri (GDD §8). Zone çarpanı silah verisinden gelir (headshot_mult / limb_mult). */
UENUM(BlueprintType)
enum class EDamageZone : uint8
{
	Torso UMETA(DisplayName = "Torso"),
	Head  UMETA(DisplayName = "Head"),
	Limbs UMETA(DisplayName = "Limbs")
};

/** Silah sınıfı (melee|ranged). */
UENUM(BlueprintType)
enum class EDCWeaponClass : uint8
{
	Melee  UMETA(DisplayName = "Melee"),
	Ranged UMETA(DisplayName = "Ranged")
};

/**
 * Kemik adından hasar bölgesi tahmini.
 * Headshot için kemik adı "head" içerir; uzuvlar için el/ayak/bilek/parmak.
 * Her şey "torso" sayılır. Mixamo ve UE5 iskeletleriyle çalışır.
 */
inline EDamageZone ZoneFromBoneName(const FName& BoneName)
{
	const FString S = BoneName.ToString().ToLower();
	if (S.Contains(TEXT("head")))
	{
		return EDamageZone::Head;
	}
	static const TCHAR* LimbNeedles[] = {
		TEXT("hand"), TEXT("finger"), TEXT("thumb"), TEXT("wrist"),
		TEXT("foot"), TEXT("toe"), TEXT("ankle"), TEXT("calf"), TEXT("shin"),
		TEXT("forearm"), TEXT("lowerarm"), TEXT("upperarm"), TEXT("arm_"), TEXT("leg_"), TEXT("thigh")
	};
	for (const TCHAR* Needle : LimbNeedles)
	{
		if (S.Contains(Needle))
		{
			return EDamageZone::Limbs;
		}
	}
	return EDamageZone::Torso;
}
