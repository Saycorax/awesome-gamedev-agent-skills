extends Node
## Job chain driver. Autoload name: Jobs.
##
## Each job is a small state machine: it owns a marker, a timer and a goal test,
## and it tells GameState what the HUD should display. The world scene calls
## Jobs.setup(self) once in _ready(), then Jobs.start_current() when the player
## interacts with the job marker.

signal job_started(job: int)
signal job_finished(job: int, success: bool)

const MARKER_SCENE := preload("res://scenes/props/job_marker.tscn")
const GOAL_RADIUS := 7.0

var job: int = JobIds.WARM_UP
var active: bool = false
var time_left: float = 0.0
var timed: bool = false

var _marker: Node3D = null
var _world: Node3D = null
var _points: Array[Vector3] = []
var _goal_reached := false
var _stopwatch := 0.0
var _chase_cool_timer := 0.0
var _tour_stage := 0
var _warning_cooldown := 0.0


func setup(world_root: Node3D) -> void:
    _world = world_root
    if _marker == null or not is_instance_valid(_marker):
        _marker = MARKER_SCENE.instantiate()
        _world.add_child(_marker)
    _points = _collect_points()
    # the first marker is visible from the start: nothing to guess, drive and press E
    _place_marker(0)
    GameState.set_objective("Drive to the glowing marker and press E")


func has_next() -> bool:
    return job <= JobIds.LAST


func current_name() -> String:
    return String(JobIds.NAMES.get(job, "JOB"))


func current_reward() -> int:
    return int(JobIds.REWARDS.get(job, 0))


func marker_position() -> Vector3:
    return _marker.global_position if _marker != null else Vector3.ZERO


func marker_visible() -> bool:
    return _marker != null and _marker.visible


func start_current() -> void:
    if active or not has_next():
        return
    active = true
    _goal_reached = false
    _stopwatch = 0.0
    _tour_stage = 0
    time_left = float(JobIds.LIMITS.get(job, 0.0))
    timed = time_left > 0.0
    job_started.emit(job)
    GameState.big_message.emit(current_name(), "info")
    GameState.set_objective(_objective_text())
    if timed:
        GameState.set_timer(time_left, true)
    _goal_reached = false
    _place_marker()
    # The tail job starts hot on purpose.
    if job == JobIds.CHASE:
        _spawn_heat()


func _process(delta: float) -> void:
    _rotate_marker(delta)
    _warning_cooldown = maxf(_warning_cooldown - delta, 0.0)
    if not active:
        return
    _stopwatch += delta
    if timed:
        time_left -= delta
        GameState.set_timer(maxf(time_left, 0.0), true)
        if time_left <= 0.0:
            _finish(false, "Out of time")
            return
    if _marker != null and _marker.visible and player_near_marker():
        if job == JobIds.WARM_UP:
            # the warm-up job *is* "reach the marker"
            _on_goal()
        elif _warning_cooldown <= 0.0:
            # every other job asks you to reach it deliberately
            _warning_cooldown = 3.0
            GameState.notice.emit("You are at the marker — press E to start %s" % current_name())


func _rotate_marker(delta: float) -> void:
    if _marker != null and _marker.visible:
        _marker.rotate_y(delta * 1.4)


## True while the player is inside the marker's goal radius. Used by the world
## to prompt "press E" and by the tour job to detect a checkpoint.
func player_near_marker() -> bool:
    var p := _player_position()
    if p == Vector3.INF:
        return false
    var here := _marker.global_position if _marker != null else Vector3.ZERO
    return here.distance_to(p) < GOAL_RADIUS


func _physics_process(delta: float) -> void:
    if not active or job != JobIds.CHASE or not _goal_reached:
        return
    _chase_cool_timer -= delta
    GameState.set_objective("Lose the heat — %.0fs" % maxf(_chase_cool_timer, 0.0))
    if _chase_cool_timer <= 0.0:
        _finish(true)


func _on_goal() -> void:
    _goal_reached = true
    match job:
        JobIds.CHASE:
            # first goal reached: the escape timer becomes the real objective
            _marker.visible = false
            _chase_cool_timer = 8.0
            GameState.notice.emit("Cops are on you. Run.")
        JobIds.TOUR:
            _tour_stage += 1
            if _tour_stage < _points.size():
                _place_marker(_tour_stage)
                GameState.set_objective("Checkpoint %d/%d" % [_tour_stage + 1, _points.size()])
            else:
                _finish(true)
        _:
            _finish(true)


func _finish(success: bool, reason: String = "") -> void:
    active = false
    timed = false
    if _marker != null:
        _marker.visible = false
    GameState.set_timer(0.0, false)
    if success:
        GameState.complete_job(job, current_reward(), _stopwatch, _world)
    else:
        GameState.big_message.emit("JOB FAILED", "fail")
        if reason != "":
            GameState.notice.emit(reason)
        GameState.set_objective("")
    job_finished.emit(job, success)
    job += 1
    if has_next():
        # show where the next job starts, so the player always has somewhere to go
        _place_marker(0)
        GameState.set_objective("Next: %s — drive to the marker and press E" % current_name())
        GameState.notice.emit("Next job: " + current_name())


func _objective_text() -> String:
    match job:
        JobIds.WARM_UP:
            return "Drive to the marker to start the night"
        JobIds.COURIER:
            return "Deliver the package before the timer runs out"
        JobIds.CHASE:
            return "Reach the meeting point, then lose the heat"
        JobIds.TOUR:
            return "Hit all %d checkpoints" % maxi(_points.size(), 1)
        JobIds.LAST:
            return "Last delivery. Don't wreck the car."
    return ""


func _place_marker(stage: int = 0) -> void:
    if _points.is_empty():
        return
    var pos: Vector3 = _points[stage % _points.size()]
    _marker.global_position = pos + Vector3(0.0, 0.7, 0.0)
    _marker.visible = true


func _collect_points() -> Array[Vector3]:
    var out: Array[Vector3] = []
    if _world == null:
        return out
    for n in get_tree().get_nodes_in_group("job_point"):
        if n is Node3D:
            out.append((n as Node3D).global_position)
    return out


func _player_position() -> Vector3:
    var p: Node3D = GameState.player
    if p != null and is_instance_valid(p):
        return p.global_position
    return Vector3.INF


func _spawn_heat() -> void:
    var world := _world
    if world != null and world.has_method("raise_heat"):
        world.raise_heat()
