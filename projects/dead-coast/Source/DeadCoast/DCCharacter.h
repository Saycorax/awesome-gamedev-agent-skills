#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputActionValue.h"
#include "DCCharacter.generated.h"

class UCameraComponent;
class UDCHealthComponent;
class ADeadCoastWeapon;
class UInputMappingContext;
class UInputAction;

/**
 * DEAD COAST birinci şahıs karakter (GDD §4).
 * Kamera göğüs/göz hizasında kapsüle bağlı; Enhanced Input ile IA_* aksiyonları.
 * Mevcut silah BP tarafından BeginPlay'de CurrentWeapon'a atanır (TECH-PLAN §7).
 */
UCLASS()
class DEADCOAST_API ADeadCoastCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ADeadCoastCharacter();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "DeadCoast|Camera")
	UCameraComponent* FirstPersonCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "DeadCoast|Health")
	UDCHealthComponent* HealthComponent;

	/** BP (ör. hazır prefab) tarafından atanan mevcut silah. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "DeadCoast|Weapon")
	ADeadCoastWeapon* CurrentWeapon = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputMappingContext* IMC_Default = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_Move = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_Look = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_Jump = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_Sprint = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_Fire = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_ADS = nullptr;

	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|Input")
	const UInputAction* IA_Reload = nullptr;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Movement")
	float WalkSpeed = 620.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "DeadCoast|Movement")
	float SprintSpeed = 820.f;

	virtual void BeginPlay() override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

	/** HUD ve BP için can bileşenine erişim. */
	UFUNCTION(BlueprintCallable, Category = "DeadCoast|Health")
	UDCHealthComponent* GetDCHealthComponent() const { return HealthComponent; }

protected:
	void Move(const FInputActionValue& Value);
	void Look(const FInputActionValue& Value);
	void FirePressed(const FInputActionValue& Value);
	void FireReleased(const FInputActionValue& Value);
	void ADSStarted(const FInputActionValue& Value);
	void ADSCompleted(const FInputActionValue& Value);
	void ReloadPressed(const FInputActionValue& Value);
	void SprintStarted(const FInputActionValue& Value);
	void SprintCompleted(const FInputActionValue& Value);
};
