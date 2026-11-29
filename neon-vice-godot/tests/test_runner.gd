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
    var controller := main.get_node_or_null("City/PlayerController") as PlayerController
    check(controller != null, "player controller exists")
    check(controller != null and controller.current_car() == car, "controller is attached to the player car")
    check(car != null and car.data != null and car.data.mass > 500.0,
        "car has mass (%.0f)" % (car.data.mass if car and car.data else 0.0))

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
    # the player controller reads the keyboard every physics frame; with no
    # keyboard in --headless it would zero whatever the test sets, so park it
    if controller != null:
        controller.set_controls_enabled(false)
    if car != null:
        # start from a known place: the district spawn, on the road
        car.respawn_at(main.get_node("City/District").spawn_transform())
        for i in range(10):
            await physics_frame
        check(car.grounded_wheels >= 3, "all four wheels touch the road (%d)" % car.grounded_wheels)
        check(car.global_position.y > 0.0 and car.global_position.y < 1.2,
            "car rests at ride height (%.2f m)" % car.global_position.y)

        var start := car.global_position
        car.throttle_input = 1.0
        car.steer_input = 0.0
        for i in range(120):
            await physics_frame
        var moved := car.global_position.distance_to(start)
        check(moved > 8.0, "car accelerates on throttle (%.1f m in 2 s)" % moved)
        check(car.speed_kmh > 25.0, "speed builds up (%.0f km/h after 2 s)" % car.speed_kmh)
        var forward_dot := (car.global_position - start).normalized().dot(-car.global_transform.basis.z)
        check(forward_dot > 0.8, "the car drives forwards, not sideways (dot %.2f)" % forward_dot)

        # steering right must turn the nose to the player's right (+X side)
        var heading := -car.global_transform.basis.z
        var right_before := car.global_transform.basis.x
        car.steer_input = 1.0
        car.throttle_input = 0.4
        for i in range(45):
            await physics_frame
        var heading_after := -car.global_transform.basis.z
        var turned_right := (heading_after - heading).dot(right_before)
        check(turned_right > 0.05, "D turns right (%.2f)" % turned_right)

        car.steer_input = 0.0
        car.throttle_input = 0.0
        # straighten up first so the braking test is not measuring a corner
        car.respawn_at(Transform3D(Basis.IDENTITY, car.global_position + Vector3(0, 0.2, 0)))
        for i in range(20):
            await physics_frame
        car.throttle_input = 1.0
        for i in range(90):
            await physics_frame
        var braking_from := car.speed_kmh
        car.throttle_input = -1.0
        for i in range(90):
            await physics_frame
        check(car.speed_kmh < braking_from - 10.0,
            "S brakes (%.0f -> %.0f km/h)" % [braking_from, car.speed_kmh])

        # keep holding S: from a standstill it must reverse
        for i in range(120):
            await physics_frame
        check(car.is_reversing() and car.speed_kmh > 3.0,
            "holding S reverses (%.0f km/h)" % car.speed_kmh)
        # and releasing S must slow it down again
        car.throttle_input = 0.0
        var reverse_kmh := car.speed_kmh
        for i in range(60):
            await physics_frame
        check(car.speed_kmh < reverse_kmh, "coasting slows the car (%.0f -> %.0f)" % [reverse_kmh, car.speed_kmh])
        car.throttle_input = 0.0
        car.handbrake = false

        var recover_target := Vector3(0, 0.6, 30)
        car.respawn_at(Transform3D(Basis.IDENTITY, recover_target))
        await physics_frame
        await physics_frame
        check(car.global_position.distance_to(recover_target) < 1.5, "respawn places the car safely")
        check(car.global_position.y > 0.0, "respawn does not sink the car (%.2f m)" % car.global_position.y)

    _section("jobs")
    check(not Jobs.active, "no job active at boot")
    check(Jobs.has_next(), "job chain has a first job")
    check(Jobs.marker_visible(), "the first marker is visible from the start")
    check(GameState.money == 500, "money starts at 500 (got %d)" % GameState.money)
    main.debug_start_job()
    await process_frame
    check(Jobs.active, "job starts")

    # finish job 0 by teleporting the car onto its marker
    if car != null:
        var marker := Jobs.marker_position()
        car.respawn_at(Transform3D(Basis.IDENTITY, marker + Vector3(0, 0.6, 0)))
        for i in range(30):
            await process_frame
            if not Jobs.active:
                break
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
    var stuck_traffic := 0
    for child in traffic.get_children():
        if child is Car and (child as Car).active and (child as Car).speed_kmh > 1.0:
            stuck_traffic += 1
    check(stuck_traffic >= 1, "traffic AI actually drives (%d moving)" % stuck_traffic)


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
