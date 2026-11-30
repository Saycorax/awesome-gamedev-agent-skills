#include "DCHealthComponent.h"
#include "Net/UnrealNetwork.h"
#include "TimerManager.h"

UDCHealthComponent::UDCHealthComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
	SetIsReplicatedByDefault(true);
}

void UDCHealthComponent::BeginPlay()
{
	Super::BeginPlay();
	Health = FMath::Clamp(Health > 0.f ? Health : MaxHealth, 0.f, MaxHealth);
}

void UDCHealthComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(UDCHealthComponent, Health);
}

void UDCHealthComponent::OnRep_Health()
{
	// İstemci tarafı HUD güncellemesi burada tetiklenebilir.
}

void UDCHealthComponent::ApplyDamage(float Amount, EElementType Element, EDamageZone Zone, AActor* DamageCauser)
{
	if (bIsDead || Amount <= 0.f)
	{
		return;
	}

	DealDirectDamage(Amount, Zone, Element, DamageCauser);

	switch (Element)
	{
	case EElementType::Fire:
		DoTDamagePerSecond = FireDoTPerSecond;
		DoTSecondsRemaining = FireDoTSeconds;
		ActiveDoTElement = EElementType::Fire;
		DoTCauser = DamageCauser;
		GetWorld()->GetTimerManager().SetTimer(DoTTimerHandle, this,
			&UDCHealthComponent::ApplyDoTTick, 0.5f, true);
		break;
	case EElementType::Caustic:
		DoTDamagePerSecond = CausticDoTPerSecond;
		DoTSecondsRemaining = CausticDoTSeconds;
		ActiveDoTElement = EElementType::Caustic;
		DoTCauser = DamageCauser;
		GetWorld()->GetTimerManager().SetTimer(DoTTimerHandle, this,
			&UDCHealthComponent::ApplyDoTTick, 0.5f, true);
		break;
	case EElementType::Electric:
		OnElectricStun.Broadcast(ElectricStunSeconds);
		break;
	default:
		break;
	}
}

void UDCHealthComponent::ApplyDoTTick()
{
	constexpr float Dt = 0.5f;
	DoTSecondsRemaining -= Dt;
	if (DoTDamagePerSecond > 0.f)
	{
		DealDirectDamage(DoTDamagePerSecond * Dt, EDamageZone::Torso, ActiveDoTElement, DoTCauser);
	}
	if (DoTSecondsRemaining <= 0.f || bIsDead)
	{
		GetWorld()->GetTimerManager().ClearTimer(DoTTimerHandle);
		DoTDamagePerSecond = 0.f;
		DoTSecondsRemaining = 0.f;
		ActiveDoTElement = EElementType::None;
		DoTCauser = nullptr;
	}
}

void UDCHealthComponent::DealDirectDamage(float Amount, EDamageZone Zone, EElementType Element, AActor* DamageCauser)
{
	if (bIsDead)
	{
		return;
	}
	Health = FMath::Clamp(Health - Amount, 0.f, MaxHealth);
	OnDamageTaken.Broadcast(Amount, Zone, Element, DamageCauser);

	if (Health <= 0.f && !bIsDead)
	{
		bIsDead = true;
		GetWorld()->GetTimerManager().ClearTimer(DoTTimerHandle);
		OnDeath.Broadcast(Zone, DamageCauser);
	}
}
