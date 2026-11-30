using UnrealBuildTool;

public class DeadCoastEditorTarget : TargetRules
{
	public DeadCoastEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("DeadCoast");
	}
}
