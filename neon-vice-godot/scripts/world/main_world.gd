extends Node3D
## Wires the world together and owns the actions that belong to "the world"
## rather than to the car, the HUD or the job system:
##
##   E  start the job at the glowing marker
##   R  put the car back on the road (also automatic if it falls off the map)

@onready var city: Node3D = $City
@onready var district: CityBuilder = $City/District
@onready var player_car: Car = $City/PlayerCar
@onready var controller: PlayerController = $City/PlayerController
@onready var traffic: TrafficManager = $City/Traffic
@onready var pause_menu: CanvasLayer = $PauseMenu

var _heat := 0
var _respawn_guard := 0.0


func _ready() -> void:
    GameState.load_game()

    # --- place the car where the city says it should start.
    # District is declared before PlayerCar in city.tscn, so its collision is
    # already live when the car casts its first suspension ray.
    var spawn := district.spawn_transform()
    player_car.respawn_at(spawn)

    controller.attach_to(player_car)
    Jobs.setup(self)
    traffic.car_scene = preload("res://scenes/vehicles/traffic_car.tscn")
    traffic.setup(spawn.origin, district.half_extent, district.cell, district.road_width)
    GameState.notice.emit("WASD to drive · SPACE to drift · E at the marker")
    GameState.set_objective("Drive to the glowing marker")


func _process(delta: float) -> void:
    if get_tree().paused:
        return
    _respawn_guard = maxf(_respawn_guard - delta, 0.0)
    if Input.is_action_just_pressed("interact"):
        _try_start_job()
    if Input.is_action_just_pressed("respawn"):
        _respawn_car()
    # safety net: if the car somehow leaves the world, bring it back
    if player_car.global_position.y < -8.0 and _respawn_guard <= 0.0:
        _respawn_car()


func _try_start_job() -> void:
    if Jobs.active:
        return
    if not Jobs.has_next():
        GameState.notice.emit("Every job is done — nice night")
        return
    if not Jobs.marker_visible():
        return
    var distance := player_car.global_position.distance_to(Jobs.marker_position())
    if distance <= Jobs.GOAL_RADIUS + 3.0:
        Jobs.start_current()
    else:
        GameState.notice.emit("Drive to the glowing marker first — %.0f m away" % distance)


func _respawn_car() -> void:
    _respawn_guard = 2.0
    var t := district.spawn_transform()
    # respawn at the current spot but upright, unless we fell through the world
    if player_car.global_position.y > -2.0 and absf(player_car.global_position.x) < district.half_extent:
        t = Transform3D(Basis(Vector3.UP, player_car.rotation.y), player_car.global_position)
    controller.reset_car(t)
    GameState.notice.emit("Car recovered")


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
