class_name CityBuilder
extends Node3D
## One district, generated from primitives in ~150 ms.
##
## Layout: a square road grid with blocks in between. Blocks hold a sidewalk
## slab plus 1-3 towers with window bands, a neon strip and a rooftop cap.
## Collision is real (StaticBody3D), so driving into a tower stops the car.
##
## Tune the exported values instead of editing the code; everything below reads
## from them.

@export_range(3, 7) var grid_size: int = 4
@export var block_size: float = 64.0
@export var road_width: float = 18.0
@export var building_height_range := Vector2(12.0, 52.0)
@export var sidewalk_height := 0.18
@export var seed_value: int = 20261129
@export var neon_palette: Array[Color] = [
    Color(1.0, 0.18, 0.58),
    Color(0.13, 0.9, 1.0),
    Color(1.0, 0.82, 0.36),
    Color(0.72, 0.4, 1.0),
]

const ROAD_COLOR := Color(0.12, 0.115, 0.15)
const SIDEWALK_COLOR := Color(0.26, 0.25, 0.33)

var cell: float
var half_extent: float

var _rng := RandomNumberGenerator.new()
var _dash_mesh: BoxMesh
var _dash_material: StandardMaterial3D


func _ready() -> void:
    _rng.seed = seed_value
    cell = block_size + road_width
    half_extent = grid_size * cell * 0.5
    _build_ground()
    _build_blocks()
    _build_street_lights()
    _build_crosswalks()
    _build_skyline()
    _build_spawn_markers()


# ------------------------------------------------------------------ ground
func _build_ground() -> void:
    var ground := StaticBody3D.new()
    ground.name = "Ground"
    ground.collision_layer = 1
    ground.collision_mask = 0
    add_child(ground)

    var shape := CollisionShape3D.new()
    var box := BoxShape3D.new()
    box.size = Vector3(1600.0, 1.0, 1600.0)
    shape.shape = box
    shape.position.y = -0.5
    ground.add_child(shape)

    var mesh := MeshInstance3D.new()
    var plane := PlaneMesh.new()
    plane.size = Vector2(1600.0, 1600.0)
    plane.subdivide_width = 8
    plane.subdivide_depth = 8
    mesh.mesh = plane
    var mat := StandardMaterial3D.new()
    mat.albedo_color = ROAD_COLOR
    mat.roughness = 0.38          # wet-looking asphalt: catches the neon
    mat.metallic = 0.45
    mat.metallic_specular = 0.6
    mesh.material_override = mat
    ground.add_child(mesh)

    _build_lane_markings()


func _build_lane_markings() -> void:
    _dash_mesh = BoxMesh.new()
    _dash_mesh.size = Vector3(0.32, 0.03, 3.0)
    _dash_material = StandardMaterial3D.new()
    _dash_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    _dash_material.albedo_color = Color(1.0, 0.92, 0.7)
    _dash_material.emission_enabled = true
    _dash_material.emission = Color(1.0, 0.88, 0.6)
    _dash_material.emission_energy_multiplier = 0.6

    for i in range(-grid_size, grid_size + 1):
        var line := i * cell
        var d := -half_extent + road_width * 0.5
        while d < half_extent - road_width * 0.5:
            _dash(Vector3(line, 0.02, d), 0.0)
            _dash(Vector3(d, 0.02, line), 90.0)
            d += 7.0


func _dash(pos: Vector3, yaw_deg: float) -> void:
    var m := MeshInstance3D.new()
    m.mesh = _dash_mesh
    m.material_override = _dash_material
    m.position = pos
    m.rotation_degrees.y = yaw_deg
    add_child(m)


# ------------------------------------------------------------------ blocks
func _build_blocks() -> void:
    for ix in range(grid_size):
        for iz in range(grid_size):
            var centre := Vector3(
                -half_extent + cell * 0.5 + ix * cell,
                0.0,
                -half_extent + cell * 0.5 + iz * cell
            )
            _build_block(centre)


