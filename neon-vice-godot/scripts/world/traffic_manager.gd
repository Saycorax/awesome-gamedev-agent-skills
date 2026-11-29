class_name TrafficManager
extends Node3D
## Spawns and recycles traffic cars around the player so the streets never look
## empty and the scene never grows without limit.

@export var car_scene: PackedScene = preload("res://scenes/vehicles/traffic_car.tscn")
@export var max_cars: int = 12
@export var spawn_radius: float = 90.0
@export var despawn_radius: float = 170.0
@export var park_count: int = 8

const TAXI := preload("res://data/vehicle_taxi.tres")
const SPORTS := preload("res://data/vehicle_sports.tres")

var _spawn_timer := 0.0
var _district_half := 120.0
var _spawn_centre := Vector3.ZERO


func setup(spawn_centre: Vector3, district_half: float) -> void:
    _district_half = district_half
    _spawn_centre = spawn_centre
    for i in range(park_count):
        _spawn_parked(i)
    for i in range(4):
        _spawn_moving()


func _process(delta: float) -> void:
    var p := _player_position()
    _spawn_timer -= delta
    if _spawn_timer > 0.0:
        return
    _spawn_timer = 1.5

    for child in get_children():
        if child is Node3D and child.has_meta("traffic"):
            var n := child as Node3D
            if n.global_position.distance_to(p) > despawn_radius:
                n.queue_free()
    if get_child_count() < max_cars:
        _spawn_moving()


func _spawn_moving() -> void:
    var car := _instantiate_car()
    if car == null:
        return
    add_child(car)
    car.set_meta("traffic", true)
    var angle := randf() * TAU
    var radius := randf_range(spawn_radius * 0.55, spawn_radius)
    var cell := 72.0
    var x := clampf(snappedf(_spawn_centre.x + cos(angle) * radius, cell), -_district_half + 8.0, _district_half - 8.0)
    var z := clampf(snappedf(_spawn_centre.z + sin(angle) * radius, cell), -_district_half + 8.0, _district_half - 8.0)
    car.global_position = Vector3(x, 1.2, z)
    car.rotation.y = [0.0, PI * 0.5, PI, PI * 1.5][randi() % 4]


func _spawn_parked(index: int) -> void:
    var car := _instantiate_car()
    if car == null:
        return
    add_child(car)
    car.set_meta("traffic", true)
    car.active = false
    var cell := 72.0
    var ring := 1 + index % 3
    var angle := TAU * (float(index) / float(maxi(park_count, 1)))
    car.global_position = Vector3(cos(angle) * cell * ring + 5.0, 1.0, sin(angle) * cell * ring)
    car.rotation.y = snappedf(angle, PI * 0.5)


func _instantiate_car() -> TrafficCar:
    if car_scene == null:
        return null
    var node := car_scene.instantiate()
    var car := node as TrafficCar
    if car == null:
        node.queue_free()
        return null
    car.data = TAXI if randf() < 0.5 else SPORTS
    return car


func _player_position() -> Vector3:
    var p: Node3D = GameState.player
    if p != null and is_instance_valid(p):
        return p.global_position
    return _spawn_centre
