class_name Car
extends CharacterBody3D
## An arcade car: raycast suspension, a bicycle-model steering feel and a tyre
## grip limit, in about 300 lines you can actually debug.
##
## Why not Godot's VehicleBody3D? Its tyre model is a black box: one wrong
## setting and the car simply does not move, with nothing to look at. Every
## force here is one line of code, and the numbers were measured in
## tools/vehicle_tuning_sim.mjs before shipping:
##
##   0-100 km/h 5.5 s · top 143 km/h · 100-0 in 36 m · 1.1 g cornering
##   handbrake drift ~95° in 2 s · reverse 23 km/h · coasting 18→14 km/h in 5 s
##
## Conventions (Godot standard, and the maths depends on it):
##   forward = -basis.z · right = +basis.x · +rotation.y turns the nose left
##
## A controller writes exactly three fields — `throttle_input`, `steer_input`,
## `handbrake` — and the car does not care whether that was a human or the
## traffic AI.

signal speed_changed(kmh: float)
signal crashed(impact_kmh: float)

@export var data: VehicleData

## Written by the controller every physics frame.
var throttle_input := 0.0
var steer_input := 0.0
var handbrake := false

## Runtime state, read-only for everyone else.
var speed_ms := 0.0
var speed_kmh := 0.0
var steer_angle := 0.0          # rad, positive = wheels turned left
var slip_angle := 0.0           # rad, how sideways the car is travelling
var yaw_rate := 0.0
var active := true
var is_player := false
var grounded_wheels := 0

var _last_kmh := 0.0
var _crash_guard := 0.0
var _wheels: Array[Dictionary] = []
var _body_mesh: MeshInstance3D = null
var _cabin_mesh: MeshInstance3D = null
var _wheel_meshes: Array[Node3D] = []
var _brake_mat: StandardMaterial3D = null

const GRAVITY := 14.0
const WORLD_LIMIT := 420.0
## physics layers that count as ground: 1 = world, 4 = props (bit 8)
const WORLD_MASK := 1 | 8
## Physics sub-steps per frame: keeps the tyre model stable at low frame rates.
const SUB_STEPS := 2

# cached forward/right of the current heading (kept in sync with rotation.y)
var _yaw := 0.0


func _ready() -> void:
    if data == null:
        data = VehicleData.new()
    motion_mode = CharacterBody3D.MOTION_MODE_FLOATING
    up_direction = Vector3.UP
    _build_visuals()
    _build_wheels()
    _yaw = rotation.y
    global_position.y = _rest_ride_height()


## How far the axle attach points sit above the road with the car at rest.
func _rest_ride_height() -> float:
    var load_per_wheel := data.mass * GRAVITY * 0.25
    var compression := clampf(load_per_wheel / maxf(data.spring_stiffness, 1.0), 0.0, data.travel)
    return data.rest_length - compression


## Centre of the body shell in car space (origin = axle height).
func _body_center_y() -> float:
    return data.body_lift + data.body_size.y * 0.5


# --------------------------------------------------------------------- build
func _build_visuals() -> void:
    _body_mesh = get_node_or_null("BodyMesh") as MeshInstance3D
    _cabin_mesh = get_node_or_null("CabinMesh") as MeshInstance3D

    var paint := StandardMaterial3D.new()
    paint.albedo_color = data.body_color
    paint.metallic = 0.6
    paint.roughness = 0.28
    paint.clearcoat_enabled = true
    paint.clearcoat = 0.6
    paint.clearcoat_roughness = 0.15

    var body_y := _body_center_y()
    if _body_mesh != null:
        _body_mesh.material_override = paint
        _body_mesh.scale = data.body_size
        _body_mesh.position.y = body_y
    if _cabin_mesh != null:
        _cabin_mesh.scale = data.cabin_size
        # cabin sits on the body, slightly back of centre like a real greenhouse
        _cabin_mesh.position = Vector3(0.0, body_y + data.body_size.y * 0.5 + data.cabin_size.y * 0.45, 0.15)

    var col := get_node_or_null("CollisionShape3D") as CollisionShape3D
    if col != null:
        var box := BoxShape3D.new()
        box.size = Vector3(data.body_size.x, data.body_size.y, data.body_size.z)
        col.shape = box
        # stays above the road, so the body can never snag the floor
        col.position.y = body_y

    # brake lights: two small quads at the back of the body
    _brake_mat = StandardMaterial3D.new()
    _brake_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
    _brake_mat.albedo_color = Color(0.35, 0.05, 0.06)
    _brake_mat.emission_enabled = true
    _brake_mat.emission = Color(1.0, 0.12, 0.15)
    _brake_mat.emission_energy_multiplier = 0.4
    for side in [-1.0, 1.0]:
        var light := MeshInstance3D.new()
        var quad := BoxMesh.new()
        quad.size = Vector3(0.36, 0.12, 0.06)
        light.mesh = quad
        light.material_override = _brake_mat
        light.position = Vector3(
            side * (data.body_size.x * 0.5 - 0.2),
            body_y + 0.06,
            data.body_size.z * 0.5 + 0.02
        )
        add_child(light)


