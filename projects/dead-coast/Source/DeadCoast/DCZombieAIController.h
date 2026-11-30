#pragma once

#include "CoreMinimal.h"
#include "AIController.h"
#include "DCZombieAIController.generated.h"

class UBehaviorTree;

/**
 * DEAD COAST zombi AI Controller — Behavior Tree + EQS (unreal-behavior-trees).
 * BT varlığı BP'de atanır (BP_DCZombie*). Possess anında RunBehaviorTree çağrılır.
 */
UCLASS()
class DEADCOAST_API ADeadCoastZombieAIController : public AAIController
{
	GENERATED_BODY()

public:
	ADeadCoastZombieAIController();

	/** Zombi BT'si: Patrol → Chase → Attack; Bloater'da Explode görevi. */
	UPROPERTY(EditDefaultsOnly, Category = "DeadCoast|AI")
	UBehaviorTree* BehaviorTreeAsset = nullptr;

	virtual void OnPossess(APawn* InPawn) override;
};
