extends SceneTree
## Pure-math checks with no viewport: parses VehicleData and validates that the
## tuning constants stay inside physically sane ranges. Runs in milliseconds.
##   godot --headless --path . --script res://tests/test_physics_math.gd

var passed := 0
var failed := 0


func _initialize() -> void:
    var data: VehicleData = load("res://data/vehicle_sentinel.tres")
    check(data != null, "sentinel resource loads")
    if data != null:
        check(data.mass >= 800.0 and data.mass <= 2200.0, "mass sane (%.0f kg)" % data.mass)
        var accel := data.engine_force / data.mass
        check(accel > 5.0 and accel < 16.0, "launch accel sane (%.1f m/s^2)" % accel)
        check(data.friction_mu * 9.81 / data.mass > 0.0, "grip model wired")
        check(data.top_speed_ms > 30.0, "top speed above 108 km/h")
        # drag must balance the engine before top_speed_ms is reached
        var drag_at_top := data.drag_coefficient * data.top_speed_ms * data.top_speed_ms
        check(drag_at_top > data.engine_force * 0.6, "drag balances engine at top speed")
        check(data.friction_mu > 0.6 and data.friction_mu < 1.3,
            "cornering grip sane (%.2f g)" % data.friction_mu)
        check(data.wheelbase > 2.2 and data.wheelbase < 3.4, "wheelbase sane (%.2f m)" % data.wheelbase)
        check(data.steer_max_deg >= 25.0 and data.steer_max_deg <= 40.0, "steering lock sane")
        check(data.handbrake_grip < 0.6, "handbrake reduces grip")
    # all three cars must be distinct archetypes
    var taxi: VehicleData = load("res://data/vehicle_taxi.tres")
    var sports: VehicleData = load("res://data/vehicle_sports.tres")
    check(sports.engine_force > taxi.engine_force, "sports car has more power than the taxi")
    check(sports.friction_mu > taxi.friction_mu, "sports car grips harder")
    print("\nResults: %d passed, %d failed" % [passed, failed])
    quit(1 if failed > 0 else 0)


func check(condition: bool, label: String) -> void:
    if condition:
        passed += 1
        print("  PASS  %s" % label)
    else:
        failed += 1
        print("  FAIL  %s" % label)