func _build_wheels() -> void:
    var half_track := data.track * 0.5
    var half_base := data.wheelbase * 0.5
    # forward is -Z, so the front axle is at -half_base
    var layout := [
        Vector3(-half_track, 0.0, -half_base),  # FL
        Vector3(half_track, 0.0, -half_base),   # FR
        Vector3(-half_track, 0.0, half_base),   # RL
        Vector3(half_track, 0.0, half_base),    # RR
    ]
    var mesh_root := get_node_or_null("WheelMeshes")
    if mesh_root != null:
        for child in mesh_root.get_children():
            if child is MeshInstance3D:
                var wheel_mesh := child as MeshInstance3D
                if wheel_mesh.mesh is CylinderMesh:
                    var cyl := (wheel_mesh.mesh as CylinderMesh).duplicate() as CylinderMesh
                    cyl.top_radius = data.wheel_radius
                    cyl.bottom_radius = data.wheel_radius
                    cyl.height = data.wheel_width
                    wheel_mesh.mesh = cyl
                _wheel_meshes.append(wheel_mesh)
    for i in layout.size():
        _wheels.append({
            "offset": layout[i],
            "front": i < 2,
            "contact": false,
            "compression": 0.0,
            "distance": 0.0,
            "spin": 0.0,
        })


# ------------------------------------------------------------------- physics
func _physics_process(delta: float) -> void:
    if delta <= 0.0 or data == null:
        return
    _crash_guard = maxf(_crash_guard - delta, 0.0)

    if not active:
        # parked cars (and a disabled player car) hold still
        throttle_input = 0.0
        steer_input = 0.0
        handbrake = true

    # ---- 1. gravity, then the springs push back: the car settles at ride height
    velocity.y -= GRAVITY * delta
    grounded_wheels = _update_suspension(delta)
    # never let a long frame or a kerb-hit fling the car into orbit
    velocity.y = clampf(velocity.y, -20.0, 12.0)

    # the car is only driven by its tyres when at least two wheels touch down
    var grounded := grounded_wheels >= 2

    # ---- 2. split the velocity into forward / sideways in the *current* frame
    var fwd := Vector3(-sin(_yaw), 0.0, -cos(_yaw))
    var right := Vector3(cos(_yaw), 0.0, -sin(_yaw))
    var planar := Vector3(velocity.x, 0.0, velocity.z)
    speed_ms = planar.length()
    speed_kmh = speed_ms * 3.6
    var v_long := planar.dot(fwd)
    var v_lat := planar.dot(right)

    for _sub in range(SUB_STEPS):
        var h := delta / float(SUB_STEPS)
        var speed_ratio := clampf(sqrt(v_long * v_long + v_lat * v_lat) / data.top_speed_ms, 0.0, 1.0)

        # ---- 3. steering wheel: rate limited, lock shrinks with speed
        var lock := deg_to_rad(data.steer_max_deg) * (1.0 - data.steer_speed_falloff * speed_ratio)
        # +steer_input = D = turn right = negative rotation.y, hence the minus
        var target_steer := -clampf(steer_input, -1.0, 1.0) * lock
        steer_angle = move_toward(steer_angle, target_steer, data.steer_rate * h)

        # ---- 4. heading: bicycle-model yaw rate, limited by available grip
        var wheelbase := maxf(data.wheelbase, 0.5)
        var wanted_yaw := (v_long / wheelbase) * tan(steer_angle)
        var grip_yaw := (data.friction_mu * 9.81) / maxf(absf(v_long), 2.5)
        yaw_rate = clampf(wanted_yaw, -grip_yaw, grip_yaw)
        if handbrake:
            yaw_rate *= data.handbrake_yaw_boost
        if grounded:
            _yaw += yaw_rate * h

        # ---- 5. decompose again in the NEW frame: the heading change shows
        #         up as sideways slip, and that slip is what grip has to eat
        var nf := Vector3(-sin(_yaw), 0.0, -cos(_yaw))
        var nr := Vector3(cos(_yaw), 0.0, -sin(_yaw))
        v_long = planar.dot(nf)
        v_lat = planar.dot(nr)
        slip_angle = atan2(v_lat, maxf(absf(v_long), 0.4))

        # ---- 6. engine, brake, reverse, coasting
        if grounded:
            if throttle_input > 0.01:
                v_long += (data.engine_force * throttle_input * (1.0 - speed_ratio) / data.mass) * h
            elif throttle_input < -0.01:
                if v_long > 0.6:
                    # still rolling forward: the S key is the brake
                    var dv := data.brake_force * absf(throttle_input) / data.mass * h
                    v_long = maxf(v_long - dv, 0.0)
                else:
                    # stopped or rolling back: S becomes reverse
                    var fade := clampf(1.0 - speed_ms / (data.top_speed_ms * 0.25), 0.0, 1.0)
                    v_long += (data.engine_force * data.reverse_ratio * throttle_input * fade / data.mass) * h
            else:
                # engine braking: gentle, and it never stops the car dead
                var eb := minf(absf(v_long) * data.engine_brake, data.engine_brake_max)
                v_long -= signf(v_long) * minf(absf(v_long), eb / data.mass * h)
            if handbrake:
                var hb := data.brake_force * 0.30 / data.mass * h
                v_long -= signf(v_long) * minf(absf(v_long), hb)

        # drag + rolling resistance + cornering scrub (outside the tyre loop)
        var drag := data.drag_coefficient * v_long * absf(v_long) / data.mass
        v_long -= signf(v_long) * minf(absf(v_long), absf(drag) * h)
        var roll := data.rolling_resistance / data.mass * h
        v_long -= signf(v_long) * minf(absf(v_long), roll)
        v_long -= v_long * absf(yaw_rate) * data.cornering_scrub * h

        # ---- 7. lateral grip: the velocity vector is pulled toward the heading,
        #         at most `mu * g` per second. This is the whole feel of the car.
        if grounded:
            var grip_k := data.handbrake_grip if handbrake else 1.0
            var local_speed := sqrt(v_long * v_long + v_lat * v_lat)
            var max_align := (data.friction_mu * 9.81 * grip_k) / maxf(local_speed, 3.0) * h
            var align := minf(absf(slip_angle), max_align)
            var new_slip := slip_angle - signf(slip_angle) * align
            var speed_after := sqrt(v_long * v_long + v_lat * v_lat)
            var sgn := 1.0 if v_long >= 0.0 else -1.0
            v_long = sgn * speed_after * cos(new_slip)
            v_lat = sgn * speed_after * sin(new_slip)

        # ---- 8. back to world space, then move & collide
        planar = nf * v_long + nr * v_lat
        velocity.x = planar.x
        velocity.z = planar.z

    if grounded and velocity.y < 0.0:
        velocity.y = maxf(velocity.y, -8.0)

    rotation.y = _yaw
    move_and_slide()
    _yaw = rotation.y

    # ---- housekeeping
    speed_ms = Vector3(velocity.x, 0.0, velocity.z).length()
    speed_kmh = speed_ms * 3.6
    _keep_on_road()
    _recover_if_flipped()
    _update_visuals(delta)
    _detect_crash()

    speed_changed.emit(speed_kmh)
    if is_player:
        GameState.report_speed(speed_kmh)


