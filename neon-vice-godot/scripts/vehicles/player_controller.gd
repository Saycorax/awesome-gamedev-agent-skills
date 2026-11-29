class_name PlayerController
extends Node
## Reads input and drives a `Car`. Kept separate from the car so an AI can write
## the same three fields and the car never knows who is driving.
##
## Put this node next to the CameraPivot in main.tscn and call
## `attach_to(car)` once the car exists.

@export var camera_pivot: Node3D
@export_range(1.0, 12.0, 0.1) var camera_lerp := 5.0
@export var camera_distance := 8.5
@export var camera_height := 3.2

var car: Car = null
var controls_enabled := true


func attach_to(new_car: Car) -> void:
    car = new_car
    if car == null:
        return
    car.is_player = true
    GameState.player = car
    GameState.register_vehicle(car)
    if camera_pivot != null:
        camera_pivot.top_level = true
        camera_pivot.global_position = car.global_transform * Vector3(0, camera_height, camera_distance)


func set_controls_enabled(value: bool) -> void:
    controls_enabled = value
    if car != null and not value:
        car.throttle_input = 0.0
        car.steer_input = 0.0
        car.handbrake = false


func _physics_process(_delta: float) -> void:
    if car == null or not is_instance_valid(car):
        return
    if not controls_enabled:
        return
    car.throttle_input = Input.get_action_strength("move_forward") - Input.get_action_strength("move_back")
    car.steer_input = Input.get_action_strength("steer_right") - Input.get_action_strength("steer_left")
    car.handbrake = Input.is_action_pressed("handbrake")
    GameState.report_speed(car.speed_kmh)


func _process(delta: float) -> void:
    if car == null or not is_instance_valid(car) or camera_pivot == null:
        return
    var behind := car.global_transform * Vector3(0.0, camera_height, camera_distance)
    var t := clampf(camera_lerp * delta, 0.0, 1.0)
    camera_pivot.global_position = camera_pivot.global_position.lerp(behind, t)
    var look_at := car.global_transform * Vector3(0.0, 1.1, -2.0)
    if camera_pivot.global_position.distance_to(look_at) > 0.05:
        camera_pivot.look_at(look_at, Vector3.UP)


func reset_car(transform_to: Transform3D) -> void:
    if car != null and is_instance_valid(car):
        car.respawn_at(transform_to)
