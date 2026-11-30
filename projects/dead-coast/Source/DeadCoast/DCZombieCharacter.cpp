#include "DCZombieCharacter.h"
#include "DCHealthComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "TimerManager.h"
#include "Engine/World.h"

ADeadCoastZombieCharacter::ADeadCoastZombieCharacter()
{
	PrimaryActorTick.bCanEverTick = false;

	HealthComponent = CreateDefaultSubobject<UDCHealthComponent>(TEXT("HealthComponent"));
	GetCharacterMovement()->MaxWalkSpeed = BaseMoveSpeedCms;
}

void ADeadCoastZombieCharacter::BeginPlay()
{
	Super::BeginPlay();
	GetCharacterMovement()->MaxWalkSpeed = BaseMoveSpeedCms;

	if (HealthComponent)
	{
		HealthComponent->OnDeath.AddDynamic(this, &ADeadCoastZombieCharacter::HandleDeath);
		HealthComponent->OnElectricStun.AddDynamic(this, &ADeadCoastZombieCharacter::HandleElectricStun);
	}
}

void ADeadCoastZombieCharacter::HandleDeath(EDamageZone KillingZone, AActor* DamageCauser)
{
	// Hit-stop: 90 ms boyunca zamanı neredeyse durdur (GDD §8).
	CustomTimeDilation = 0.12f;
	GetWorld()->GetTimerManager().SetTimer(HitStopTimer, this,
		&ADeadCoastZombieCharacter::RestoreTimeDilation, 0.09f, false);

	// Ragdoll + itme
	UCapsuleComponent* Capsule = GetCapsuleComponent();
	if (Capsule)
	{
		Capsule->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	}
	USkeletalMeshComponent* Mesh = GetMesh();
	if (Mesh)
	{
		Mesh->SetCollisionProfileName(TEXT("Ragdoll"));
		Mesh->SetAllBodiesSimulatePhysics(true);
		Mesh->SetSimulatePhysics(true);
		if (DamageCauser)
		{
			const FVector Impulse = (GetActorLocation() - DamageCauser->GetActorLocation()).GetSafeNormal() * 650.f
				+ FVector(0.f, 0.f, 180.f);
			Mesh->AddImpulse(Impulse, NAME_None, /*bVelChange=*/true);
		}
	}
	GetCharacterMovement()->DisableMovement();

	if (bGibOnDeath)
	{
		const FVector Impact = DamageCauser ? (DamageCauser->GetActorLocation() + GetActorLocation()) * 0.5f : GetActorLocation();
		const FVector Dir = DamageCauser ? (GetActorLocation() - DamageCauser->GetActorLocation()).GetSafeNormal() : GetActorForwardVector();
		OnGibbed(Impact, Dir);
	}
}

void ADeadCoastZombieCharacter::HandleElectricStun(float Seconds)
{
	GetCharacterMovement()->DisableMovement();
	OnStunned(Seconds);
	GetWorld()->GetTimerManager().SetTimer(StunTimer, [this]()
	{
		if (HealthComponent && !HealthComponent->bIsDead)
		{
			GetCharacterMovement()->SetMovementMode(MOVE_Walking);
		}
	}, Seconds, false);
}

void ADeadCoastZombieCharacter::RestoreTimeDilation()
{
	CustomTimeDilation = 1.0f;
}
