class_name PlayerController
extends Node
## Reads the keyboard and drives a `Car`, then parks the chase camera behind it.
##
## The car never calls Input: it only sees `throttle_input`, `steer_input` and
## `handbrake`. That is why the traffic AI can drive the exact same car.

@export var camera_pivot: Node3D
@export_range(1.0, 20.0, 0.5) var camera_lerp := 6.0
@export_range(4.0, 16.0, 0.5) var camera_distance := 8.5
@export_range(1.0, 8.0, 0.1) var camera_height := 3.4
## How much the camera widens with speed (0 = fixed FOV).
@export_range(0.0, 22.0, 1.0) var fov_boost := 12.0
## Extra look-behind while reversing.
@export var reverse_look := true

var car: Car = null
var controls_enabled := true
var _camera: Camera3D = null
var _look := Vector3.ZERO


func attach_to(new_car: Car) -> void:
    car = new_car
    if car == null:
        return
    car.is_player = true
    GameState.player = car
    GameState.register_vehicle(car)
    GameState.vehicle_changed.emit(car, car.speed_kmh)
    if camera_pivot != null:
        camera_pivot.top_level = true
        _camera = camera_pivot.get_node_or_null("Camera3D") as Camera3D
        camera_pivot.global_position = _wanted_position()
        _look = car.global_position + Vector3.UP * 1.1
        camera_pivot.look_at(_look, Vector3.UP)


func set_controls_enabled(value: bool) -> void:
    controls_enabled = value
    if car != null and is_instance_valid(car) and not value:
        car.throttle_input = 0.0
        car.steer_input = 0.0
        car.handbrake = false


func _physics_process(_delta: float) -> void:
    if car == null or not is_instance_valid(car):
        return
    if not controls_enabled:
        return
    var throttle := Input.get_action_strength("move_forward") - Input.get_action_strength("move_back")
    var steer := Input.get_action_strength("steer_right") - Input.get_action_strength("steer_left")
    car.throttle_input = throttle
    car.steer_input = steer
    car.handbrake = Input.is_action_pressed("handbrake")


func _process(delta: float) -> void:
    if car == null or not is_instance_valid(car) or camera_pivot == null:
        return

    var behind := 1.0
    if reverse_look and car.speed_kmh > 6.0 and car.is_reversing():
        behind = -0.4

    var wanted := _wanted_position(behind)
    # the camera follows quickly but never snaps, so hits feel physical
    var t := clampf(camera_lerp * delta, 0.0, 1.0)
    camera_pivot.global_position = camera_pivot.global_position.lerp(wanted, t)

    var look_target := car.global_position + Vector3.UP * 1.15 + car.velocity * 0.06
    _look = _look.lerp(look_target, clampf(9.0 * delta, 0.0, 1.0))
    if camera_pivot.global_position.distance_to(_look) > 0.05:
        camera_pivot.look_at(_look, Vector3.UP)

    if _camera != null:
        var speed_ratio := clampf(car.speed_kmh / 200.0, 0.0, 1.0)
        _camera.fov = lerpf(_camera.fov, 70.0 + fov_boost * speed_ratio, clampf(3.0 * delta, 0.0, 1.0))


func _wanted_position(behind: float = 1.0) -> Vector3:
    if car == null:
        return Vector3.ZERO
    var offset := Vector3(0.0, camera_height, camera_distance * behind)
    return car.global_transform * offset


func reset_car(transform_to: Transform3D) -> void:
    if car != null and is_instance_valid(car):
        car.respawn_at(transform_to)
        if camera_pivot != null:
            camera_pivot.global_position = _wanted_position()


## Test hook.
func current_car() -> Car:
    return car
