class_name NeonAtmosphere
extends WorldEnvironment
## Sunset look: gradient sky, warm low sun, magenta fog and glow.
##
## Tune the exported colours rather than editing code; every value here maps to
## something you can see in the editor's Environment inspector.

@export var sky_top := Color(0.07, 0.04, 0.18)
@export var sky_horizon := Color(1.0, 0.47, 0.3)
@export var ground_horizon := Color(0.25, 0.07, 0.2)
@export var fog_color := Color(0.42, 0.16, 0.36)
@export_range(0.0, 0.02, 0.0005) var fog_density := 0.0035
@export_range(0.0, 3.0, 0.05) var glow_strength := 1.1


func _ready() -> void:
    environment = _make_environment()


func _make_environment() -> Environment:
    var env := Environment.new()

    # --- sky: a two-stop gradient, cheap and readable at night
    var sky := Sky.new()
    var sky_mat := ProceduralSkyMaterial.new()
    sky_mat.sky_top_color = sky_top
    sky_mat.sky_horizon_color = sky_horizon
    sky_mat.sky_energy_multiplier = 1.1
    sky_mat.ground_bottom_color = Color(0.03, 0.02, 0.05)
    sky_mat.ground_horizon_color = ground_horizon
    sky_mat.sun_angle_max = 26.0
    sky_mat.sun_curve = 0.18
    sky.sky_material = sky_mat
    env.sky = sky
    env.background_mode = Environment.BG_SKY

    # --- ambient: cool bounce from the sky, warm bounce from the street
    env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
    env.ambient_light_energy = 0.65
    env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY

    # --- sun: low, warm, long shadows
    env.tonemap_mode = Environment.TONE_MAPPER_ACES
    env.tonemap_exposure = 1.05

    # --- fog and glow give the neon its halo
    env.fog_enabled = true
    env.fog_light_color = fog_color
    env.fog_density = fog_density
    env.fog_sky_affect = 0.4

    env.glow_enabled = true
    env.glow_intensity = glow_strength
    env.glow_bloom = 0.12
    env.glow_hdr_threshold = 0.85
    env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT

    env.ssao_enabled = true
    env.ssao_radius = 1.8
    env.ssao_intensity = 1.6

    # --- wet streets: screen-space reflections sell the rain-slicked look
    env.ssr_enabled = true
    env.ssr_max_steps = 48
    env.ssr_fade_in = 0.2
    env.ssr_fade_out = 2.0

    env.adjustment_enabled = true
    env.adjustment_contrast = 1.06
    env.adjustment_saturation = 1.12

    return env
