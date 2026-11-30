#include "DCZombieAIController.h"
#include "BehaviorTree/BehaviorTree.h"

ADeadCoastZombieAIController::ADeadCoastZombieAIController()
{
	bWantsPlayerState = false;
}

void ADeadCoastZombieAIController::OnPossess(APawn* InPawn)
{
	Super::OnPossess(InPawn);

	if (BehaviorTreeAsset)
	{
		RunBehaviorTree(BehaviorTreeAsset);
	}
	else
	{
		UE_LOG(LogTemp, Warning, TEXT("ADeadCoastZombieAIController (%s): BehaviorTreeAsset atanmamış — BP'de atayın."),
			*GetNameSafe(InPawn));
	}
}
