#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "DCTypes.h"
#include "DCHealthComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_FourParams(FOnDCDamageTaken, float, FinalDamage, EDamageZone, Zone, EElementType, Element, AActor*, DamageCauser);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnDCDeath, EDamageZone, KillingZone, AActor*, DamageCauser);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnDCElementStun, float, Seconds);

/**
 * DEAD COAST can bileşeni (FLESH-lite, GDD §8).
 *
 * Sorumluluklar:
 *  - Bölge çarpanı UYGULANMIŞ hasarı kabul etme (çarpan silah tarafında hesaplanır)
 *  - Element DoT (Fire/Caustic) zamanlayıcısı, Electric sersemletme yayını
 *  - Ölüm tespiti + delege yayını (ragdoll/gib tepki tarafındadır: DCZombieCharacter)
 *
 * Faz 1 tek oyunculu ama replikasyona kapalı yazılmaz (TECH-PLAN §8).
 */
UCLASS(ClassGroup = (DeadCoast), meta = (BlueprintSpawnableComponent))
class DEADCOAST_API UDCHealthComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UDCHealthComponent();

	// --- Durum -----------------------------------------------------------------
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Health")
	float MaxHealth = 100.f;

	UPROPERTY(ReplicatedUsing = OnRep_Health, BlueprintReadOnly, Category = "DeadCoast|Health")
	float Health = 100.f;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "DeadCoast|Health")
	bool bIsDead = false;

	// --- Element DoT ayarları (GDD §7) ------------------------------------------
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Elements")
	float FireDoTSeconds = 4.0f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Elements")
	float FireDoTPerSecond = 6.0f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Elements")
	float CausticDoTSeconds = 6.0f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Elements")
	float CausticDoTPerSecond = 4.0f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Elements")
	float ElectricStunSeconds = 0.8f;

	// --- Delegeler (Blueprint'te UI/FX bunlara bağlanır) ------------------------
	UPROPERTY(BlueprintAssignable, Category = "DeadCoast|Health")
	FOnDCDamageTaken OnDamageTaken;

	UPROPERTY(BlueprintAssignable, Category = "DeadCoast|Health")
	FOnDCDeath OnDeath;

	/** Electric vuruşunda çağrılır; AI Controller ve karakter bu sinyalle sersemler. */
	UPROPERTY(BlueprintAssignable, Category = "DeadCoast|Elements")
	FOnDCElementStun OnElectricStun;

	virtual void BeginPlay() override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	// --- API --------------------------------------------------------------------
	/** Ham (bölge çarpanı uygulanmış) hasarı uygular. */
	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Health")
	void ApplyDamage(float Amount, EElementType Element, EDamageZone Zone, AActor* DamageCauser);

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Health")
	float GetHealthPercent() const { return MaxHealth > 0.f ? Health / MaxHealth : 0.f; }

protected:
	UFUNCTION()
	void OnRep_Health();

	void ApplyDoTTick();
	void DealDirectDamage(float Amount, EDamageZone Zone, EElementType Element, AActor* DamageCauser);

private:
	FTimerHandle DoTTimerHandle;
	float DoTDamagePerSecond = 0.f;
	float DoTSecondsRemaining = 0.f;
	EElementType ActiveDoTElement = EElementType::None;
	AActor* DoTCauser = nullptr;
};
