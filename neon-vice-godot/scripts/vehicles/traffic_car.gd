class_name TrafficCar
extends Car
## Same car, driven by a tiny road-following AI.
##
## It does not pathfind: it picks the nearest lane centre, drives along that
## axis, and turns at intersections. That is enough to make the city feel
## alive, and it costs almost nothing.

@export var cruise_speed := 11.0
@export var turn_speed := 5.0

var _axis := 3          # 0 = +X, 1 = -X, 2 = +Z, 3 = -Z
var _turn_lock := 0.0


func _ready() -> void:
    super._ready()
    active = true
    _axis = [0, 1, 2, 3][randi() % 4]


func _physics_process(delta: float) -> void:
    if not active:
        return
    _turn_lock = maxf(_turn_lock - delta, 0.0)
    _drive(delta)
    super._physics_process(delta)


func _drive(_delta: float) -> void:
    var builder := get_tree().get_first_node_in_group("city_builder")
    if builder == null:
        return
    var cell: float = builder.cell
    var half: float = builder.half_extent
    var pos := global_position

    # distance to the nearest lane centre on each axis
    var lane_offset := 4.0
    var nearest_x := roundf(pos.x / cell) * cell
    var nearest_z := roundf(pos.z / cell) * cell

    var target := pos
    match _axis:
        0:
            target = Vector3(pos.x + 14.0, pos.y, nearest_z + lane_offset)
        1:
            target = Vector3(pos.x - 14.0, pos.y, nearest_z - lane_offset)
        2:
            target = Vector3(nearest_x + lane_offset, pos.y, pos.z + 14.0)
        3:
            target = Vector3(nearest_x - lane_offset, pos.y, pos.z - 14.0)

    # turn at an intersection, sometimes
    if _turn_lock <= 0.0 and absf(pos.x - nearest_x) < 4.0 and absf(pos.z - nearest_z) < 4.0:
        _turn_lock = 2.0
        if randf() < 0.45:
            _axis = (_axis + [1, 3][randi() % 2]) % 4
            return

    # steer toward the target point, speed by how sharp the turn is
    var local_target := to_local(target)
    var angle := atan2(local_target.x, -local_target.z)
    steer_input = clampf(-angle * 1.6, -1.0, 1.0)
    var sharp := absf(angle)
    throttle_input = 1.0 if sharp < 0.5 else 0.4
    if speed_kmh > cruise_speed * 3.6:
        throttle_input = 0.0
    handbrake = false

    # keep it inside the district and bouncing off the edge
    if absf(pos.x) > half or absf(pos.z) > half:
        var to_center := -pos
        steer_input = clampf(atan2(to_local(pos + to_center).x, 1.0), -1.0, 1.0)
        throttle_input = 0.8
