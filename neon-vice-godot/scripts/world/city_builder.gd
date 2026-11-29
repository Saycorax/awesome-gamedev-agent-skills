class_name CityBuilder
extends Node3D
## Builds one district out of primitives: a road grid, sidewalk blocks, neon
## towers, street lamps and palms. Buildings get real collision, so driving into
## one stops the car.
##
## Everything here is intentionally data-driven and small: tweak `grid_size`,
## `block_size` and the palettes at the top and the whole district reshapes.

@export_range(2, 9) var grid_size: int = 4
@export var block_size: float = 56.0
@export var road_width: float = 16.0
@export var building_height_range := Vector2(10.0, 46.0)
@export var seed_value: int = 20261129
@export var neon_palette: Array[Color] = [
    Color(1.0, 0.18, 0.58),
    Color(0.13, 0.9, 1.0),
    Color(1.0, 0.82, 0.36),
    Color(0.72, 0.4, 1.0),
]

const ROAD_MATERIAL_COLOR := Color(0.11, 0.1, 0.14)
const SIDEWALK_COLOR := Color(0.22, 0.2, 0.28)

var cell: float
var half_extent: float

var _rng := RandomNumberGenerator.new()


func _ready() -> void:
    _rng.seed = seed_value
    cell = block_size + road_width
    half_extent = grid_size * cell * 0.5
    _build_ground()
    _build_blocks()
    _build_street_furniture()
    _spawn_job_points()


func _build_ground() -> void:
    var ground := StaticBody3D.new()
    ground.name = "Ground"
    ground.collision_layer = 1
    ground.collision_mask = 0
    add_child(ground)

    var shape := CollisionShape3D.new()
    var box := BoxShape3D.new()
    box.size = Vector3(half_extent * 2.6, 1.0, half_extent * 2.6)
    shape.shape = box
    shape.position.y = -0.5
    ground.add_child(shape)

    var mesh := MeshInstance3D.new()
    var plane := PlaneMesh.new()
    plane.size = Vector2(half_extent * 2.6, half_extent * 2.6)
    mesh.mesh = plane
    var mat := StandardMaterial3D.new()
    mat.albedo_color = ROAD_MATERIAL_COLOR
    mat.roughness = 0.9
    mesh.material_override = mat
    ground.add_child(mesh)

    # lane dashes down the middle of every road
    var dash_mesh := BoxMesh.new()
    dash_mesh.size = Vector3(0.3, 0.02, 2.4)
    var dash_mat := StandardMaterial3D.new()
    dash_mat.albedo_color = Color(1.0, 0.93, 0.68)
    dash_mat.emission_enabled = true
    dash_mat.emission = Color(1.0, 0.9, 0.6)
    dash_mat.emission_energy_multiplier = 0.5
    dash_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    for i in range(-grid_size, grid_size + 1):
        var line_pos := i * cell
        var d := -half_extent
        while d < half_extent:
            _add_dash(dash_mesh, dash_mat, Vector3(line_pos, 0.02, d), Vector3(0, 0, 0))
            _add_dash(dash_mesh, dash_mat, Vector3(d, 0.02, line_pos), Vector3(0, 90, 0))
            d += 6.0


func _add_dash(mesh: Mesh, mat: Material, pos: Vector3, rot_deg: Vector3) -> void:
    var dash := MeshInstance3D.new()
    dash.mesh = mesh
    dash.material_override = mat
    dash.position = pos
    dash.rotation_degrees = rot_deg
    add_child(dash)


func _build_blocks() -> void:
    for ix in range(grid_size):
        for iz in range(grid_size):
            var center := Vector3(
                -half_extent + cell * 0.5 + ix * cell,
                0.0,
                -half_extent + cell * 0.5 + iz * cell
            )
            _build_block(center)


func _build_block(center: Vector3) -> void:
    # sidewalk slab
    var slab := StaticBody3D.new()
    slab.collision_layer = 1
    slab.collision_mask = 0
    slab.position = center + Vector3(0, 0.11, 0)
    add_child(slab)

    var slab_shape := CollisionShape3D.new()
    var slab_box := BoxShape3D.new()
    slab_box.size = Vector3(block_size, 0.22, block_size)
    slab_shape.shape = slab_box
    slab.add_child(slab_shape)

    var slab_mesh := MeshInstance3D.new()
    var slab_box_mesh := BoxMesh.new()
    slab_box_mesh.size = Vector3(block_size, 0.22, block_size)
    slab_mesh.mesh = slab_box_mesh
    var slab_mat := StandardMaterial3D.new()
    slab_mat.albedo_color = SIDEWALK_COLOR
    slab_mat.roughness = 0.95
    slab_mesh.material_override = slab_mat
    slab.add_child(slab_mesh)

    # one to four towers per block
    var count := 1 if _rng.randf() < 0.35 else _rng.randi_range(2, 3)
    for n in range(count):
        var offset := Vector3.ZERO
        if count > 1:
            offset = Vector3(
                _rng.randf_range(-0.24, 0.24) * block_size,
                0.0,
                _rng.randf_range(-0.24, 0.24) * block_size
            )
        _build_tower(center + offset, count)


