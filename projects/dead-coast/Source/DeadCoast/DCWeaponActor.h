#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "DCTypes.h"
#include "DCWeaponActor.generated.h"

class USkeletalMeshComponent;
class UDCWeaponDataAsset;

/**
 * DEAD COAST silah actor'ü.
 *
 * Ateş modeli: fps-shooter skill'i, Pattern 1 — atışlar planlı bir saatte
 * (NextFireTime) tetiklenir; kare hızından bağımsız round sayısı.
 * Pompalı: PelletsPerShot kadar bağımsız disc-konisi örneği.
 * İsabet: kamera konumundan ileri iz (ECC_Visibility); isabet kemik adıyla
 * bölgeye çevrilir (ZoneFromBoneName) ve UDCHealthComponent'a iletilir.
 *
 * Ağ: faz 1 tek oyunculu; BeginPlay'de bReplicates = true açılır, atış FX'i
 * MulticastFire ile dağıtılır (TECH-PLAN §8).
 */
UCLASS()
class DEADCOAST_API ADeadCoastWeapon : public AActor
{
	GENERATED_BODY()

public:
	ADeadCoastWeapon();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "DeadCoast|Weapon")
	USkeletalMeshComponent* WeaponMesh;

	/** Silah verisi — DA_Weapon_* Data Asset'i. JSON karşılığı: data/weapons.json */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Weapon")
	const UDCWeaponDataAsset* WeaponData = nullptr;

	/** Takılı element modu (GDD §7). Ateş/Kostik: DoT, Elektrik: sersem. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Elements")
	EElementType CurrentElement = EElementType::None;

	UPROPERTY(BlueprintReadOnly, Category = "DeadCoast|Weapon")
	int32 AmmoInMag = 0;

	UPROPERTY(BlueprintReadOnly, Category = "DeadCoast|Weapon")
	bool bIsReloading = false;

	UPROPERTY(BlueprintReadOnly, Category = "DeadCoast|Weapon")
	bool bIsADS = false;

	virtual void Tick(float DeltaSeconds) override;

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	void StartFire();

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	void StopFire();

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	void Reload();

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	void StartADS();

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	void StopADS();

	/** Tetik basılıyken her kare çağrılır; planlı saatle atış üretir. */
	void TryFire(double Now);

	/** Mermi kalanı ve reload durumu (HUD için). */
	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Weapon")
	bool IsEmpty() const { return WeaponData && WeaponData->WeaponClass == EDCWeaponClass::Ranged && AmmoInMag <= 0; }

	/** UI'ye atış FX'i için bildirim (trace çıkışına varmadan). */
	UFUNCTION(BlueprintImplementableEvent, Category = "DeadCoast|Weapon")
	void OnFired(const FVector& TraceStart, const FVector& TraceEnd);

	UFUNCTION(BlueprintImplementableEvent, Category = "DeadCoast|Weapon")
	void OnReloadComplete();

protected:
	virtual void BeginPlay() override;

private:
	void FireShot(const FVector& ViewLocation, const FRotator& ViewRotation);
	void FinishReload();
	FVector SpreadConeDirection(const FVector& BaseDir, float SpreadDeg) const;
	void ResolveHit(const FHitResult& Hit, const FVector& CamLocation) const;

	FTimerHandle ReloadTimerHandle;
	double NextFireTime = 0.0;
	int32 ShotIndex = 0;
	bool bTriggerHeld = false;
};
