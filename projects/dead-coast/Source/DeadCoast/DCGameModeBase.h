#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "DCGameModeBase.generated.h"

/** DEAD COAST oyun modu — varsayılan pawn DCCharacter, HUD BP'de atanır. */
UCLASS()
class DEADCOAST_API ADeadCoastGameModeBase : public AGameModeBase
{
	GENERATED_BODY()

public:
	ADeadCoastGameModeBase();
};
