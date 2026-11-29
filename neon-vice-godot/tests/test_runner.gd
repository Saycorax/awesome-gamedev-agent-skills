extends SceneTree
## Headless gameplay tests.
##
##     godot --headless --path . --script res://tests/test_runner.gd
##
## Exits 0 only when every check passes: Godot's own exit code stays 0 after
## runtime errors, so the runner counts failures itself.

var passed := 0
var failed := 0
var main: Node3D = null


func _initialize() -> void:
    await run_tests()
    print("\n=====================================")
    print("Results: %d passed, %d failed" % [passed, failed])
    print("=====================================")
    quit(1 if failed > 0 else 0)


func run_tests() -> void:
    _section("boot")
    main = load("res://scenes/main.tscn").instantiate()
    root.add_child(main)
    # the game boots into a paused start menu; tests drive gameplay directly
    paused = false
    await process_frame
    await physics_frame
    check(main != null, "main scene instantiates")
    check(GameState.player != null, "player registered in GameState")
    var car := GameState.player as Car
    check(car != null, "player is a Car")
    check(car.mass > 500.0, "car has mass (%.0f)" % (car.mass if car else 0.0))

    var builder := main.get_node_or_null("City/District")
    check(builder != null, "district built")
    if builder != null:
        var job_points := get_nodes_in_group("job_point")
        check(job_points.size() >= 3, "job points exist (%d)" % job_points.size())
        check(builder.half_extent > 50.0, "district has extent (%.0f m)" % builder.half_extent)

    _section("traffic")
    var traffic := main.get_node_or_null("City/Traffic")
    check(traffic != null and traffic.get_child_count() > 0,
        "traffic cars spawned (%d)" % (traffic.get_child_count() if traffic else 0))

    _section("driving")
    if car != null:
        var start := car.global_position
        car.throttle_input = 1.0
        for i in range(120):
            await physics_frame
        var moved := car.global_position.distance_to(start)
        check(moved > 3.0, "car accelerates when throttle is applied (%.1f m in 2 s)" % moved)
        check(car.speed_kmh > 10.0, "speed reported (%.0f km/h)" % car.speed_kmh)

        car.throttle_input = 0.0
        car.steer_input = 1.0
        var yaw_before := car.rotation.y
        for i in range(60):
            await physics_frame
        check(absf(angle_difference(car.rotation.y, yaw_before)) > 0.05, "car steers (yaw changed)")

        car.steer_input = 0.0
        car.respawn_at(Transform3D(Basis.IDENTITY, Vector3(0, 1.4, 0)))
        await physics_frame
        await physics_frame
        check(car.global_position.distance_to(Vector3(0, 1.4, 0)) < 1.5, "respawn places the car safely")

    _section("jobs")
    check(not Jobs.active, "no job active at boot")
    check(Jobs.has_next(), "job chain has a first job")
    main.debug_start_job()
    await process_frame
    check(Jobs.active, "job starts")
    check(GameState.money == 500, "money starts at 500 (got %d)" % GameState.money)

    # finish job 0 by teleporting the car onto its marker
    if car != null:
        var marker := Jobs.marker_position()
        car.respawn_at(Transform3D(Basis.IDENTITY, marker + Vector3(0, 1.0, 0)))
        for i in range(30):
            await process_frame
        check(not Jobs.active, "job 1 completes at the marker")
        check(GameState.money > 500, "job 1 paid out (money %d)" % GameState.money)
        check(Jobs.job == 1, "job chain advanced (now %d)" % Jobs.job)

    _section("hud signals")
    var hud := main.get_node_or_null("HUD")
    check(hud != null, "HUD instanced")
    # exercise the money popup and the notice path
    GameState.add_money(250, "test")
    GameState.notice.emit("test notice")
    GameState.big_message.emit("TEST", "info")
    await process_frame
    check(GameState.total_cash_earned > 0, "earned total tracks rewards (%d)" % GameState.total_cash_earned)

    _section("pause")
    var pause_menu := main.get_node_or_null("PauseMenu")
    check(pause_menu != null, "pause menu instanced")
    pause_menu.open(false)
    await process_frame
    check(paused, "tree pauses when the menu opens")
    pause_menu.close()
    await process_frame
    check(not paused, "tree resumes when the menu closes")

    _section("save/load")
    GameState.money = 4242
    GameState.save_game()
    GameState.money = 1
    check(GameState.load_game(), "save file loads")
    check(GameState.money == 4242, "saved money restored (%d)" % GameState.money)
    GameState.reset_progress()

    _section("stability soak")
    var before := car.global_position if car != null else Vector3.ZERO
    for i in range(300):
        if car != null:
            car.throttle_input = 1.0 if i % 90 < 60 else -1.0
            car.steer_input = sin(float(i) * 0.05)
            car.handbrake = i % 120 > 100
        await physics_frame
    var ok := true
    for child in main.get_tree().get_nodes_in_group("job_point"):
        if not child.is_inside_tree():
            ok = false
    check(ok, "no crash over 300 physics frames")
    if car != null:
        check(car.global_position.is_finite(), "car transform stays finite")
        var dist := car.global_position.distance_to(before)
        check(dist < 4000.0, "car stayed near the district (%.0f m)" % dist)
    check(traffic.get_child_count() < 60, "traffic did not leak (%d nodes)" % traffic.get_child_count())


func _section(name: String) -> void:
    print("\n-- %s --" % name)


func check(condition: bool, label: String) -> void:
    if condition:
        passed += 1
        print("  PASS  %s" % label)
    else:
        failed += 1
        print("  FAIL  %s" % label)
        push_error("FAILED: " + label)
