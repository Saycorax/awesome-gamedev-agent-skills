#include "DCCharacter.h"
#include "DCHealthComponent.h"
#include "DCWeaponActor.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputMappingContext.h"
#include "InputAction.h"
#include "LocalPlayer.h"
#include "GameFramework/PlayerController.h"

DEFINE_LOG_CATEGORY_STATIC(LogDeadCoastCharacter, Log, All);

ADeadCoastCharacter::ADeadCoastCharacter()
{
	PrimaryActorTick.bCanEverTick = false;

	FirstPersonCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FirstPersonCamera"));
	FirstPersonCamera->SetupAttachment(GetCapsuleComponent());
	FirstPersonCamera->SetRelativeLocation(FVector(0.f, 0.f, 160.f)); // göz hizası (cm)
	FirstPersonCamera->bUsePawnControlRotation = true;

	HealthComponent = CreateDefaultSubobject<UDCHealthComponent>(TEXT("HealthComponent"));

	GetCharacterMovement()->MaxWalkSpeed = WalkSpeed;
}

void ADeadCoastCharacter::BeginPlay()
{
	Super::BeginPlay();

	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (ULocalPlayer* LP = PC->GetLocalPlayer())
		{
			if (UEnhancedInputLocalPlayerSubsystem* Subsystem = LP->GetSubsystem<UEnhancedInputLocalPlayerSubsystem>())
			{
				if (IMC_Default)
				{
					Subsystem->AddMappingContext(IMC_Default, /*Priority=*/0);
				}
				else
				{
					UE_LOG(LogDeadCoastCharacter, Warning,
						TEXT("IMC_Default atanmamış — BP_DCCharacter'da Input > Defaults bölümünü doldurun."));
				}
			}
		}
	}
	GetCharacterMovement()->MaxWalkSpeed = WalkSpeed;
}

void ADeadCoastCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!EIC)
	{
		UE_LOG(LogDeadCoastCharacter, Error, TEXT("EnhancedInputComponent bulunamadı — EnhancedInput plugin'i etkin mi?"));
		return;
	}

	if (IA_Move)   EIC->BindAction(IA_Move,   ETriggerEvent::Triggered, this, &ADeadCoastCharacter::Move);
	if (IA_Look)   EIC->BindAction(IA_Look,   ETriggerEvent::Triggered, this, &ADeadCoastCharacter::Look);
	if (IA_Jump)
	{
		EIC->BindAction(IA_Jump, ETriggerEvent::Started,   this, &ACharacter::Jump);
		EIC->BindAction(IA_Jump, ETriggerEvent::Completed, this, &ACharacter::StopJumping);
	}
	if (IA_Fire)
	{
		EIC->BindAction(IA_Fire, ETriggerEvent::Started,   this, &ADeadCoastCharacter::FirePressed);
		EIC->BindAction(IA_Fire, ETriggerEvent::Completed, this, &ADeadCoastCharacter::FireReleased);
	}
	if (IA_ADS)
	{
		EIC->BindAction(IA_ADS, ETriggerEvent::Started,   this, &ADeadCoastCharacter::ADSStarted);
		EIC->BindAction(IA_ADS, ETriggerEvent::Completed, this, &ADeadCoastCharacter::ADSCompleted);
	}
	if (IA_Reload) EIC->BindAction(IA_Reload, ETriggerEvent::Started,    this, &ADeadCoastCharacter::ReloadPressed);
	if (IA_Sprint)
	{
		EIC->BindAction(IA_Sprint, ETriggerEvent::Started,   this, &ADeadCoastCharacter::SprintStarted);
		EIC->BindAction(IA_Sprint, ETriggerEvent::Completed, this, &ADeadCoastCharacter::SprintCompleted);
	}
}

void ADeadCoastCharacter::Move(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	AddMovementInput(GetActorForwardVector(), Axis.Y);
	AddMovementInput(GetActorRightVector(), Axis.X);
}

void ADeadCoastCharacter::Look(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	AddControllerYawInput(Axis.X);
	AddControllerPitchInput(Axis.Y);
}

void ADeadCoastCharacter::FirePressed(const FInputActionValue& /*Value*/)
{
	if (CurrentWeapon) CurrentWeapon->StartFire();
}

void ADeadCoastCharacter::FireReleased(const FInputActionValue& /*Value*/)
{
	if (CurrentWeapon) CurrentWeapon->StopFire();
}

void ADeadCoastCharacter::ADSStarted(const FInputActionValue& /*Value*/)
{
	if (CurrentWeapon) CurrentWeapon->StartADS();
}

void ADeadCoastCharacter::ADSCompleted(const FInputActionValue& /*Value*/)
{
	if (CurrentWeapon) CurrentWeapon->StopADS();
}

void ADeadCoastCharacter::ReloadPressed(const FInputActionValue& /*Value*/)
{
	if (CurrentWeapon) CurrentWeapon->Reload();
}

void ADeadCoastCharacter::SprintStarted(const FInputActionValue& /*Value*/)
{
	GetCharacterMovement()->MaxWalkSpeed = SprintSpeed;
}

void ADeadCoastCharacter::SprintCompleted(const FInputActionValue& /*Value*/)
{
	GetCharacterMovement()->MaxWalkSpeed = WalkSpeed;
}