## Raycast the four wheels, apply spring + damper to `velocity`, and return how
## many wheels are touching the ground.
func _update_suspension(delta: float) -> int:
    var contacts := 0
    var basis_y := global_transform.basis.y
    for w in _wheels:
        w["contact"] = false
        var off: Vector3 = w["offset"]
        var attach: Vector3 = global_transform * off
        var ray_len := data.rest_length + data.travel + 0.12
        var hit := _cast_ray(attach, attach - basis_y * ray_len)
        if hit.is_empty():
            continue
        w["contact"] = true
        contacts += 1
        var hit_pos: Vector3 = hit["position"]
        var normal: Vector3 = hit["normal"]
        var dist := (hit_pos - attach).length()
        w["distance"] = dist

        var compression := clampf(data.rest_length - dist, 0.0, data.travel)
        w["compression"] = compression
        var compression_vel := velocity.dot(normal)
        var support := compression * data.spring_stiffness - compression_vel * data.spring_damping
        support = clampf(support, 0.0, data.spring_stiffness * data.travel)
        # the spring pushes the car along the ground normal
        velocity += normal * (support / data.mass) * delta
    return contacts


## Suspension probe. Only the world (layer 1) and props (layer 4 = bit 8) count:
## other cars must never lift the car off the road.
func _cast_ray(from: Vector3, to: Vector3) -> Dictionary:
    var space := get_world_3d().direct_space_state
    var query := PhysicsRayQueryParameters3D.create(from, to, WORLD_MASK, [get_rid()])
    query.collide_with_areas = false
    return space.intersect_ray(query)


