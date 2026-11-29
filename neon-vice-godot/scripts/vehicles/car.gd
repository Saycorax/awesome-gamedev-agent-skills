class_name Car
extends VehicleBody3D
## Arcade-leaning car on top of VehicleBody3D + Jolt.
##
## Designed so one scene (`scenes/vehicles/car.tscn`) covers every car in the
## game: set `data` and the body is recoloured and rescaled at runtime.
## Drive it by setting `throttle_input`, `steer_input` and `handbrake` — the
## player controller or a simple AI both just write those three values.

signal speed_changed(kmh: float)
signal crashed(impact: float)

@export var data: VehicleData

## Written by a controller (player or AI) every physics frame.
var throttle_input := 0.0
var steer_input := 0.0
var handbrake := false
var active := false

## Read-only runtime state.
var speed_kmh := 0.0
var is_player := false

var _last_speed := 0.0
var _crash_cooldown := 0.0


func _ready() -> void:
    if data == null:
        data = VehicleData.new()
    _apply_data()
    contact_monitor = true
    max_contacts_reported = 4
    body_entered.connect(_on_body_entered)
    crashed.connect(_on_crashed_fx)


func _on_crashed_fx(impact: float) -> void:
    if is_player:
        GameState.notice.emit("Hard hit — %.0f km/h lost" % impact)


func _apply_data() -> void:
    mass = data.mass
    for child in get_children():
        if child is VehicleWheel3D:
            (child as VehicleWheel3D).wheel_radius = data.wheel_radius
    # Recolour and rescale the visual body so one scene serves every car.
    var mesh := get_node_or_null("BodyMesh") as MeshInstance3D
    if mesh != null:
        var mat := StandardMaterial3D.new()
        mat.albedo_color = data.body_color
        mat.metallic = 0.7
        mat.roughness = 0.28
        mesh.material_override = mat
        mesh.scale = data.body_size
    var col := get_node_or_null("CollisionShape3D") as CollisionShape3D
    if col != null and col.shape is BoxShape3D:
        var box := (col.shape as BoxShape3D).duplicate() as BoxShape3D
        box.size = data.body_size
        col.shape = box
    var cabin := get_node_or_null("CabinMesh") as MeshInstance3D
    if cabin != null:
        cabin.scale = data.cabin_size
        cabin.position.y = 0.28 + data.cabin_size.y


func set_active(value: bool) -> void:
    active = value
    engine_force = 0.0
    brake = 0.0


## Teleport safely: inside the physics step, not by writing position.
## Call this from gameplay code; it is queued to the next physics frame.
func teleport(to: Transform3D) -> void:
    set_deferred("_teleport_target", to)


var _teleport_target: Variant = null


func _integrate_forces(state: PhysicsDirectBodyState3D) -> void:
    if _teleport_target != null:
        state.transform = _teleport_target
        state.linear_velocity = Vector3.ZERO
        state.angular_velocity = Vector3.ZERO
        _teleport_target = null


func _physics_process(delta: float) -> void:
    if not active:
        speed_changed.emit(0.0)
        return

    _crash_cooldown = maxf(_crash_cooldown - delta, 0.0)

    speed_kmh = linear_velocity.length() * 3.6

    # --- steering: rate-limited, less lock at speed (feels stable, still drifts)
    var speed_factor := clampf(speed_kmh / data.max_speed_kmh, 0.0, 1.0)
    var limit := deg_to_rad(data.steer_limit_deg) * lerpf(1.0, 0.45, speed_factor)
    var target_steer := clampf(steer_input, -1.0, 1.0) * limit
    steering = move_toward(steering, target_steer, data.steer_speed * limit * delta)

    # --- throttle / brake
    if throttle_input > 0.01 and speed_kmh < data.max_speed_kmh:
        engine_force = data.engine_force * throttle_input
        brake = 0.0
    elif throttle_input < -0.01:
        if speed_kmh > 4.0:
            engine_force = 0.0
            brake = data.brake_force
        else:
            engine_force = data.engine_force * 0.45 * throttle_input   # reverse
            brake = 0.0
    else:
        engine_force = 0.0
        brake = data.brake_force * 0.15

    # --- handbrake: strong rear braking + a nudge of yaw so the drift reads
    if handbrake:
        engine_force = 0.0
        brake = data.brake_force * 12.0
        if speed_kmh > 25.0:
            apply_torque(Vector3.UP * -signf(steer_input) * mass * 1.5)

    # --- downforce keeps it planted at speed
    if data.downforce > 0.0:
        apply_central_force(-global_transform.basis.y * data.downforce * speed_factor)

    speed_changed.emit(speed_kmh)

    # --- crash detection: a sudden loss of speed is a crash
    var drop := _last_speed - speed_kmh
    if drop > 22.0 and _crash_cooldown <= 0.0:
        _crash_cooldown = 1.0
        crashed.emit(drop)
    _last_speed = speed_kmh


func _on_body_entered(_body: Node) -> void:
    if _crash_cooldown <= 0.0:
        _crash_cooldown = 0.4
        crashed.emit(speed_kmh)
        GameState.notice.emit("Crash!")


## Snaps the car back onto the nearest road if it got stuck or flipped.
func respawn_at(transform_to: Transform3D) -> void:
    teleport(transform_to)
    linear_velocity = Vector3.ZERO
    angular_velocity = Vector3.ZERO
    _last_speed = 0.0
