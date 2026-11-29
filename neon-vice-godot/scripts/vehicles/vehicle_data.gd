class_name VehicleData
extends Resource
## A car archetype. Duplicate in the editor to make a variant.
##
## Values are tuned for Jolt gravity 14 m/s² and a ~1050 kg body.

@export var display_name: String = "SENTINEL"

@export_group("Physics")
@export_range(600.0, 4000.0, 10.0) var mass: float = 1050.0
@export_range(50.0, 3000.0, 5.0) var engine_force: float = 420.0
@export_range(1.0, 200.0, 0.5) var brake_force: float = 30.0
@export_range(5.0, 60.0) var max_speed_kmh: float = 165.0
@export_range(0.1, 2.0, 0.05) var steer_speed: float = 0.9
@export_range(10.0, 60.0, 1.0) var steer_limit_deg: float = 32.0
@export_range(0.0, 4000.0, 10.0) var downforce: float = 900.0

@export_group("Look")
@export var body_color: Color = Color(1.0, 0.18, 0.58)
@export var body_size: Vector3 = Vector3(1.9, 0.7, 4.4)
@export var cabin_size: Vector3 = Vector3(1.55, 0.5, 1.9)
@export var wheel_radius: float = 0.36
@export var wheel_width: float = 0.26
