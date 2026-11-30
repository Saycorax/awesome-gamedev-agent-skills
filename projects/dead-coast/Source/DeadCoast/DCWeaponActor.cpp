#include "DCWeaponActor.h"
#include "DCWeaponDataAsset.h"
#include "DCHealthComponent.h"
#include "DCTypes.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/Character.h"
#include "GameFramework/PlayerController.h"
#include "Camera/PlayerCameraManager.h"
#include "DrawDebugHelpers.h"
#include "Engine/World.h"
#include "TimerManager.h"
#include "Engine/EngineTypes.h"

DEFINE_LOG_CATEGORY_STATIC(LogDeadCoastWeapon, Log, All);

ADeadCoastWeapon::ADeadCoastWeapon()
{
	PrimaryActorTick.bCanEverTick = true;
	bReplicates = true;

	WeaponMesh = CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("WeaponMesh"));
	RootComponent = WeaponMesh;
}

void ADeadCoastWeapon::BeginPlay()
{
	Super::BeginPlay();
	AmmoInMag = (WeaponData && WeaponData->WeaponClass == EDCWeaponClass::Ranged) ? WeaponData->MagSize : 0;
	NextFireTime = GetWorld() ? GetWorld()->GetTimeSeconds() : 0.0;
}

void ADeadCoastWeapon::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (bTriggerHeld)
	{
		TryFire(GetWorld()->GetTimeSeconds());
	}
}

void ADeadCoastWeapon::StartFire()
{
	bTriggerHeld = true;
}

void ADeadCoastWeapon::StopFire()
{
	bTriggerHeld = false;
	ShotIndex = 0;
}

void ADeadCoastWeapon::StartADS() { bIsADS = true; }
void ADeadCoastWeapon::StopADS()  { bIsADS = false; }

void ADeadCoastWeapon::Reload()
{
	if (bIsReloading || !WeaponData || WeaponData->WeaponClass != EDCWeaponClass::Ranged)
	{
		return;
	}
	if (AmmoInMag >= WeaponData->MagSize)
	{
		return;
	}
	bIsReloading = true;
	GetWorld()->GetTimerManager().SetTimer(ReloadTimerHandle, this,
		&ADeadCoastWeapon::FinishReload, FMath::Max(0.05f, WeaponData->ReloadTime), false);
}

void ADeadCoastWeapon::FinishReload()
{
	bIsReloading = false;
	if (WeaponData)
	{
		AmmoInMag = WeaponData->MagSize;
	}
	OnReloadComplete();
}

void ADeadCoastWeapon::TryFire(double Now)
{
	if (!WeaponData || bIsReloading)
	{
		return;
	}
	const float Interval = 1.0f / FMath::Max(WeaponData->FireRatePerSecond, KINDA_SMALL_NUMBER);
	if (NextFireTime < Now - Interval)
	{
		// Tetik boştaydı; birikmiş atışları "geçmişe" yığma (Pattern 1).
		NextFireTime = Now;
	}
	APlayerController* PC = Cast<APlayerController>(GetOwner() ? GetOwner()->GetInstigatorController() : nullptr);
	FVector ViewLocation = GetActorLocation();
	FRotator ViewRotation = GetActorRotation();
	if (PC && PC->PlayerCameraManager)
	{
		ViewLocation = PC->PlayerCameraManager->GetCameraLocation();
		ViewRotation = PC->PlayerCameraManager->GetCameraRotation();
	}
	else if (const ACharacter* OwnerChar = Cast<ACharacter>(GetOwner()))
	{
		// Tek oyunculu dışı bağlamlar (ör. test botu): yaklaşık göz hizası (160 cm).
		ViewLocation = OwnerChar->GetActorLocation() + FVector(0.f, 0.f, 160.f);
		ViewRotation = OwnerChar->GetControlRotation();
	}
	int32 Guard = 0;
	while (NextFireTime <= Now && Guard++ < 8)
	{
		if (WeaponData->WeaponClass == EDCWeaponClass::Ranged && AmmoInMag <= 0)
		{
			StopFire(); // boş tık
			break;
		}
		FireShot(ViewLocation, ViewRotation);
		if (WeaponData->WeaponClass == EDCWeaponClass::Ranged)
		{
			--AmmoInMag;
		}
		NextFireTime += Interval;
	}
}

void ADeadCoastWeapon::FireShot(const FVector& ViewLocation, const FRotator& ViewRotation)
{
	const FVector BaseDir = ViewRotation.Vector();
	const float SpreadDeg = bIsADS ? WeaponData->SpreadADSDeg : WeaponData->SpreadHipDeg;
	const float TraceDist = (WeaponData->WeaponClass == EDCWeaponClass::Melee) ? 280.f : 10000.f;

	FCollisionQueryParams QueryParams(FName(TEXT("DCWeaponTrace")), /*bTraceComplex=*/false, GetOwner());
	QueryParams.AddIgnoredActor(this);

	const int32 Pellets = FMath::Max(1, WeaponData->PelletsPerShot);
	FVector LastTraceEnd = ViewLocation + BaseDir * TraceDist;
	for (int32 i = 0; i < Pellets; ++i)
	{
		const FVector Dir = SpreadConeDirection(BaseDir, SpreadDeg);
		const FVector TraceEnd = ViewLocation + Dir * TraceDist;
		LastTraceEnd = TraceEnd;

		FHitResult Hit;
		const bool bHit = GetWorld()->LineTraceSingleByChannel(Hit, ViewLocation, TraceEnd,
			ECC_Visibility, QueryParams);
		if (bHit)
		{
			ResolveHit(Hit, ViewLocation);
		}
	}
	OnFired(ViewLocation, LastTraceEnd);
	++ShotIndex;
}

void ADeadCoastWeapon::ResolveHit(const FHitResult& Hit, const FVector& CamLocation) const
{
	if (!WeaponData)
	{
		return;
	}
	AActor* Victim = Hit.GetActor();
	if (!Victim)
	{
		return;
	}
	const EDamageZone Zone = ZoneFromBoneName(Hit.BoneName);
	const float DistanceM = FVector::Dist(CamLocation, Hit.ImpactPoint) / 100.f; // cm -> m
	const float FinalDamage = WeaponData->GetDamageForZone(DistanceM, Zone);

	if (UDCHealthComponent* Health = Victim->FindComponentByClass<UDCHealthComponent>())
	{
		Health->ApplyDamage(FinalDamage, CurrentElement, Zone, GetOwner());
	}
	else
	{
		Victim->TakeDamage(FinalDamage, FDamageEvent(), nullptr, GetOwner());
	}
}

FVector ADeadCoastWeapon::SpreadConeDirection(const FVector& BaseDir, float SpreadDeg) const
{
	if (SpreadDeg <= 0.f)
	{
		return BaseDir;
	}
	// Düzgün koni örneği: yarıçap ~ sqrt(rand), açı ~ 2π·rand.
	const float Radius = FMath::DegreesToRadians(SpreadDeg) * FMath::Sqrt(FMath::FRand());
	const float Theta = FMath::FRand() * 2.f * UE_PI;

	FVector Right = FVector::CrossProduct(BaseDir, FVector::UpVector).GetSafeNormal();
	if (Right.IsNearlyZero())
	{
		Right = FVector::RightVector;
	}
	const FVector Up = FVector::CrossProduct(Right, BaseDir).GetSafeNormal();

	return (BaseDir * FMath::Cos(Radius) + (Right * FMath::Cos(Theta) + Up * FMath::Sin(Theta)) * FMath::Sin(Radius)).GetSafeNormal();
}
