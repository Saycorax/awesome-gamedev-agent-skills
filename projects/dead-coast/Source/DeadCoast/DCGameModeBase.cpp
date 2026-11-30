#include "DCGameModeBase.h"
#include "DCCharacter.h"

ADeadCoastGameModeBase::ADeadCoastGameModeBase()
{
	DefaultPawnClass = ADeadCoastCharacter::StaticClass();
}