func _build_tower(base: Vector3, siblings: int) -> void:
    var footprint := block_size * (0.42 if siblings > 1 else 0.62)
    var w := footprint * _rng.randf_range(0.75, 1.05)
    var d := footprint * _rng.randf_range(0.75, 1.05)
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

    var mesh := MeshInstance3D.new()
    var box_mesh := BoxMesh.new()
    box_mesh.size = Vector3(w, h, d)
    mesh.mesh = box_mesh
    var mat := StandardMaterial3D.new()
    var shade := _rng.randf_range(0.18, 0.34)
    mat.albedo_color = Color(shade * 0.8, shade * 0.72, shade * 1.25)
    mat.roughness = 0.6
    mat.metallic = 0.35
    mesh.material_override = mat
    tower.add_child(mesh)

    # neon corner strip
    if _rng.randf() < 0.8:
        var color: Color = neon_palette[_rng.randi() % neon_palette.size()]
        var strip := MeshInstance3D.new()
        var strip_mesh := BoxMesh.new()
        strip_mesh.size = Vector3(0.22, h * 0.9, 0.22)
        strip.mesh = strip_mesh
        var strip_mat := StandardMaterial3D.new()
        strip_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
        strip_mat.albedo_color = color
        strip_mat.emission_enabled = true
        strip_mat.emission = color
        strip_mat.emission_energy_multiplier = 2.5
        strip.material_override = strip_mat
        strip.position = Vector3(w * 0.5 - 0.3, 0.0, d * 0.5 - 0.3)
        tower.add_child(strip)

        var glow := OmniLight3D.new()
        glow.light_color = color
        glow.light_energy = 1.6
        glow.omni_range = 14.0
        glow.position = Vector3(w * 0.5, -h * 0.35, d * 0.5)
        tower.add_child(glow)


func _build_street_furniture() -> void:
    var lamp_mesh := CylinderMesh.new()
    lamp_mesh.top_radius = 0.12
    lamp_mesh.bottom_radius = 0.16
    lamp_mesh.height = 6.0
    var lamp_mat := StandardMaterial3D.new()
    lamp_mat.albedo_color = Color(0.25, 0.24, 0.3)

    var bulb_mesh := SphereMesh.new()
    bulb_mesh.radius = 0.32
    bulb_mesh.height = 0.64
    var bulb_mat := StandardMaterial3D.new()
    bulb_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    bulb_mat.albedo_color = Color(1.0, 0.86, 0.6)
    bulb_mat.emission_enabled = true
    bulb_mat.emission = Color(1.0, 0.82, 0.5)
    bulb_mat.emission_energy_multiplier = 2.0

    for i in range(-grid_size, grid_size + 1):
        for j in range(-grid_size, grid_size + 1):
            if _rng.randf() < 0.45:
                continue
            var pos := Vector3(i * cell + road_width * 0.62, 0.0, j * cell + road_width * 0.62)
            var lamp := MeshInstance3D.new()
            lamp.mesh = lamp_mesh
            lamp.material_override = lamp_mat
            lamp.position = pos + Vector3(0, 3.0, 0)
            add_child(lamp)

            var bulb := MeshInstance3D.new()
            bulb.mesh = bulb_mesh
            bulb.material_override = bulb_mat
            bulb.position = pos + Vector3(0, 6.1, 0)
            add_child(bulb)

            var light := OmniLight3D.new()
            light.light_color = Color(1.0, 0.8, 0.55)
            light.light_energy = 2.4
            light.omni_range = 16.0
            light.position = pos + Vector3(0, 5.6, 0)
            add_child(light)


## Marker positions the job system reads (group "job_point").
func _spawn_job_points() -> void:
    var spots := [
        Vector3(-cell * 1.2, 0, cell * 1.2),
        Vector3(cell * 1.15, 0, -cell * 0.8),
        Vector3(cell * 0.2, 0, -cell * 1.4),
        Vector3(-cell * 1.35, 0, -cell * 0.2),
        Vector3(cell * 1.3, 0, cell * 1.3),
    ]
    for p in spots:
        var marker := Marker3D.new()
        marker.name = "JobPoint"
        marker.position = p
        marker.add_to_group("job_point")
        add_child(marker)


## A sensible spawn on a road, facing the district centre.
func spawn_transform() -> Transform3D:
    # on the outermost road lane, pointing toward the district centre
    var lane := cell * (grid_size * 0.5 - 1.0)
    return Transform3D(Basis(Vector3.UP, PI), Vector3(0.0, 1.2, lane))