func _build_block(centre: Vector3) -> void:
    # --- sidewalk slab (also the collision the car bumps over)
    var slab := StaticBody3D.new()
    slab.collision_layer = 1
    slab.collision_mask = 0
    slab.position = centre + Vector3(0, sidewalk_height * 0.5, 0)
    add_child(slab)

    var slab_shape := CollisionShape3D.new()
    var slab_box := BoxShape3D.new()
    slab_box.size = Vector3(block_size, sidewalk_height, block_size)
    slab_shape.shape = slab_box
    slab.add_child(slab_shape)

    var slab_mesh := MeshInstance3D.new()
    var slab_box_mesh := BoxMesh.new()
    slab_box_mesh.size = Vector3(block_size, sidewalk_height, block_size)
    slab_mesh.mesh = slab_box_mesh
    var slab_mat := StandardMaterial3D.new()
    slab_mat.albedo_color = SIDEWALK_COLOR
    slab_mat.roughness = 0.95
    slab_mesh.material_override = slab_mat
    slab.add_child(slab_mesh)

    # --- kerb trim so the sidewalk edge reads at speed
    var kerb_mat := StandardMaterial3D.new()
    kerb_mat.albedo_color = Color(0.55, 0.53, 0.62)
    kerb_mat.roughness = 0.8
    for side in [-1.0, 1.0]:
        var kerb := MeshInstance3D.new()
        var kerb_mesh := BoxMesh.new()
        kerb_mesh.size = Vector3(block_size + 0.4, 0.06, 0.4)
        kerb.mesh = kerb_mesh
        kerb.material_override = kerb_mat
        kerb.position = Vector3(0, 0.03, side * block_size * 0.5)
        slab.add_child(kerb)

    # --- towers
    var count := 1 if _rng.randf() < 0.4 else 2
    for n in range(count):
        var offset := Vector3.ZERO
        if count > 1:
            offset = Vector3(_rng.randf_range(-0.2, 0.2) * block_size, 0.0, _rng.randf_range(-0.2, 0.2) * block_size)
        _build_tower(centre + offset, count)


