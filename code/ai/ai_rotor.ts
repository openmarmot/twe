/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : helicopter rotors and ... hopefully something else?
 */

//import built in modules
import { copy } from "../ts_compat/copy.js";
import { py_eq } from "../ts_compat/py_runtime.js";

//import custom packages
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import * as random from "../ts_compat/random.js";

void log;
void penetration_calculator;

export class AIRotor {
    owner: any;
    health: number;
    position_offset: number[];
    rotor_rotation: number;
    rotation_change: number;
    rotation_range: number[];
    current_rotation_speed: number;
    rotation_rate_of_change: number;
    max_rotation_speed: number;
    vehicle: any;
    last_vehicle_position: number[];
    last_vehicle_rotation: number;
    engine: any;
    collision_log: any[];

    constructor(owner: any) {
        this.owner = owner;

        //[side][armor thickness,armor slope,spaced_armor_thickness]
        // slope 0 degrees is vertical, 90 degrees is horizontal
        // armor grade steel thickness in mm. standard soft aluminum/steel is a 0-1

        this.health = 100;

        // offset to position it correctly on a vehicle. vehicle specific
        this.position_offset = [0, 0];

        // this is relative to the vehicle
        // really + or - a certain amount of degrees
        this.rotor_rotation = 0;

        // gunner requested rotation change
        this.rotation_change = 0;

        // rotation range for the turret
        this.rotation_range = [-20, 20];

        // speed of rotation
        this.current_rotation_speed = 0;
        this.rotation_rate_of_change = 8;
        this.max_rotation_speed = 450;

        this.vehicle = null;
        this.last_vehicle_position = [0, 0];
        this.last_vehicle_rotation = 0;

        this.engine = null; // the engine driving the rotor

        this.collision_log = [];
    }

    //---------------------------------------------------------------------------
    event_collision(EVENT_DATA: any): void {
        void EVENT_DATA;
        this.health -= random.randint(1, 100);
    }

    //---------------------------------------------------------------------------
    handle_event(event: string, event_data: any): void {
        //  overrides base handle_event
        // EVENT - text describing event
        // event_data - most likely a world_object but could be anything

        if (event === "collision") {
            this.event_collision(event_data);
        } else {
            console.log("Error: " + this.owner.name + " cannot handle event " + event);
        }
    }

    //---------------------------------------------------------------------------
    handle_rotate_left(): void {
        this.rotation_change = 1;
    }

    //---------------------------------------------------------------------------
    handle_rotate_right(): void {
        this.rotation_change = -1;
    }

    //---------------------------------------------------------------------------
    neutral_controls(): void {
        //  return controls to neutral over time

        if (this.rotation_change !== 0) {
            // controls should return to neutral over time
            const time_passed = this.owner.world.time_passed_seconds;

            this.rotation_change = math_2d.regress_to_zero(this.rotation_change, time_passed);
        }
    }

    //---------------------------------------------------------------------------
    update(): void {

        this.update_physics();
    }

    //---------------------------------------------------------------------------
    update_physics(): void {
        const time_passed = this.owner.world.time_passed_seconds;
        let moved = false;

        if (this.engine.ai.engine_on) {
            this.rotation_change = -1;
            if (this.current_rotation_speed < this.max_rotation_speed) {
                this.current_rotation_speed += this.rotation_rate_of_change * time_passed;
            }
        } else {
            if (this.current_rotation_speed > 0) {
                this.current_rotation_speed -= this.rotation_rate_of_change * 0.5 * time_passed;
            } else {
                this.rotation_change = 0;
            }
        }

        if (this.rotation_change !== 0) {
            moved = true;

            this.rotor_rotation += (this.rotation_change * this.current_rotation_speed * time_passed);
        }

        if (this.vehicle !== null) {
            if (!py_eq(this.last_vehicle_position, this.vehicle.world_coords)) {
                moved = true;
                this.last_vehicle_position = copy(this.vehicle.world_coords);
            } else if (this.last_vehicle_rotation !== this.vehicle.rotation_angle) {
                moved = true;
                this.last_vehicle_rotation = copy(this.vehicle.rotation_angle);
            }
        }

        if (moved) {
            this.owner.reset_image = true;
            if (this.vehicle !== null) {
                this.owner.rotation_angle = math_2d.get_normalized_angle(this.vehicle.rotation_angle + this.rotor_rotation);
                this.owner.world_coords = math_2d.calculate_relative_position(this.vehicle.world_coords, this.vehicle.rotation_angle, this.position_offset);
            }
        }
    }
}
