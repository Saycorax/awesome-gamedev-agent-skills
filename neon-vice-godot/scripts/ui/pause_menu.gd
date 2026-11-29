extends CanvasLayer
## Pause / start menu. Owns the pause state so nothing else has to know about
## `get_tree().paused`. Gamepad/keyboard focus is set up for you.

@onready var root: Control = $Root
@onready var continue_button: Button = $Root/Center/Panel/Layout/ContinueButton
@onready var restart_button: Button = $Root/Center/Panel/Layout/RestartButton
@onready var quit_button: Button = $Root/Center/Panel/Layout/QuitButton
@onready var title: Label = $Root/Center/Panel/Layout/Title
@onready var stats: Label = $Root/Center/Panel/Layout/Stats


func _ready() -> void:
    process_mode = Node.PROCESS_MODE_ALWAYS   # pause input must work while paused
    continue_button.pressed.connect(_on_continue)
    restart_button.pressed.connect(_on_restart)
    quit_button.pressed.connect(_on_quit)
    GameState.big_message.connect(func(_t: String, kind: String) -> void:
        if kind == "pass" or kind == "fail":
            refresh_stats()
    )
    open(true)


func open(as_start: bool = false) -> void:
    root.visible = true
    get_tree().paused = true
    title.text = "NEON VICE" if as_start else "PAUSED"
    title.modulate = Color(1, 0.35, 0.7) if as_start else Color(1, 1, 1)
    continue_button.text = "START THE NIGHT" if as_start else "CONTINUE"
    restart_button.visible = not as_start
    refresh_stats()
    continue_button.grab_focus()


func close() -> void:
    root.visible = false
    get_tree().paused = false


func _unhandled_input(event: InputEvent) -> void:
    if event.is_action_pressed("pause"):
        if root.visible:
            close()
        else:
            open(false)
        get_viewport().set_input_as_handled()


func refresh_stats() -> void:
    var best := "—" if GameState.best_time < 0.0 else "%.1fs" % GameState.best_time
    stats.text = "Jobs done %d/%d   ·   Earned $%d   ·   Best final run %s" % [
        GameState.jobs_done, JobIds.LAST + 1, GameState.total_cash_earned, best
    ]


func _on_continue() -> void:
    close()


func _on_restart() -> void:
    get_tree().paused = false
    GameState.reset_progress()
    get_tree().reload_current_scene()


func _on_quit() -> void:
    get_tree().quit()
