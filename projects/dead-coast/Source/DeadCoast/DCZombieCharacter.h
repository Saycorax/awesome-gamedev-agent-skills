#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "DCTypes.h"
#include "DCZombieCharacter.generated.h"

class UDCHealthComponent;

/**
 * DEAD COAST zombi sınıfı (GDD §6, §8).
 * - HealthComponent hasar/element/ölüm duyar.
 * - OnDeath: ragdoll + itme + CustomTimeDilation ile 90 ms hit-stop.
 * - Parçalayıcı/Şişkin için gib spawn noktalarını BP'ye Image bırakır (OnGibbed).
 */
UCLASS()
class DEADCOAST_API ADeadCoastZombieCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ADeadCoastZombieCharacter();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "DeadCoast|Health")
	UDCHealthComponent* HealthComponent;

	/** Temel yürüyüş hızı (cm/s). data/zombies.json move_speed_ms × 100. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Movement")
	float BaseMoveSpeedCms = 110.f;

	/** Ölümde gib spawn isteği (Parçalayıcı/Şişkin). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Gore")
	bool bGibOnDeath = false;

	/** Kafa vuruşunda yok sayılır mı? (Brute sersemlemez) */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|AI")
	float StaggerResist = 0.1f;

	virtual void BeginPlay() override;

	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Health")
	UDCHealthComponent* GetDCHealthComponent() const { return HealthComponent; }

	/** BP'de gib mesh'leri, decal ve Niagara yumurtlamak için çağrılır. */
	UFUNCTION(BlueprintImplementableEvent, Category = "DeadCoast|Gore")
	void OnGibbed(const FVector& ImpactLocation, const FVector& ImpulseDirection);

	UFUNCTION(BlueprintImplementableEvent, Category = "DeadCoast|AI")
	void OnStunned(float Seconds);

protected:
	UFUNCTION()
	void HandleDeath(EDamageZone KillingZone, AActor* DamageCauser);

	UFUNCTION()
	void HandleElectricStun(float Seconds);

private:
	void RestoreTimeDilation();

	FTimerHandle HitStopTimer;
	FTimerHandle StunTimer;
};