func _keep_on_road() -> void:
    if absf(global_position.x) > WORLD_LIMIT or absf(global_position.z) > WORLD_LIMIT:
        global_position.x = clampf(global_position.x, -WORLD_LIMIT, WORLD_LIMIT)
        global_position.z = clampf(global_position.z, -WORLD_LIMIT, WORLD_LIMIT)
        velocity.x = 0.0
        velocity.z = 0.0
    if global_position.y < -6.0:
        respawn_at(Transform3D(Basis(Vector3.UP, _yaw), Vector3(global_position.x, 0.0, global_position.z)))


func _recover_if_flipped() -> void:
    if global_transform.basis.y.y > 0.25 or speed_ms > 3.0:
        return
    var t := global_transform
    t.basis = Basis(Vector3.UP, _yaw)
    t.origin.y += 1.0
    global_transform = t
    _yaw = rotation.y
    velocity = Vector3.ZERO


func _update_visuals(delta: float) -> void:
    for i in _wheel_meshes.size():
        if i >= _wheels.size():
            continue
        var mesh := _wheel_meshes[i]
        var w: Dictionary = _wheels[i]
        var off: Vector3 = w["offset"]
        # the wheel hangs `distance` below its attach point: centre = one radius
        # above the contact patch
        var target_y := -data.travel * 0.9
        if w["contact"]:
            target_y = clampf(-float(w["distance"]) + data.wheel_radius, -data.travel * 1.3, 0.05)
        mesh.position.x = off.x
        mesh.position.z = off.z
        mesh.position.y = lerpf(mesh.position.y, target_y, clampf(20.0 * delta, 0.0, 1.0))
        w["spin"] = float(w["spin"]) - speed_ms / maxf(data.wheel_radius, 0.05) * delta
        if w["front"]:
            mesh.rotation = Vector3(float(w["spin"]), steer_angle, PI * 0.5)
        else:
            mesh.rotation = Vector3(float(w["spin"]), 0.0, PI * 0.5)

    # body leans into the corner, squats on power
    if _body_mesh != null:
        var lean := clampf(yaw_rate * speed_ms * 0.006, -0.10, 0.10)
        var pitch := clampf(-throttle_input * 0.012, -0.02, 0.02)
        _body_mesh.rotation.z = lerpf(_body_mesh.rotation.z, lean, clampf(6.0 * delta, 0.0, 1.0))
        _body_mesh.rotation.x = lerpf(_body_mesh.rotation.x, pitch, clampf(6.0 * delta, 0.0, 1.0))
        if _cabin_mesh != null:
            _cabin_mesh.rotation = _body_mesh.rotation

    # brake lights glow when slowing
    if _brake_mat != null:
        var braking := throttle_input < -0.05 or handbrake
        var target := 3.4 if braking else 0.4
        _brake_mat.emission_energy_multiplier = lerpf(
            _brake_mat.emission_energy_multiplier, target, clampf(12.0 * delta, 0.0, 1.0))


func _detect_crash() -> void:
    var drop := _last_kmh - speed_kmh
    if drop > 25.0 and _crash_guard <= 0.0 and speed_ms > 2.0:
        _crash_guard = 1.5
        crashed.emit(drop)
        if is_player:
            GameState.notice.emit("Hard hit — %.0f km/h lost" % drop)
    _last_kmh = speed_kmh


# --------------------------------------------------------------------- API
## Teleport (R key, jobs, tests). Zeroes all motion so nothing carries over.
func respawn_at(transform_to: Transform3D) -> void:
    var t := transform_to
    var min_y := _rest_ride_height() + 0.02
    if t.origin.y < min_y:
        t.origin.y = min_y
    global_transform = t
    _yaw = t.basis.get_euler().y
    velocity = Vector3.ZERO
    yaw_rate = 0.0
    steer_angle = 0.0
    _last_kmh = 0.0
    for w in _wheels:
        w["spin"] = 0.0


func set_active(value: bool) -> void:
    active = value
    if not value:
        throttle_input = 0.0
        steer_input = 0.0


func is_reversing() -> bool:
    if speed_ms < 1.0:
        return false
    var fwd := -global_transform.basis.z
    return Vector3(velocity.x, 0.0, velocity.z).dot(Vector3(fwd.x, 0.0, fwd.z)) < 0.0
