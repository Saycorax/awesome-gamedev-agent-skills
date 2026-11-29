extends CanvasLayer
## The HUD is a pure listener: it never looks up the player or the job system,
## it only reacts to GameState and Jobs signals. Gameplay and UI therefore stay
## independent, which is what makes each easy to change on its own.

@onready var money_label: Label = %MoneyLabel
@onready var speed_label: Label = %SpeedLabel
@onready var gear_label: Label = %GearLabel
@onready var objective_label: Label = %ObjectiveLabel
@onready var timer_label: Label = %TimerLabel
@onready var notice_label: Label = %NoticeLabel
@onready var big_label: Label = %BigMessage
@onready var job_label: Label = %JobLabel
@onready var car_name: Label = %CarName
@onready var cash_popup: Label = %CashPopup

var _notice_time := 0.0
var _big_time := 0.0
var _popup_time := 0.0


func _ready() -> void:
    GameState.money_changed.connect(_on_money_changed)
    GameState.objective_changed.connect(_on_objective_changed)
    GameState.timer_changed.connect(_on_timer_changed)
    GameState.notice.connect(_on_notice)
    GameState.big_message.connect(_on_big_message)
    GameState.vehicle_changed.connect(_on_vehicle_changed)
    Jobs.job_started.connect(_on_job_started)
    Jobs.job_finished.connect(_on_job_finished)
    _on_money_changed(GameState.money, 0)
    _on_objective_changed("")
    _on_timer_changed(0.0, false)
    notice_label.text = ""
    big_label.text = ""
    big_label.modulate.a = 0.0
    cash_popup.modulate.a = 0.0


func _process(delta: float) -> void:
    if _notice_time > 0.0:
        _notice_time -= delta
        notice_label.modulate.a = clampf(_notice_time, 0.0, 1.0)
    if _big_time > 0.0:
        _big_time -= delta
        var a := clampf(_big_time, 0.0, 1.0)
        big_label.modulate.a = a
        big_label.scale = Vector2.ONE * (1.0 + (1.0 - a) * 0.06)
    if _popup_time > 0.0:
        _popup_time -= delta
        cash_popup.modulate.a = clampf(_popup_time * 1.4, 0.0, 1.0)


func _on_money_changed(total: int, delta: int) -> void:
    money_label.text = "$%s" % _thousands(total)
    if delta != 0:
        cash_popup.text = "%+d $" % delta
        cash_popup.modulate = Color(0.6, 1.0, 0.75) if delta > 0 else Color(1.0, 0.45, 0.5)
        _popup_time = 1.4


func _on_objective_changed(text: String) -> void:
    objective_label.text = text
    objective_label.visible = text != ""


func _on_timer_changed(seconds_left: float, visible_now: bool) -> void:
    timer_label.visible = visible_now
    if visible_now:
        var s := int(ceil(maxf(seconds_left, 0.0)))
        timer_label.text = "%d:%02d" % [floori(s / 60.0), s % 60]
        timer_label.modulate = Color(1.0, 0.45, 0.45) if s <= 10 else Color(1, 1, 1)


func _on_notice(text: String) -> void:
    notice_label.text = text
    notice_label.modulate = Color(1, 1, 1, 1)
    _notice_time = 3.0


func _on_big_message(text: String, kind: String) -> void:
    big_label.text = text
    _big_time = 2.2
    match kind:
        "pass":
            big_label.modulate = Color(0.55, 1.0, 0.7, 1.0)
        "fail":
            big_label.modulate = Color(1.0, 0.4, 0.45, 1.0)
        _:
            big_label.modulate = Color(1.0, 1.0, 1.0, 1.0)


func _on_vehicle_changed(vehicle: Node, speed_kmh: float) -> void:
    speed_label.text = "%d" % int(roundf(speed_kmh))
    if vehicle is Car:
        var car_node := vehicle as Car
        var reversing := car_node.linear_velocity.dot(car_node.global_transform.basis.z) < -0.5
        gear_label.text = "R" if reversing else "D"
        if car_node.data != null:
            car_name.text = car_node.data.display_name
            car_name.visible = true
    else:
        gear_label.text = "N"
        car_name.visible = false


func _on_job_started(job: int) -> void:
    job_label.text = "JOB %d/%d — %s" % [job + 1, JobIds.LAST + 1, String(JobIds.NAMES.get(job, ""))]
    job_label.visible = true


func _on_job_finished(_job: int, _success: bool) -> void:
    job_label.visible = false


func _thousands(value: int) -> String:
    var s := str(absi(value))
    var out := ""
    var count := 0
    for i in range(s.length() - 1, -1, -1):
        out = s[i] + out
        count += 1
        if count % 3 == 0 and i > 0:
            out = "," + out
    return ("-" if value < 0 else "") + out
