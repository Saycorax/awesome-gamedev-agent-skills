extends Node
## Global game state: money, reputation, saved progress, and scene-wide signals.
##
## Autoload name: GameState. Everything the HUD needs flows through signals so
## no UI node ever has to find the player.

signal money_changed(total: int, delta: int)
signal objective_changed(text: String)
signal timer_changed(seconds_left: float, visible: bool)
signal notice(text: String)
signal big_message(text: String, kind: String)   # kind: "pass" | "fail" | "info"
signal vehicle_changed(vehicle: Node, speed_kmh: float)

const SAVE_PATH := "user://neon_vice_save.cfg"

var money: int = 500
var jobs_done: int = 0
var total_cash_earned: int = 0
var best_time: float = -1.0

## Runtime-only references (not saved).
var player: Node3D = null
var vehicle: Node3D = null


func _ready() -> void:
    process_mode = Node.PROCESS_MODE_ALWAYS   # keep working while the tree is paused


func add_money(amount: int, reason: String = "") -> void:
    money += amount
    if amount > 0:
        total_cash_earned += amount
    money_changed.emit(money, amount)
    if reason != "":
        notice.emit(("%+d $  " % amount) + reason)


func spend(amount: int) -> bool:
    if amount > money:
        notice.emit("Not enough cash")
        return false
    add_money(-amount)
    return true


func set_objective(text: String) -> void:
    objective_changed.emit(text)


func set_timer(seconds: float, visible: bool = true) -> void:
    timer_changed.emit(seconds, visible)


func register_vehicle(vehicle_node: Node3D) -> void:
    if vehicle != null and is_instance_valid(vehicle):
        vehicle.set_active(false)
    vehicle = vehicle_node
    vehicle.set_active(true)
    vehicle_changed.emit(vehicle, 0.0)


func clear_vehicle() -> void:
    vehicle = null
    vehicle_changed.emit(null, 0.0)


func report_speed(kmh: float) -> void:
    vehicle_changed.emit(vehicle, kmh)


func complete_job(index: int, reward: int, elapsed: float, world: Node = null) -> void:
    jobs_done += 1
    add_money(reward, "job reward")
    if index == JobIds.LAST and (best_time < 0.0 or elapsed < best_time):
        best_time = elapsed
    if world != null and world.has_method("calm_heat"):
        world.calm_heat()
    save_game()
    big_message.emit("JOB COMPLETE", "pass")


## ---------------------------------------------------------------- persistence
func save_game() -> void:
    var cfg := ConfigFile.new()
    cfg.set_value("progress", "money", money)
    cfg.set_value("progress", "jobs_done", jobs_done)
    cfg.set_value("progress", "total_cash_earned", total_cash_earned)
    cfg.set_value("progress", "best_time", best_time)
    var err := cfg.save(SAVE_PATH)
    if err != OK:
        push_warning("Could not save progress: %s" % error_string(err))


func load_game() -> bool:
    var cfg := ConfigFile.new()
    if cfg.load(SAVE_PATH) != OK:
        return false
    money = int(cfg.get_value("progress", "money", 500))
    jobs_done = int(cfg.get_value("progress", "jobs_done", 0))
    total_cash_earned = int(cfg.get_value("progress", "total_cash_earned", 0))
    best_time = float(cfg.get_value("progress", "best_time", -1.0))
    money_changed.emit(money, 0)
    return true


func reset_progress() -> void:
    money = 500
    jobs_done = 0
    total_cash_earned = 0
    best_time = -1.0
    var dir := DirAccess.open("user://")
    if dir != null and dir.file_exists("neon_vice_save.cfg"):
        dir.remove("neon_vice_save.cfg")
    money_changed.emit(money, 0)
