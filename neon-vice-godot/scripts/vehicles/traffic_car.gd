class_name TrafficCar
extends Car
## The same Car, driven by a tiny lane-following AI.
##
## There is no navigation mesh. The AI looks at the city grid, works out which
## road line it is on, aims at a point 16 m ahead in the right-hand lane, and
## now and then turns 90° at an intersection. One cross product per frame.

@export var cruise_kmh := 42.0

var _dir := Vector3.FORWARD          # cardinal travel direction
var _dir_ready := false
var _turn_lock := 0.0


func _ready() -> void:
    super._ready()
    active = true
    is_player = false
    var dirs := [Vector3.RIGHT, Vector3.LEFT, Vector3.BACK, Vector3.FORWARD]
    _dir = dirs[randi() % dirs.size()]
    _turn_lock = randf_range(0.5, 2.5)


func _physics_process(delta: float) -> void:
    _turn_lock = maxf(_turn_lock - delta, 0.0)
    if active:
        _think()
    super._physics_process(delta)


func _think() -> void:
    var builder := get_tree().get_first_node_in_group("city_builder")
    if builder == null:
        return
    var cell: float = builder.cell
    var half: float = builder.half_extent
    var lane_off: float = builder.road_width * 0.25

    # first frame: adopt whatever direction the spawner put us in, so the car
    # never starts by doing a U-turn in the middle of the road
    if not _dir_ready:
        _dir_ready = true
        var ahead := -global_transform.basis.z
        _dir = Vector3(roundf(ahead.x), 0.0, roundf(ahead.z))
        if _dir.length_squared() < 0.5:
            _dir = Vector3.FORWARD

    var pos := global_position
    var along_x := absf(_dir.x) > 0.5
    # the road line we travel on runs parallel to our direction
    var line := roundf((pos.z if along_x else pos.x) / cell) * cell
    var off_line := absf((pos.z if along_x else pos.x) - line)
    # right-hand side of the heading: forward is -Z, so right = (-fwd.z, 0, fwd.x)
    var fwd := Vector3(-sin(rotation.y), 0.0, -cos(rotation.y))
    var right := Vector3(-fwd.z, 0.0, fwd.x)

    # target: 16 m ahead, in the right-hand lane of this road
    var target := pos + _dir * 16.0
    if along_x:
        target.z = line + right.z * lane_off
    else:
        target.x = line + right.x * lane_off

    # turn at the middle of an intersection, sometimes
    var near_intersection := absf(pos.x / cell - roundf(pos.x / cell)) < 0.18 \
        and absf(pos.z / cell - roundf(pos.z / cell)) < 0.18
    if _turn_lock <= 0.0 and off_line < 3.0 and near_intersection and randf() < 0.5:
        _turn_lock = 2.2
        _dir = Vector3(-_dir.z, 0.0, _dir.x) if randf() < 0.5 else Vector3(_dir.z, 0.0, -_dir.x)
        return

    # heading error: +ve means the target is to our right, which is a right
    # turn, which is +steer_input ("D")
    var local := global_transform.affine_inverse() * target
    var error := atan2(local.x, -local.z)
    steer_input = clampf(error * 1.8, -1.0, 1.0)
    var wanted := cruise_kmh * (1.0 if absf(error) < 0.30 else 0.55)
    throttle_input = clampf((wanted - speed_kmh) * 0.15, -1.0, 1.0)
    handbrake = false

    # never leave the district: turn back toward the middle
    if absf(pos.x) > half - 8.0 or absf(pos.z) > half - 8.0:
        var back := Vector3(-pos.x, 0.0, -pos.z).normalized()
        _dir = Vector3(roundf(back.x), 0.0, roundf(back.z))
        if _dir == Vector3.ZERO:
            _dir = Vector3.FORWARD
        _turn_lock = 1.5