func _build_tower(base: Vector3, siblings: int) -> void:
    var footprint := block_size * (0.5 if siblings > 1 else 0.68)
    var w := footprint * _rng.randf_range(0.8, 1.05)
    var d := footprint * _rng.randf_range(0.8, 1.05)
    var h := _rng.randf_range(building_height_range.x, building_height_range.y)

    var tower := StaticBody3D.new()
    tower.collision_layer = 1
    tower.collision_mask = 0
    tower.position = base + Vector3(0, h * 0.5, 0)
    add_child(tower)

    var shape := CollisionShape3D.new()
    var box := BoxShape3D.new()
    box.size = Vector3(w, h, d)
    shape.shape = box
    tower.add_child(shape)

    var body := MeshInstance3D.new()
    var body_mesh := BoxMesh.new()
    body_mesh.size = Vector3(w, h, d)
    body.mesh = body_mesh
    var body_mat := StandardMaterial3D.new()
    var shade := _rng.randf_range(0.16, 0.32)
    body_mat.albedo_color = Color(shade * 0.85, shade * 0.8, shade * 1.35)
    body_mat.roughness = 0.55
    body_mat.metallic = 0.4
    body.material_override = body_mat
    tower.add_child(body)

    # --- lit window bands on two faces (emission, no textures needed)
    var window_mat := StandardMaterial3D.new()
    window_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    var lit_warm := _rng.randf() < 0.55
    window_mat.albedo_color = Color(1.0, 0.86, 0.62) if lit_warm else Color(0.62, 0.9, 1.0)
    window_mat.emission_enabled = true
    window_mat.emission = window_mat.albedo_color
    window_mat.emission_energy_multiplier = 1.1

    var band_count := int(clampf(h / 6.0, 2.0, 12.0))
    for b in range(band_count):
        var y := (float(b) + 0.6) / float(band_count) * h - h * 0.5
        if _rng.randf() < 0.35:
            continue
        for side in [-1.0, 1.0]:
            var band := MeshInstance3D.new()
            var band_mesh := BoxMesh.new()
            band_mesh.size = Vector3(w * 0.72, 0.5, 0.06)
            band.mesh = band_mesh
            band.material_override = window_mat
            band.position = Vector3(0, y, side * (d * 0.5 + 0.04))
            tower.add_child(band)
        var side_band := MeshInstance3D.new()
        var side_mesh := BoxMesh.new()
        side_mesh.size = Vector3(0.06, 0.5, d * 0.72)
        side_band.mesh = side_mesh
        side_band.material_override = window_mat
        side_band.position = Vector3(w * 0.5 + 0.04, y, 0)
        tower.add_child(side_band)

    # --- neon corner strip + glow light
    if _rng.randf() < 0.85:
        var neon: Color = neon_palette[_rng.randi() % neon_palette.size()]
        var strip := MeshInstance3D.new()
        var strip_mesh := BoxMesh.new()
        strip_mesh.size = Vector3(0.18, h * 0.92, 0.18)
        strip.mesh = strip_mesh
        var strip_mat := StandardMaterial3D.new()
        strip_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
        strip_mat.albedo_color = neon
        strip_mat.emission_enabled = true
        strip_mat.emission = neon
        strip_mat.emission_energy_multiplier = 3.0
        strip.material_override = strip_mat
        strip.position = Vector3(w * 0.5 - 0.24, 0.0, d * 0.5 - 0.24)
        tower.add_child(strip)

        var glow := OmniLight3D.new()
        glow.light_color = neon
        glow.light_energy = 2.2
        glow.omni_range = 16.0
        glow.position = Vector3(w * 0.5, -h * 0.3, d * 0.5)
        tower.add_child(glow)

    # --- rooftop cap
    if h > 20.0:
        var cap := MeshInstance3D.new()
        var cap_mesh := BoxMesh.new()
        cap_mesh.size = Vector3(w * 1.03, 0.7, d * 1.03)
        cap.mesh = cap_mesh
        var cap_mat := StandardMaterial3D.new()
        cap_mat.albedo_color = Color(0.1, 0.09, 0.13)
        cap_mat.roughness = 0.9
        cap.material_override = cap_mat
        cap.position = Vector3(0, h * 0.5, 0)
        tower.add_child(cap)


# ------------------------------------------------------------------ street
func _build_street_lights() -> void:
    var pole_mesh := CylinderMesh.new()
    pole_mesh.top_radius = 0.1
    pole_mesh.bottom_radius = 0.14
    pole_mesh.height = 6.4
    var pole_mat := StandardMaterial3D.new()
    pole_mat.albedo_color = Color(0.22, 0.21, 0.27)
    pole_mat.metallic = 0.6
    pole_mat.roughness = 0.5

    var head_mesh := BoxMesh.new()
    head_mesh.size = Vector3(0.9, 0.16, 0.42)
    var head_mat := StandardMaterial3D.new()
    head_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    head_mat.albedo_color = Color(1.0, 0.88, 0.65)
    head_mat.emission_enabled = true
    head_mat.emission = Color(1.0, 0.86, 0.6)
    head_mat.emission_energy_multiplier = 2.6

    for i in range(-grid_size, grid_size + 1):
        for j in range(-grid_size, grid_size + 1):
            if _rng.randf() < 0.4:
                continue
            var pos := Vector3(i * cell + road_width * 0.62, 0.0, j * cell + road_width * 0.62)
            var pole := MeshInstance3D.new()
            pole.mesh = pole_mesh
            pole.material_override = pole_mat
            pole.position = pos + Vector3(0, 3.2, 0)
            add_child(pole)

            var head := MeshInstance3D.new()
            head.mesh = head_mesh
            head.material_override = head_mat
            head.position = pos + Vector3(-0.5, 6.4, 0)
            add_child(head)

            var light := OmniLight3D.new()
            light.light_color = Color(1.0, 0.8, 0.55)
            light.light_energy = 3.0
            light.omni_range = 18.0
            light.position = pos + Vector3(-0.5, 6.1, 0)
            add_child(light)


