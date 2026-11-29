class_name JobIds
extends RefCounted
## Job indices, shared by the Jobs autoload, the markers and the HUD.

const WARM_UP := 0
const COURIER := 1
const CHASE := 2
const TOUR := 3
const LAST := 4

const NAMES := {
    WARM_UP: "WARM UP",
    COURIER: "COURIER RUN",
    CHASE: "TAIL JOB",
    TOUR: "CITY TOUR",
    LAST: "THE LAST DELIVERY",
}

const REWARDS := {
    WARM_UP: 300,
    COURIER: 600,
    CHASE: 900,
    TOUR: 1200,
    LAST: 2500,
}

## Time limits in seconds; 0.0 means untimed.
const LIMITS := {
    WARM_UP: 0.0,
    COURIER: 75.0,
    CHASE: 90.0,
    TOUR: 150.0,
    LAST: 120.0,
}
