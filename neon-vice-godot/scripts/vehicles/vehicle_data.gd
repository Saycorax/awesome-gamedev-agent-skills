class_name VehicleData
extends Resource
## One car archetype: everything that makes a car feel different from another.
##
## The numbers here were measured in tools/vehicle_tuning_sim.mjs (a 60 Hz
## simulation of the exact same equations) before being written down:
##   0-100 km/h 5.5 s · top 143 km/h · 100-0 in 36 m · 1.1 g cornering
##   handbrake drift 95° in 2 s · reverse 23 km/h · coasting 18→14 km/h in 5 s
## Change a value here and you change the car; no code edit needed.

@export var display_name: String = "SENTINEL"

@export_group("Engine")
## Drive force in newtons (10000 N on 1200 kg ≈ 8.3 m/s² at rest).
@export_range(2000.0, 20000.0, 100.0) var engine_force := 10000.0
## Brake force in newtons.
@export_range(2000.0, 20000.0, 100.0) var brake_force := 12500.0
## Speed where drag balances the engine (m/s). 46 = 165 km/h.
@export_range(20.0, 90.0, 1.0) var top_speed_ms := 46.0
## Reverse is deliberately weak: 0.30 × engine_force.
@export_range(0.1, 1.0, 0.05) var reverse_ratio := 0.30
## Coasting: force per (m/s) with the throttle released…
@export_range(10.0, 120.0, 5.0) var engine_brake := 35.0
## …capped at this many newtons.
@export_range(0.0, 600.0, 10.0) var engine_brake_max := 160.0

@export_group("Tyres")
## Lateral acceleration the tyres can hold, in g. 1.05 ≈ a sporty road car.
@export_range(0.5, 2.0, 0.05) var friction_mu := 1.05
## Handbrake keeps this fraction of lateral grip (0.25 = the rear lets go).
@export_range(0.05, 0.9, 0.05) var handbrake_grip := 0.25
## Rolling resistance in newtons.
@export_range(20.0, 300.0, 5.0) var rolling_resistance := 120.0
## Cornering scrub: how much speed a hard corner costs (0.10 = 10%/rad·s).
@export_range(0.0, 0.4, 0.01) var cornering_scrub := 0.10

@export_group("Steering")
@export_range(15.0, 45.0, 0.5) var steer_max_deg := 30.0
## How much steering lock is removed at top speed (0.60 = 40% left).
@export_range(0.0, 0.85, 0.05) var steer_speed_falloff := 0.60
## Steering wheel speed in rad/s (how fast the wheels turn, not how fast you turn).
@export_range(0.5, 8.0, 0.1) var steer_rate := 3.2
## Extra rotation a pulled handbrake adds (1.25 = 25% more yaw).
@export_range(1.0, 2.0, 0.05) var handbrake_yaw_boost := 1.25

@export_group("Suspension")
@export_range(0.2, 0.6, 0.01) var rest_length := 0.34
@export_range(0.1, 0.4, 0.01) var travel := 0.26
@export_range(8000.0, 60000.0, 500.0) var spring_stiffness := 34000.0
@export_range(500.0, 9000.0, 100.0) var spring_damping := 4200.0

@export_group("Aero & body")
## F = drag * v², in newtons per (m/s)².
@export_range(0.2, 2.0, 0.05) var drag_coefficient := 0.80
@export_range(600.0, 2400.0, 10.0) var mass := 1200.0

@export_group("Look")
## Extra body height above the origin (0 = the body sits on its wheels).
@export_range(-0.05, 0.5, 0.01) var body_lift := 0.0
@export var body_color: Color = Color(1.0, 0.18, 0.58)
@export var body_size := Vector3(1.9, 0.5, 4.4)
@export var cabin_size := Vector3(1.6, 0.44, 1.9)
@export var wheel_radius := 0.34
@export var wheel_width := 0.26
@export var wheelbase := 2.7
@export var track := 1.62