# ------------------------------------------------------------------ detail
## Crosswalk stripes on the four approaches to every intersection.
func _build_crosswalks() -> void:
    var mat := StandardMaterial3D.new()
    mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    mat.albedo_color = Color(0.86, 0.86, 0.9)
    var stripe := BoxMesh.new()
    stripe.size = Vector3(0.5, 0.02, 3.0)

    var steps := int(roundf(half_extent / cell))
    for ix in range(-steps, steps + 1):
        for iz in range(-steps, steps + 1):
            var cx := ix * cell
            var cz := iz * cell
            for d in range(-2, 3):
                for side in [-1.0, 1.0]:
                    var a := MeshInstance3D.new()
                    a.mesh = stripe
                    a.material_override = mat
                    a.position = Vector3(cx + d * 1.0, 0.021, cz + side * (road_width * 0.5 + 2.2))
                    add_child(a)
                    var b := MeshInstance3D.new()
                    b.mesh = stripe
                    b.material_override = mat
                    b.rotation_degrees.y = 90.0
                    b.position = Vector3(cx + side * (road_width * 0.5 + 2.2), 0.021, cz + d * 1.0)
                    add_child(b)


## Distant towers outside the drivable grid: silhouettes that make the city feel
## like it continues past the map edge. No collision, no lights.
func _build_skyline() -> void:
    var mat := StandardMaterial3D.new()
    mat.albedo_color = Color(0.09, 0.08, 0.14)
    mat.roughness = 0.7
    var lit := StandardMaterial3D.new()
    lit.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    lit.albedo_color = Color(0.55, 0.62, 1.0)
    lit.emission_enabled = true
    lit.emission = Color(0.45, 0.55, 1.0)
    lit.emission_energy_multiplier = 0.7

    var outer := half_extent + 60.0
    for i in range(70):
        var angle := _rng.randf() * TAU
        var radius := _rng.randf_range(outer, outer + 260.0)
        var h := _rng.randf_range(25.0, 95.0)
        var w := _rng.randf_range(10.0, 26.0)
        var tower := MeshInstance3D.new()
        var mesh := BoxMesh.new()
        mesh.size = Vector3(w, h, w * _rng.randf_range(0.7, 1.4))
        tower.mesh = mesh
        tower.material_override = mat
        tower.position = Vector3(cos(angle) * radius, h * 0.5, sin(angle) * radius)
        tower.rotation_degrees.y = _rng.randf_range(0.0, 90.0)
        add_child(tower)
        if _rng.randf() < 0.5:
            var band := MeshInstance3D.new()
            var band_mesh := BoxMesh.new()
            band_mesh.size = Vector3(w * 0.8, 1.0, w * 1.02)
            band.mesh = band_mesh
            band.material_override = lit
            band.position = tower.position + Vector3(0, h * _rng.randf_range(-0.3, 0.35), 0)
            band.rotation_degrees.y = tower.rotation_degrees.y
            add_child(band)


# ------------------------------------------------------------------ jobs
func _build_spawn_markers() -> void:
    # every marker sits on a road line (multiples of `cell`), never in a block
    var lane := road_width * 0.25
    var spots := [
        Vector3(0.0, 0, cell * 0.5),
        Vector3(cell, 0, lane),
        Vector3(-cell, 0, -cell),
        Vector3(lane, 0, -cell * 1.5),
        Vector3(0.0, 0, cell * 1.5),
    ]
    for p in spots:
        var marker := Marker3D.new()
        marker.name = "JobPoint"
        marker.position = p
        marker.add_to_group("job_point")
        add_child(marker)


## Where the player starts: in the middle of a road (never inside a block), in
## the right-hand lane, facing -Z so the chase camera is also over the road.
func spawn_transform() -> Transform3D:
    var lane := road_width * 0.25          # +X lane when facing -Z
    return Transform3D(Basis.IDENTITY, Vector3(lane, 0.25, half_extent * 0.35))
