extends Node3D
## Wires the pieces together and owns the few gameplay actions that belong to
## "the world" rather than to the car or the HUD:
##   * attaching the player controller to the player car
##   * E = start the current job when the marker is in range
##   * R = put the car back on the road if it flipped or got stuck
##   * raising / calming "heat" for the chase job

@onready var city: Node3D = $City
@onready var player_car: Car = $City/PlayerCar
@onready var controller: PlayerController = $City/PlayerController
@onready var traffic: TrafficManager = $City/Traffic
@onready var district: CityBuilder = $City/District
@onready var pause_menu: CanvasLayer = $PauseMenu

var _heat := 0


func _ready() -> void:
    GameState.load_game()
    controller.attach_to(player_car)
    Jobs.setup(self)
    traffic.car_scene = preload("res://scenes/vehicles/traffic_car.tscn")
    traffic.setup(Vector3.ZERO, district.half_extent)
    GameState.notice.emit("Press E at the glowing marker to start")


func _process(_delta: float) -> void:
    if get_tree().paused:
        return
    if Input.is_action_just_pressed("interact"):
        _try_start_job()
    if Input.is_action_just_pressed("respawn"):
        _respawn_car()


func _try_start_job() -> void:
    if Jobs.active or not Jobs.has_next() or not Jobs.marker_visible():
        return
    if player_car == null:
        return
    var distance := player_car.global_position.distance_to(Jobs.marker_position())
    if distance <= Jobs.GOAL_RADIUS + 2.0:
        Jobs.start_current()
    else:
        GameState.notice.emit("Drive to the glowing marker first")


func _respawn_car() -> void:
    if player_car == null:
        return
    player_car.respawn_at(district.spawn_transform())


## Test hook: lets the headless test drive the job chain without a viewport.
func debug_start_job() -> void:
    Jobs.start_current()


## Called by Jobs when the chase job starts.
func raise_heat() -> void:
    _heat = 3
    GameState.notice.emit("HEAT: the district is watching")


## Called when a job completes.
func calm_heat() -> void:
    _heat = 0
