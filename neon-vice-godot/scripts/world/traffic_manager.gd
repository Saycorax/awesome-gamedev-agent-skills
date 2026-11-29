class_name TrafficManager
extends Node3D
## Spawns traffic on the road grid around the player and recycles it so the
## scene never grows without limit.
##
## Everything is grid-aware: cars appear on lane centres (never inside a
## building) and are placed with one rotation for the direction they face.

@export var car_scene: PackedScene = preload("res://scenes/vehicles/traffic_car.tscn")
@export var max_moving: int = 14
@export var spawn_radius: float = 110.0
@export var despawn_radius: float = 190.0
@export var park_count: int = 10

const TAXI := preload("res://data/vehicle_taxi.tres")
const SPORTS := preload("res://data/vehicle_sports.tres")

var _spawn_timer := 0.0
var _district_half := 120.0
var _cell := 82.0
var _lane := 4.5


func setup(spawn_centre: Vector3, district_half: float, cell: float = 82.0, road_width: float = 18.0) -> void:
    _district_half = district_half
    _cell = cell
    _lane = road_width * 0.25
    for i in range(park_count):
        _spawn_parked(i)
    for i in range(6):
        _spawn_moving(spawn_centre)


func _process(delta: float) -> void:
    var p := _player_position()
    _spawn_timer -= delta
    if _spawn_timer > 0.0:
        return
    _spawn_timer = 1.5

    var moving := 0
    for child in get_children():
        if child is TrafficCar and child.has_meta("moving"):
            moving += 1
            var n := child as TrafficCar
            if n.global_position.distance_to(p) > despawn_radius:
                n.queue_free()
                moving -= 1
                continue
            # a car that somehow ends up on its side is put back on its wheels
            if n.global_transform.basis.y.y < 0.3:
                n.queue_free()
                moving -= 1
    if moving < max_moving:
        _spawn_moving(p)


## Spawns a car on a lane centre at a random distance around `around`.
func _spawn_moving(around: Vector3) -> void:
    var car := _instantiate_car()
    if car == null:
        return
    add_child(car)
    car.set_meta("moving", true)

    var axis_x := randf() < 0.5
    var line := roundf(randf_range(-_district_half, _district_half) / _cell) * _cell
    var along := randf_range(-_district_half + 8.0, _district_half - 8.0)
    var dir_sign := 1.0 if randf() < 0.5 else -1.0

    # heading: yaw = 0 looks down -Z, yaw = -PI/2 looks down +X
    var yaw := 0.0
    if axis_x:
        yaw = -PI * 0.5 * dir_sign
    else:
        yaw = 0.0 if dir_sign > 0.0 else PI

    # right of the heading = (-fwd.z, 0, fwd.x); keep to that side of the line
    var fwd := Vector3(-sin(yaw), 0.0, -cos(yaw))
    var right := Vector3(-fwd.z, 0.0, fwd.x)

    var base := Vector3(along, 0.0, line) if axis_x else Vector3(line, 0.0, along)
    var pos := base + right * _lane

    # never drop a car on top of the player
    if pos.distance_to(around) < 22.0:
        car.queue_free()
        return

    car.respawn_at(Transform3D(Basis(Vector3.UP, yaw), pos))


func _spawn_parked(index: int) -> void:
    var car := _instantiate_car()
    if car == null:
        return
    add_child(car)
    car.set_meta("parked", true)
    var axis_x := index % 2 == 0
    var line := roundf(randf_range(-_district_half, _district_half) / _cell) * _cell
    var along := randf_range(-_district_half + 8.0, _district_half - 8.0)
    var side := 1.0 if index % 2 == 0 else -1.0
    # park against the kerb: the road is 4·_lane wide, so 1.8·_lane keeps the
    # car fully on the asphalt instead of up on the pavement
    var kerb := _lane * 1.8 * side
    var pos := Vector3(along, 0.0, line + kerb) if axis_x else Vector3(line + kerb, 0.0, along)
    var yaw := -PI * 0.5 if axis_x else 0.0
    car.respawn_at(Transform3D(Basis(Vector3.UP, yaw), pos))
    car.set_active(false)


func _instantiate_car() -> TrafficCar:
    if car_scene == null:
        return null
    var node := car_scene.instantiate()
    var car := node as TrafficCar
    if car == null:
        node.queue_free()
        return null
    car.data = TAXI if randf() < 0.55 else SPORTS
    return car


func _player_position() -> Vector3:
    var p: Node3D = GameState.player
    if p != null and is_instance_valid(p):
        return p.global_position
    return Vector3.ZERO
