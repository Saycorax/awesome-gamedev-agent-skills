#include "DCWeaponDataAsset.h"

float UDCWeaponDataAsset::GetBaseDamageAtRange(float DistanceM) const
{
	if (FalloffStartM < 0.f)
	{
		return Damage;
	}
	if (DistanceM <= FalloffStartM)
	{
		return Damage;
	}
	if (DistanceM >= FalloffEndM)
	{
		return Damage * MinDamageMult;
	}
	const float T = (DistanceM - FalloffStartM) / (FalloffEndM - FalloffStartM);
	return Damage * FMath::Lerp(1.f, MinDamageMult, T);
}

float UDCWeaponDataAsset::GetZoneMultiplier(EDamageZone Zone) const
{
	switch (Zone)
	{
	case EDamageZone::Head:  return HeadshotMult;
	case EDamageZone::Limbs: return LimbMult;
	default:                 return 1.f;
	}
}

float UDCWeaponDataAsset::GetDamageForZone(float DistanceM, EDamageZone Zone) const
{
	return GetBaseDamageAtRange(DistanceM) * GetZoneMultiplier(Zone);
}
