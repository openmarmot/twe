/**
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes : the vehicle isn't really meant to have AI.
 * the only thing that should be here is physics and hardware stuff.
 * any AI would be handled by ai_human
 */

import { py_bool, py_eq, py_get, py_in, py_iter, py_len, py_list_remove, py_mark_float, py_print, py_set, py_str } from "../ts_compat/py_runtime.js";
import { py_floordiv, py_int, py_mod, py_range } from "../ts_compat/python_semantics.js";
import { copy, deepcopy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import * as math from "../ts_compat/math.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import * as world_builder from "../engine/world_builder.js";
import { HitData } from "../engine/hit_data.js";

// global variables
export class AIVehicle {
    owner: any;
    is_towed_gun: any;
    is_transport: any;
    vehicle_armor: any;
    passenger_compartment_armor: any;
    passenger_compartment_ammo_racks: any;
    cramped_crew_compartment: any;
    transmission: any;
    current_gear: any;
    turrets: any;
    rotors: any;
    engines: any;
    engine_at_front: any;
    fuel_tanks: any;
    batteries: any;
    radio: any;
    alternator_amps: any;
    open_top: any;
    ammo_rack: any;
    ammo_rack_capacity: any;
    max_wheels: any;
    min_wheels_per_side_front: any;
    min_wheels_per_side_rear: any;
    front_left_wheels: any;
    front_right_wheels: any;
    rear_left_wheels: any;
    rear_right_wheels: any;
    spare_wheels: any;
    max_spare_wheels: any;
    left_tracks: any;
    right_tracks: any;
    spare_track_segments: any;
    throttle: any;
    throttle_zero: any;
    brake_zero: any;
    brake_power: any;
    brake_strength: any;
    wheel_steering: any;
    ailerons: any;
    elevator: any;
    flaps: any;
    rudder: any;
    vehicle_crew: any;
    vehicle_role: any;
    requires_afv_training: any;
    towed_object: any;
    tow_offset: any;
    in_tow: any;
    inventory: any;
    acceleration: any;
    rate_of_climb: any;
    max_rate_of_climb: any;
    current_speed: any;
    max_speed: any;
    max_offroad_speed: any;
    offroad: any;
    max_dynamic_speed: any;
    last_dynamic_speed_update: any;
    dynamic_speed_update_interval: any;
    rolling_resistance_coeff: any;
    gravity: any;
    stall_speed: any;
    rotation_speed: any;
    first_update: any;
    collision_log: any;
    recent_noise_or_move: any;
    last_noise_or_move_time: any;
    recent_noise_or_move_reset_seconds: any;
    engines_on: any;
    electrical_system_functioning: any;
    vehicle_disabled: any;
    vehicle_out_of_ammo: any;
    fuel_leak: any;
    on_fire: any;
    last_fire_check: any;
    fire_check_interval: any;
    tracks_enabled: any;
    tracks_last_time: any;
    tracks_interval: any;
    tracks_count: any;
    tracks_max: any;
    tracks_left_offset: any;
    tracks_right_offset: any;

    constructor(owner: any) {
        this.owner = owner;
        // -- vehicle sub categories --
        // this signals to the ai that they should tow this
        this.is_towed_gun = false;
        this.is_transport = false;
        // ai generally will exit these when reaching a destination
        // --- armor ---
        // [side][armor thickness,armor slope,spaced_armor_thickness]
        // slope 0 degrees is vertical, 90 degrees is horizontal
        // armor grade steel thickness in mm. standard soft aluminum/steel is a 0-1
        // this is the main vehicle
        this.vehicle_armor = {};
        py_set(this.vehicle_armor, "top", [0, 0, 0]);
        py_set(this.vehicle_armor, "bottom", [0, 0, 0]);
        py_set(this.vehicle_armor, "left", [0, 0, 0]);
        py_set(this.vehicle_armor, "right", [0, 0, 0]);
        py_set(this.vehicle_armor, "front", [0, 0, 0]);
        py_set(this.vehicle_armor, "rear", [0, 0, 0]);
        // specific armor for the passenger compartment
        this.passenger_compartment_armor = {};
        py_set(this.passenger_compartment_armor, "top", [0, 0, 0]);
        py_set(this.passenger_compartment_armor, "bottom", [0, 0, 0]);
        py_set(this.passenger_compartment_armor, "left", [0, 0, 0]);
        py_set(this.passenger_compartment_armor, "right", [0, 0, 0]);
        py_set(this.passenger_compartment_armor, "front", [0, 0, 0]);
        py_set(this.passenger_compartment_armor, "rear", [0, 0, 0]);
        // results in a chance for high damage from a passenger compartment hit
        // this is meant to be large caliber ammo - like tank shells
        this.passenger_compartment_ammo_racks = false;
        // when True and the passenger compartment is hit there is a greatly increased
        // chance of crew being damaged due to tight spacing
        this.cramped_crew_compartment = false;
        // ---
        // gears
        this.transmission = {};
        this.current_gear = "drive";
        py_set(this.transmission, "drive", [1]);
        py_set(this.transmission, "neutral", [0]);
        py_set(this.transmission, "reverse", [(-(1))]);
        // --- components ---
        // turrets - these are spawned and are in world
        // !! Note these should be added in order of importance due to know the driver handles requests
        this.turrets = [];
        // for rotary wing .. vehicles
        this.rotors = [];
        // array of engine objects
        this.engines = [];
        // nose-mounted engine. a front plate perforation can reach it.
        // tanks and rear-engine armored cars leave this False.
        this.engine_at_front = false;
        // array of fuel tank objects
        this.fuel_tanks = [];
        // array of battery objects
        this.batteries = [];
        // radio - only one for now
        this.radio = null;
        // amp output for the alternator(s)
        // if i lose more of my sanity it would be nice to model individual alternators
        this.alternator_amps = 15;
        // open top. mostly refers to the passenger section. results in some extra damage options
        this.open_top = false;
        // only stores main gun ammo
        this.ammo_rack = [];
        this.ammo_rack_capacity = 0; // max capacity
        // wheels
        this.max_wheels = 0; // maximum wheels that can be fitted to the vehicle
        this.min_wheels_per_side_front = 0; // minimum number of healthy wheels to move
        this.min_wheels_per_side_rear = 0; // minimum number of healthy wheels to move
        this.front_left_wheels = [];
        this.front_right_wheels = [];
        this.rear_left_wheels = [];
        this.rear_right_wheels = [];
        this.spare_wheels = [];
        this.max_spare_wheels = 0;
        // tracks
        this.left_tracks = [];
        this.right_tracks = [];
        this.spare_track_segments = [];
        // ----- controls ------
        // engine power. 0 is idle 1 is max
        // propagated each update onto engine.ai.throttle_control
        this.throttle = 0;
        // if true throttle returns to zero slowly
        // should generally be true for cars and false for planes
        this.throttle_zero = true;
        // if true brake returns to zero quickly
        // should be true for everything (?)
        this.brake_zero = true;
        // brake_power 0 is none 1 is max
        this.brake_power = 0;
        this.brake_strength = 100;
        // planes that have wheel steering, cars, etc
        // 1 all the way left -1 all the way right. 0 neutral
        this.wheel_steering = 0;
        // - airplane controls -
        // generally negative is left or down. zero is neutral
        // except for flaps. flaps up is zero
        this.ailerons = 0;
        this.elevator = 0;
        this.flaps = 0;
        this.rudder = 0;
        // -- crew --
        this.vehicle_crew = [];
        // --
        // this gives the AI clues as to how they should use the vehicle
        this.vehicle_role = "";
        // whether the crew needs is_afv_trained
        this.requires_afv_training = false;
        this.towed_object = null;
        this.tow_offset = [150, 0];
        this.in_tow = false; // whether this vehicle is being towed currently
        this.inventory = [];
        // this is computed. should not be set by anything else
        this.acceleration = 0;
        // rate of climb in meters/second this is computed and can be positive or negative
        this.rate_of_climb = 0;
        // max rate of climb in meters/second. vehicle specific
        this.max_rate_of_climb = 0;
        // the current speed
        this.current_speed = 0.0;
        // max speed - this is in game units
        this.max_speed = 0;
        // max offroad speed
        this.max_offroad_speed = 0;
        // whether we are offroad or not
        this.offroad = true;
        // this is calculated
        this.max_dynamic_speed = 0;
        this.last_dynamic_speed_update = 0;
        this.dynamic_speed_update_interval = 0.5;
        this.rolling_resistance_coeff = 0.03; // Base coeff; updated by terrain
        this.gravity = 9.81;
        // minimum speed needed to take off
        // stall speed. should be affected by angle of attack
        this.stall_speed = 0;
        this.rotation_speed = 0; // max rotation speed around axis (wheel steering)
        // update physics needs to know if its never been run before
        this.first_update = true;
        // used for death message
        this.collision_log = [];
        // used for targeting
        this.recent_noise_or_move = false;
        // reset in update
        this.last_noise_or_move_time = 0; // in world.world_seconds
        this.recent_noise_or_move_reset_seconds = 30;
        // --- system checks ---
        // these are useful for the ai to understand system status without having to query a bunch of things
        // this means one or more engine is on
        this.engines_on = false;
        this.electrical_system_functioning = false;
        // vehicle is damaged to the point that it is out of action
        // this causes the ai humans to bail out, but the vehicle still updates.
        this.vehicle_disabled = false;
        // set by a gunner. lets soldiers know to not enter the vehicle
        this.vehicle_out_of_ammo = false;
        // tracks whether there is a fuel leak. true means increased risk of explosion
        this.fuel_leak = false;
        this.on_fire = false;
        this.last_fire_check = 0;
        this.fire_check_interval = 15;
        // - leave tracks on the ground -
        // this is turned on when throttle>0 and current_speed==0 and weight>500
        this.tracks_enabled = false;
        this.tracks_last_time = 0;
        this.tracks_interval = 0.5;
        this.tracks_count = 0;
        this.tracks_max = 10;
        this.tracks_left_offset = [0, (-(15))];
        this.tracks_right_offset = [0, 15];
    }
    // ---------------------------------------------------------------------------
    add_hit_data(projectile: any, penetration: any, side: any, distance: any, compartment_hit: any, result: any, pen_value: any, armor_value: any) {
        // add hit data to the collision log
        let hit: any;
        let marker: any;
        let b: any;

        hit = new HitData(this.owner, projectile, penetration, side, distance, compartment_hit, result, pen_value, armor_value);
        this.collision_log.push(hit);
        if (py_bool(this.owner.world.hit_markers)) {
            marker = world_builder.spawn_object(this.owner.world, this.owner.world_coords, "hit_marker", true);
            marker.ai.setup(this.owner, hit);
        }
        // allow human to respond to hit
        for (b of py_iter(this.vehicle_crew)) {
            if (py_bool(b.role_occupied)) {
                b.human.ai.handle_event("vehicle_hit", hit);
            }
        }
    }
    // ---------------------------------------------------------------------------
    attach_tow_object(tow_object: any) {
        // attach an object for towing
        if (py_bool((this.towed_object !== null))) {
            this.detach_tow_object();
        }
        this.towed_object = tow_object;
        if (py_bool(this.towed_object.is_vehicle)) {
            this.towed_object.ai.in_tow = true;
        }
    }
    // ---------------------------------------------------------------------------
    check_if_human_in_vehicle(human: any) {
        // returns a bool as to whether a specific human is in the vehicle
        let role: any;

        for (role of py_iter(this.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                if (py_bool(py_eq(role.human, human))) {
                    return true;
                }
            }
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    check_if_vehicle_is_full() {
        // returns a bool as to whether the vehicle is full
        let role: any;

        for (role of py_iter(this.vehicle_crew)) {
            if (py_bool((role.role_occupied === false))) {
                return false;
            }
        }
        return true;
    }
    // ---------------------------------------------------------------------------
    check_if_vehicle_is_occupied() {
        // returns bool as to whether any humans are crewing the vehicle
        let role: any;

        for (role of py_iter(this.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                return true;
            }
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    get_primary_gun_penetration(distance: any) {
        // get the penetration value of the vehicle's primary gun at a given distance
        //         returns penetration in mm, or 0 if vehicle has no functional gun
        //         
        let primary_turret: any;
        let turret: any;
        let primary_weapon: any;
        let magazine: any;
        let projectile: any;
        let projectile_type: any;
        let lower_distance: any;
        let upper_distance: any;
        let lower_pen: any;
        let upper_pen: any;
        let t: any;
        let penetration: any;

        primary_turret = null;
        for (turret of py_iter(this.turrets)) {
            if (py_bool(turret.ai.primary_turret)) {
                primary_turret = turret;
                break;
            }
        }
        if (py_bool((primary_turret === null))) {
            return 0;
        }
        primary_weapon = primary_turret.ai.primary_weapon;
        if (py_bool((primary_weapon === null))) {
            return 0;
        }
        magazine = primary_weapon.ai.magazine;
        if (py_bool((magazine === null))) {
            return 0;
        }
        // note - if magazine is empty we return 0, but the vehicle may still be
        // a threat if it reloads. threat scoring handles this by also considering armor
        if (py_bool(py_eq(py_len(magazine.ai.projectiles), 0))) {
            return 0;
        }
        projectile = py_get(magazine.ai.projectiles, (-(1)));
        projectile_type = projectile.ai.projectile_type;
        if (py_bool((!(py_in(penetration_calculator.projectile_data, projectile_type))))) {
            return 0;
        }
        if (py_bool((distance >= penetration_calculator.max_distance))) {
            return py_get(py_get(penetration_calculator.projectile_data, projectile_type), py_str(penetration_calculator.max_distance));
        }
        lower_distance = py_int((py_floordiv(distance, 500) * 500));
        upper_distance = py_int((lower_distance + 500));
        lower_pen = py_get(py_get(penetration_calculator.projectile_data, projectile_type), py_str(lower_distance));
        upper_pen = py_get(py_get(penetration_calculator.projectile_data, projectile_type), py_str(upper_distance));
        t = ((distance - lower_distance) / 500);
        penetration = (lower_pen + (t * (upper_pen - lower_pen)));
        return penetration;
    }
    // ---------------------------------------------------------------------------
    check_wheel_health() {
        // check the health of all the wheels against minimums
        let wheel_count: any;
        let b: any;

        // front left
        wheel_count = py_len(this.front_left_wheels);
        for (b of py_iter(this.front_left_wheels)) {
            if (py_bool(b.ai.destroyed)) {
                wheel_count -= 1;
            }
        }
        if (py_bool((wheel_count < this.min_wheels_per_side_front))) {
            this.vehicle_disabled = true;
            return;
        }
        // front right
        wheel_count = py_len(this.front_right_wheels);
        for (b of py_iter(this.front_right_wheels)) {
            if (py_bool(b.ai.destroyed)) {
                wheel_count -= 1;
            }
        }
        if (py_bool((wheel_count < this.min_wheels_per_side_front))) {
            this.vehicle_disabled = true;
            return;
        }
        // rear left
        wheel_count = py_len(this.rear_left_wheels);
        for (b of py_iter(this.rear_left_wheels)) {
            if (py_bool(b.ai.destroyed)) {
                wheel_count -= 1;
            }
        }
        if (py_bool((wheel_count < this.min_wheels_per_side_rear))) {
            this.vehicle_disabled = true;
            return;
        }
        // rear right
        wheel_count = py_len(this.rear_right_wheels);
        for (b of py_iter(this.rear_right_wheels)) {
            if (py_bool(b.ai.destroyed)) {
                wheel_count -= 1;
            }
        }
        if (py_bool((wheel_count < this.min_wheels_per_side_rear))) {
            this.vehicle_disabled = true;
            return;
        }
    }
    // ---------------------------------------------------------------------------
    detach_tow_object() {
        // detach an object that we are towing
        if (py_bool((!(py_eq(this.towed_object, null))))) {
            if (py_bool(this.towed_object.is_vehicle)) {
                this.towed_object.ai.in_tow = false;
            }
            this.towed_object = null;
        }
    }
    // ---------------------------------------------------------------------------
    event_collision(event_data: any) {
        // handle a collision event
        if (py_bool(event_data.is_projectile)) {
            this.projectile_collision(event_data);
        } else if (py_bool(event_data.is_grenade)) {
            py_print("bonk");
        } else {
            log.add_data("error", ("ai_vehicle event_collision - unhandled collision type" + event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_add_inventory(event_data: any) {
        // add an object to the inventory
        if (py_bool(event_data.is_human)) {
            // we don't want humans in here
            py_print("! Error - human added to vehicle inventory");
        // put whatever it is in the inventory
        } else {
            this.inventory.push(event_data);
        }
    }
    // ---------------------------------------------------------------------------
    event_remove_inventory(event_data: any) {
        // remove an object from the inventory
        if (py_bool(py_in(this.inventory, event_data))) {
            py_list_remove(this.inventory, event_data);
            if (py_bool(event_data.is_radio)) {
                if (py_bool(py_eq(this.radio, event_data))) {
                    this.radio = null;
                }
            }
            // make sure the obj world_coords reflect the obj that had it in inventory
            event_data.world_coords = copy(this.owner.world_coords);
        }
    }
    // ---------------------------------------------------------------------------
    event_throwable_explosion_on_top_of_vehicle(throwable: any) {
        // handle a throwable exploding on the top of the vehicle
        let compartment: any;
        let b: any;
        let shrapnel: any;

        // the blast already reached this vehicle. open crew are handled there.
        // what remains is splinters into the roof, which a thin can does not pierce.
        compartment = random.choice(["vehicle_body", "passenger_compartment"]);
        for (b of py_range(throwable.ai.shrapnel_count).toArray()) {
            // special code to make sure the shrapnel hits the top armor
            shrapnel = world_builder.spawn_object(this.owner.world, this.owner.world_coords, "projectile", false);
            shrapnel.ai.projectile_type = "shrapnel";
            shrapnel.name = "shrapnel";
            shrapnel.ai.starting_coords = copy(this.owner.world_coords);
            shrapnel.ai.shooter = throwable.ai.equipper;
            shrapnel.ai.weapon = throwable;
            if (py_bool(py_eq(compartment, "vehicle_body"))) {
                this.projectile_hit_vehicle_body(shrapnel, "top", 0);
            } else {
                this.projectile_hit_passenger_compartment(shrapnel, "top", 0);
            }
        }
    }
    // ---------------------------------------------------------------------------
    handle_component_damage(damaged_component: any, projectile: any) {
        // handle damage to a component
        let role: any;
        let b: any;
        let heading: any;
        let smoke_coords: any;
        let temp: any;
        let tank: any;
        let offset: any;

        if (py_bool(py_eq(damaged_component, "driver_projectile"))) {
            for (role of py_iter(this.vehicle_crew)) {
                if (py_bool((((_t: any) => py_bool(_t) ? (role.role_occupied) : _t)(py_eq(role.role_name, "driver"))))) {
                    role.human.ai.handle_event("collision", projectile);
                    return;
                }
            }
            if (py_bool(py_eq(random.randint(0, 1), 0))) {
                this.on_fire = true;
            }
        } else if (py_bool(py_eq(damaged_component, "engine"))) {
            for (b of py_iter(this.engines)) {
                b.ai.damaged = true;
                if (py_bool(b.ai.internal_combustion)) {
                    // smoke!
                    heading = math_2d.get_heading_from_rotation((this.owner.rotation_angle + 180));
                    smoke_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, b.ai.exhaust_position_offset);
                    world_builder.spawn_smoke_cloud(this.owner.world, smoke_coords, heading, 40);
                    world_builder.spawn_smoke_cloud(this.owner.world, smoke_coords, heading, 40);
                }
            }
            this.vehicle_disabled = true;
        } else if (py_bool(py_eq(damaged_component, "all_crew"))) {
            for (role of py_iter(this.vehicle_crew)) {
                if (py_bool(role.role_occupied)) {
                    role.human.ai.handle_event("collision", projectile);
                }
            }
        } else if (py_bool(py_eq(damaged_component, "random_crew_projectile"))) {
            for (role of py_iter(this.vehicle_crew)) {
                if (py_bool(role.role_occupied)) {
                    if (py_bool(py_eq(random.randint(0, 1), 1))) {
                        role.human.ai.handle_event("collision", projectile);
                    }
                }
            }
        } else if (py_bool(py_eq(damaged_component, "random_crew_explosion"))) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((this.on_fire === false)) : _t)(this.fuel_leak)))) {
                if (py_bool(py_eq(random.randint(0, 1), 0))) {
                    this.on_fire = true;
                }
            }
            for (role of py_iter(this.vehicle_crew)) {
                if (py_bool(role.role_occupied)) {
                    if (py_bool(py_eq(random.randint(0, 1), 1))) {
                        role.human.ai.handle_event("explosion", 100);
                    }
                }
            }
        } else if (py_bool(py_eq(damaged_component, "random_crew_fire"))) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((this.on_fire === false)) : _t)(this.fuel_leak)))) {
                if (py_bool(py_eq(random.randint(0, 1), 0))) {
                    this.on_fire = true;
                }
            }
            for (role of py_iter(this.vehicle_crew)) {
                if (py_bool(role.role_occupied)) {
                    if (py_bool(py_eq(random.randint(0, 1), 1))) {
                        role.human.ai.handle_hit_with_flame();
                    }
                }
            }
        } else if (py_bool(py_eq(damaged_component, "ammo_rack"))) {
            temp = random.randint(0, this.ammo_rack_capacity);
            if (py_bool((temp < py_len(this.ammo_rack)))) {
                this.handle_component_damage("random_crew_explosion", projectile);
                this.handle_component_damage("random_crew_explosion", projectile);
                this.handle_component_damage("engine", projectile);
                this.vehicle_disabled = true;
                for (b of py_iter(this.turrets)) {
                    b.ai.turret_jammed = true;
                    if (py_bool(b.ai.primary_weapon)) {
                        b.ai.primary_weapon.ai.damaged = true;
                    }
                    if (py_bool(b.ai.coaxial_weapon)) {
                        b.ai.coaxial_weapon.ai.damaged = true;
                    }
                }
                world_builder.spawn_explosion_and_fire(this.owner.world, this.owner.world_coords, 10, 30);
                return true;
            }
            return false;
        } else if (py_bool(py_eq(damaged_component, "miraculously unharmed"))) {
        } else if (py_bool(py_eq(damaged_component, "fuel_tank"))) {
            tank = random.choice(this.fuel_tanks);
            this.fuel_leak = true;
            // fuel tank should be a ai_container
            tank.ai.punctured = true;
            // the more hits the more leaks.
            tank.ai.container_integrity -= random.uniform(0.1, 0.3);
            // spawn heavy smoke from fuel leak - multiple positions for volume
            heading = math_2d.get_heading_from_rotation((this.owner.rotation_angle + 180));
            for (offset of py_iter([[50, 0], [40, 15], [40, (-(15))]])) {
                smoke_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, offset);
                world_builder.spawn_smoke_cloud(this.owner.world, smoke_coords, heading, 30);
            }
            if (py_bool(py_eq(random.randint(0, 1), 0))) {
                this.on_fire = true;
            }
            if (py_bool(py_eq(random.randint(0, 1), 0))) {
                this.handle_component_damage("random_crew_fire", projectile);
            }
        } else {
            log.add_data("error", `ai_vehicle.handle_component_damage unrecognized damage:${py_str(damaged_component)}`, true);
        }
    }
    // ---------------------------------------------------------------------------
    handle_aileron_left() {
        // handle left aileron input
        this.ailerons = 1;
    }
    // ---------------------------------------------------------------------------
    handle_aileron_right() {
        // handle right aileron input
        this.ailerons = (-(1));
    }
    // ---------------------------------------------------------------------------
    handle_elevator_up() {
        // handle elevator up event
        this.elevator = (-(1));
    }
    // ---------------------------------------------------------------------------
    handle_elevator_down() {
        // handle elevator down event
        this.elevator = 1;
    }
    // ---------------------------------------------------------------------------
    handle_event(event: any, event_data: any) {
        // overrides base handle_event
        // EVENT - text describing event
        // event_data - most likely a world_object but could be anything
        if (py_bool(py_eq(event, "add_inventory"))) {
            this.event_add_inventory(event_data);
        } else if (py_bool(py_eq(event, "collision"))) {
            this.event_collision(event_data);
        } else if (py_bool(py_eq(event, "explosion"))) {
            this.handle_explosion(event_data);
        } else if (py_bool(py_eq(event, "remove_inventory"))) {
            this.event_remove_inventory(event_data);
        } else if (py_bool(py_eq(event, "throwable_explosion_on_top_of_vehicle"))) {
            this.event_throwable_explosion_on_top_of_vehicle(event_data);
        } else {
            py_print(((("Error: " + this.owner.name) + " cannot handle event ") + event));
        }
    }
    // ---------------------------------------------------------------------------
    handle_flaps_down() {
        // handle flaps down event
        this.flaps = 1;
    }
    // ---------------------------------------------------------------------------
    handle_flaps_up() {
        // handle flaps up event
        this.flaps = 0;
    }
    // ---------------------------------------------------------------------------
    handle_explosion(event_data: any) {
        // handle the vehicle being hit by an explosion
        let power: any;
        let explosion_coords: any;
        let half_length: any;
        let half_width: any;
        let hit_side: any;
        let relative_angle: any;
        let armor_thickness: any;

        power = py_get(event_data, "power");
        explosion_coords = py_get(event_data, "coords");
        // Calculate which side of the vehicle was hit
        const _u1 = math_2d.get_collision_half_extents(this.owner);
        half_length = _u1[0];
        half_width = _u1[1];
        const _u2 = math_2d.calculate_hit_side(this.owner.rotation_angle, math_2d.get_rotation(this.owner.world_coords, explosion_coords), this.owner.world_coords, explosion_coords, half_length, half_width);
        hit_side = _u2[0];
        relative_angle = _u2[1];
        // Get armor thickness for the hit side (including spaced armor)
        armor_thickness = (py_get(py_get(this.vehicle_armor, hit_side), 0) + py_get(py_get(this.vehicle_armor, hit_side), 2));
        // plate stops the blast. an open compartment, or a skin under 5 mm, does not.
        // power under 40 is the fringe of a burst and does not reach open crew.
        // a thick plate still needs the shell body to defeat it. tracks are not modeled.
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((((_t: any) => py_bool(_t) ? ((power >= 40)) : _t)(this.open_top))))((armor_thickness < 5))))) {
            this.handle_component_damage("random_crew_explosion", null);
        }
    }
    // ---------------------------------------------------------------------------
    handle_hit_with_flame() {
        // handle the vehicle being hit with flame
        if (py_bool(this.open_top)) {
            this.handle_component_damage("random_crew_fire", null);
            this.on_fire = true;
        } else if (py_bool(py_eq(random.randint(0, 3), 3))) {
            this.handle_component_damage("random_crew_fire", null);
        }
    }
    // ---------------------------------------------------------------------------
    handle_internal_burst(projectile: any) {
        // APHE shell body breaks up after the plate is defeated.
        // 
        //         Two applications of the shell itself. This replaces the intact-shell
        //         crew hit. Plate fragments are applied separately.
        //         
        this.handle_component_damage("random_crew_projectile", projectile);
        this.handle_component_damage("random_crew_projectile", projectile);
    }
    // ---------------------------------------------------------------------------
    roll_ammo_detonation(projectile: any, has_racks: any, internal_burst: any) {
        // chance the round finds stowed ammunition.
        // 
        //         A burst fills the compartment, so the rack is more likely to be in
        //         the fragment cone than it is for a single intact shot.
        //         Returns True when a stowed round actually cooks off.
        //         
        let chance: any;

        if (py_bool((has_racks === false))) {
            return false;
        }
        // 1 in 2 after a burst, 1 in 3 for intact shot
        if (py_bool(internal_burst)) {
            chance = 2;
        } else {
            chance = 3;
        }
        if (py_bool((!(py_eq(random.randint(1, chance), 1))))) {
            return false;
        }
        return (this.handle_component_damage("ammo_rack", projectile) === true);
    }
    // ---------------------------------------------------------------------------
    hull_machinery_hit(side: any, projectile: any) {
        // one extra component behind the hull plate that was defeated.
        // 
        //         The engine is only on the end of the vehicle where it is mounted.
        //         Fuel sits at the rear and along the sides. Returns the hit-log phrase.
        //         
        let engine_this_end: any;
        let candidates: any;
        let choice: any;

        engine_this_end = false;
        if (py_bool((((_t: any) => py_bool(_t) ? (this.engine_at_front) : _t)(py_eq(side, "front"))))) {
            engine_this_end = true;
        } else if (py_bool((((_t: any) => py_bool(_t) ? ((this.engine_at_front === false)) : _t)(py_eq(side, "rear"))))) {
            engine_this_end = true;
        }
        candidates = [];
        if (py_bool((((_t: any) => py_bool(_t) ? ((py_len(this.engines) > 0)) : _t)(engine_this_end)))) {
            candidates.push("engine");
        }
        if (py_bool((((_t: any) => py_bool(_t) ? ((py_len(this.fuel_tanks) > 0)) : _t)(py_in(["left", "right", "rear"], side))))) {
            candidates.push("fuel_tank");
        }
        if (py_bool(py_eq(py_len(candidates), 0))) {
            return "";
        }
        // the component fills part of that face, not the whole plate
        if (py_bool(py_eq(random.randint(0, 1), 0))) {
            return "";
        }
        choice = random.choice(candidates);
        this.handle_component_damage(choice, projectile);
        if (py_bool(py_eq(choice, "engine"))) {
            return "engine";
        }
        return "fuel tank";
    }
    // ---------------------------------------------------------------------------
    handle_spalling_damage(compartment: any, projectile: any, attempts: any = null, keep_all: any = false) {
        // throw armor fragments into the compartment.
        // 
        //         attempts None is the near-miss roll: 1-3 tries, one in three kept.
        //         A perforation passes an attempt count and keep_all, because the plug
        //         is already inside. Returns how many fragments were spawned.
        //         
        let spawned: any;
        let _: any;
        let shrapnel: any;

        if (py_bool((attempts === null))) {
            attempts = random.randint(1, 3);
            keep_all = false;
        }
        spawned = 0;
        for (_ of py_range(attempts).toArray()) {
            if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_eq(random.randint(0, 2), 0)))(keep_all)))) {
                shrapnel = world_builder.spawn_object(this.owner.world, this.owner.world_coords, "projectile", false);
                shrapnel.ai.projectile_type = "shrapnel";
                shrapnel.name = "shrapnel";
                shrapnel.ai.starting_coords = copy(this.owner.world_coords);
                shrapnel.ai.shooter = projectile.ai.shooter;
                shrapnel.ai.weapon = projectile.ai.weapon;
                if (py_bool(py_eq(compartment, "passenger_compartment"))) {
                    this.handle_component_damage("random_crew_projectile", shrapnel);
                // vehicle_body
                } else {
                    this.handle_component_damage("driver_projectile", shrapnel);
                }
                spawned += 1;
            }
        }
        return spawned;
    }
    // ---------------------------------------------------------------------------
    handle_rudder_left() {
        // handle left rudder input
        this.rudder = (-(1));
    }
    // ---------------------------------------------------------------------------
    handle_rudder_right() {
        // handle right rudder input
        this.rudder = 1;
    }
    // ---------------------------------------------------------------------------
    handle_start_engines() {
        // handle starting the engines
        let b: any;

        // nothing to start. engines[0] below is only valid when the list is non-empty.
        if (py_bool(py_eq(py_len(this.engines), 0))) {
            return;
        }
        // check batteries
        // for now we are just checking if any of the batteries have any juice
        // note - once the engines use magnetos or compression and dont need
        // a functioning battery to keep going once started.
        if (py_bool((((_t: any) => py_bool(_t) ? (py_get(this.engines, 0).ai.internal_combustion) : _t)((this.electrical_system_functioning === false))))) {
            return;
        }
        // turn engines on
        for (b of py_iter(this.engines)) {
            if (py_bool(py_eq(b.ai.engine_on, false))) {
                if (py_bool((b.ai.damaged === false))) {
                    b.ai.engine_on = true;
                }
            }
        }
        this.spawn_engine_exhaust();
    }
    // ---------------------------------------------------------------------------
    handle_stop_engines() {
        // handle stopping the engines
        let b: any;

        for (b of py_iter(this.engines)) {
            if (py_bool(py_eq(b.ai.engine_on, true))) {
                b.ai.engine_on = false;
            }
        }
        // every engine is off, so the alternator must stop charging
        this.engines_on = false;
    }
    // ---------------------------------------------------------------------------
    handle_steer_left() {
        // recieve left steering input
        if (py_bool((this.owner.altitude < 1))) {
            this.wheel_steering = 1;
        }
    }
    // ---------------------------------------------------------------------------
    handle_steer_right() {
        // recieve left steering input
        if (py_bool((this.owner.altitude < 1))) {
            this.wheel_steering = (-(1));
        }
    }
    // ---------------------------------------------------------------------------
    handle_steer_neutral() {
        // reset steerign to zero
        this.wheel_steering = 0;
    }
    // ---------------------------------------------------------------------------
    handle_throttle_up() {
        // adjust the throttle a bit over time
        // ! note - nothing actually uses this apparently..
        if (py_bool(py_eq(this.current_speed, 0))) {
            this.tracks_enabled = true;
            this.spawn_engine_exhaust();
        }
        this.throttle += (1 * this.owner.world.time_passed_seconds);
        if (py_bool((this.throttle > 1))) {
            this.throttle = 1;
        }
        // throttle_zero stays as set. true is the ground-vehicle default and
        // means neutral_controls eases the pedal back to idle. that is not a fault.
    }
    // ---------------------------------------------------------------------------
    handle_throttle_down() {
        // adjust the throttle a bit over time
        // note nothing actuall uses this apparently
        this.throttle -= (1 * this.owner.world.time_passed_seconds);
        if (py_bool((this.throttle < 0))) {
            this.throttle = 0;
        }
    }
    // ---------------------------------------------------------------------------
    neutral_controls() {
        // return controls to neutral over time
        let time_passed: any;

        // controls should return to neutral over time
        time_passed = this.owner.world.time_passed_seconds;
        // return wheel to neutral
        this.wheel_steering = math_2d.regress_to_zero(this.wheel_steering, time_passed);
        // return throttle to neutral
        // we want this to happen no matter what if the vehicle is disabled
        // otherwise there can be a continious smoke output from throttle>0 with no movement
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.vehicle_disabled))(this.throttle_zero)))) {
            this.throttle = math_2d.regress_to_zero(this.throttle, time_passed);
        }
        if (py_bool(this.brake_zero)) {
            this.brake_power = math_2d.regress_to_zero(this.brake_power, time_passed);
        }
        // aierlons
        this.ailerons = math_2d.regress_to_zero(this.ailerons, time_passed);
        // elevator
        this.elevator = math_2d.regress_to_zero(this.elevator, time_passed);
        // rudder
        this.rudder = math_2d.regress_to_zero(this.rudder, time_passed);
    }
    // ---------------------------------------------------------------------------
    projectile_bounce(projectile: any) {
        // bounce/deflect a projectile
        if (py_bool(py_eq(random.randint(0, 3), 3))) {
            projectile.ai.flightTime = (projectile.ai.maxTime - random.uniform(0.2, 0.5));
            projectile.rotation_angle = py_mod((projectile.rotation_angle + 180), 360);
            projectile.rotation_angle += random.randint((-(30)), 30);
            projectile.heading = math_2d.get_heading_from_rotation(projectile.rotation_angle);
            projectile.ai.ignore_list = [this.owner];
            projectile.reset_image = true;
        } else {
            projectile.wo_stop();
        }
    }
    // ---------------------------------------------------------------------------
    projectile_collision(projectile: any) {
        let half_length: any;
        let half_width: any;
        let hit_side: any;
        let relative_angle: any;
        let hit_height: any;
        let area_hit_options: any;
        let possible_turrets: any;
        let b: any;
        let area_hit: any;
        let turret: any;
        let mount_side: any;

        // -- determine what area the projectile hit --
        const _u3 = math_2d.get_collision_half_extents(this.owner);
        half_length = _u3[0];
        half_width = _u3[1];
        const _u4 = math_2d.calculate_hit_side(this.owner.rotation_angle, projectile.rotation_angle, this.owner.world_coords, projectile.world_coords, half_length, half_width);
        hit_side = _u4[0];
        relative_angle = _u4[1];
        hit_height = random.choice(["high", "low"]);
        area_hit_options = [];
        possible_turrets = [];
        if (py_bool(py_eq(hit_height, "high"))) {
            for (b of py_iter(this.turrets)) {
                if (py_bool(py_eq(b.ai.vehicle_mount_side, "top"))) {
                    possible_turrets.push(b);
                }
            }
            area_hit_options.push("passenger_compartment");
        }
        if (py_bool(py_eq(hit_height, "low"))) {
            for (b of py_iter(this.turrets)) {
                if (py_bool(py_eq(b.ai.vehicle_mount_side, hit_side))) {
                    possible_turrets.push(b);
                }
            }
            area_hit_options.push("vehicle_body");
            if (py_bool(py_in(["left", "right"], hit_side))) {
                area_hit_options.push("wheels");
            }
        }
        if (py_bool((py_len(possible_turrets) > 0))) {
            area_hit_options.push("turret");
        }
        area_hit = random.choice(area_hit_options);
        // ! Note : it is important that these subfunctions remove projectile from world if it doesn't bounce
        if (py_bool(py_eq(area_hit, "vehicle_body"))) {
            this.projectile_hit_vehicle_body(projectile, hit_side, relative_angle);
        } else if (py_bool(py_eq(area_hit, "passenger_compartment"))) {
            this.projectile_hit_passenger_compartment(projectile, hit_side, relative_angle);
        } else if (py_bool(py_eq(area_hit, "wheels"))) {
            this.projectile_hit_wheel(projectile, hit_side, relative_angle);
        } else if (py_bool(py_eq(area_hit, "turret"))) {
            turret = random.choice(possible_turrets);
            // small gives a 50% chance to miss the mount and strike the plate it sits on.
            // a top mount sits on the passenger compartment, on the side the shot came from.
            // a side mount sits on the vehicle body of its vehicle_mount_side.
            if (py_bool(turret.ai.small)) {
                if (py_bool(py_eq(random.randint(0, 1), 1))) {
                    turret.ai.handle_event("collision", projectile);
                } else {
                    mount_side = turret.ai.vehicle_mount_side;
                    if (py_bool(py_eq(mount_side, "top"))) {
                        this.projectile_hit_passenger_compartment(projectile, hit_side, relative_angle);
                    } else if (py_bool(py_in(["front", "rear", "left", "right", "bottom"], mount_side))) {
                        this.projectile_hit_vehicle_body(projectile, mount_side, relative_angle);
                    } else {
                        this.projectile_hit_vehicle_body(projectile, hit_side, relative_angle);
                    }
                }
            } else {
                turret.ai.handle_event("collision", projectile);
            }
        } else {
            log.add_data("error", `ai_vehicle.projectile_collision unknown area_hit:${py_str(area_hit)}`, true);
        }
        world_builder.spawn_sparks(this.owner.world, projectile.world_coords, random.randint(1, 2));
    }
    // ---------------------------------------------------------------------------
    projectile_hit_passenger_compartment(projectile: any, side: any, relative_angle: any) {
        // handle a projectile hit to the passenger compartment
        let distance: any;
        let plate: any;
        let penetration: any;
        let pen_value: any;
        let armor_value: any;
        let spaced_effect: any;
        let result: any;
        let thickness: any;
        let diameter: any;
        let overmatch: any;
        let explosive: any;
        let internal: any;
        let join: any;
        let attempts: any;
        let count: any;
        let has_racks: any;
        let continued: any;

        distance = math_2d.get_distance(this.owner.world_coords, projectile.ai.starting_coords);
        plate = py_get(this.passenger_compartment_armor, side);
        const _u5 = penetration_calculator.calculate_penetration(projectile, distance, "steel", plate, side, relative_angle);
        penetration = _u5[0];
        pen_value = _u5[1];
        armor_value = _u5[2];
        spaced_effect = _u5[3];
        result = "";
        if (py_bool(py_eq(spaced_effect, "destabilized"))) {
            result = "destabilized by spaced armor";
        }
        thickness = py_get(plate, 0);
        diameter = penetration_calculator.projectile_diameter(projectile);
        overmatch = penetration_calculator.overmatch_ratio(pen_value, armor_value);
        explosive = penetration_calculator.is_explosive(projectile);
        internal = (((_t: any) => py_bool(_t) ? (penetration_calculator.is_internal_burst(projectile)) : _t)((thickness >= 1)));
        // an impact fuze bursts in an open compartment. a base fuze does not.
        if (py_bool((((_t: any) => py_bool(_t) ? (penetration) : _t)(explosive)))) {
            internal = true;
        }
        join = penetration_calculator.join_hit_result;
        if (py_bool(penetration)) {
            // no plate: the shot may pass through empty volume, and a base
            // fuze is not started by canvas
            if (py_bool((((_t: any) => py_bool(_t) ? ((internal === false)) : _t)((thickness < 1))))) {
                if (py_bool(py_eq(random.randint(0, 1), 0))) {
                    this.handle_component_damage("random_crew_projectile", projectile);
                    result = join(result, "crew");
                } else {
                    result = join(result, "sailed through");
                }
            } else {
                attempts = penetration_calculator.perforation_fragment_attempts(thickness, diameter, pen_value, armor_value);
                if (py_bool((attempts > 0))) {
                    count = this.handle_spalling_damage("passenger_compartment", projectile, attempts, true);
                    result = join(result, `spall x${py_str(count)}`);
                }
                if (py_bool(internal)) {
                    this.handle_internal_burst(projectile);
                    result = join(result, "internal burst");
                } else {
                    this.handle_component_damage("random_crew_projectile", projectile);
                    result = join(result, "crew");
                }
                if (py_bool(this.cramped_crew_compartment)) {
                    this.handle_component_damage("random_crew_projectile", projectile);
                    result = join(result, "cramped compartment");
                }
                if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(random.randint(0, 1), 0)) : _t)(this.fuel_leak)))) {
                    this.handle_component_damage("random_crew_fire", projectile);
                    result = join(result, "crew fire");
                }
                has_racks = (((_t: any) => py_bool(_t) ? ((py_len(this.ammo_rack) > 0)) : _t)(this.passenger_compartment_ammo_racks));
                if (py_bool(this.roll_ammo_detonation(projectile, has_racks, internal))) {
                    result = join(result, "ammo rack");
                }
            }
            // a large overmatch still has speed after the first plate.
            // a shell that already burst does not burst again; the residual is inert.
            // HE bursts in this compartment and does not continue as an intact shell.
            // log this plate first so the follow-on hull line reads after it.
            continued = (((_t: any) => py_bool(_t) ? (py_eq(random.randint(0, 1), 0)) : _t)((((_t: any) => py_bool(_t) ? ((overmatch >= 2)) : _t)((explosive === false)))));
            if (py_bool(continued)) {
                result = join(result, "continued into hull");
            } else if (py_bool((explosive === false))) {
                projectile.wo_stop();
            }
            this.add_hit_data(projectile, penetration, side, distance, "Passenger Compartment", result, pen_value, armor_value);
            if (py_bool(continued)) {
                this.projectile_hit_vehicle_body(projectile, side, relative_angle, null, internal);
            } else if (py_bool(explosive)) {
                projectile.ai.contact_effect();
            }
        // near the ballistic limit, thick plate can scab with the shot still outside
        } else {
            if (py_bool((((_t: any) => py_bool(_t) ? (penetration_calculator.plate_throws_fragments(thickness, diameter)) : _t)((((_t: any) => py_bool(_t) ? ((!(py_eq(spaced_effect, "destabilized")))) : _t)((pen_value >= (armor_value * 0.9)))))))) {
                count = this.handle_spalling_damage("passenger_compartment", projectile);
                result = join(result, `spalling x${py_str(count)}`);
            }
            if (py_bool(explosive)) {
                result = join(result, "surface burst");
            }
            this.add_hit_data(projectile, penetration, side, distance, "Passenger Compartment", result, pen_value, armor_value);
            if (py_bool(explosive)) {
                projectile.ai.contact_effect();
            } else {
                this.projectile_bounce(projectile);
            }
        }
    }
    // ---------------------------------------------------------------------------
    projectile_hit_vehicle_body(projectile: any, side: any, relative_angle: any, armor_override: any = null, burst_already: any = false) {
        // handle a projectile hit to the vehicle body.
        // 
        //         burst_already is set when an APHE shell already broke up in the
        //         compartment it first defeated, so the residual does not burst again.
        //         
        let distance: any;
        let armor_to_use: any;
        let penetration: any;
        let pen_value: any;
        let armor_value: any;
        let spaced_effect: any;
        let result: any;
        let thickness: any;
        let diameter: any;
        let explosive: any;
        let internal: any;
        let join: any;
        let attempts: any;
        let count: any;

        distance = math_2d.get_distance(this.owner.world_coords, projectile.ai.starting_coords);
        armor_to_use = (py_bool((armor_override !== null)) ? (armor_override) : (py_get(this.vehicle_armor, side)));
        const _u6 = penetration_calculator.calculate_penetration(projectile, distance, "steel", armor_to_use, side, relative_angle);
        penetration = _u6[0];
        pen_value = _u6[1];
        armor_value = _u6[2];
        spaced_effect = _u6[3];
        result = "";
        if (py_bool(py_eq(spaced_effect, "destabilized"))) {
            result = "destabilized by spaced armor";
        }
        // the plate that can flake is the hull plate, not a wheel stacked on it
        thickness = py_get(py_get(this.vehicle_armor, side), 0);
        diameter = penetration_calculator.projectile_diameter(projectile);
        explosive = penetration_calculator.is_explosive(projectile);
        internal = (((_t: any) => py_bool(_t) ? (penetration_calculator.is_internal_burst(projectile)) : _t)((((_t: any) => py_bool(_t) ? ((burst_already === false)) : _t)((thickness >= 1)))));
        // HE that has already burst is a residual. a first HE plate bursts inside,
        // including a hit into an open mount with no plate.
        if (py_bool((((_t: any) => py_bool(_t) ? ((burst_already === false)) : _t)((((_t: any) => py_bool(_t) ? (penetration) : _t)(explosive)))))) {
            internal = true;
        }
        join = penetration_calculator.join_hit_result;
        if (py_bool(penetration)) {
            // HE is removed by the burst after the log. a residual does not burst again.
            if (py_bool((((_t: any) => py_bool(_t) ? _t : (burst_already))((explosive === false))))) {
                projectile.wo_stop();
            }
            attempts = penetration_calculator.perforation_fragment_attempts(thickness, diameter, pen_value, armor_value);
            if (py_bool((attempts > 0))) {
                count = this.handle_spalling_damage("vehicle_body", projectile, attempts, true);
                result = join(result, `spall x${py_str(count)}`);
            }
            if (py_bool(internal)) {
                this.handle_internal_burst(projectile);
                result = join(result, "internal burst");
            } else {
                this.handle_component_damage("driver_projectile", projectile);
                result = join(result, "driver");
            }
            if (py_bool(this.roll_ammo_detonation(projectile, (py_len(this.ammo_rack) > 0), internal))) {
                result = join(result, "ammo rack");
            }
            result = join(result, this.hull_machinery_hit(side, projectile));
            this.add_hit_data(projectile, penetration, side, distance, "Vehicle Body", result, pen_value, armor_value);
            if (py_bool((((_t: any) => py_bool(_t) ? ((burst_already === false)) : _t)(explosive)))) {
                projectile.ai.contact_effect();
            }
        // near the ballistic limit, thick plate can scab with the shot still outside
        } else {
            if (py_bool((((_t: any) => py_bool(_t) ? (penetration_calculator.plate_throws_fragments(thickness, diameter)) : _t)((((_t: any) => py_bool(_t) ? ((!(py_eq(spaced_effect, "destabilized")))) : _t)((pen_value >= (armor_value * 0.9)))))))) {
                count = this.handle_spalling_damage("vehicle_body", projectile);
                result = join(result, `spalling x${py_str(count)}`);
            }
            if (py_bool(explosive)) {
                result = join(result, "surface burst");
            }
            this.add_hit_data(projectile, penetration, side, distance, "Vehicle Body", result, pen_value, armor_value);
            if (py_bool(explosive)) {
                projectile.ai.contact_effect();
            } else if (py_bool((armor_override !== null))) {
                projectile.wo_stop();
            } else {
                this.projectile_bounce(projectile);
            }
        }
    }
    // ---------------------------------------------------------------------------
    projectile_hit_wheel(projectile: any, side: any, relative_angle: any) {
        // handle a projectile hit to a wheel
        let wheel: any;
        let distance: any;
        let penetration: any;
        let pen_value: any;
        let armor_value: any;
        let spaced_effect: any;
        let result: any;
        let explosive: any;
        let join: any;
        let augmented_armor: any;

        // note - vehicles that only have wheels in some of the groups will fair
        // better here. the flow should probably be updated to fix this.
        wheel = null;
        if (py_bool(py_eq(side, "left"))) {
            if (py_bool(py_eq(random.randint(0, 1), 0))) {
                if (py_bool(this.front_left_wheels)) {
                    wheel = random.choice(this.front_left_wheels);
                }
            } else if (py_bool(this.rear_left_wheels)) {
                wheel = random.choice(this.rear_left_wheels);
            }
        } else if (py_bool(py_eq(side, "right"))) {
            if (py_bool(py_eq(random.randint(0, 1), 0))) {
                if (py_bool(this.front_right_wheels)) {
                    wheel = random.choice(this.front_right_wheels);
                }
            } else if (py_bool(this.rear_right_wheels)) {
                wheel = random.choice(this.rear_right_wheels);
            }
        }
        if (py_bool(wheel)) {
            distance = math_2d.get_distance(this.owner.world_coords, projectile.ai.starting_coords);
            const _u7 = penetration_calculator.calculate_penetration(projectile, distance, "steel", wheel.ai.armor, side, relative_angle);
            penetration = _u7[0];
            pen_value = _u7[1];
            armor_value = _u7[2];
            spaced_effect = _u7[3];
            result = "";
            if (py_bool(py_eq(spaced_effect, "destabilized"))) {
                result = "destabilized by spaced armor";
            }
            explosive = penetration_calculator.is_explosive(projectile);
            join = penetration_calculator.join_hit_result;
            if (py_bool(penetration)) {
                if (py_bool(wheel.ai.destroyed)) {
                    // pass hit through to vehicle body (destroyed wheel adds no protection)
                    this.projectile_hit_vehicle_body(projectile, side, relative_angle);
                    result = "projectile passes through destroyed wheel";
                } else {
                    if (py_bool(wheel.ai.damaged)) {
                        wheel.ai.destroyed = true;
                        result = "wheel destroyed";
                    } else {
                        wheel.ai.damaged = true;
                        result = "wheel damaged";
                    }
                    // wheel penetrated - test against vehicle body with the wheel's
                    // armor thickness added as additional protection
                    augmented_armor = [(py_get(py_get(this.vehicle_armor, side), 0) + py_get(wheel.ai.armor, 0)), py_get(py_get(this.vehicle_armor, side), 1), (py_get(py_get(this.vehicle_armor, side), 2) + py_get(wheel.ai.armor, 2))];
                    this.projectile_hit_vehicle_body(projectile, side, relative_angle, augmented_armor);
                }
                // body handler records its own hit data and stops or bursts the shell
                // check if that was enough damage to disable the vehicle
                this.check_wheel_health();
            } else if (py_bool(explosive)) {
                result = join(result, "surface burst");
            } else {
                this.projectile_bounce(projectile);
            }
            this.add_hit_data(projectile, penetration, side, distance, "Wheel", result, pen_value, armor_value);
            // a holed wheel is judged by the hull behind it, and that call bursts.
            // a wheel that stops HE bursts here.
            if (py_bool((((_t: any) => py_bool(_t) ? (explosive) : _t)((penetration === false))))) {
                projectile.ai.contact_effect();
            }
        // no wheels hit
        // pass it to the vehicle body
        } else {
            this.projectile_hit_vehicle_body(projectile, side, relative_angle);
        }
    }
    // ---------------------------------------------------------------------------
    read_fuel_gauge() {
        // returns current fuel volume and maximum fuel volume combined across all tanks
        let max_volume: any;
        let current_volume: any;
        let tank: any;

        max_volume = 0;
        current_volume = 0;
        for (tank of py_iter(this.fuel_tanks)) {
            max_volume += tank.volume;
            if (py_bool((py_len(tank.ai.inventory) > 0))) {
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_in(py_get(tank.ai.inventory, 0).name, "diesel")))(py_in(py_get(tank.ai.inventory, 0).name, "gas"))))) {
                    current_volume += py_get(tank.ai.inventory, 0).volume;
                }
            }
        }
        return [current_volume, max_volume];
    }
    // ---------------------------------------------------------------------------
    spawn_engine_exhaust() {
        // spawn engine smoke
        let b: any;
        let heading: any;
        let smoke_coords: any;

        for (b of py_iter(this.engines)) {
            if (py_bool(b.ai.engine_on)) {
                if (py_bool(b.ai.internal_combustion)) {
                    // smoke!
                    heading = math_2d.get_heading_from_rotation((this.owner.rotation_angle + 180));
                    smoke_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, b.ai.exhaust_position_offset);
                    world_builder.spawn_smoke_cloud(this.owner.world, smoke_coords, heading);
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    update() {
        // overrides base update
        let b: any;

        if (py_bool(this.on_fire)) {
            this.update_vehicle_fire();
        }
        if (py_bool(this.tracks_enabled)) {
            this.update_tracks();
        }
        // update engines. recompute engines_on from the engines that are
        // actually running so a stopped engine does not leave the alternator charging.
        this.engines_on = false;
        for (b of py_iter(this.engines)) {
            // fuel burn and tractive force read engine.ai.throttle_control
            b.ai.throttle_control = this.throttle;
            b.update();
            // simple check for now
            if (py_bool(b.ai.engine_on)) {
                this.engines_on = true;
            }
        }
        // updates fuel tanks and handles fuel flow to engines
        this.update_fuel_system();
        // update batteries and electrical distribution
        this.update_electrical_system();
        // update radio
        if (py_bool((!(py_eq(this.radio, null))))) {
            this.radio.world_coords = copy(this.owner.world_coords);
            this.radio.update();
        }
        if (py_bool((this.owner.world.world_seconds > (this.last_dynamic_speed_update + this.dynamic_speed_update_interval)))) {
            this.last_dynamic_speed_update = this.owner.world.world_seconds;
            this.update_max_dynamic_speed();
        }
        if (py_bool((this.throttle > 0))) {
            if (py_bool(py_eq(this.current_speed, 0))) {
                if (py_bool((this.owner.weight > 500))) {
                    if (py_bool((this.max_wheels > 0))) {
                        this.tracks_enabled = true;
                    }
                    this.tracks_count = 0;
                    this.spawn_engine_exhaust();
                }
            }
        } else {
            this.acceleration = 0;
        }
        // update rate of climb
        this.update_rate_of_climb_calculation();
        this.update_physics();
        // bring controls back to neutral slowly over time
        this.neutral_controls();
        if (py_bool(this.recent_noise_or_move)) {
            if (py_bool(((this.owner.world.world_seconds - this.last_noise_or_move_time) > this.recent_noise_or_move_reset_seconds))) {
                this.recent_noise_or_move = false;
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_child_position_rotation() {
        // update the position and rotation of child objects
        let turret: any;
        let role: any;
        let base_coords: any;
        let base_rot: any;

        // this is only called when the vehicle position or rotation changes
        // it is also called by human_ai when it enters the vehicle
        // for roles with seat_rotates_with_turret, position/rot is relative to role.turret
        // turrets first - crew seats may be relative to a turret
        for (turret of py_iter(this.turrets)) {
            turret.ai.sync_to_vehicle();
        }
        // update passenger rotation and position
        for (role of py_iter(this.vehicle_crew)) {
            // if position is occupied
            if (py_bool(role.role_occupied)) {
                // stuff to change no matter what
                role.human.altitude = this.owner.altitude;
                // determine base for this role (vehicle or turret)
                if (py_bool((((_t: any) => py_bool(_t) ? ((role.turret !== null)) : _t)(role.seat_rotates_with_turret)))) {
                    base_coords = role.turret.world_coords;
                    base_rot = role.turret.rotation_angle;
                } else {
                    base_coords = this.owner.world_coords;
                    base_rot = this.owner.rotation_angle;
                }
                // if position is visible and grid square we are in is visible
                if (py_bool((((_t: any) => py_bool(_t) ? (this.owner.grid_square.visible) : _t)(role.seat_visible)))) {
                    // set the world coords with the offset
                    role.human.world_coords = math_2d.calculate_relative_position(base_coords, base_rot, role.seat_offset);
                    role.human.rotation_angle = (base_rot + role.seat_rotation);
                    role.human.reset_image = true;
                // just a simple position
                } else {
                    role.human.world_coords = copy(this.owner.world_coords);
                }
            }
        }
        // update towed object
        if (py_bool((!(py_eq(this.towed_object, null))))) {
            this.towed_object.world_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, this.tow_offset);
            if (py_bool((!(py_eq(this.towed_object.rotation_angle, this.owner.rotation_angle))))) {
                this.towed_object.rotation_angle = this.owner.rotation_angle;
                this.towed_object.reset_image = true;
            }
            if (py_bool(this.towed_object.is_vehicle)) {
                // need to specifically call this as it will not trigger on the towed object itself as its engine is not used
                this.towed_object.ai.update_child_position_rotation();
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_electrical_system() {
        // update the electrical system
        let b: any;
        let time_passed_hours: any;
        let charge: any;

        // update batteries
        this.electrical_system_functioning = false;
        for (b of py_iter(this.batteries)) {
            b.update();
            // quick and dirty check that at least one battery is functioning
            if (py_bool((b.ai.state_of_charge > 0))) {
                this.electrical_system_functioning = true;
            }
        }
        // electrical units are in hours for whatever reason. gotta get the conversion
        time_passed_hours = (this.owner.world.time_passed_seconds / 3600);
        charge = (this.alternator_amps * time_passed_hours); // I think the result of this is amp hours ?
        // charge batteries with the alternator
        // theoretically the charge should be divided up amongst all the batteries?
        // but then we should be modelling multiple alternators
        if (py_bool(this.engines_on)) {
            for (b of py_iter(this.batteries)) {
                b.ai.recharge(charge, true);
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_fuel_system() {
        // distributes fuel from the tanks to the engines
        let b: any;
        let fuel: any;
        let c: any;

        // update fuel tanks
        for (b of py_iter(this.fuel_tanks)) {
            b.update();
        }
        // well this is not great
        for (b of py_iter(this.engines)) {
            if (py_bool((b.ai.fuel_consumed > 0))) {
                fuel = 0;
                for (c of py_iter(this.fuel_tanks)) {
                    if (py_bool((fuel < b.ai.fuel_consumed))) {
                        if (py_bool(py_eq(py_len(c.ai.inventory), 1))) {
                            // fuel tank should have one object - the fuel liquid
                            if (py_bool(py_get(c.ai.inventory, 0).is_liquid)) {
                                if (py_bool(py_in(b.ai.fuel_type, py_get(c.ai.inventory, 0).name))) {
                                    const _u8 = math_2d.get_transfer_results(py_get(c.ai.inventory, 0).volume, fuel, b.ai.fuel_consumed);
                                    py_get(c.ai.inventory, 0).volume = _u8[0];
                                    fuel = _u8[1];
                                } else {
                                    py_print("warn - fuel type mismatch");
                                }
                            // note - this should hard kill the engine
                            } else {
                                py_print("Error: object in fuel tank is not liquid");
                            }
                        } else {
                        }
                    }
                }
                // should deal with contamination - but could also be empty
                // give the fuel we got from the tanks to the engine
                // if the engine doesn't get enough fuel it will eventuall shut off
                b.ai.fuel_consumed -= fuel;
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_heading() {
        // normalize rotation and update heading
        // mostly called by update_physics when rotation changes, but also
        // needed when the the rotation angle of the vehicle has to be fixed externally
        this.owner.rotation_angle = math_2d.get_normalized_angle(this.owner.rotation_angle);
        this.owner.heading = math_2d.get_heading_from_rotation(this.owner.rotation_angle);
        this.owner.reset_image = true;
    }
    // ---------------------------------------------------------------------------
    update_max_dynamic_speed() {
        let terrain: any;
        let terrain_max: any;

        terrain = this.owner.grid_square.get_terrain_type(this.owner.world_coords);
        // Tune coeffs to achieve desired max speeds via physics
        if (py_bool(py_eq(terrain, 3))) {
            // road - low resistance
            this.rolling_resistance_coeff = 0.015;
            terrain_max = this.max_speed;
        } else if (py_bool(py_eq(terrain, 0))) {
            // open ground
            this.rolling_resistance_coeff = 0.05;
            terrain_max = this.max_offroad_speed;
        } else if (py_bool(py_eq(terrain, 1))) {
            // vegetation
            this.rolling_resistance_coeff = 0.1;
            terrain_max = (this.max_offroad_speed * 0.5);
        } else if (py_bool(py_eq(terrain, 2))) {
            // tree
            this.rolling_resistance_coeff = 0.3;
            terrain_max = (this.max_offroad_speed * 0.1);
        } else {
            this.rolling_resistance_coeff = 0.03;
            terrain_max = this.max_offroad_speed;
        }
        this.max_dynamic_speed = terrain_max;
    }
    // ---------------------------------------------------------------------------
    update_physics() {
        // update the physics of the vehicle - FIXED & IMPROVED VERSION
        let time_passed: any;
        let heading_changed: any;
        let rotation_change: any;
        let total_engine_force: any;
        let e: any;
        let effective_rolling_coeff: any;
        let damaged: any;
        let destroyed: any;
        let wheel_list: any;
        let w: any;
        let speed_magnitude: any;
        let effective_force: any;
        let direction: any;
        let brake_decel: any;
        let gear_velocity: any;

        time_passed = this.owner.world.time_passed_seconds;
        heading_changed = false;
        if (py_bool(this.first_update)) {
            this.first_update = false;
            heading_changed = true;
        }
        // --------------------------------------------------------------
        // 1. ROTATION (ground + air)
        // --------------------------------------------------------------
        if (py_bool((this.owner.altitude < 1))) {
            // Ground steering (wheels)
            rotation_change = ((this.rotation_speed * this.wheel_steering) * time_passed);
        // Air roll (ailerons)
        } else {
            rotation_change = ((this.rotation_speed * this.ailerons) * time_passed);
        }
        if (py_bool((((_t: any) => py_bool(_t) ? ((((_t: any) => py_bool(_t) ? _t : ((((_t: any) => py_bool(_t) ? ((((_t: any) => py_bool(_t) ? _t : ((this.brake_power > 0.3)))((this.throttle > 0.05)))) : _t)((Math.abs(this.wheel_steering) > 0.25)))))((Math.abs(this.current_speed) > 0.05)))) : _t)((!(py_eq(rotation_change, 0))))))) {
            // relaxed gate for realistic pivot/skid-steer at low speed.
            // Requires either forward speed OR active control input (throttle or brake)
            // so that dead/engine-off vehicles cannot rotate in place.
            // This still fully supports the AI ROTATING path (which sets throttle+brake+steering)
            // and heavy casemates on bad terrain.
            this.owner.rotation_angle += rotation_change;
            heading_changed = true;
        }
        // --------------------------------------------------------------
        // 2. CALCULATE TOTAL ENGINE FORCE
        // --------------------------------------------------------------
        total_engine_force = 0.0;
        for (e of py_iter(this.engines)) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((!(py_bool(e.ai.damaged)))) : _t)(e.ai.engine_on)))) {
                total_engine_force += (e.ai.max_engine_force * e.ai.throttle_control);
            }
        }
        // --------------------------------------------------------------
        // 3. DETERMINE EFFECTIVE ROLLING RESISTANCE (terrain + wheel damage)
        // --------------------------------------------------------------
        effective_rolling_coeff = this.rolling_resistance_coeff;
        // Count damaged/destroyed wheels
        const _u9 = 0;
        destroyed = _u9;
        damaged = _u9;
        for (wheel_list of py_iter([this.front_left_wheels, this.front_right_wheels, this.rear_left_wheels, this.rear_right_wheels])) {
            for (w of py_iter(wheel_list)) {
                if (py_bool(w.ai.destroyed)) {
                    destroyed += 1;
                } else if (py_bool(w.ai.damaged)) {
                    damaged += 1;
                }
            }
        }
        // Penalty: destroyed wheels hurt a lot more than just damaged ones
        effective_rolling_coeff += (damaged * 0.02);
        effective_rolling_coeff += (destroyed * 0.08);
        // Hard cap so a totally wrecked vehicle can still crawl a tiny bit
        effective_rolling_coeff = Math.min(effective_rolling_coeff, 0.6);
        // --------------------------------------------------------------
        // 4. ACCELERATION / DECELERATION LOGIC
        // --------------------------------------------------------------
        speed_magnitude = Math.abs(this.current_speed);
        if (py_bool((((_t: any) => py_bool(_t) ? ((total_engine_force > 0)) : _t)((this.throttle > 0))))) {
            // ---- POWERED ACCELERATION ----
            effective_force = (total_engine_force * this.throttle);
            this.acceleration = math_2d.calculate_acceleration(effective_force, effective_rolling_coeff, this.owner.drag_coefficient, this.owner.world.air_density, this.owner.frontal_area, this.owner.weight, speed_magnitude);
            this.current_speed += (this.acceleration * time_passed);
        // ---- COASTING / STOPPED ----
        // Only apply natural drag/rolling resistance if we're actually moving
        } else {
            if (py_bool((speed_magnitude > 0.3))) {
                // hysteresis to prevent jitter at stop
                this.acceleration = math_2d.calculate_acceleration(0, effective_rolling_coeff, this.owner.drag_coefficient, this.owner.world.air_density, this.owner.frontal_area, this.owner.weight, speed_magnitude);
                this.current_speed += (this.acceleration * time_passed);
            // Fully stopped, no engine → ZERO everything
            } else {
                this.acceleration = 0.0;
                this.current_speed = 0.0;
            }
            // Brakes work even with dead engine
            if (py_bool((this.brake_power > 0))) {
                if (py_bool((Math.abs(this.current_speed) > 0.01))) {
                    // Apply braking force opposite to current velocity
                    direction = (py_bool((this.current_speed > 0)) ? (1) : ((-(1))));
                    brake_decel = (((-(direction)) * this.brake_power) * this.brake_strength);
                    this.current_speed += (brake_decel * time_passed);
                // Stopped + brake → make absolutely sure we stay at 0
                } else {
                    this.current_speed = 0.0;
                }
            }
        }
        // --------------------------------------------------------------
        // 5. SPEED CLAMPING & DEAD-ZONE CLEANUP
        // --------------------------------------------------------------
        if (py_bool((this.current_speed > this.max_dynamic_speed))) {
            this.current_speed = this.max_dynamic_speed;
        } else if (py_bool((this.current_speed < (-(this.max_dynamic_speed))))) {
            this.current_speed = (-(this.max_dynamic_speed));
        }
        // Kill tiny residual speeds (prevents eternal 0.0001 creep)
        if (py_bool((Math.abs(this.current_speed) < 0.05))) {
            this.current_speed = 0.0;
            this.acceleration = 0.0;
        }
        // --------------------------------------------------------------
        // 6. ALTITUDE (aircraft climb)
        // --------------------------------------------------------------
        this.owner.altitude += (this.rate_of_climb * time_passed);
        // --------------------------------------------------------------
        // 7. HEADING UPDATE
        // --------------------------------------------------------------
        if (py_bool(heading_changed)) {
            this.update_heading();
        }
        // --------------------------------------------------------------
        // 8. MOVEMENT
        // --------------------------------------------------------------
        if (py_bool((Math.abs(this.current_speed) > 0.01))) {
            this.recent_noise_or_move = true;
            this.last_noise_or_move_time = this.owner.world.world_seconds;
            // Apply gearbox (reverse = negative multiplier)
            gear_velocity = (this.current_speed * py_get(py_get(this.transmission, this.current_gear), 0));
            this.owner.world_coords = math_2d.moveAlongVector(gear_velocity, this.owner.world_coords, this.owner.heading, time_passed);
        }
        // --------------------------------------------------------------
        // 9. UPDATE CHILDREN (crew, towed objects, etc.)
        // --------------------------------------------------------------
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (heading_changed))((Math.abs(this.current_speed) > 0.01))))) {
            this.update_child_position_rotation();
        }
    }
    // ---------------------------------------------------------------------------
    update_rate_of_climb_calculation() {
        // update the rate of climb calculation
        let lift: any;

        if (py_bool((!(py_eq(this.max_rate_of_climb, 0))))) {
            // need some sort of actual algo here
            lift = 9.8; // counter act gravity for now
            if (py_bool((this.current_speed > this.stall_speed))) {
                // if elevator is zero then rate of climb will be zero
                // if elevator is up (-1) then rate of climb will be negative
                this.rate_of_climb = (((this.max_rate_of_climb * this.throttle) * this.elevator) + lift);
                // lift is 9.8, so this sum is a float even when it lands on a whole number
                py_mark_float(this, "rate_of_climb");
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_tracks() {
        let coords: any;
        let track: any;

        if (py_bool((this.current_speed > 0))) {
            if (py_bool(((this.tracks_last_time + this.tracks_interval) < this.owner.world.world_seconds))) {
                // reset time
                this.tracks_last_time = this.owner.world.world_seconds;
                this.tracks_count += 1;
                coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, this.tracks_left_offset);
                track = world_builder.spawn_object(this.owner.world, coords, "tank_tracks", true);
                track.rotation_angle = this.owner.rotation_angle;
                coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, this.tracks_right_offset);
                track = world_builder.spawn_object(this.owner.world, coords, "tank_tracks", true);
                track.rotation_angle = this.owner.rotation_angle;
                if (py_bool((this.tracks_count > this.tracks_max))) {
                    this.tracks_count = 0;
                    this.tracks_enabled = false;
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_vehicle_fire() {
        let heading: any;
        let offset: any;
        let smoke_coords: any;
        let chance: any;
        let flame_radius: any;
        let flame_amount: any;
        let coords: any;

        if (py_bool(((this.last_fire_check + this.fire_check_interval) < this.owner.world.world_seconds))) {
            // reset time
            this.last_fire_check = this.owner.world.world_seconds;
            // spawn heavy smoke when vehicle is on fire - multiple positions for volume
            heading = math_2d.get_heading_from_rotation((this.owner.rotation_angle + 180));
            for (offset of py_iter([[0, 0], [30, 20], [(-(30)), (-(20))], [20, 30], [(-(20)), (-(30))]])) {
                smoke_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, offset);
                world_builder.spawn_smoke_cloud(this.owner.world, smoke_coords, heading, 25);
            }
            chance = 0;
            if (py_bool(this.fuel_leak)) {
                chance += 1;
            }
            if (py_bool((random.randint(0, 2) <= chance))) {
                // new fire!
                flame_radius = 20;
                flame_amount = 5;
                coords = math_2d.randomize_coordinates(this.owner.world_coords, random.randint(5, 10));
                this.owner.world.create_fire(coords, flame_amount, flame_radius, 10, 5);
                // not sure at what point the vehicle just becomes disabled
                this.vehicle_disabled = true;
            // note this also puts out the existing fire
            } else {
                this.on_fire = false;
            }
        }
    }
}
