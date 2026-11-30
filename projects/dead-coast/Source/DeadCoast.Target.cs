using UnrealBuildTool;

public class DeadCoastTarget : TargetRules
{
	public DeadCoastTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("DeadCoast");
	}
}
