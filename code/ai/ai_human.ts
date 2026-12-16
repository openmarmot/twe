/**
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * the main ai class for humans
 *
 * subclasses
 * - in_vehicle_ai : ai decisions for vehicle operation
 *
 */

import { PyError, py_any, py_bool, py_catch, py_eq, py_float, py_get, py_getattr, py_in, py_iter, py_len, py_list, py_list_pop, py_list_remove, py_mapping_get, py_mapping_pop, py_print, py_round, py_set, py_sort_inplace, py_str } from "../ts_compat/py_runtime.js";

import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import * as math_2d from "../engine/math_2d.js";
import * as world_builder from "../engine/world_builder.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { TacticalOrder } from "../engine/tactical_order.js";
import { AIHumanVehicle } from "./ai_human_vehicle.js";
import { VehicleCrewAction } from "./ai_human_vehicle_crew_action.js";
import { AIHumanRadioOperator } from "./ai_human_radio_operator.js";
import { AIHumanSquadLeader } from "./ai_human_squad_leader.js";
import { AIHumanCommand } from "./ai_human_command.js";
import { AIHumanTrader } from "./ai_human_trader.js";

function py_add(a: any, b: any): any {
    if (Array.isArray(a) || Array.isArray(b)) {
        if (Array.isArray(a) && Array.isArray(b)) {
            return a.concat(b);
        }
        throw new PyError("TypeError", "can only concatenate list (not other) to list");
    }
    if (typeof a === "string" || typeof b === "string") {
        if (typeof a === "string" && typeof b === "string") {
            return a + b;
        }
        throw new PyError("TypeError", "can only concatenate str (not other) to str");
    }
    return (a + b);
}

function py_mul(a: any, b: any): any {
    if (typeof a === "string" && typeof b === "number") {
        return a.repeat(b);
    }
    if (typeof b === "string" && typeof a === "number") {
        return b.repeat(a);
    }
    return (a * b);
}

function py_next(seq: any, default_value: any): any {
    for (const item of py_iter(seq)) {
        return item;
    }
    return default_value;
}

function py_reversed(seq: any): any[] {
    const arr = py_iter(seq).slice();
    arr.reverse();
    return arr;
}

// import built in modules
// import custom packages
// global variables
export class AIHuman {
    [key: string]: any;
    owner: any;
    in_vehicle_ai: any;
    radio_operator_ai: any;
    squad_leader_ai: any;
    command_ai: any;
    trader_ai: any;
    task_map: any;
    memory: any;
    journal: any;
    last_journal_message: any;
    last_journal_time: any;
    wallet: any;
    last_trader_contact_time: any;
    last_trader_contact_cooldown: any;
    blood_pressure: any;
    blood_pressure_max: any;
    blood_pressure_min: any;
    bleeding: any;
    last_bleed_time: any;
    bleed_interval: any;
    fatigue: any;
    fatigue_add_rate: any;
    fatigue_remove_rate: any;
    hunger: any;
    hunger_rate: any;
    thirst: any;
    thirst_rate: any;
    prone: any;
    speed: any;
    morale: any;
    max_morale: any;
    max_walk_distance: any;
    max_distance_to_interact_with_object: any;
    inventory: any;
    primary_weapon: any;
    throwable: any;
    antitank: any;
    large_pickup: any;
    is_pilot: any;
    is_expert_marksman: any;
    is_afv_trained: any;
    is_medic: any;
    is_mechanic: any;
    is_field_commander: any;
    is_small_arms_trained: any;
    is_civilian: any;
    is_wearing_camo: any;
    armor_knowledge: any;
    confirmed_kills: any;
    probable_kills: any;
    collision_log: any;
    current_burst: any;
    max_burst: any;
    wearable_head: any;
    wearable_upper_body: any;
    wearable_lower_body: any;
    wearable_feet: any;
    wearable_hand: any;
    in_building: any;
    building_list: any;
    closest_building: any;
    last_building_check_time: any;
    building_check_rate: any;
    terrain: any;
    last_terrain_check_time: any;
    terrain_check_rate: any;
    recent_noise_or_move: any;
    last_noise_or_move_time: any;
    recent_noise_or_move_reset_seconds: any;
    last_shot_time: any;
    squad: any;
    human_targets: any;
    vehicle_targets: any;
    last_target_eval_time: any;
    target_eval_rate: any;
    last_speak: any;
    constructor(owner: any) {
        this.owner = owner;
        this.in_vehicle_ai = new AIHumanVehicle(this.owner);
        this.radio_operator_ai = new AIHumanRadioOperator(this.owner);
        this.squad_leader_ai = new AIHumanSquadLeader(this.owner);
        this.command_ai = new AIHumanCommand(this.owner);
        this.trader_ai = new AIHumanTrader(this.owner);
        this.task_map = {"task_player_control": this.update_task_player_control.bind(this), "task_enter_vehicle": this.update_task_enter_vehicle.bind(this), "task_exit_vehicle": this.update_task_exit_vehicle.bind(this), "task_move_to_location": this.update_task_move_to_location.bind(this), "task_vehicle_crew": this.in_vehicle_ai.update_task_vehicle_crew.bind(this.in_vehicle_ai), "task_engage_enemy": this.update_task_engage_enemy.bind(this), "task_get_object_from_human": this.update_task_get_object_from_human.bind(this), "task_out_of_ammo": this.update_task_out_of_ammo.bind(this), "task_pickup_objects": this.update_task_pickup_objects.bind(this), "task_think": this.update_task_think.bind(this), "task_think_idle": this.update_task_think_idle.bind(this), "task_squad_leader": this.squad_leader_ai.update_task_squad_leader.bind(this.squad_leader_ai), "task_command": this.command_ai.update_task_command.bind(this.command_ai), "task_loot_container": this.update_task_loot_container.bind(this), "task_sit_down": this.update_task_sit_down.bind(this), "task_medic": this.update_task_medic.bind(this), "task_mechanic": this.update_task_mechanic.bind(this), "task_reload": this.update_task_reload.bind(this), "task_wait": this.update_task_wait.bind(this), "task_trader": this.trader_ai.update_task_trader.bind(this.trader_ai)};
        // memory a dictionary with a ton of stuff in it.
        this.memory = {};
        // start with something that doesn't match, forcing a think
        py_set(this.memory, "current_task", "none");
        // journal - array of strings for logging events
        this.journal = [];
        this.last_journal_message = null;
        this.last_journal_time = 0;
        // money !
        // amount can be a float to account for coinage
        // 'currency name',amount
        this.wallet = {};
        // last time a trader made contact. used so several traders do not mob one person
        this.last_trader_contact_time = 0;
        this.last_trader_contact_cooldown = 0;
        // -- health stuff --
        this.blood_pressure = 100;
        this.blood_pressure_max = 100;
        // as mm/hg
        this.blood_pressure_min = 30;
        // goes into shock below this
        this.bleeding = false;
        this.last_bleed_time = 0;
        this.bleed_interval = 0.5;
        // -- body attributes --
        this.fatigue = 0;
        this.fatigue_add_rate = 1;
        this.fatigue_remove_rate = 0.75;
        this.hunger = 0;
        this.hunger_rate = 0.1;
        this.thirst = 0;
        this.thirst_rate = 0.1;
        this.prone = false;
        this.speed = 0;
        this.morale = 100;
        // lower is worse
        // recovery stops here. human defs set this instead of morale
        this.max_morale = 100;
        // -- distance tuning --
        // max distance that is walkable before deciding a vehicle is better
        this.max_walk_distance = 2000;
        this.max_distance_to_interact_with_object = 8;
        // -- equipment --
        this.inventory = [];
        this.primary_weapon = null;
        this.throwable = null;
        this.antitank = null;
        // objects that are large_human_pickup. only one at a time
        this.large_pickup = null;
        // -- skills and attributes--
        this.is_pilot = false;
        this.is_expert_marksman = false;
        this.is_afv_trained = false;
        // afv=armored fighting vehicle
        this.is_medic = false;
        this.is_mechanic = false;
        // leads a command group. the squad is marked from this flag at creation
        this.is_field_commander = false;
        this.is_small_arms_trained = false;
        // this is true for soldiers. determines if they will pick up a gun with no enemy
        this.is_civilian = false;
        this.is_wearing_camo = false;
        // used by waffen ss at the moment
        // used by calculate_engagement. lower is better
        this.armor_knowledge = 0.3;
        // -- stats --
        this.confirmed_kills = 0;
        this.probable_kills = 0;
        this.collision_log = [];
        // -- firing pattern stuff
        // burst control keeps ai from shooting continuous streams
        this.current_burst = 0;
        // int number of bullets shot in current burst
        this.max_burst = 10;
        this.wearable_head = null;
        this.wearable_upper_body = null;
        this.wearable_lower_body = null;
        this.wearable_feet = null;
        this.wearable_hand = null;
        this.in_building = false;
        this.building_list = [];
        // list of buildings the ai is overlapping spatially
        this.closest_building = null;
        this.last_building_check_time = 0;
        this.building_check_rate = 1;
        // terrain under this human. 0 open, 1 vegetation, 2 tree, 3 road.
        // sampled on a timer so a group does not all read the grid together
        this.terrain = 0;
        this.last_terrain_check_time = null;
        this.terrain_check_rate = 0;
        this.recent_noise_or_move = false;
        // reset in update
        this.last_noise_or_move_time = 0;
        // in world.world_seconds
        this.recent_noise_or_move_reset_seconds = 30;
        // world_seconds of the last shot. negative means this human has not fired
        this.last_shot_time = (-(100));
        // the ai group that this human is a part of
        this.squad = null;
        // target lists. these are refreshed by evaluate_targets
        this.human_targets = [];
        this.vehicle_targets = [];
        this.last_target_eval_time = 0;
        this.target_eval_rate = random.uniform(0.1, 0.9);
        // used to prevent repeats
        this.last_speak = "";
    }
    // ---------------------------------------------------------------------------
    add_journal_entry(message: any) {
        // Add an entry to the journal with world_seconds timestamp.
        //         Skips duplicate messages within 60 seconds to prevent spam.
        let time_since_last: any;
        if (py_bool(py_eq(message, this.last_journal_message))) {
            time_since_last = (this.owner.world.world_seconds - this.last_journal_time);
            if (py_bool((time_since_last < 60))) {
                return;
            }
        }
        this.last_journal_message = message;
        this.last_journal_time = this.owner.world.world_seconds;
        this.journal.push(`${py_str(this.last_journal_time)}: ${py_str(message)}`);
    }
    // ---------------------------------------------------------------------------
    building_check() {
        // Check building proximity and in-building status
        let closest_distance: any, b: any, distance: any;
        // randomize time before we hit this method again
        this.building_check_rate = random.uniform(1.5, 2.5);
        // clear building list and in_building bool
        this.building_list = [];
        this.in_building = false;
        this.closest_building = null;
        closest_distance = 1000;
        for (b of py_iter(this.owner.grid_square.wo_objects_building)) {
            distance = math_2d.get_distance(this.owner.world_coords, b.world_coords);
            if (py_bool((distance < closest_distance))) {
                closest_distance = distance;
                this.closest_building = b;
            }
            // check if we are in/overlapping any buildings
            if (py_bool((distance < py_add(this.owner.collision_radius, b.collision_radius)))) {
                this.building_list.push(b);
                this.in_building = true;
            }
        }
    }
    // ---------------------------------------------------------------------------
    terrain_check() {
        // sample the terrain type under this human
        let grid_square: any;
        // next sample is a couple seconds out, and not the same gap every time
        this.terrain_check_rate = random.uniform(2.0, 4.0);
        grid_square = this.owner.grid_square;
        if (py_bool((grid_square === null))) {
            return;
        }
        this.terrain = grid_square.get_terrain_type(this.owner.world_coords);
    }
    // ---------------------------------------------------------------------------
    calculate_engagement(weapon: any, target: any) {
        // Calculate bool for successful weapon engagement with target
        let
            distance: any,
            projectile: any,
            rotation_angle: any,
            hit_side: any,
            relative_angle: any,
            penetration: any,
            pen_value: any,
            armor_value: any,
            _: any,
            side_centers: any,
            side: any,
            close_distance: any;
        // only consider the round currently loaded in the gun
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (weapon.ai.action_jammed))(weapon.ai.damaged)))) {
            return [false, "weapon damaged"];
        }
        if (py_bool((weapon.ai.magazine === null))) {
            return [false, "no magazine"];
        }
        if (py_bool(py_eq(py_len(weapon.ai.magazine.ai.projectiles), 0))) {
            return [false, "no ammo"];
        }
        distance = math_2d.get_distance(this.owner.world_coords, target.world_coords);
        if (py_bool((distance > weapon.ai.range))) {
            return [false, "out of range"];
        }
        if (py_bool(target.is_vehicle)) {
            projectile = py_get(weapon.ai.magazine.ai.projectiles, 0);
            rotation_angle = math_2d.get_rotation(this.owner.world_coords, target.world_coords);
            [hit_side, relative_angle] = math_2d.calculate_hit_side(target.rotation_angle, rotation_angle);
            [penetration, pen_value, armor_value, _] = penetration_calculator.calculate_penetration(projectile, distance, "steel", py_get(target.ai.passenger_compartment_armor, hit_side), hit_side, relative_angle);
            if (py_bool((penetration === true))) {
                return [penetration, ""];
            }
            // - penetration false --
            // this basically simulates to what degree the ai would know the
            // exact answer that we get from penetration_calculator.
            if (py_bool(((armor_value - pen_value) < py_mul(armor_value, this.armor_knowledge)))) {
                return [true, ""];
            }
            // ideal relative angles for a flat hit on each face (see penetration_calculator)
            side_centers = {"rear": 0, "right": 90, "front": 180, "left": 270};
            const can_pen_face = (side: any, check_distance: any): any => {
                let armor_dict: any, p: any, _: any;
                // hits can land on passenger compartment or hull; either is a usable shot
                for (armor_dict of py_iter([target.ai.passenger_compartment_armor, target.ai.vehicle_armor])) {
                    [p, _, _, _] = penetration_calculator.calculate_penetration(projectile, check_distance, "steel", py_get(armor_dict, side), side, py_get(side_centers, side));
                    if (py_bool(p)) {
                        return true;
                    }
                }
                return false;
            };
            // side/rear would pen at *current* range -> reposition for angle, not charge in
            for (side of py_iter(["left", "right", "rear"])) {
                if (py_bool(can_pen_face(side, distance))) {
                    return [false, "need better angle"];
                }
            }
            // nothing weak enough now: would a shorter range unlock pen?
            // ~2000 GU maps to ~1000m in the pen tables (see misc_notes/game_unit_conversions.txt)
            close_distance = Math.min(2000, Math.max(800, py_mul(distance, 0.55)));
            if (py_bool((close_distance < (distance - 150)))) {
                for (side of py_iter(["front", "left", "right", "rear"])) {
                    if (py_bool(can_pen_face(side, close_distance))) {
                        return [false, "need to get closer to penetrate"];
                    }
                }
            }
            return [false, ""];
        }
        // default
        return [true, ""];
    }
    // ---------------------------------------------------------------------------
    calculate_human_accuracy(target_coords: any, distance: any, weapon: any) {
        // Return target_coords adjusted for human weapon accuracy
        let adjust_max: any, adjust0: any, adjust1: any, calculated_range: any;
        adjust_max = 0;
        // mechanical accuracy of the gun
        adjust_max += weapon.ai.mechanical_accuracy;
        // health based
        if (py_bool((this.blood_pressure < 100))) {
            adjust_max += 1;
        }
        if (py_bool((this.blood_pressure < 50))) {
            adjust_max += 10;
        }
        if (py_bool((this.is_small_arms_trained === false))) {
            adjust_max += 20;
        }
        // fatigue
        if (py_bool((this.fatigue > 3))) {
            adjust_max += 5;
        }
        if (py_bool((this.fatigue > 5))) {
            adjust_max += 6;
        }
        // morale based
        if (py_bool((this.morale < 30))) {
            adjust_max += 10;
        } else if (py_bool((this.morale < 60))) {
            adjust_max += 5;
        }
        // distance based
        if (py_bool((distance > 500))) {
            adjust_max += 5;
        }
        if (py_bool((distance > 1000))) {
            adjust_max += 7;
        }
        if (py_bool((distance > 1500))) {
            adjust_max += 12;
        }
        if (py_bool((distance > 2000))) {
            adjust_max += 29;
        }
        // prone bonus
        if (py_bool(this.prone)) {
            adjust_max -= 10;
            // extra bipod bonus
            if (py_bool(weapon.ai.bipod)) {
                adjust_max -= 5;
            }
        }
        // scope
        if (py_bool(weapon.ai.scope)) {
            adjust_max -= py_mul(5, weapon.ai.scope_magnification);
        }
        // skills
        if (py_bool(this.is_expert_marksman)) {
            adjust_max -= 15;
        }
        // recent experience
        if (py_bool((this.confirmed_kills > 0))) {
            adjust_max -= 5;
        }
        // reset lower bounds
        if (py_bool((adjust_max < 0))) {
            adjust_max = 0;
        }
        adjust0 = random.uniform((-(adjust_max)), adjust_max);
        adjust1 = random.uniform((-(adjust_max)), adjust_max);
        // final results
        target_coords = [py_add(py_get(target_coords, 0), adjust0), py_add(py_get(target_coords, 1), adjust1)];
        // - compound effect for long range fire -
        if (py_bool((((_t: any) => py_bool(_t) ? ((!(py_bool(weapon.ai.bipod)))) : _t)((distance > 1000))))) {
            target_coords = [py_add(py_get(target_coords, 0), adjust0), py_add(py_get(target_coords, 1), adjust1)];
        }
        if (py_bool((distance > 2000))) {
            target_coords = [py_add(py_get(target_coords, 0), adjust0), py_add(py_get(target_coords, 1), adjust1)];
        }
        calculated_range = py_add(distance, random.uniform((-(adjust_max)), py_add(adjust_max, 500)));
        return [target_coords, calculated_range];
    }
    // ---------------------------------------------------------------------------
    calculate_projectile_damage(projectile: any, distance: any) {
        // calculate and apply damage from projectile hit
        let
            bleeding_hit: any,
            hit: any,
            hit_side: any,
            relative_angle: any,
            penetration: any,
            pen_value: any,
            armor_value: any,
            _: any;
        bleeding_hit = false;
        hit = random.randint(1, 5);
        if (py_bool(py_eq(hit, 1))) {
            // head
            if (py_bool((this.wearable_head === null))) {
                this.blood_pressure -= random.randint(30, 100);
                bleeding_hit = true;
            } else {
                [hit_side, relative_angle] = math_2d.calculate_hit_side(this.owner.rotation_angle, projectile.rotation_angle);
                [penetration, pen_value, armor_value, _] = penetration_calculator.calculate_penetration(projectile, distance, "steel", py_get(this.wearable_head.ai.armor, hit_side), hit_side, relative_angle);
                if (py_bool(penetration)) {
                    this.blood_pressure -= random.randint(30, 75);
                    bleeding_hit = true;
                } else {
                    // armor stopped the hit
                    world_builder.spawn_object(this.owner.world, this.owner.world_coords, "spark", true);
                    this.owner.world.helmet_bounces += 1;
                    this.morale = Math.max(0, (this.morale - 8));
                    this.speak("A projectile just bounced off my helmet!!");
                }
            }
        } else if (py_bool(py_eq(hit, 2))) {
            // upper body
            if (py_bool((this.wearable_upper_body === null))) {
                this.blood_pressure -= random.randint(50, 80);
                bleeding_hit = true;
            } else {
                [hit_side, relative_angle] = math_2d.calculate_hit_side(this.owner.rotation_angle, projectile.rotation_angle);
                [penetration, pen_value, armor_value, _] = penetration_calculator.calculate_penetration(projectile, distance, "steel", py_get(this.wearable_upper_body.ai.armor, hit_side), hit_side, relative_angle);
                if (py_bool(penetration)) {
                    this.blood_pressure -= random.randint(30, 75);
                    bleeding_hit = true;
                } else {
                    // armor stopped the hit
                    world_builder.spawn_object(this.owner.world, this.owner.world_coords, "spark", true);
                    this.owner.world.body_armor_bounces += 1;
                    this.morale = Math.max(0, (this.morale - 8));
                    this.speak("A projectile just bounced off my body armor!!");
                }
            }
        } else if (py_bool(py_eq(hit, 3))) {
            // lower body
            this.blood_pressure -= random.randint(30, 60);
            bleeding_hit = true;
        } else if (py_bool(py_eq(hit, 4))) {
            // feet
            this.blood_pressure -= random.randint(30, 40);
            bleeding_hit = true;
        } else if (py_bool(py_eq(hit, 5))) {
            // hands
            this.blood_pressure -= random.randint(30, 40);
            bleeding_hit = true;
        }
        // extra damage from large caliber projectiles
        if (py_bool((py_get(py_get(penetration_calculator.projectile_data, projectile.ai.projectile_type), "diameter") > 12))) {
            this.blood_pressure -= 30;
            bleeding_hit = true;
        }
        if (py_bool((py_get(py_get(penetration_calculator.projectile_data, projectile.ai.projectile_type), "diameter") > 20))) {
            // do additional damage for large projectiless
            this.blood_pressure -= 30;
            bleeding_hit = true;
        }
        if (py_bool(bleeding_hit)) {
            // morale damage
            this.morale = Math.max(0, (this.morale - random.randint(10, 20)));
            this.bleeding = true;
            world_builder.spawn_object(this.owner.world, this.owner.world_coords, "blood_splatter", true);
            if (py_bool(this.owner.is_player)) {
                this.owner.world.text_queue.splice(0, 0, "You are hit and begin to bleed");
            }
        }
        this.speak("react to being shot");
    }
    // ---------------------------------------------------------------------------
    check_ammo(gun: any, object_with_inventory: any) {
        // check ammo and magazines for a gun. return ammo_gun,ammo_inventory,magazine_count
        let ammo_gun: any, ammo_inventory: any, magazine_count: any, b: any;
        // gun - a world object with ai_gun
        ammo_gun = 0;
        if (py_bool(py_getattr(gun.ai, "multi_barrel", false, true))) {
            ammo_gun = gun.ai.rounds_loaded();
        } else if (py_bool((gun.ai.magazine !== null))) {
            ammo_gun = py_len(gun.ai.magazine.ai.projectiles);
        }
        ammo_inventory = 0;
        magazine_count = 0;
        for (b of py_iter(object_with_inventory.ai.inventory)) {
            if (py_bool(b.is_gun_magazine)) {
                if (py_bool(py_in(b.ai.compatible_guns, gun.world_builder_identity))) {
                    ammo_inventory += py_len(b.ai.projectiles);
                    magazine_count += 1;
                }
            }
        }
        if (py_bool(object_with_inventory.is_vehicle)) {
            for (b of py_iter(object_with_inventory.ai.ammo_rack)) {
                if (py_bool(b.is_gun_magazine)) {
                    if (py_bool(py_in(b.ai.compatible_guns, gun.world_builder_identity))) {
                        ammo_inventory += py_len(b.ai.projectiles);
                        magazine_count += 1;
                    }
                }
            }
        }
        return [ammo_gun, ammo_inventory, magazine_count];
    }
    // ---------------------------------------------------------------------------
    check_ammo_bool(gun: any, object_with_inventory: any) {
        // returns True/False as to whether gun has ammo
        let ammo_gun: any, ammo_inventory: any, magazine_count: any;
        [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(gun, object_with_inventory);
        if (py_bool((ammo_gun > 0))) {
            return true;
        }
        if (py_bool((ammo_inventory > 0))) {
            return true;
        }
        // default
        return false;
    }
    // ---------------------------------------------------------------------------
    find_squad_magazine(gun: any) {
        // closest squadmate's fullest compatible magazine that still has rounds.
        // 
        //         Skips this soldier, the dead, and anyone past max_walk_distance.
        //         The magazine seated in a gun is not in inventory, so it is not taken.
        //         
        let
            gun_id: any,
            best_human: any,
            best_magazine: any,
            best_distance: any,
            member: any,
            distance: any,
            loaded_magazine: any,
            fullest: any,
            fullest_count: any,
            item: any,
            count: any;
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((this.squad === null)))((gun === null))))) {
            return [null, null];
        }
        gun_id = gun.world_builder_identity;
        best_human = null;
        best_magazine = null;
        best_distance = null;
        for (member of py_iter(this.squad.members)) {
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((member.is_human === false)))((member === this.owner))))) {
                continue;
            }
            if (py_bool((member.ai.blood_pressure < 1))) {
                continue;
            }
            if (py_bool((this.owner.world.check_object_exists(member) === false))) {
                continue;
            }
            distance = math_2d.get_distance(this.owner.world_coords, member.world_coords);
            if (py_bool((distance > this.max_walk_distance))) {
                continue;
            }
            // a closer squadmate is already chosen
            if (py_bool((((_t: any) => py_bool(_t) ? ((distance >= best_distance)) : _t)((best_distance !== null))))) {
                continue;
            }
            loaded_magazine = null;
            if (py_bool((member.ai.primary_weapon !== null))) {
                loaded_magazine = member.ai.primary_weapon.ai.magazine;
            }
            fullest = null;
            fullest_count = 0;
            for (item of py_iter(member.ai.inventory)) {
                if (py_bool((((_t: any) => py_bool(_t) ? _t : ((item.is_gun_magazine === false)))((item === loaded_magazine))))) {
                    continue;
                }
                if (py_bool((!py_in(item.ai.compatible_guns, gun_id)))) {
                    continue;
                }
                count = py_len(item.ai.projectiles);
                if (py_bool((count > fullest_count))) {
                    fullest = item;
                    fullest_count = count;
                }
            }
            if (py_bool((fullest === null))) {
                continue;
            }
            best_human = member;
            best_magazine = fullest;
            best_distance = distance;
        }
        return [best_human, best_magazine];
    }
    // ---------------------------------------------------------------------------
    weapon_is_useful(gun: any) {
        // True when the gun has rounds, or someone or a nearby body can feed it.
        let _human: any, magazine: any;
        if (py_bool((gun === null))) {
            return false;
        }
        if (py_bool(py_getattr(gun.ai, "multi_barrel", false, true))) {
            if (py_bool((gun.ai.rounds_loaded() > 0))) {
                return true;
            }
        } else if (py_bool((((_t: any) => py_bool(_t) ? ((py_len(gun.ai.magazine.ai.projectiles) > 0)) : _t)((gun.ai.magazine !== null))))) {
            return true;
        }
        [_human, magazine] = this.find_squad_magazine(gun);
        if (py_bool((magazine !== null))) {
            return true;
        }
        // the gun is on the ground next to the body that still has its magazines
        if (py_bool((py_len(this.containers_with_ammo(gun.world_coords, 60, gun)) > 0))) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    containers_within(world_coords: any, max_distance: any) {
        // containers within max_distance of world_coords, closest first
        let squares: any, found: any, square: any, container: any, distance: any;
        squares = this.owner.world.grid_manager.get_grid_squares_near_world_coords(world_coords, max_distance);
        found = [];
        for (square of py_iter(squares)) {
            for (container of py_iter(square.wo_objects_container)) {
                distance = math_2d.get_distance(world_coords, container.world_coords);
                if (py_bool((distance <= max_distance))) {
                    found.push([distance, container]);
                }
            }
        }
        py_sort_inplace(found, (pair) => (py_get(pair, 0)));
        return py_iter(found).map(([_distance, container]) => (container));
    }
    // ---------------------------------------------------------------------------
    containers_with_ammo(world_coords: any, max_distance: any, gun: any) {
        // nearby containers that hold rounds.
        // 
        //         gun set: a loaded magazine compatible with that gun.
        //         gun None: any gun, or any loaded magazine.
        //         
        let matches: any, gun_id: any, container: any, inventory: any, item: any;
        matches = [];
        gun_id = null;
        if (py_bool((gun !== null))) {
            gun_id = gun.world_builder_identity;
        }
        for (container of py_iter(this.containers_within(world_coords, max_distance))) {
            inventory = py_getattr(container.ai, "inventory", [], true);
            for (item of py_iter(inventory)) {
                if (py_bool((((_t: any) => py_bool(_t) ? (item.is_gun) : _t)((gun === null))))) {
                    matches.push(container);
                    break;
                }
                if (py_bool((item.is_gun_magazine === false))) {
                    continue;
                }
                if (py_bool(py_eq(py_len(item.ai.projectiles), 0))) {
                    continue;
                }
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_in(item.ai.compatible_guns, gun_id)))((gun_id === null))))) {
                    matches.push(container);
                    break;
                }
            }
        }
        return matches;
    }
    // ---------------------------------------------------------------------------
    find_weapon_in_grid_square() {
        // closest useful gun lying in this grid square, or None.
        let grid_square: any, best: any, best_distance: any, gun: any, distance: any;
        grid_square = this.owner.grid_square;
        if (py_bool((grid_square === null))) {
            return null;
        }
        best = null;
        best_distance = null;
        for (gun of py_iter(grid_square.wo_objects_gun)) {
            // an empty gun nobody can feed is dropped again on the next think
            if (py_bool((this.weapon_is_useful(gun) === false))) {
                continue;
            }
            distance = math_2d.get_distance(this.owner.world_coords, gun.world_coords);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((distance < best_distance)))((best === null))))) {
                best = gun;
                best_distance = distance;
            }
        }
        return best;
    }
    // ---------------------------------------------------------------------------
    get_object_from_human_failed() {
        // True when the magazine can no longer be collected from that soldier.
        // 
        //         False when task_get_object_from_human is not running.
        //         
        let human: any, obj: any, distance: any;
        if (py_bool((!py_in(this.memory, "task_get_object_from_human")))) {
            return false;
        }
        human = py_get(py_get(this.memory, "task_get_object_from_human"), "human");
        obj = py_get(py_get(this.memory, "task_get_object_from_human"), "object");
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((obj === null)))((human === null))))) {
            return true;
        }
        if (py_bool((human.ai.blood_pressure < 1))) {
            return true;
        }
        if (py_bool((this.owner.world.check_object_exists(human) === false))) {
            return true;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_eq(py_len(obj.ai.projectiles), 0)))((!py_in(human.ai.inventory, obj)))))) {
            return true;
        }
        distance = math_2d.get_distance(this.owner.world_coords, human.world_coords);
        if (py_bool((distance > this.max_walk_distance))) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    recently_fired() {
        // True if this human shot within the recent-noise window.
        if (py_bool((this.last_shot_time < 0))) {
            return false;
        }
        return ((this.owner.world.world_seconds - this.last_shot_time) < this.recent_noise_or_move_reset_seconds);
    }
    // ---------------------------------------------------------------------------
    wearing_camo_still() {
        // True when this human's smock conceals them in vegetation.
        // 
        //         Holding still qualifies. Walking, a step in the last half second
        //         (player WASD stamps the noise time every frame), and being indoors
        //         do not. A recent shot is handled by the caller.
        //         
        if (py_bool((this.is_wearing_camo === false))) {
            return false;
        }
        if (py_bool(this.in_building)) {
            return false;
        }
        if (py_bool(py_eq(py_get(this.memory, "current_task"), "task_move_to_location"))) {
            return false;
        }
        // half a second, not the 30s noise flag. a halt gets the smock back
        if (py_bool(this.recent_noise_or_move)) {
            if (py_bool(((this.owner.world.world_seconds - this.last_noise_or_move_time) < 0.5))) {
                return false;
            }
        }
        return true;
    }
    // ---------------------------------------------------------------------------
    terrain_hides_human(target: any, vegetation_hides: any, allow_camo: any = true) {
        // True when this human is concealed by the terrain under them.
        // 
        //         0 open and 3 road do not conceal. 2 tree does. 1 vegetation does
        //         when vegetation_hides is set. A recent shot cancels the concealment.
        //         A still human in a camo smock is also concealed by vegetation, unless
        //         allow_camo is false.
        //         
        let terrain: any;
        if (py_bool((target.is_human === false))) {
            return false;
        }
        if (py_bool(target.ai.recently_fired())) {
            return false;
        }
        terrain = target.ai.terrain;
        if (py_bool(py_eq(terrain, 2))) {
            return true;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? (vegetation_hides) : _t)(py_eq(terrain, 1))))) {
            return true;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? (target.ai.wearing_camo_still()) : _t)((((_t: any) => py_bool(_t) ? (allow_camo) : _t)(py_eq(terrain, 1))))))) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    check_visibility(target: any, distance: any) {
        // check whether we can see a target at a distance
        if (py_bool((distance < 400))) {
            // close enough that terrain does not matter
            return true;
        }
        if (py_bool((distance < 800))) {
            // trees hide a human who has not fired recently.
            // a still camo soldier is also hidden in vegetation
            if (py_bool(this.terrain_hides_human(target, false))) {
                return false;
            }
            // humans see everything else at this range
            return true;
        }
        if (py_bool((distance < 1500))) {
            if (py_bool(target.is_human)) {
                // if in building, only seen if noise/move
                if (py_bool(target.ai.in_building)) {
                    if (py_bool(target.ai.recent_noise_or_move)) {
                        return true;
                    }
                    return false;
                }
                // vegetation and trees hide a human who has not fired recently
                if (py_bool(this.terrain_hides_human(target, true))) {
                    return false;
                }
                return true;
            }
            // vehicles are ALWAYS seen by humans at this range
            return true;
        }
        if (py_bool((distance < 2500))) {
            if (py_bool(target.is_human)) {
                // buildings hide completely at this range
                if (py_bool(target.ai.in_building)) {
                    return false;
                }
                // a shot gives away a human in the trees. walking does not.
                // a still camo soldier in vegetation is hidden like the trees
                if (py_bool(target.ai.recently_fired())) {
                    return true;
                }
                if (py_bool(this.terrain_hides_human(target, false))) {
                    return false;
                }
                if (py_bool(target.ai.recent_noise_or_move)) {
                    return true;
                }
                return false;
            }
            // vehicle
            if (py_bool(target.ai.recent_noise_or_move)) {
                return true;
            }
            return false;
        }
        // default
        return false;
    }
    // ---------------------------------------------------------------------------
    check_visibility_from_vehicle(target: any, distance: any) {
        // check whether we can see a target at a distance from inside a vehicle
        if (py_bool((distance < 200))) {
            return true;
        }
        if (py_bool((distance < 400))) {
            // trees hide a human who has not fired recently.
            // camo does not: a vehicle still resolves infantry inside 400
            if (py_bool(this.terrain_hides_human(target, false, false))) {
                return false;
            }
            return true;
        }
        if (py_bool((distance < 800))) {
            if (py_bool(target.is_human)) {
                // if in building, only seen if noise/move
                if (py_bool(target.ai.in_building)) {
                    if (py_bool(target.ai.recent_noise_or_move)) {
                        return true;
                    }
                    return false;
                }
                // vegetation and trees hide a human who has not fired recently
                if (py_bool(this.terrain_hides_human(target, true))) {
                    return false;
                }
                return true;
            }
            // vehicles are ALWAYS seen at this range
            return true;
        }
        if (py_bool((distance < 1500))) {
            if (py_bool(target.is_human)) {
                // if in building, only seen if noise/move
                if (py_bool(target.ai.in_building)) {
                    if (py_bool(target.ai.recent_noise_or_move)) {
                        return true;
                    }
                    return false;
                }
                if (py_bool((target.ai.prone === false))) {
                    if (py_bool(this.terrain_hides_human(target, true))) {
                        return false;
                    }
                    return true;
                }
                return false;
            }
            // vehicles are seen at this range
            return true;
        }
        if (py_bool((distance < 2000))) {
            if (py_bool(target.is_human)) {
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (target.ai.prone))(target.ai.in_building)))) {
                    return false;
                }
                // a shot gives away a human in the trees. walking does not.
                // a still camo soldier in vegetation is hidden like the trees
                if (py_bool(target.ai.recently_fired())) {
                    return true;
                }
                if (py_bool(this.terrain_hides_human(target, false))) {
                    return false;
                }
                if (py_bool(target.ai.recent_noise_or_move)) {
                    return true;
                }
                return false;
            }
            // vehicles are visible at this range
            return true;
        }
        if (py_bool((distance < 3200))) {
            if (py_bool(target.is_human)) {
                return false;
            }
            // vehicles are visible at this range
            return true;
        }
        if (py_bool((distance < 4500))) {
            if (py_bool(target.is_human)) {
                return false;
            }
            if (py_bool(target.ai.recent_noise_or_move)) {
                return true;
            }
            return false;
        }
        // default
        return false;
    }
    // ---------------------------------------------------------------------------
    drop_object(OBJECT_TO_DROP: any) {
        // drop object into the world
        if (py_bool(OBJECT_TO_DROP.is_large_human_pickup)) {
            this.large_pickup = null;
            this.add_journal_entry(`Dropped large item: ${py_str(OBJECT_TO_DROP.name)}`);
        } else {
            this.add_journal_entry(`Dropped: ${py_str(OBJECT_TO_DROP.name)}`);
            this.event_remove_inventory(OBJECT_TO_DROP);
            // make sure the obj world_coords reflect the obj that had it in inventory
            OBJECT_TO_DROP.world_coords = copy(this.owner.world_coords);
            // grenades get 'dropped' when they are thrown and are special
            if (py_bool((OBJECT_TO_DROP.is_grenade === false))) {
                math_2d.randomize_position_and_rotation(OBJECT_TO_DROP);
            }
            this.owner.world.add_queue.push(OBJECT_TO_DROP);
        }
    }
    // ---------------------------------------------------------------------------
    eat(CONSUMABLE: any) {
        // Consume consumable and apply effects to human stats
        // eat the consumable object. or part of it anyway
        this.add_journal_entry(`Ate: ${py_str(CONSUMABLE.name)}`);
        this.blood_pressure += CONSUMABLE.ai.health_effect;
        this.hunger += CONSUMABLE.ai.hunger_effect;
        this.thirst += CONSUMABLE.ai.thirst_effect;
        this.fatigue += CONSUMABLE.ai.fatigue_effect;
        // this should remove the object from the game because it is not added to world
        this.event_remove_inventory(CONSUMABLE);
    }
    // ---------------------------------------------------------------------------
    _get_nearby_buildings(max_search_distance: any) {
        // buildings that could block LOS within max_search_distance.
        // 
        //         Pads the grid query so large footprints (hangar radius ~600) whose
        //         centers sit outside the search radius still get considered.
        //         
        let pad: any, squares: any, origin: any, buildings: any, g: any, b: any, d: any;
        // hangar collision_radius is 600; pad so centers just outside still count
        pad = 600;
        squares = this.owner.world.grid_manager.get_grid_squares_near_world_coords(this.owner.world_coords, py_add(max_search_distance, pad));
        origin = this.owner.world_coords;
        buildings = [];
        for (g of py_iter(squares)) {
            for (b of py_iter(g.wo_objects_building)) {
                d = math_2d.get_distance(origin, b.world_coords);
                if (py_bool((d <= py_add(max_search_distance, b.collision_radius)))) {
                    buildings.push(b);
                }
            }
        }
        return buildings;
    }
    // ---------------------------------------------------------------------------
    has_line_of_sight(target: any, buildings: any) {
        // True if no building circle blocks the segment to target.
        // 
        //         Buildings that contain both the observer and the target are skipped
        //         so units inside the same structure can still engage each other.
        //         
        let origin: any, dest: any, building: any, radius: any, d_origin: any, d_dest: any;
        origin = this.owner.world_coords;
        dest = target.world_coords;
        for (building of py_iter(buildings)) {
            radius = building.collision_radius;
            if (py_bool((radius <= 0))) {
                continue;
            }
            d_origin = math_2d.get_distance(origin, building.world_coords);
            d_dest = math_2d.get_distance(dest, building.world_coords);
            // both endpoints inside this building -> no wall between them
            if (py_bool((((_t: any) => py_bool(_t) ? ((d_dest < radius)) : _t)((d_origin < radius))))) {
                continue;
            }
            if (py_bool(math_2d.segment_intersects_circle(origin, dest, building.world_coords, radius))) {
                return false;
            }
        }
        return true;
    }
    // ---------------------------------------------------------------------------
    evaluate_targets(max_search_distance: any) {
        // find and categorize targets. react to close ones
        let
            possible_humans: any,
            buildings: any,
            spotted: any,
            seen_vehicles: any,
            closest_distance: any,
            closest_object: any,
            is_vehicle_crew: any,
            b: any,
            vehicle: any,
            target: any,
            d: any,
            spotted_flag: any;
        // max_search_distance - determines how many grid squares out the search goes
        this.human_targets = [];
        this.vehicle_targets = [];
        // this should be set dynamically by the AI based on what they want to know
        possible_humans = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.owner.world_coords, max_search_distance, true, false);
        // prune once per eval; only buildings block LOS currently
        buildings = this._get_nearby_buildings(max_search_distance);
        spotted = [];
        // List of (distance, target) tuples
        seen_vehicles = new Set();
        // For unique vehicle tracking
        closest_distance = py_float("inf");
        // Better than arbitrary 1000
        closest_object = null;
        is_vehicle_crew = py_eq(py_get(this.memory, "current_task"), "task_vehicle_crew");
        for (b of py_iter(possible_humans)) {
            // Quick check if they are dead/dying
            if (py_bool((b.ai.blood_pressure < 1))) {
                continue;
            }
            if (py_bool((!py_in(this.squad.faction_tactical.hostile_factions, b.ai.squad.faction)))) {
                continue;
            }
            if (py_bool(py_eq(py_get(b.ai.memory, "current_task"), "task_vehicle_crew"))) {
                vehicle = py_get(py_get(b.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
                if (py_bool(py_in(seen_vehicles, vehicle))) {
                    continue;
                }
                seen_vehicles.add(vehicle);
                target = vehicle;
            } else {
                target = b;
            }
            d = math_2d.get_distance(this.owner.world_coords, target.world_coords);
            if (py_bool(is_vehicle_crew)) {
                spotted_flag = this.check_visibility_from_vehicle(target, d);
            } else {
                spotted_flag = this.check_visibility(target, d);
            }
            if (py_bool((!(py_bool(spotted_flag))))) {
                continue;
            }
            // geometric LOS: drop targets behind buildings from engage lists
            if (py_bool((!(py_bool(this.has_line_of_sight(target, buildings)))))) {
                continue;
            }
            spotted.push([d, target]);
            if (py_bool((d < closest_distance))) {
                closest_distance = d;
                closest_object = target;
            }
        }
        if (py_bool((!(py_bool(spotted))))) {
            return;
        }
        // Early exit if no targets
        // Sort by distance (ascending)
        py_sort_inplace(spotted, (x) => (py_get(x, 0)));
        // Split into human and vehicle targets (preserves sorted order)
        for ([d, target] of py_iter(spotted)) {
            if (py_bool(target.is_human)) {
                this.human_targets.push(target);
            } else {
                this.vehicle_targets.push(target);
            }
        }
        if (py_bool((closest_object !== null))) {
            if (py_bool(is_vehicle_crew)) {
                // i think its better to NOT do anything here.
                // vehicle gunners have a lot of logic to pick new targets now
            // don't override exiting a vehicle or an ordered foot retreat
            } else if (py_bool((((_t: any) => py_bool(_t) ? ((this.is_retreating_on_foot() === false)) : _t)((!py_eq(py_get(this.memory, "current_task"), "task_exit_vehicle")))))) {
                if (py_bool((this.primary_weapon !== null))) {
                    if (py_bool(this.check_ammo_bool(this.primary_weapon, this.owner))) {
                        this.switch_task_engage_enemy(closest_object);
                    }
                } else {
                    log.add_data("warn", py_add("close enemy and no primary weapon. not handled. faction:", this.squad.faction), true);
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    event_collision(event_data: any) {
        // Handle collision event processing for projectiles
        let distance: any, collision_description: any, starting_health: any, run_distance: any, destination: any;
        if (py_bool(event_data.is_projectile)) {
            // a man on the ground is a poor target for grenade and shell splinters
            if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(random.randint(0, 1), 0)) : _t)((((_t: any) => py_bool(_t) ? (this.prone) : _t)(py_eq(event_data.ai.projectile_type, "shrapnel"))))))) {
                this.collision_log.push("shrapnel passed over");
                return;
            }
            distance = math_2d.get_distance(this.owner.world_coords, event_data.ai.starting_coords);
            collision_description = py_add(py_add(py_add("hit by ", event_data.ai.projectile_type), " projectile at a distance of "), py_str(py_round(distance, 1)));
            starting_health = this.blood_pressure;
            this.calculate_projectile_damage(event_data, distance);
            // data collection
            if (py_bool((event_data.ai.shooter !== null))) {
                collision_description += py_add(" from ", event_data.ai.shooter.name);
                if (py_bool((event_data.ai.shooter.ai.primary_weapon !== null))) {
                    collision_description += py_add("'s ", event_data.ai.weapon.name);
                }
                this.collision_log.push(collision_description);
                // kill tracking
                if (py_bool(event_data.ai.shooter.is_human)) {
                    if (py_bool((this.blood_pressure < 30))) {
                        // protects from recording hits on something that was already dead
                        if (py_bool((starting_health > 0))) {
                            if (py_bool((this.blood_pressure < 1))) {
                                event_data.ai.shooter.ai.confirmed_kills += 1;
                            } else {
                                event_data.ai.shooter.ai.probable_kills += 1;
                            }
                        } else {
                            // collision on a dead human
                        }
                    }
                }
            } else {
                log.add_data("error", py_add(py_add("projectile ", event_data.name), " shooter is none"), true);
            }
            // react
            if (py_bool(py_in(["task_vehicle_crew", "task_exit_vehicle"], py_get(this.memory, "current_task")))) {
                // - we are in a vehicle -
            // - we are on foot -
            } else if (py_bool((this.owner.is_player === false))) {
                if (py_bool(this.is_civilian)) {
                    this.civilian_flee_gunfire("Hit by gunfire, fleeing");
                } else {
                    // soldier repositions to get away from the fire
                    // low morale soldiers run further
                    run_distance = 30;
                    if (py_bool((this.morale < 30))) {
                        run_distance = 120;
                    } else if (py_bool((this.morale < 60))) {
                        run_distance = 70;
                    }
                    destination = [py_add(py_get(this.owner.world_coords, 0), py_float(random.randint((-(run_distance)), run_distance))), py_add(py_get(this.owner.world_coords, 1), py_float(random.randint((-(run_distance)), run_distance)))];
                    if (py_bool((this.prone === false))) {
                        this.prone_state_change();
                    }
                    this.switch_task_move_to_location(destination, null);
                }
            }
        } else if (py_bool(event_data.is_grenade)) {
            // not sure what to do here. the grenade explodes too fast to really do anything
            // attempt to throw the grenade back
            if (py_bool(py_eq(random.randint(1, 5), 1))) {
                event_data.ai.redirect(event_data.ai.equipper.world_coords);
            } else if (py_bool(this.in_vehicle())) {
                log.add_data("warn", "hit by a grenade while in a vehicle", true);
            } else {
                // - we are on foot -
                if (py_bool((this.prone === true))) {
                    this.prone_state_change();
                }
                destination = [py_add(py_get(this.owner.world_coords, 0), py_float(random.randint((-(60)), 60))), py_add(py_get(this.owner.world_coords, 1), py_float(random.randint((-(60)), 60)))];
                this.switch_task_move_to_location(destination, null);
            }
        } else if (py_bool(event_data.is_throwable)) {
            // throwable but not a grenade
            this.speak("Oww!");
            this.add_journal_entry(`hit by a ${py_str(event_data.name)}`);
        } else {
            log.add_data("debug", py_add("unidentified collision: ", event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_add_inventory(event_data: any) {
        // add object to inventory. does not remove obj from world
        this.recent_noise_or_move = true;
        this.last_noise_or_move_time = this.owner.world.world_seconds;
        if (py_bool((!py_in(this.inventory, event_data)))) {
            if (py_bool(event_data.is_large_human_pickup)) {
                // note - this will happen when a large_human_pickup is in another container
                // for example if a fuel can is in a kubelwagen
                // this does NOT happen when an object is picked up from the world as it is intercepted
                // before it gets this far
                // add to world.
                if (py_bool((event_data.in_world === false))) {
                    this.owner.world.add_queue.push(event_data);
                }
                this.large_pickup = event_data;
            } else {
                this.inventory.push(event_data);
                if (py_bool(event_data.is_gun)) {
                    if (py_bool((this.primary_weapon !== null))) {
                        if (py_bool(py_eq(this.primary_weapon, event_data))) {
                            ((..._a: any[]) => { throw new TypeError("add_data() missing 1 required positional argument: 'print_message'"); })("error", `error in event_add_inventory ${py_str(event_data.name)} is already primary_weapon`);
                        }
                        // drop the current obj and pick up the new one
                        this.drop_object(this.primary_weapon);
                    }
                    if (py_bool(this.owner.is_player)) {
                        this.owner.world.text_queue.splice(0, 0, py_add(py_add("[ ", event_data.name), " equipped ]"));
                    }
                    this.primary_weapon = event_data;
                    event_data.ai.equipper = this.owner;
                } else if (py_bool(event_data.is_throwable)) {
                    if (py_bool((this.throwable === null))) {
                        if (py_bool(this.owner.is_player)) {
                            this.owner.world.text_queue.splice(0, 0, py_add(py_add("[ ", event_data.name), " equipped ]"));
                        }
                        this.throwable = event_data;
                        event_data.ai.equipper = this.owner;
                    }
                } else if (py_bool(event_data.is_handheld_antitank)) {
                    if (py_bool((this.antitank !== null))) {
                        // drop the current obj and pick up the new one
                        this.drop_object(this.antitank);
                    }
                    if (py_bool(this.owner.is_player)) {
                        this.owner.world.text_queue.splice(0, 0, py_add(py_add("[ ", event_data.name), " equipped ]"));
                    }
                    this.antitank = event_data;
                    event_data.ai.equipper = this.owner;
                } else if (py_bool(event_data.is_wearable)) {
                    if (py_bool(py_eq(event_data.ai.wearable_region, "head"))) {
                        if (py_bool((this.wearable_head === null))) {
                            this.wearable_head = event_data;
                        }
                    } else if (py_bool(py_eq(event_data.ai.wearable_region, "upper_body"))) {
                        if (py_bool((this.wearable_upper_body === null))) {
                            this.wearable_upper_body = event_data;
                        }
                    }
                }
            }
        } else {
            log.add_data("error", py_add("ai_human.event_add_inventory - obj already in inventory: ", event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_explosion(event_data: any) {
        // explosion event
        let power: any, coords: any;
        // event_data is the explosion power as a float.
        // a man already on the ground takes less of the blast.
        power = event_data;
        if (py_bool(this.prone)) {
            power = py_mul(power, 0.5);
        }
        this.morale = Math.max(0, (this.morale - random.randint(20, 40)));
        this.blood_pressure -= power;
        world_builder.spawn_object(this.owner.world, this.owner.world_coords, "blood_splatter", true);
        this.collision_log.push("hurt by explosion");
        // a standing man close to the burst is knocked down
        if (py_bool((((_t: any) => py_bool(_t) ? ((this.in_vehicle() === false)) : _t)((((_t: any) => py_bool(_t) ? ((this.prone === false)) : _t)((power >= 40))))))) {
            this.prone_state_change();
        }
        // short move to simulate being stunned
        if (py_bool((this.owner.is_player === false))) {
            if (py_bool((!py_eq(py_get(this.memory, "current_task"), "task_vehicle_crew")))) {
                // move slightly
                coords = [py_add(py_get(this.owner.world_coords, 0), random.randint((-(15)), 15)), py_add(py_get(this.owner.world_coords, 1), random.randint((-(15)), 15))];
                this.switch_task_move_to_location(coords, null);
            }
        }
    }
    // ---------------------------------------------------------------------------
    event_remove_inventory(event_data: any) {
        // remove object from inventory. does NOT add to world
        if (py_bool(py_in(this.inventory, event_data))) {
            py_list_remove(this.inventory, event_data);
            // NOTE - if this object is meant to be added to the world it should be done by whatever calls this
            if (py_bool(py_eq(this.primary_weapon, event_data))) {
                this.primary_weapon = null;
                event_data.ai.equipper = null;
                this.update_equipment_slots();
            } else if (py_bool(py_eq(this.throwable, event_data))) {
                this.throwable = null;
                // equipper is used to figure out who threw the grenade
                // need a better way to handle this in the future
                this.update_equipment_slots();
            } else if (py_bool(py_eq(this.antitank, event_data))) {
                this.antitank = null;
                event_data.ai.equipper = null;
                this.update_equipment_slots();
            } else if (py_bool(py_eq(this.large_pickup, event_data))) {
                // large_pickup should not go through this method
            } else if (py_bool(py_eq(this.wearable_head, event_data))) {
                this.wearable_head = null;
            }
        } else {
            // need to add a method call here that will search inventory and add new weapon/grendade/whatever if available
            log.add_data("error", py_add("ai_human.event_remove_inventory object is not in inventory: ", event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_speak(event_data: any) {
        // speak event
        // note - this replaces the 'react' system
        // event_data ['command',relevant_data]
        if (py_bool(py_eq(py_get(event_data, 0), "task_enter_vehicle"))) {
            // should probably sanity check this first
            this.switch_task_enter_vehicle(py_get(event_data, 1), null);
        } else if (py_bool(py_eq(py_get(event_data, 0), "ask to join squad"))) {
            if (py_bool(py_eq(py_get(event_data, 1), this.squad))) {
                this.speak("I'm already in that squad");
            } else if (py_bool(py_eq(py_get(event_data, 1).faction, this.squad.faction))) {
                // yes - lets join this squad
                py_get(event_data, 1).add_to_squad(this.owner);
                this.speak("joined squad");
            } else {
                this.speak("no");
            }
        } else if (py_bool(py_eq(py_get(event_data, 0), "ask to upgrade gear"))) {
            this.speak("wut?");
            log.add_data("warn", "ask upgrade gear not implemented", true);
        } else {
            this.speak("I don't understand");
            log.add_data("error", py_add(py_add("speak inscruction: ", py_get(event_data, 0)), " not handled"), true);
        }
    }
    // ---------------------------------------------------------------------------
    fire(weapon: any, target: any) {
        // fires a weapon
        let
            target_type: any,
            aim_coords: any,
            distance: any,
            time_passed: any,
            vehicle: any,
            destination: any,
            calculated_range: any;
        if (py_bool(weapon.ai.check_if_can_fire())) {
            target_type = (py_bool(target.is_human) ? ("soldiers") : (target.name));
            this.add_journal_entry(`Engaging ${py_str(target_type)}`);
            this.recent_noise_or_move = true;
            this.last_noise_or_move_time = this.owner.world.world_seconds;
            this.last_shot_time = this.owner.world.world_seconds;
            aim_coords = target.world_coords;
            // guess how long it will take for the bullet to arrive
            distance = math_2d.get_distance(this.owner.world_coords, target.world_coords);
            time_passed = (distance / weapon.ai.muzzle_velocity);
            if (py_bool(target.is_vehicle)) {
                if (py_bool((target.ai.current_speed > 0))) {
                    aim_coords = math_2d.moveAlongVector(target.ai.current_speed, target.world_coords, target.heading, time_passed);
                }
            }
            if (py_bool(target.is_human)) {
                if (py_bool(target.ai.in_vehicle())) {
                    vehicle = py_get(py_get(target.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
                    if (py_bool((vehicle.ai.current_speed > 0))) {
                        aim_coords = math_2d.moveAlongVector(vehicle.ai.current_speed, vehicle.world_coords, vehicle.heading, time_passed);
                    }
                } else if (py_bool(py_eq(py_get(target.ai.memory, "current_task"), "task_move_to_location"))) {
                    destination = py_get(py_get(target.ai.memory, "task_move_to_location"), "destination");
                    aim_coords = math_2d.moveTowardsTarget(target.ai.get_calculated_speed(), aim_coords, destination, time_passed);
                }
            }
            // adjust for human accuracy factors
            [aim_coords, calculated_range] = this.calculate_human_accuracy(aim_coords, distance, weapon);
            weapon.rotation_angle = math_2d.get_rotation(this.owner.world_coords, aim_coords);
            weapon.ai.calculated_range = calculated_range;
            weapon.ai.fire();
            this.current_burst += 1;
            if (py_bool((this.current_burst > this.max_burst))) {
                // stop firing, give the ai a chance to rethink and re-engage
                this.current_burst = 0;
                // note - this may be detrimental. needs a rethink - 11/14/24
                py_set(this.memory, "current_task", "None");
            }
        }
    }
    // ---------------------------------------------------------------------------
    fire_player(weapon: any, mouse_coords: any) {
        // Fire weapon at mouse coordinates
        let adjusted_coords: any, calculated_range: any, rotation_angle: any;
        // mouse_coords - mouse screen coords
        if (py_bool(weapon.ai.check_if_can_fire())) {
            // do computations based off of where the mouse is.
            // adjusted coords
            // this function was meant for world coords.
            // because it is mouse coords distance won't apply, which may even it out a bit
            [adjusted_coords, calculated_range] = this.calculate_human_accuracy(mouse_coords, 0, weapon);
            rotation_angle = math_2d.get_rotation(this.owner.screen_coords, adjusted_coords);
            weapon.rotation_angle = rotation_angle;
            // we discard calculated range for the player
            weapon.ai.calculated_range = weapon.ai.range;
            this.owner.rotation_angle = rotation_angle;
            this.owner.reset_image = true;
            this.last_shot_time = this.owner.world.world_seconds;
            weapon.ai.fire();
        }
    }
    // ---------------------------------------------------------------------------
    get_calculated_speed() {
        // Calculate current speed based on fatigue factors
        let calc_speed: any;
        calc_speed = this.speed;
        if (py_bool((this.fatigue < 3))) {
            calc_speed *= 1.5;
        }
        if (py_bool((this.fatigue > 5))) {
            calc_speed *= 0.95;
        }
        if (py_bool((this.fatigue > 10))) {
            calc_speed *= 0.9;
        }
        if (py_bool((this.fatigue > 20))) {
            calc_speed *= 0.9;
        }
        if (py_bool((this.fatigue > 30))) {
            calc_speed *= 0.9;
        }
        if (py_bool(this.prone)) {
            calc_speed *= 0.5;
        }
        if (py_bool((this.blood_pressure < 100))) {
            calc_speed *= 0.9;
        }
        if (py_bool((this.blood_pressure < 50))) {
            calc_speed *= 0.5;
        }
        return calc_speed;
    }
    // ---------------------------------------------------------------------------
    get_civilian_flee_destination() {
        // Pick a flee point in a neighboring grid square, preferring buildings.
        let current: any, grid_size: any, nearby: any, other_squares: any, buildings: any, s: any, square: any;
        current = this.owner.grid_square;
        grid_size = current.grid_size;
        nearby = this.owner.world.grid_manager.get_grid_squares_near_world_coords(this.owner.world_coords, py_mul(grid_size, 1.5));
        other_squares = py_iter(nearby).filter((s) => py_bool((s !== current))).map((s) => (s));
        buildings = [];
        for (s of py_iter(other_squares)) {
            for (const _ext of py_iter(s.wo_objects_building)) {
                buildings.push(_ext);
            }
        }
        if (py_bool(buildings)) {
            return copy(random.choice(buildings).world_coords);
        }
        if (py_bool(other_squares)) {
            square = random.choice(other_squares);
            return [py_add(py_get(square.center, 0), random.randint((-(100)), 100)), py_add(py_get(square.center, 1), random.randint((-(100)), 100))];
        }
        return [py_add(py_get(this.owner.world_coords, 0), py_float(random.randint((-(grid_size)), grid_size))), py_add(py_get(this.owner.world_coords, 1), py_float(random.randint((-(grid_size)), grid_size)))];
    }
    // ---------------------------------------------------------------------------
    civilian_flee_gunfire(reason: any = "Heard gunfire, fleeing") {
        // Stand up and run to a neighboring grid square.
        if (py_bool(this.prone)) {
            this.prone_state_change();
        }
        this.speak("Run!");
        this.add_journal_entry(reason);
        this.switch_task_move_to_location(this.get_civilian_flee_destination(), null);
    }
    // ---------------------------------------------------------------------------
    get_nearby_damaged_vehicles(max_range: any) {
        // return a list of nearby disabled vehicles
        let damaged_vehicles: any, vehicle: any;
        // this could be modified to return damaged vehicles that are not fully disabled
        damaged_vehicles = [];
        // could instead search a range from grid_manager
        for (vehicle of py_iter(this.owner.grid_square.wo_objects_vehicle)) {
            if (py_bool(vehicle.ai.vehicle_disabled)) {
                if (py_bool((math_2d.get_distance(this.owner.world_coords, vehicle.world_coords) < max_range))) {
                    damaged_vehicles.push(vehicle);
                }
            }
        }
        return damaged_vehicles;
    }
    // ---------------------------------------------------------------------------
    get_nearby_wounded_humans(human_list: any, max_range: any) {
        // return a list of nearby wounded humans
        let wounded_humans: any, human: any;
        wounded_humans = [];
        for (human of py_iter(human_list)) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((human.ai.blood_pressure > 0)) : _t)((human.ai.blood_pressure < 80))))) {
                if (py_bool((math_2d.get_distance(this.owner.world_coords, human.world_coords) < max_range))) {
                    wounded_humans.push(human);
                }
            }
        }
        return wounded_humans;
    }
    // ---------------------------------------------------------------------------
    get_target(prefer_soft_target: any, prefer_vehicle: any) {
        // returns a target or none if there are none
        let target: any;
        target = null;
        if (py_bool(prefer_soft_target)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (this.vehicle_targets) : _t)(this.human_targets)))) {
                if (py_bool((py_get(py_get(py_get(this.vehicle_targets, 0).ai.passenger_compartment_armor, "right"), 0) < 2))) {
                    return py_list_pop(this.vehicle_targets, 0);
                }
            }
        }
        if (py_bool(prefer_vehicle)) {
            if (py_bool(this.vehicle_targets)) {
                return py_list_pop(this.vehicle_targets, 0);
            }
        }
        if (py_bool(this.human_targets)) {
            return py_list_pop(this.human_targets, 0);
        }
        if (py_bool(this.vehicle_targets)) {
            return py_list_pop(this.vehicle_targets, 0);
        }
        return null;
    }
    // ---------------------------------------------------------------------------
    give_squad_transportation_orders(vehicle_order: any) {
        // assign transportation for the squad
        let
            near_squad: any,
            squad_afv_training: any,
            b: any,
            vehicle_distance: any,
            possible_vehicles: any,
            near_vehicle: any,
            occupants: any,
            c: any;
        near_squad = this.owner.world.get_objects_within_range(this.owner.world_coords, this.squad.members, 800);
        // determine if the whole squad is afv trained
        squad_afv_training = true;
        for (b of py_iter(near_squad)) {
            if (py_bool((b.ai.is_afv_trained === false))) {
                squad_afv_training = false;
                break;
            }
        }
        // remove yourself to prevent recursion
        py_list_remove(near_squad, this.owner);
        vehicle_distance = 600;
        possible_vehicles = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.owner.world_coords, vehicle_distance, false, true);
        near_vehicle = this.owner.world.get_objects_within_range(this.owner.world_coords, possible_vehicles, vehicle_distance);
        for (b of py_iter(near_vehicle)) {
            // skip disabled vehicles
            if (py_bool(b.ai.vehicle_disabled)) {
                continue;
            }
            // skip AFVs if the whole squad isn't trained
            if (py_bool((((_t: any) => py_bool(_t) ? ((squad_afv_training === false)) : _t)(b.ai.requires_afv_training)))) {
                continue;
            }
            // skip non-transport vehicles out of ammo
            if (py_bool((((_t: any) => py_bool(_t) ? ((b.ai.is_transport === false)) : _t)(b.ai.vehicle_out_of_ammo)))) {
                continue;
            }
            if (py_bool(py_eq(py_len(near_squad), 0))) {
                break;
            }
            // calculate occupants
            occupants = 0;
            // count the occupants already in the vehicle
            for (c of py_iter(b.ai.vehicle_crew)) {
                if (py_bool(c.role_occupied)) {
                    occupants += 1;
                }
            }
            for (c of py_iter(this.owner.world.grid_manager.get_objects_from_all_grid_squares(true, false))) {
                if (py_bool(py_in(c.ai.memory, "task_enter_vehicle"))) {
                    if (py_bool(py_eq(py_get(py_get(c.ai.memory, "task_enter_vehicle"), "vehicle"), b))) {
                        occupants += 1;
                    }
                }
            }
            while (py_bool((occupants < py_len(b.ai.vehicle_crew)))) {
                if (py_bool((py_len(near_squad) > 0))) {
                    // want to exclude the player as otherwise the ai will take over, but want to also let the player know somehow
                    if (py_bool(py_get(near_squad, 0).is_player)) {
                        this.speak("Get in the vehicle");
                        py_list_pop(near_squad, 0);
                    } else if (py_bool(py_get(near_squad, 0).ai.in_vehicle())) {
                        // already in a vehicle, so no further action needed
                        py_list_pop(near_squad, 0);
                    } else {
                        py_get(near_squad, 0).ai.switch_task_enter_vehicle(b, vehicle_order);
                        occupants += 1;
                        py_list_pop(near_squad, 0);
                    }
                } else {
                    break;
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    handle_event(event: any, event_data: any) {
        // overrides base handle_event
        // this is supposed to be the main interface that the outside world uses to interact with the ai
        // EVENT - text describing event
        // EVENT_DATA - most likely a world_object but could be anything
        if (py_bool((event_data === null))) {
            log.add_data("error", `ai_human.handle_event data for event ${py_str(event)} is None`, true);
            return;
        }
        if (py_bool(py_eq(event, "add_inventory"))) {
            this.event_add_inventory(event_data);
        } else if (py_bool(py_eq(event, "collision"))) {
            this.event_collision(event_data);
        } else if (py_bool(py_eq(event, "remove_inventory"))) {
            this.event_remove_inventory(event_data);
        } else if (py_bool(py_eq(event, "speak"))) {
            this.event_speak(event_data);
        } else if (py_bool(py_eq(event, "explosion"))) {
            this.event_explosion(event_data);
        } else if (py_bool(py_eq(event, "vehicle_hit"))) {
            // this is called by ai_vehicle.add_hit_data
            if (py_bool(this.in_vehicle())) {
                py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_hits").push(event_data);
            } else {
            }
        } else {
            // this actually happens pretty frequently
            log.add_data("error", py_add("ai_human.handle_event cannot handle event", event), true);
        }
    }
    // ---------------------------------------------------------------------------
    handle_hit_with_flame() {
        // handle being hit with something that is on fire
        this.blood_pressure -= random.randint(20, 100);
        this.collision_log.push("burned by fire");
    }
    // ---------------------------------------------------------------------------
    handle_player_reload() {
        // handle player hitting r to reload
        let
            turret: any,
            vehicle: any,
            current_action: any,
            can_reload: any,
            ammo_gun: any,
            ammo_inventory: any,
            magazine_count: any;
        // called by world.handle_key_press
        // check if we are in a vehicle
        if (py_bool(this.in_vehicle())) {
            turret = py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_role").turret;
            vehicle = py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
            // make sure the player is actually in a turret
            if (py_bool((!py_eq(turret, null)))) {
                // already reloading - ignore further R presses until done
                current_action = py_get(py_get(this.memory, "task_vehicle_crew"), "current_action");
                if (py_bool(py_in([VehicleCrewAction.RELOADING_PRIMARY, VehicleCrewAction.RELOADING_COAX], current_action))) {
                    return;
                }
                // open unified menu if main gun and/or coax need reload with ammo available
                can_reload = false;
                if (py_bool((turret.ai.primary_weapon !== null))) {
                    [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(turret.ai.primary_weapon, vehicle);
                    if (py_bool((((_t: any) => py_bool(_t) ? ((ammo_inventory > 0)) : _t)(py_eq(ammo_gun, 0))))) {
                        can_reload = true;
                    }
                }
                if (py_bool((turret.ai.coaxial_weapon !== null))) {
                    [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(turret.ai.coaxial_weapon, vehicle);
                    if (py_bool((((_t: any) => py_bool(_t) ? ((ammo_inventory > 0)) : _t)(py_eq(ammo_gun, 0))))) {
                        can_reload = true;
                    }
                }
                if (py_bool(can_reload)) {
                    this.owner.world.world_menu.activate_vehicle_reload_menu(vehicle, turret);
                    return;
                }
            } else {
                // in the future it will probably be possible to shoot a regular gun from a vehicle
                // and then this can be reloaded here
            }
        } else {
            // player is not in a vehicle so lets reload their regular weapons
            // check AT weapon first
            if (py_bool((this.antitank !== null))) {
                [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.antitank, this.owner);
                if (py_bool((((_t: any) => py_bool(_t) ? ((ammo_inventory > 0)) : _t)(py_eq(ammo_gun, 0))))) {
                    this.switch_task_reload(this.antitank);
                    this.speak(`reloading ${py_str(this.antitank.name)}`);
                    return;
                }
            }
            // check primary weapon if we didn't reload the AT weapon
            // player gun reload is special - the player doesn't check ammo in gun so they can reload
            // partially full magazines
            if (py_bool((this.primary_weapon !== null))) {
                [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.primary_weapon, this.owner);
                if (py_bool((ammo_inventory > 0))) {
                    this.switch_task_reload(this.primary_weapon);
                    this.speak(`reloading ${py_str(this.primary_weapon.name)}`);
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    launch_antitank(target_coords: any, mouse_screen_coords: any = null) {
        // launch antitank
        let
            adjusted_coords: any,
            calculated_range: any,
            distance: any,
            fired_at: any,
            ammo_gun: any,
            ammo_inventory: any,
            magazine_count: any;
        // standup. kneel would be better if it becomes an option later
        if (py_bool(this.prone)) {
            this.prone_state_change();
        }
        if (py_bool((this.antitank !== null))) {
            if (py_bool(this.owner.is_player)) {
                // do computations based off of where the mouse is. TARGET_COORDS is ignored
                [adjusted_coords, calculated_range] = this.calculate_human_accuracy(mouse_screen_coords, 0, this.antitank);
                this.antitank.rotation_angle = math_2d.get_rotation(this.owner.screen_coords, adjusted_coords);
                // discard calculated range for player
                this.antitank.ai.calculated_range = this.antitank.ai.range;
            } else {
                distance = math_2d.get_distance(this.owner.world_coords, target_coords);
                [adjusted_coords, calculated_range] = this.calculate_human_accuracy(target_coords, distance, this.antitank);
                this.antitank.rotation_angle = math_2d.get_rotation(this.owner.world_coords, adjusted_coords);
                this.antitank.ai.calculated_range = calculated_range;
            }
            fired_at = this.antitank.ai.last_fired_time;
            this.antitank.ai.fire();
            if (py_bool((!py_eq(this.antitank.ai.last_fired_time, fired_at)))) {
                this.last_shot_time = this.antitank.ai.last_fired_time;
            }
            this.add_journal_entry(`Fired ${py_str(this.antitank.name)}`);
            // drop panzerfausts always
            if (py_bool(py_in(this.antitank.name, "panzerfaust"))) {
                this.drop_object(this.antitank);
                return;
            }
            // attempt reload. drop if fail
            if (py_bool((this.owner.is_player === false))) {
                [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.antitank, this.owner);
                if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(ammo_inventory, 0)) : _t)(py_eq(ammo_gun, 0))))) {
                    // drop the tube now that it is empty
                    this.drop_object(this.antitank);
                } else if (py_bool((((_t: any) => py_bool(_t) ? ((ammo_inventory > 0)) : _t)(py_eq(ammo_gun, 0))))) {
                    this.switch_task_reload(this.antitank);
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    in_vehicle() {
        // simple check if the ai is currently in a vehicle
        // this was being checked a lot, so this reduces spelling mistakes
        if (py_bool(py_eq(py_get(this.memory, "current_task"), "task_vehicle_crew"))) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    morale_check() {
        // checks morale, returns results
        let check: any;
        check = random.randint(0, 100);
        if (py_bool((this.morale < check))) {
            return false;
        }
        return true;
    }
    // ---------------------------------------------------------------------------
    pickup_object(world_object: any) {
        // pick up a world object
        let in_use: any, b: any;
        // called by world_menu and task_pickup_objects
        if (py_bool(world_object.is_large_human_pickup)) {
            // need to make sure nobody else is already carrying it
            in_use = false;
            for (b of py_iter(this.owner.world.grid_manager.get_objects_from_all_grid_squares(true, false))) {
                if (py_bool(py_eq(b.ai.large_pickup, world_object))) {
                    in_use = true;
                }
            }
            if (py_bool(in_use)) {
                log.add_data("warn", "Error large pick up is already picked up", true);
            } else {
                this.large_pickup = world_object;
                this.add_journal_entry(`Picked up large item: ${py_str(world_object.name)}`);
            }
        } else {
            this.speak(py_add("Picking up a ", world_object.name));
            this.add_journal_entry(`Picked up: ${py_str(world_object.name)}`);
            this.event_add_inventory(world_object);
            this.owner.world.remove_queue.push(world_object);
        }
    }
    // ---------------------------------------------------------------------------
    player_vehicle_role_change(requested_role: any) {
        // player changes vehicle roles
        let vehicle: any, role: any;
        // this is called by world_menu
        if (py_bool(this.in_vehicle())) {
            vehicle = py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
            // remove yourself from any existing roles
            // first remove yourself from any existing crew spots
            for (role of py_iter(vehicle.ai.vehicle_crew)) {
                if (py_bool(role.role_occupied)) {
                    if (py_bool(py_eq(role.human, this.owner))) {
                        role.human = null;
                        role.role_occupied = false;
                        if (py_bool(role.is_driver)) {
                            // turn on the brakes to prevent roll away
                            vehicle.ai.brake_power = 1;
                        }
                    }
                }
            }
            // --- add to the desired role --
            if (py_bool(py_in(vehicle.ai.vehicle_crew, requested_role))) {
                // set the role in memory
                py_set(py_get(this.memory, "task_vehicle_crew"), "vehicle_role", requested_role);
                this.owner.render = requested_role.seat_visible;
                // occupied?
                if (py_bool(requested_role.role_occupied)) {
                    // have the current crew member exit and re-enter
                    requested_role.human.ai.switch_task_exit_vehicle();
                    requested_role.human.ai.update_task_exit_vehicle();
                }
                requested_role.role_occupied = true;
                requested_role.human = this.owner;
                // ensure correct seat position (important for visible seats and
                // especially seat_rotates_with_turret roles)
                vehicle.ai.update_child_position_rotation();
            } else {
                log.add_data("warn", "ai_human.player_vehicle_role_change - role not available in vehicle", true);
            }
        } else {
            log.add_data("warn", py_add("ai_human.player_vehicle_role - current task is not task_vehicle_crew,", py_str(py_get(this.memory, "current_task"))), true);
        }
    }
    // ---------------------------------------------------------------------------
    prone_state_change() {
        // if prone, stand up. If standing, go prone
        // reverse state
        this.prone = (!(py_bool(this.prone)));
        if (py_bool(this.prone)) {
            this.owner.image_index = 1;
        } else {
            this.owner.image_index = 0;
        }
        // good to do this as it changed
        this.owner.reset_image = true;
        // add fatigue only when standing up (from prone to standing)
        if (py_bool((!(py_bool(this.prone))))) {
            this.fatigue += 15;
        }
    }
    // ---------------------------------------------------------------------------
    start_player_vehicle_reload(magazine: any, reload_action: any, weapon_label: any) {
        // begin timed vehicle gun reload with a chosen magazine
        // called by world_menu.vehicle_reload_menu after ammo type selection
        py_set(py_get(this.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
        py_set(py_get(this.memory, "task_vehicle_crew"), "current_action", reload_action);
        py_set(py_get(this.memory, "task_vehicle_crew"), "current_action_details", `reloading ${py_str(weapon_label)}`);
        py_set(py_get(this.memory, "task_vehicle_crew"), "reload_magazine", magazine);
        this.speak(`reloading ${py_str(weapon_label)}`);
    }
    // -----------------------------------------------------------------------
    reload_weapon(weapon: any, obj_with_inventory: any, new_magazine: any) {
        // reload weapon. return bool as to whether it was successful
        let success: any, old_magazine: any, biggest: any, b: any;
        // new_magazine - magazine obj that you want to reload with. if None the function finds a compatible one
        this.add_journal_entry(`Reloaded: ${py_str(weapon.name)}`);
        this.speak("reloading!");
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (weapon.is_handheld_antitank))(weapon.is_gun)))) {
            // one reload fills every barrel. the gunner still calls this once.
            if (py_bool(py_getattr(weapon.ai, "multi_barrel", false, true))) {
                success = weapon.ai.reload_all(obj_with_inventory, new_magazine);
                if (py_bool((success === false))) {
                    this.speak("No new magazines available");
                    log.add_data("error", `ai_human.reload_weapon ${py_str(weapon.name)}- no suitable magazines found`, true);
                }
                return success;
            }
            // first get the current magazine
            old_magazine = null;
            if (py_bool((weapon.ai.magazine !== null))) {
                if (py_bool(weapon.ai.magazine.ai.removable)) {
                    old_magazine = weapon.ai.magazine;
                }
            }
            // find a new magazine, sorting by size
            if (py_bool((new_magazine === null))) {
                biggest = 0;
                for (b of py_iter(obj_with_inventory.ai.inventory)) {
                    if (py_bool(b.is_gun_magazine)) {
                        if (py_bool(py_in(b.ai.compatible_guns, weapon.world_builder_identity))) {
                            if (py_bool((py_len(b.ai.projectiles) > biggest))) {
                                new_magazine = b;
                                biggest = py_len(b.ai.projectiles);
                            }
                        }
                    }
                }
            }
            if (py_bool((((_t: any) => py_bool(_t) ? (obj_with_inventory.is_vehicle) : _t)((new_magazine === null))))) {
                biggest = 0;
                for (b of py_iter(obj_with_inventory.ai.ammo_rack)) {
                    if (py_bool(b.is_gun_magazine)) {
                        if (py_bool(py_in(b.ai.compatible_guns, weapon.world_builder_identity))) {
                            if (py_bool((py_len(b.ai.projectiles) > biggest))) {
                                new_magazine = b;
                                biggest = py_len(b.ai.projectiles);
                            }
                        }
                    }
                }
            }
            // add a new magazine (either the old magazine was removed, or was never there)
            if (py_bool((new_magazine !== null))) {
                if (py_bool((old_magazine !== null))) {
                    // empty disintegrating magazines get de-referenced and dissapear
                    if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(py_len(old_magazine.ai.projectiles), 0)) : _t)(old_magazine.ai.disintegrating)))) {
                        // discard magazine
                    } else {
                        obj_with_inventory.ai.event_add_inventory(old_magazine);
                    }
                }
                // remove the new magazine from inventory
                if (py_bool(py_in(obj_with_inventory.ai.inventory, new_magazine))) {
                    obj_with_inventory.ai.event_remove_inventory(new_magazine);
                } else if (py_bool(obj_with_inventory.is_vehicle)) {
                    if (py_bool(py_in(obj_with_inventory.ai.ammo_rack, new_magazine))) {
                        obj_with_inventory.ai.event_remove_inventory(new_magazine);
                    } else {
                        log.add_data("error", "ai_human.reload_weapon - new magazine not in inventory or ammo rack", true);
                    }
                }
                weapon.ai.magazine = new_magazine;
                return true;
            } else {
                this.speak("No new magazines available");
                log.add_data("error", `ai_human.reload_weapon ${py_str(weapon.name)}- no suitable magazines found`, true);
                return false;
            }
        } else {
            log.add_data("error", `ai_human.reload_weapon ${py_str(weapon.name)}- not supported`, true);
            return false;
        }
    }
    // ---------------------------------------------------------------------------
    speak(what: any) {
        // say something if the ai is close to the player
        let distance: any, s: any, recent_entry: any;
        // simple way of preventing repeats
        if (py_bool((!py_eq(what, this.last_speak)))) {
            this.last_speak = what;
            distance = math_2d.get_distance(this.owner.world_coords, this.owner.world.player.world_coords);
            if (py_bool((distance < 400))) {
                s = py_add(py_add("[", this.owner.name), "] ");
                if (py_bool(py_eq(what, "status"))) {
                    recent_entry = this.get_recent_journal_entry(300);
                    if (py_bool(recent_entry)) {
                        s += recent_entry;
                    } else {
                        s += "just hanging out";
                    }
                } else if (py_bool(py_eq(what, "bandage"))) {
                    s += " applying bandage";
                } else if (py_bool(py_eq(what, "joined squad"))) {
                    s += " joined squad";
                } else if (py_bool(py_eq(what, "react to being shot"))) {
                    s += " Aagh! I'm hit !!";
                } else if (py_bool(py_eq(what, "scream"))) {
                    s += "Aaaaaaaaaaaah!!!";
                } else {
                    s += what;
                }
                this.owner.world.text_queue.splice(0, 0, s);
            }
        }
    }
    // ---------------------------------------------------------------------------
    get_recent_journal_entry(max_age_seconds: any) {
        // Get the most recent journal entry within max_age_seconds. Returns None if none found.
        let current_time: any, entry: any, timestamp_str: any, timestamp: any;
        current_time = this.owner.world.world_seconds;
        for (entry of py_iter(py_reversed(this.journal))) {
            timestamp_str = py_get(entry.split(":"), 0);
            try {
                timestamp = py_float(timestamp_str);
                if (py_bool(((current_time - timestamp) <= max_age_seconds))) {
                    return entry;
                }
            } catch (_err) {
                if (py_catch(_err, ["ValueError"])) {
                    continue;
                } else {
                    throw _err;
                }
            }
        }
        return null;
    }
    // ---------------------------------------------------------------------------
    switch_task_enter_vehicle(vehicle: any, vehicle_order: any) {
        // switch task
        let distance: any, task_name: any, task_details: any;
        // vehicle_order a VehicleOrder object. can be None if there are no orders
        distance = math_2d.get_distance(this.owner.world_coords, vehicle.world_coords);
        task_name = "task_enter_vehicle";
        task_details = {"vehicle": vehicle, "vehicle_order": vehicle_order, "original_distance_to_vehicle": distance};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_engage_enemy(enemy: any) {
        // switch task
        let task_name: any, task_details: any;
        // destination : this is a world_coords
        task_name = "task_engage_enemy";
        task_details = {"enemy": enemy, "last_think_time": 0, "think_interval": 0.5};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
        this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, enemy.world_coords);
        // tell graphics engine to redo the image
        this.owner.reset_image = true;
    }
    // ---------------------------------------------------------------------------
    switch_task_exit_vehicle() {
        // switch task
        let task_name: any, task_details: any;
        task_name = "task_exit_vehicle";
        task_details = {};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_loot_container(container: any, containers: any = null, then_think: any = false) {
        // switch task. containers is an optional queue, closest first.
        // 
        //         then_think: when the queue is done, or the primary has rounds, go
        //         back to think instead of waiting. used by the ammo search.
        //         
        let task_name: any, task_details: any;
        task_name = "task_loot_container";
        if (py_bool((containers === null))) {
            containers = [container];
        } else {
            containers = py_list(containers);
        }
        if (py_bool(py_eq(py_len(containers), 0))) {
            return;
        }
        task_details = {"container": py_get(containers, 0), "containers": containers, "then_think": then_think};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_medic(wounded_humans: any) {
        // switch to task_think
        let task_name: any, task_details: any;
        task_name = "task_medic";
        if (py_bool(py_in(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"wounded_humans": wounded_humans, "current_patient": null};
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_mechanic(damaged_vehicles: any) {
        // switch to task_think
        let task_name: any, task_details: any;
        task_name = "task_mechanic";
        if (py_bool(py_in(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"damaged_vehicles": damaged_vehicles, "current_vehicle": null};
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    is_retreating_on_foot() {
        // true while walking on an ordered fallback
        let task_mem: any;
        if (py_bool((!py_eq(py_mapping_get(this.memory, "current_task"), "task_move_to_location")))) {
            return false;
        }
        task_mem = py_mapping_get(this.memory, "task_move_to_location");
        if (py_bool((task_mem === null))) {
            return false;
        }
        return py_bool(py_mapping_get(task_mem, "is_retreat", false));
    }
    // ---------------------------------------------------------------------------
    squad_retreat_order() {
        // the squad leader's active retreat TacticalOrder, or None
        let leader: any, task_mem: any, orders: any, order: any;
        if (py_bool((this.squad === null))) {
            return null;
        }
        leader = this.squad.squad_leader;
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((leader.is_human === false)))((leader === null))))) {
            return null;
        }
        task_mem = py_mapping_get(leader.ai.memory, "task_squad_leader");
        if (py_bool((task_mem === null))) {
            return null;
        }
        orders = py_mapping_get(task_mem, "orders");
        if (py_bool((!(py_bool(orders))))) {
            return null;
        }
        order = py_get(orders, 0);
        if (py_bool(order.is_retreat)) {
            return order;
        }
        return null;
    }
    // ---------------------------------------------------------------------------
    switch_task_move_to_location(destination: any, moving_object: any, is_retreat: any = false) {
        // switch task
        let task_name: any, task_details: any;
        // moving_object : optional game_object. set when we are moving to something that may move position
        // destination : this is a world_coords
        task_name = "task_move_to_location";
        task_details = {"destination": copy(destination), "moving_object": moving_object, "last_think_time": 0, "think_interval": 0.5, "is_retreat": is_retreat};
        if (py_bool((((_t: any) => py_bool(_t) ? (this.prone) : _t)(is_retreat)))) {
            this.prone_state_change();
        }
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
        this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, destination);
        // tell graphics engine to redo the image
        this.owner.reset_image = true;
    }
    // ---------------------------------------------------------------------------
    switch_task_get_object_from_human(human: any, world_object: any) {
        // switch to task_get_object_from_human
        let task_name: any;
        task_name = "task_get_object_from_human";
        py_set(this.memory, task_name, {"human": human, "object": world_object});
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_out_of_ammo() {
        // switch to task_out_of_ammo
        let task_name: any;
        task_name = "task_out_of_ammo";
        py_set(this.memory, task_name, {});
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_pickup_objects(objects: any) {
        // switch task
        let task_name: any, obj: any, task_details: any;
        task_name = "task_pickup_objects";
        // if this task already exists we just want to update it
        if (py_bool(py_in(this.memory, task_name))) {
            // just add the extra objects on
            for (obj of py_iter(objects)) {
                if (py_bool((!py_in(py_get(py_get(this.memory, task_name), "objects"), obj)))) {
                    py_get(py_get(this.memory, task_name), "objects").push(obj);
                }
            }
        } else {
            // otherwise create a new one
            task_details = {"objects": objects, "picked_gun": false};
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_player_control() {
        // switch task
        let task_name: any, task_details: any;
        task_name = "task_player_control";
        task_details = {};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_reload(weapon: any) {
        // switch to task_reload
        let task_name: any, task_details: any;
        task_name = "task_reload";
        if (py_bool(py_in(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"reload_start_time": this.owner.world.world_seconds, "weapon": weapon};
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_sit_down() {
        // switch task
        let task_name: any, task_details: any;
        task_name = "task_sit_down";
        task_details = {"status": "searching", "furniture_object": null, "sit_start_time": 0, "sit_duration": 300};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    give_squad_order(order: any) {
        // write a tactical order onto this squad leader.
        // 
        //         a vehicle crew keeps its current task and reads the order when it
        //         has no vehicle order. a soldier who is fighting, treating, or
        //         fixing keeps that task and picks the order up afterward.
        //         
        let task_name: any, current: any;
        task_name = "task_squad_leader";
        if (py_bool((!py_in(this.memory, task_name)))) {
            py_set(this.memory, task_name, {"last_think_time": 0, "think_interval": 0, "orders": []});
        }
        py_set(py_get(this.memory, task_name), "orders", [order]);
        // review the new order on the next squad-leader think
        py_set(py_get(this.memory, task_name), "last_think_time", 0);
        py_set(py_get(this.memory, task_name), "think_interval", 0);
        if (py_bool(this.in_vehicle())) {
            return;
        }
        current = py_mapping_get(this.memory, "current_task");
        if (py_bool(py_in(["task_engage_enemy", "task_player_control", "task_medic", "task_mechanic"], current))) {
            return;
        }
        if (py_bool(py_eq(current, "task_move_to_location"))) {
            py_mapping_pop(this.memory, "task_move_to_location", null, true);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_command() {
        // switch to the command group task
        let task_name: any;
        task_name = "task_command";
        if (py_bool((!py_in(this.memory, task_name)))) {
            // last_think_time in the past so the first think assigns immediately
            py_set(this.memory, task_name, {"last_think_time": (-(100)), "think_interval": 0, "hold_coords": null});
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_squad_leader(order: any) {
        // switch task
        let task_name: any, task_details: any;
        // order - a TacticalOrder object. can be none
        task_name = "task_squad_leader";
        if (py_bool(py_in(this.memory, task_name))) {
            // something here eventually?
            if (py_bool((order !== null))) {
                py_set(py_get(this.memory, "task_squad_leader"), "orders", [order]);
            }
        } else {
            task_details = {"last_think_time": 0, "think_interval": 0, "orders": []};
            if (py_bool((order !== null))) {
                py_set(task_details, "orders", [order]);
            }
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_think() {
        // switch to task_think
        let task_name: any, task_details: any;
        task_name = "task_think";
        if (py_bool(py_in(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"something": "something"};
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_think_idle() {
        // switch to task_think_idle
        let task_name: any, task_details: any;
        task_name = "task_think_idle";
        if (py_bool(py_in(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"something": "something"};
            py_set(this.memory, task_name, task_details);
        }
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_trader() {
        // switch to task_trader
        this.trader_ai.switch_task_trader();
    }
    // ---------------------------------------------------------------------------
    switch_task_vehicle_crew(vehicle: any, vehicle_order: any) {
        // switch task to vehicle crew and determine role
        let
            prev_role: any,
            role: any,
            vehicle_role: any,
            driver_available: any,
            gunner_available: any,
            task_name: any,
            task_details: any;
        // this should always overwrite if it exists
        // A player can go through this if they enter a vehicle
        // this can also be used by a ai in a vehicle already that wants to change role
        // role should be NONE in most cases.
        if (py_bool((((_t: any) => py_bool(_t) ? (py_in(this.memory, "task_vehicle_crew")) : _t)(py_eq(py_mapping_get(this.memory, "current_task"), "task_vehicle_crew"))))) {
            prev_role = py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_role");
            if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(prev_role.human, this.owner)) : _t)((prev_role !== null))))) {
                prev_role.human = null;
                prev_role.role_occupied = false;
                if (py_bool(py_eq(prev_role.role_name, "driver"))) {
                    prev_role.vehicle.ai.brake_power = 1;
                }
                py_mapping_pop(this.memory, "task_vehicle_crew", null, true);
            }
        }
        // first remove yourself from any existing crew spots
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(py_eq(role.human, this.owner))) {
                role.human = null;
                role.role_occupied = false;
                if (py_bool(py_eq(role.role_name, "driver"))) {
                    // turn on the brakes to prevent roll away
                    vehicle.ai.brake_power = 1;
                }
            }
        }
        // AI vehicle role assignment logic
        vehicle_role = py_next(py_iter(vehicle.ai.vehicle_crew).filter((role) => py_bool((!(py_bool(role.role_occupied))))).map((role) => (role)), null);
        if (py_bool((((_t: any) => py_bool(_t) ? ((vehicle_role !== null)) : _t)((this.owner.is_player === false))))) {
            // Check if both driver and gunner roles are available
            driver_available = py_any(py_iter(vehicle.ai.vehicle_crew).map((role) => ((((_t: any) => py_bool(_t) ? (role.is_driver) : _t)((!(py_bool(role.role_occupied))))))));
            gunner_available = py_any(py_iter(vehicle.ai.vehicle_crew).map((role) => ((((_t: any) => py_bool(_t) ? (role.is_gunner) : _t)((!(py_bool(role.role_occupied))))))));
            // Prefer gunner if both roles available and close enemies exist
            if (py_bool((((_t: any) => py_bool(_t) ? (gunner_available) : _t)(driver_available)))) {
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.vehicle_targets))(this.human_targets)))) {
                    vehicle_role = py_next(py_iter(vehicle.ai.vehicle_crew).filter((role) => py_bool((((_t: any) => py_bool(_t) ? (role.is_gunner) : _t)((!(py_bool(role.role_occupied))))))).map((role) => (role)), vehicle_role);
                }
            }
        }
        // Mark role as occupied
        if (py_bool((vehicle_role !== null))) {
            vehicle_role.role_occupied = true;
            vehicle_role.human = this.owner;
            this.owner.render = vehicle_role.seat_visible;
        }
        if (py_bool((vehicle_role === null))) {
            log.add_data("error", py_add("ai_human.switch_task_vehicle_crew No role found!! Vehicle is full=", py_str(vehicle.ai.check_if_vehicle_is_full())), true);
        }
        // update the position to reflect the new seat
        vehicle.ai.update_child_position_rotation();
        task_name = "task_vehicle_crew";
        task_details = {"vehicle_role": vehicle_role, "current_action": VehicleCrewAction.NONE, "current_action_details": "", "target": null, "calculated_turret_angle": null, "engage_primary_weapon": false, "engage_coaxial_weapon": false, "engage_indirect_fire": false, "calculated_vehicle_angle": null, "calculated_distance_to_target": null, "last_think_time": 0, "think_interval": 0.5, "reload_start_time": 0, "vehicle_order": vehicle_order, "fire_missions": [], "vehicle_hits": []};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    switch_task_wait(wait_time_seconds: any) {
        // switch task wait
        let task_name: any, task_details: any;
        task_name = "task_wait";
        task_details = {"end_time": py_add(this.owner.world.world_seconds, wait_time_seconds)};
        py_set(this.memory, task_name, task_details);
        py_set(this.memory, "current_task", task_name);
    }
    // ---------------------------------------------------------------------------
    "throw"(target_coords: any, mouse_screen_coords: any = null) {
        // throw like you know the thing. cmon man
        let scale: any, dx: any, dy: any, distance: any;
        // stand up
        if (py_bool(this.prone)) {
            this.prone_state_change();
        }
        if (py_bool((this.throwable !== null))) {
            this.add_journal_entry(`Threw: ${py_str(this.throwable.name)}`);
            // this does all the needed internal ai stuff for the throwable
            this.throwable.ai["throw"]();
            this.add_journal_entry(`Threw a ${py_str(this.throwable.name)}`);
            // set rotation and heading
            if (py_bool(this.owner.is_player)) {
                // do computations based off of where the mouse is. TARGET_COORDS is ignored
                this.throwable.rotation_angle = math_2d.get_rotation(this.owner.screen_coords, mouse_screen_coords);
                this.throwable.heading = math_2d.get_heading_vector(this.owner.screen_coords, mouse_screen_coords);
                // screen position is world position times scale, so the cursor
                // distance is a throw distance. past the grenade's range it
                // lands at maximum.
                if (py_bool((((_t: any) => py_bool(_t) ? (this.owner.world.scale) : _t)((mouse_screen_coords !== null))))) {
                    scale = this.owner.world.scale;
                    dx = ((py_get(mouse_screen_coords, 0) - py_get(this.owner.screen_coords, 0)) / scale);
                    dy = ((py_get(mouse_screen_coords, 1) - py_get(this.owner.screen_coords, 1)) / scale);
                    this.throwable.ai.set_flight_distance(math_2d.get_distance([0, 0], [dx, dy]));
                }
            } else {
                this.throwable.rotation_angle = math_2d.get_rotation(this.owner.world_coords, target_coords);
                this.throwable.heading = math_2d.get_heading_vector(this.owner.world_coords, target_coords);
                distance = math_2d.get_distance(this.owner.world_coords, target_coords);
                this.throwable.ai.set_flight_distance(distance);
            }
            this.drop_object(this.throwable);
        }
    }
    // ---------------------------------------------------------------------------
    transfer_liquid(from_object: any, to_object: any) {
        // transfer liquid/ammo/??? from one object to another
        let
            source_amount: any,
            destination_amount: any,
            b: any,
            destination_maximum: any,
            source_result: any,
            destination_result: any,
            z: any;
        if (py_bool((((_t: any) => py_bool(_t) ? (to_object.is_container) : _t)(from_object.is_liquid)))) {
            source_amount = from_object.volume;
            // add up total destination volume
            destination_amount = 0;
            for (b of py_iter(to_object.ai.inventory)) {
                destination_amount += b.volume;
            }
            // remember in containers this is considered a max volume
            destination_maximum = to_object.volume;
            [source_result, destination_result] = math_2d.get_transfer_results(source_amount, destination_amount, destination_maximum);
            from_object.volume = source_result;
            // spawn a new liquid object with the amount to transfer
            z = world_builder.spawn_object(this.owner.world, [0, 0], from_object.name, false);
            z.volume = destination_result;
            // add the new liquid to the container
            to_object.add_inventory(z);
        } else {
            log.add_data("error", "ai_human.transfer_liquid - src/dest not recognized", true);
        }
    }
    // ---------------------------------------------------------------------------
    update() {
        // update
        let max_search_distance: any, vehicle_role: any;
        // update health
        this.update_health();
        if (py_bool((this.blood_pressure > this.blood_pressure_min))) {
            // update the current task
            if (py_bool(py_in(this.memory, py_get(this.memory, "current_task")))) {
                if (py_bool(py_in(this.task_map, py_get(this.memory, "current_task")))) {
                    // call the associated update function for the current task
                    py_get(this.task_map, py_get(this.memory, "current_task"))();
                } else {
                    log.add_data("error", py_add(py_add("current task ", py_get(this.memory, "current_task")), " not in task map"), true);
                }
            } else {
                this.switch_task_think();
            }
            // identify and categorize targets. should not be run for the player as it can result in new current_task
            if (py_bool((((_t: any) => py_bool(_t) ? ((this.owner.is_player === false)) : _t)(((this.owner.world.world_seconds - this.last_target_eval_time) > this.target_eval_rate))))) {
                this.last_target_eval_time = this.owner.world.world_seconds;
                this.target_eval_rate = random.uniform(1, 6.5);
                // determine target search distance
                // default value for objects that don't really need to run this
                max_search_distance = 500;
                if (py_bool(this.in_vehicle())) {
                    vehicle_role = py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_role");
                    if (py_bool(vehicle_role.is_commander)) {
                        max_search_distance = 5000;
                    } else if (py_bool(vehicle_role.is_gunner)) {
                        // faster re-eval rate
                        this.target_eval_rate = random.uniform(0.8, 1);
                        max_search_distance = py_add(vehicle_role.turret.ai.primary_weapon.ai.range, 500);
                    } else if (py_bool(vehicle_role.is_passenger)) {
                        // passengers need some search for knowing when to bail out, etc
                        max_search_distance = 1500;
                    } else if (py_bool(vehicle_role.is_driver)) {
                        // needs some search to make decisions
                        max_search_distance = 1500;
                    }
                } else if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.antitank))(this.primary_weapon)))) {
                    max_search_distance = 3000;
                }
                this.evaluate_targets(max_search_distance);
            }
            // building awareness stuff. ai and human need this
            if (py_bool(((this.owner.world.world_seconds - this.last_building_check_time) > this.building_check_rate))) {
                this.last_building_check_time = this.owner.world.world_seconds;
                this.building_check();
            }
            // terrain underfoot. first sample is delayed by a random gap so
            // humans spawned together do not all read the grid on one tick
            if (py_bool((this.last_terrain_check_time === null))) {
                this.last_terrain_check_time = this.owner.world.world_seconds;
                this.terrain_check_rate = random.uniform(0.3, 2.5);
            } else if (py_bool(((this.owner.world.world_seconds - this.last_terrain_check_time) > this.terrain_check_rate))) {
                this.last_terrain_check_time = this.owner.world.world_seconds;
                this.terrain_check();
            }
            if (py_bool(this.recent_noise_or_move)) {
                if (py_bool(((this.owner.world.world_seconds - this.last_noise_or_move_time) > this.recent_noise_or_move_reset_seconds))) {
                    this.recent_noise_or_move = false;
                }
                // reset large pickup positiion if we moved
                // this is a lazy way to check if we moved. could probably add a bool..
                if (py_bool((this.large_pickup !== null))) {
                    this.update_large_pickup_position();
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_equipment_slots() {
        // update any empty equipment slots
        let b: any;
        // primary weapon
        // could also take ammo into account here
        if (py_bool((this.primary_weapon === null))) {
            for (b of py_iter(this.inventory)) {
                if (py_bool(b.is_gun)) {
                    this.primary_weapon = b;
                    b.ai.equipper = this.owner;
                    break;
                }
            }
        }
        // secondary weapon
        // throwable
        if (py_bool((this.throwable === null))) {
            for (b of py_iter(this.inventory)) {
                if (py_bool(b.is_throwable)) {
                    this.throwable = b;
                    b.ai.equipper = this.owner;
                    break;
                }
            }
        }
        // anti-tank
        if (py_bool((this.antitank === null))) {
            for (b of py_iter(this.inventory)) {
                if (py_bool(b.is_handheld_antitank)) {
                    this.antitank = b;
                    b.ai.equipper = this.owner;
                    break;
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_health() {
        // update health and handle death
        let b: any, death_log: any, entry: any, member: any;
        if (py_bool((this.blood_pressure > 0))) {
            if (py_bool(this.bleeding)) {
                if (py_bool(((this.owner.world.world_seconds - this.last_bleed_time) > this.bleed_interval))) {
                    this.last_bleed_time = py_add(this.owner.world.world_seconds, random.uniform(0, 2));
                    world_builder.spawn_object(this.owner.world, this.owner.world_coords, "small_blood", true);
                    this.blood_pressure -= py_add(10, random.uniform(0, 3));
                    // only self heal if not passed out
                    if (py_bool((this.blood_pressure > this.blood_pressure_min))) {
                        if (py_bool(py_eq(random.randint(0, 3), 0))) {
                            for (b of py_iter(this.inventory)) {
                                if (py_bool(b.is_medical)) {
                                    this.use_medical_object(b);
                                    break;
                                }
                            }
                        }
                    }
                }
            } else {
                // possibly have a random stop bleed even if you don't have medical
                // regain morale if not bleeding. 0.1 per second, stop at this soldier's cap
                this.morale = Math.max(0, Math.min(this.max_morale, py_add(this.morale, py_mul(0.1, this.owner.world.time_passed_seconds))));
            }
            // -- body attribute stuff --
            if (py_bool((this.fatigue > 0))) {
                this.fatigue -= py_mul(this.fatigue_remove_rate, this.owner.world.time_passed_seconds);
            }
            this.hunger += py_mul(this.hunger_rate, this.owner.world.time_passed_seconds);
            this.thirst += py_mul(this.thirst_rate, this.owner.world.time_passed_seconds);
            // passed out
            if (py_bool((this.blood_pressure < this.blood_pressure_min))) {
                if (py_bool((this.prone === false))) {
                    this.prone_state_change();
                }
                if (py_bool(this.in_vehicle())) {
                    // re-use this function to exit the vehicle cleanly
                    this.switch_task_exit_vehicle();
                    this.update_task_exit_vehicle();
                } else if (py_bool(py_eq(py_get(this.memory, "current_task"), "task_exit_vehicle"))) {
                    this.update_task_exit_vehicle();
                }
            }
        } else {
            // -- handle death --
            // -- create death log --
            death_log = {"name": this.owner.name, "faction": this.squad.faction, "last collision": "none", "primary weapon": "none", "confirmed kills": py_str(this.confirmed_kills), "probably kills": py_str(this.probable_kills)};
            if (py_bool((this.primary_weapon !== null))) {
                py_set(death_log, "primary weapon", this.primary_weapon.name);
            }
            if (py_bool((py_len(this.collision_log) > 0))) {
                py_set(death_log, "last collision", py_get(this.collision_log, (-(1))));
            }
            log.human_death_log.push(death_log);
            py_print(`
=== DEATH: ${py_str(this.owner.name)} ===`);
            py_print(`Faction: ${py_str(this.squad.faction)}`);
            py_print(`Primary weapon: ${py_str(py_get(death_log, "primary weapon"))}`);
            if (py_bool((this.primary_weapon !== null))) {
                py_print(`Rounds fired: ${py_str(this.primary_weapon.ai.rounds_fired)}`);
                py_print(`Rounds hit: ${py_str(this.primary_weapon.ai.rounds_hit)}`);
            }
            py_print(`Confirmed kills: ${py_str(this.confirmed_kills)}`);
            py_print(`Probable kills: ${py_str(this.probable_kills)}`);
            py_print(`Last collision: ${py_str(py_get(death_log, "last collision"))}`);
            if (py_bool(this.journal)) {
                py_print("Journal:");
                for (entry of py_iter(this.journal)) {
                    py_print(`  ${py_str(entry)}`);
                }
            } else {
                py_print("Journal: (empty)");
            }
            py_print(py_add(py_mul("=", 40), "\n"));
            // --
            // drop primary weapon
            if (py_bool((this.primary_weapon !== null))) {
                this.drop_object(this.primary_weapon);
            }
            // drop large pickup
            if (py_bool((this.large_pickup !== null))) {
                this.drop_object(this.large_pickup);
            }
            if (py_bool(this.in_vehicle())) {
                // re-use this function to exit the vehicle cleanly
                this.switch_task_exit_vehicle();
                this.update_task_exit_vehicle();
            } else if (py_bool(py_eq(py_get(this.memory, "current_task"), "task_exit_vehicle"))) {
                this.update_task_exit_vehicle();
            }
            // remove from squad
            if (py_bool((this.squad !== null))) {
                if (py_bool(py_in(this.squad.members, this.owner))) {
                    // one death. the rest of the squad loses morale
                    for (member of py_iter(this.squad.members)) {
                        if (py_bool((member === this.owner))) {
                            continue;
                        }
                        member.ai.morale = Math.max(0, (member.ai.morale - 10));
                    }
                    py_list_remove(this.squad.members, this.owner);
                    if (py_bool(py_eq(this.owner, this.squad.squad_leader))) {
                        this.squad.squad_leader = null;
                    }
                } else {
                    // note this just in case but the bug causing this was fixed.
                    py_print(py_add(py_add("!! Error : ", this.owner.name), " not in squad somehow"));
                }
            }
            // spawn body
            world_builder.spawn_container_body(py_add("body: ", this.owner.name), this.owner, 2);
            this.owner.world.remove_queue.push(this.owner);
            if (py_bool(this.owner.is_player)) {
                // turn on the player death menu
                this.owner.world.world_menu.active_menu = "death";
                this.owner.world.world_menu.menu_state = "none";
                // fake input to get the text added
                this.owner.world.world_menu.handle_input("none");
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_large_pickup_position() {
        // update large pickup position
        // eventually will support custom angles and offsets
        this.large_pickup.rotation_angle = math_2d.get_normalized_angle(py_add(this.owner.rotation_angle, 0));
        this.large_pickup.world_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, this.large_pickup.large_pickup_offset);
        this.large_pickup.reset_image = true;
    }
    // ---------------------------------------------------------------------------
    update_task_engage_enemy() {
        // Engage enemy targets with weapons or tactics
        let enemy: any, can_vehicle: any, last_think_time: any, think_interval: any;
        enemy = py_get(py_get(this.memory, "task_engage_enemy"), "enemy");
        if (py_bool(enemy.is_human)) {
            if (py_bool((enemy.ai.blood_pressure < 1))) {
                py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                this.switch_task_think();
                return;
            }
        } else if (py_bool(enemy.is_vehicle)) {
            if (py_bool(enemy.ai.vehicle_disabled)) {
                py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                this.switch_task_think();
                return;
            }
        }
        // primary can be None (unarmed medics, empty gun dropped, etc.).
        // human engage needs a gun; vehicle engage can still use AT/grenades.
        if (py_bool((this.primary_weapon === null))) {
            can_vehicle = (((_t: any) => py_bool(_t) ? ((((_t: any) => py_bool(_t) ? _t : ((this.throwable !== null)))((this.antitank !== null)))) : _t)(enemy.is_vehicle));
            if (py_bool((!(py_bool(can_vehicle))))) {
                py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                this.switch_task_think();
                return;
            }
        }
        last_think_time = py_get(py_get(this.memory, "task_engage_enemy"), "last_think_time");
        think_interval = py_get(py_get(this.memory, "task_engage_enemy"), "think_interval");
        if (py_bool(((this.owner.world.world_seconds - last_think_time) > think_interval))) {
            // -- think --
            // reset time
            py_set(py_get(this.memory, "task_engage_enemy"), "last_think_time", this.owner.world.world_seconds);
            py_set(py_get(this.memory, "task_engage_enemy"), "think_interval", random.uniform(0.1, 1.5));
            if (py_bool(enemy.is_human)) {
                this.update_task_engage_enemy_human();
            } else if (py_bool(enemy.is_vehicle)) {
                this.update_task_engage_enemy_vehicle();
            } else {
                log.add_data("error", `ai_human.update_task_engage_enemy unkown object ${py_str(enemy.name)}`, true);
            }
        // -- fire --
        // only fire with a primary; AT/grenade actions happen on think ticks
        } else if (py_bool((this.primary_weapon !== null))) {
            this.fire(this.primary_weapon, enemy);
            this.fatigue += py_mul(this.fatigue_add_rate, this.owner.world.time_passed_seconds);
        }
    }
    // ---------------------------------------------------------------------------
    update_task_engage_enemy_human() {
        // Engage human enemy targets with primary weapon or tactics
        let
            enemy: any,
            distance: any,
            ammo_gun: any,
            ammo_inventory: any,
            magazine_count: any,
            aim_coords: any,
            vehicle: any,
            speed: any,
            flight_time: any,
            max_flight: any,
            destination: any,
            new_enemy: any;
        // note - this is a think method
        if (py_bool((this.primary_weapon === null))) {
            py_mapping_pop(this.memory, "task_engage_enemy", null, true);
            this.switch_task_think();
            return;
        }
        enemy = py_get(py_get(this.memory, "task_engage_enemy"), "enemy");
        distance = math_2d.get_distance(this.owner.world_coords, enemy.world_coords);
        if (py_bool((distance < this.primary_weapon.ai.range))) {
            // maybe only when not in buildings??
            if (py_bool((!(py_bool(this.prone))))) {
                this.prone_state_change();
            }
            // out of ammo ?
            [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.primary_weapon, this.owner);
            if (py_bool(py_eq(ammo_gun, 0))) {
                if (py_bool((ammo_inventory > 0))) {
                    this.switch_task_reload(this.primary_weapon);
                    return;
                } else {
                    // need ammo or new gun. hand it over to think to deal with this
                    py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                    this.switch_task_think();
                    return;
                }
            }
            // also check if we should chuck a grenade at it
            if (py_bool((this.throwable !== null))) {
                if (py_bool((((_t: any) => py_bool(_t) ? ((distance > this.throwable.ai.min_range)) : _t)((distance < this.throwable.ai.range))))) {
                    if (py_bool(enemy.is_human)) {
                        aim_coords = enemy.world_coords;
                        if (py_bool(enemy.ai.in_vehicle())) {
                            vehicle = py_get(py_get(enemy.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
                            if (py_bool((vehicle.ai.current_speed > 0))) {
                                speed = Math.max((((_t: any) => py_bool(_t) ? _t : (150))(py_getattr(this.throwable.ai, "max_speed", 150, true))), 1);
                                if (py_bool(py_getattr(this.throwable.ai, "explode_on_contact", false, true))) {
                                    flight_time = (distance / speed);
                                } else {
                                    max_flight = (((_t: any) => py_bool(_t) ? _t : (2.0))(py_getattr(this.throwable.ai, "max_flight_time", 2.0, true)));
                                    flight_time = Math.min((distance / speed), max_flight);
                                }
                                aim_coords = math_2d.moveAlongVector(vehicle.ai.current_speed, vehicle.world_coords, vehicle.heading, flight_time);
                            }
                        } else if (py_bool(py_eq(py_mapping_get(enemy.ai.memory, "current_task"), "task_move_to_location"))) {
                            destination = py_get(py_get(enemy.ai.memory, "task_move_to_location"), "destination");
                            speed = Math.max((((_t: any) => py_bool(_t) ? _t : (150))(py_getattr(this.throwable.ai, "max_speed", 150, true))), 1);
                            if (py_bool(py_getattr(this.throwable.ai, "explode_on_contact", false, true))) {
                                flight_time = (distance / speed);
                            } else {
                                max_flight = (((_t: any) => py_bool(_t) ? _t : (2.0))(py_getattr(this.throwable.ai, "max_flight_time", 2.0, true)));
                                flight_time = Math.min((distance / speed), max_flight);
                            }
                            aim_coords = math_2d.moveTowardsTarget(enemy.ai.get_calculated_speed(), aim_coords, destination, flight_time);
                        }
                        this["throw"](aim_coords);
                        this.speak("Throwing Grenade !!!!");
                    }
                }
            }
        } else {
            new_enemy = this.get_target(true, false);
            if (py_bool((new_enemy === null))) {
                // no closer targets. is the target really far out of range?
                if (py_bool((distance > py_add(this.primary_weapon.ai.range, py_mul(this.primary_weapon.ai.range, 0.5))))) {
                    py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                    this.switch_task_think();
                } else {
                    // move about 150 units closer to the enemy and re-engage
                    this.switch_task_move_to_location(math_2d.moveTowardsTarget(150, this.owner.world_coords, enemy.world_coords, 1), null);
                }
            } else {
                this.switch_task_engage_enemy(new_enemy);
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_engage_enemy_vehicle() {
        // Engage vehicle targets with anti-tank or grenades
        let
            enemy: any,
            distance: any,
            speed_ok: any,
            armor_ok: any,
            aim_coords: any,
            speed: any,
            flight_time: any,
            max_flight: any,
            ammo_gun: any,
            ammo_inventory: any,
            magazine_count: any,
            engage: any,
            engage_reason: any;
        // note this is a think method
        enemy = py_get(py_get(this.memory, "task_engage_enemy"), "enemy");
        distance = math_2d.get_distance(this.owner.world_coords, enemy.world_coords);
        // note this means that pazerfaust + shrek units will not engage vehicles with their guns
        // panzershrek should probably be dropped when empty
        if (py_bool((this.antitank !== null))) {
            if (py_bool((distance < this.antitank.ai.range))) {
                this.launch_antitank(enemy.world_coords);
            }
        } else {
            if (py_bool((this.throwable !== null))) {
                if (py_bool((((_t: any) => py_bool(_t) ? ((distance > 60)) : _t)((distance < this.throwable.ai.range))))) {
                    speed_ok = (enemy.ai.current_speed < 160);
                    armor_ok = (((_t: any) => py_bool(_t) ? _t : (this.throwable.ai.use_antitank))((py_get(py_get(enemy.ai.passenger_compartment_armor, "top"), 0) < 6)));
                    if (py_bool((((_t: any) => py_bool(_t) ? _t : ((random.random() < 0.5)))((((_t: any) => py_bool(_t) ? (armor_ok) : _t)(speed_ok)))))) {
                        aim_coords = enemy.world_coords;
                        if (py_bool((enemy.ai.current_speed > 0))) {
                            speed = Math.max((((_t: any) => py_bool(_t) ? _t : (150))(py_getattr(this.throwable.ai, "max_speed", 150, true))), 1);
                            if (py_bool(py_getattr(this.throwable.ai, "explode_on_contact", false, true))) {
                                flight_time = (distance / speed);
                            } else {
                                max_flight = (((_t: any) => py_bool(_t) ? _t : (2.0))(py_getattr(this.throwable.ai, "max_flight_time", 2.0, true)));
                                flight_time = Math.min((distance / speed), max_flight);
                            }
                            aim_coords = math_2d.moveAlongVector(enemy.ai.current_speed, enemy.world_coords, enemy.heading, flight_time);
                        }
                        this.speak(`Throwing ${py_str(this.throwable.name)} !!!!`);
                        this["throw"](aim_coords);
                    }
                }
            }
            if (py_bool((this.primary_weapon === null))) {
                // grenade-only unit: stay on task for more throws, or bail if no throwable
                if (py_bool((this.throwable === null))) {
                    py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                    this.switch_task_think();
                }
                return;
            }
            // out of ammo ?
            [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.primary_weapon, this.owner);
            if (py_bool(py_eq(ammo_gun, 0))) {
                if (py_bool((ammo_inventory > 0))) {
                    this.switch_task_reload(this.primary_weapon);
                    return;
                } else {
                    // need ammo or new gun. hand it over to think to deal with this
                    py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                    this.switch_task_think();
                    return;
                }
            }
            [engage, engage_reason] = this.calculate_engagement(this.primary_weapon, enemy);
            if (py_bool((engage === false))) {
                // could speak the reason possibly
                py_mapping_pop(this.memory, "task_engage_enemy", null, true);
                this.switch_task_think();
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_enter_vehicle() {
        // update task_enter_vehicle
        let vehicle: any, distance: any, precheck: any, role: any, vehicle_order: any;
        // Note - this task can also handle the player trying to enter a vehicle
        vehicle = py_get(py_get(this.memory, "task_enter_vehicle"), "vehicle");
        if (py_bool((this.owner.world.check_object_exists(vehicle) === false))) {
            this.speak(py_add(py_add("Where did that ", vehicle.name), " go?"));
            py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
            this.switch_task_think();
            return;
        }
        if (py_bool(vehicle.ai.vehicle_disabled)) {
            this.speak(`This ${py_str(vehicle.name)} is destroyed!`);
            py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
            this.switch_task_think();
            return;
        }
        distance = math_2d.get_distance(this.owner.world_coords, vehicle.world_coords);
        // check if the vehicle is getting further away
        if (py_bool((distance > py_add(py_get(py_get(this.memory, "task_enter_vehicle"), "original_distance_to_vehicle"), 100)))) {
            this.speak("My ride is driving away!");
            py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
            this.switch_task_think();
        }
        // check if we are close enough to enter
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.owner.is_player))((distance < this.max_distance_to_interact_with_object))))) {
            precheck = true;
            if (py_bool((vehicle.ai.check_if_vehicle_is_full() === true))) {
                precheck = false;
                this.speak("No more room in this vehicle!");
            }
            if (py_bool(precheck)) {
                // check that everyone is the same faction
                for (role of py_iter(vehicle.ai.vehicle_crew)) {
                    if (py_bool(role.role_occupied)) {
                        if (py_bool((!py_eq(role.human.ai.squad.faction, this.squad.faction)))) {
                            precheck = false;
                            this.speak("This vehicle is crewed by the enemy!");
                            break;
                        }
                    }
                }
            }
            if (py_bool(precheck)) {
                // put your large items in the trunk
                if (py_bool(this.large_pickup)) {
                    vehicle.add_inventory(this.large_pickup);
                    this.owner.world.remove_queue.push(this.large_pickup);
                    this.large_pickup = null;
                }
                // this will decide crew position as well
                vehicle_order = py_get(py_get(this.memory, "task_enter_vehicle"), "vehicle_order");
                py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
                // make sure we aren't prone
                if (py_bool(this.prone)) {
                    this.prone_state_change();
                }
                this.add_journal_entry(`Entered vehicle: ${py_str(vehicle.name)}`);
                this.switch_task_vehicle_crew(vehicle, vehicle_order);
            } else {
                // something went wrong, cancel the task
                py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
                this.switch_task_think();
            }
        // -- too far away to enter, what do we do --
        } else if (py_bool((distance < this.max_walk_distance))) {
            this.switch_task_move_to_location(vehicle.world_coords, vehicle);
        } else {
            // vehicle is way too far away, just cancel task
            this.speak(`The ${py_str(vehicle.name)} is too far away. Let's rethink this.`);
            py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
            this.switch_task_think();
        }
    }
    // ---------------------------------------------------------------------------
    update_task_exit_vehicle() {
        // Exit current vehicle and return to regular AI behavior
        let
            vehicle_role: any,
            spawn_coords: any,
            distance_to_spawn: any,
            retreat_distance: any,
            vec_to_spawn: any,
            vec_normalized: any,
            target_coords: any,
            coords: any;
        vehicle_role = py_get(py_get(this.memory, "task_vehicle_crew"), "vehicle_role");
        if (py_bool(py_eq(vehicle_role.human, this.owner))) {
            vehicle_role.human = null;
            vehicle_role.role_occupied = false;
        } else {
            // before this was put in we might have been wiping the wrong role
            // this should never trip, if it does we have a bug
            log.add_data("error", `update_task_exit_vehicle vehicle_role.human does not match`, true);
        }
        if (py_bool(py_eq(vehicle_role.role_name, "driver"))) {
            // turn on the brakes to prevent roll away
            vehicle_role.vehicle.ai.brake_power = 1;
        }
        // make sure we are visible again
        this.owner.render = true;
        this.owner.reset_image = true;
        // needed for dead guys i think because they don't move
        // delete vehicle role memory
        py_mapping_pop(this.memory, "task_vehicle_crew", null, true);
        // delete this task as it is now complete
        py_mapping_pop(this.memory, "task_exit_vehicle", null, true);
        py_set(this.memory, "current_task", "");
        this.add_journal_entry(`Exited vehicle: ${py_str(vehicle_role.vehicle.name)}`);
        // maybe grab your large pick up if you put it in the trunk
        if (py_bool((this.blood_pressure > 0))) {
            this.speak("Jumping out");
            if (py_bool((this.owner.is_player === false))) {
                // check if any enemies are in target lists (implies they are in range)
                // different reaction if the vehicle is disabled
                if (py_bool(vehicle_role.vehicle.ai.vehicle_disabled)) {
                    spawn_coords = this.squad.faction_tactical.spawn_location;
                    distance_to_spawn = math_2d.get_distance(this.owner.world_coords, spawn_coords);
                    // only want to move away slightly before re-engaging
                    if (py_bool((py_len(this.human_targets) > 0))) {
                        retreat_distance = random.randint(100, 200);
                    } else {
                        retreat_distance = random.randint(1400, 1500);
                        // calculate target point towards spawn
                        vec_to_spawn = [(py_get(spawn_coords, 0) - py_get(this.owner.world_coords, 0)), (py_get(spawn_coords, 1) - py_get(this.owner.world_coords, 1))];
                        vec_normalized = math_2d.get_normalized(vec_to_spawn);
                        target_coords = [py_add(py_get(this.owner.world_coords, 0), py_mul(py_get(vec_normalized, 0), retreat_distance)), py_add(py_get(this.owner.world_coords, 1), py_mul(py_get(vec_normalized, 1), retreat_distance))];
                        // randomize target coords by 100
                        target_coords = math_2d.randomize_coordinates(target_coords, 100);
                        this.switch_task_move_to_location(target_coords, null);
                        return;
                    }
                }
                // move slightly
                // this seems to be needed to prevent the ai from immediately jumping back in
                coords = [py_add(py_get(this.owner.world_coords, 0), random.randint((-(15)), 15)), py_add(py_get(this.owner.world_coords, 1), random.randint((-(15)), 15))];
                this.switch_task_move_to_location(coords, null);
            } else {
            }
        } else {
            // this is also needed to prevent dead passengers from being under a disabled vehicle
            this.owner.world_coords = [py_add(py_get(this.owner.world_coords, 0), random.randint(5, 15)), py_add(py_get(this.owner.world_coords, 1), random.randint(5, 15))];
        }
    }
    // ---------------------------------------------------------------------------
    next_loot_container(wait_when_done: any) {
        // finish the current container and open the next one in the queue.
        // 
        //         An ammo search (then_think) stops once the primary has rounds.
        //         An ordinary loot waits when it is done. A container that is too far
        //         away, or already gone, does not wait.
        //         
        let details: any, containers: any, current: any, remaining: any, container: any;
        details = py_mapping_get(this.memory, "task_loot_container");
        if (py_bool((details === null))) {
            this.switch_task_think();
            return;
        }
        containers = py_list(py_mapping_get(details, "containers", []));
        current = py_mapping_get(details, "container");
        if (py_bool(py_in(containers, current))) {
            py_list_remove(containers, current);
        }
        remaining = [];
        for (container of py_iter(containers)) {
            if (py_bool(this.owner.world.check_object_exists(container))) {
                remaining.push(container);
            }
        }
        if (py_bool(py_mapping_get(details, "then_think"))) {
            if (py_bool((((_t: any) => py_bool(_t) ? (this.check_ammo_bool(this.primary_weapon, this.owner)) : _t)((this.primary_weapon !== null))))) {
                remaining = [];
            }
            if (py_bool((py_len(remaining) > 0))) {
                py_set(details, "containers", remaining);
                py_set(details, "container", py_get(remaining, 0));
                return;
            }
        }
        py_mapping_pop(this.memory, "task_loot_container", null, true);
        if (py_bool((((_t: any) => py_bool(_t) ? ((py_mapping_get(details, "then_think") !== true)) : _t)(wait_when_done)))) {
            this.switch_task_wait(random.randint(14, 30));
        } else {
            this.switch_task_think();
        }
    }
    // ---------------------------------------------------------------------------
    update_task_loot_container() {
        // loot a container or object with ai.inventory
        let
            container: any,
            distance: any,
            then_think: any,
            need_medical: any,
            need_consumable: any,
            need_grenade: any,
            need_antitank: any,
            need_gun: any,
            b: any,
            take: any,
            gun_magazines: any,
            gun: any,
            grabbed: any,
            chance: any,
            c: any;
        container = py_get(py_get(this.memory, "task_loot_container"), "container");
        if (py_bool((this.owner.world.check_object_exists(container) === false))) {
            this.next_loot_container(false);
            return;
        }
        distance = math_2d.get_distance(this.owner.world_coords, container.world_coords);
        if (py_bool((distance < this.max_distance_to_interact_with_object))) {
            then_think = py_mapping_get(py_get(this.memory, "task_loot_container"), "then_think", false);
            // -- loot container --
            need_medical = true;
            need_consumable = true;
            need_grenade = true;
            need_antitank = false;
            need_gun = (this.primary_weapon === null);
            // check our inventory
            for (b of py_iter(this.inventory)) {
                if (py_bool(b.is_medical)) {
                    need_medical = false;
                } else if (py_bool(b.is_consumable)) {
                    need_consumable = false;
                } else if (py_bool(b.is_grenade)) {
                    need_grenade = false;
                } else if (py_bool(b.is_handheld_antitank)) {
                    need_antitank = false;
                }
            }
            // grab stuff based on what we want
            take = [];
            gun_magazines = [];
            for (b of py_iter(container.ai.inventory)) {
                if (py_bool((((_t: any) => py_bool(_t) ? (need_medical) : _t)(b.is_medical)))) {
                    take.push(b);
                    need_medical = false;
                } else if (py_bool((((_t: any) => py_bool(_t) ? (need_consumable) : _t)(b.is_consumable)))) {
                    take.push(b);
                    need_consumable = false;
                } else if (py_bool((((_t: any) => py_bool(_t) ? (need_grenade) : _t)(b.is_grenade)))) {
                    take.push(b);
                    need_grenade = false;
                } else if (py_bool((((_t: any) => py_bool(_t) ? (need_antitank) : _t)(b.is_handheld_antitank)))) {
                    take.push(b);
                    need_antitank = false;
                } else if (py_bool((((_t: any) => py_bool(_t) ? (need_gun) : _t)(b.is_gun)))) {
                    take.push(b);
                    need_gun = false;
                } else if (py_bool(b.is_gun_magazine)) {
                    gun_magazines.push(b);
                }
            }
            // handle gun magazine decisions
            if (py_bool((py_len(gun_magazines) > 0))) {
                gun = null;
                // check if we are grabbing a gun
                for (b of py_iter(take)) {
                    if (py_bool(b.is_gun)) {
                        gun = b;
                    }
                }
                // if not, set it to the gun we have, if we have one
                if (py_bool((gun === null))) {
                    if (py_bool((this.primary_weapon !== null))) {
                        gun = this.primary_weapon;
                    }
                }
                // if we have a gun now, grab compatible magazines
                // only grab 2 magazines though
                grabbed = 0;
                if (py_bool((gun !== null))) {
                    for (b of py_iter(gun_magazines)) {
                        if (py_bool(py_in(b.ai.compatible_guns, gun.world_builder_identity))) {
                            if (py_bool((grabbed < 2))) {
                                take.push(b);
                                grabbed += 1;
                            }
                        }
                    }
                }
            }
            // do this only after we've figured out what we want to grab
            // an ammo search does not take a random object
            if (py_bool((((_t: any) => py_bool(_t) ? ((then_think === false)) : _t)(py_eq(py_len(take), 0))))) {
                chance = random.randint(1, 5);
                if (py_bool((((_t: any) => py_bool(_t) ? ((py_len(container.ai.inventory) > 0)) : _t)(py_eq(chance, 1))))) {
                    take.push(py_get(container.ai.inventory, 0));
                }
            }
            // take items!
            for (c of py_iter(take)) {
                container.remove_inventory(c);
                this.event_add_inventory(c);
                this.speak(py_add("Grabbed a ", c.name));
                this.add_journal_entry(`Looted from ${py_str(container.name)}: ${py_str(c.name)}`);
            }
            this.next_loot_container(true);
            return;
        }
        if (py_bool((distance > this.max_walk_distance))) {
            // maybe should add a option to ignore this but for the most part you want to forget distant objects
            // an ammo queue skips this one and tries the next
            if (py_bool(py_mapping_get(py_get(this.memory, "task_loot_container"), "then_think"))) {
                this.next_loot_container(false);
            } else {
                py_mapping_pop(this.memory, "task_loot_container", null, true);
                this.switch_task_think();
            }
            return;
        }
        // the distance is intermediate. we still want to pick the item up
        this.switch_task_move_to_location(container.world_coords, null);
    }
    // ---------------------------------------------------------------------------
    update_task_mechanic() {
        // update task mechanic
        let current_vehicle: any, distance: any, b: any;
        // simple task. takes care of all the wounded and then pops itself.
        if (py_bool((py_get(py_get(this.memory, "task_mechanic"), "current_vehicle") === null))) {
            if (py_bool(py_eq(py_len(py_get(py_get(this.memory, "task_mechanic"), "damaged_vehicles")), 0))) {
                py_mapping_pop(this.memory, "task_mechanic", null, true);
                this.switch_task_wait(random.randint(15, 30));
                return;
            }
            py_set(py_get(this.memory, "task_mechanic"), "current_vehicle", py_list_pop(py_get(py_get(this.memory, "task_mechanic"), "damaged_vehicles")));
        }
        current_vehicle = py_get(py_get(this.memory, "task_mechanic"), "current_vehicle");
        distance = math_2d.get_distance(this.owner.world_coords, current_vehicle.world_coords);
        if (py_bool((distance > 1000))) {
            py_set(py_get(this.memory, "task_mechanic"), "current_vehicle", null);
            return;
        }
        if (py_bool((distance > this.max_distance_to_interact_with_object))) {
            this.switch_task_move_to_location(current_vehicle.world_coords, current_vehicle);
            return;
        }
        // engine
        for (b of py_iter(current_vehicle.ai.engines)) {
            if (py_bool(b.ai.damaged)) {
                b.ai.damaged = false;
            }
        }
        // turret
        for (b of py_iter(current_vehicle.ai.turrets)) {
            if (py_bool(b.ai.turret_jammed)) {
                b.ai.turret_jammed = false;
            }
        }
        current_vehicle.ai.vehicle_disabled = false;
        // clear out this vehicle so a new one is picked next cycle
        py_set(py_get(this.memory, "task_mechanic"), "current_vehicle", null);
        this.owner.world.mechanic_fixes += 1;
    }
    // ---------------------------------------------------------------------------
    update_task_medic() {
        // update task medic
        let patient: any, distance: any;
        // simple task. takes care of all the wounded and then pops itself.
        if (py_bool((py_get(py_get(this.memory, "task_medic"), "current_patient") === null))) {
            if (py_bool(py_eq(py_len(py_get(py_get(this.memory, "task_medic"), "wounded_humans")), 0))) {
                py_mapping_pop(this.memory, "task_medic", null, true);
                this.switch_task_wait(random.randint(10, 15));
                return;
            }
            py_set(py_get(this.memory, "task_medic"), "current_patient", py_list_pop(py_get(py_get(this.memory, "task_medic"), "wounded_humans")));
        }
        patient = py_get(py_get(this.memory, "task_medic"), "current_patient");
        // is the patient alive?
        if (py_bool((patient.ai.blood_pressure < 1))) {
            // dead patient
            this.speak("whoops, there goes another patient");
            py_set(py_get(this.memory, "task_medic"), "current_patient", null);
            return;
        }
        // patient distance checks
        distance = math_2d.get_distance(this.owner.world_coords, patient.world_coords);
        if (py_bool((distance > 1000))) {
            py_set(py_get(this.memory, "task_medic"), "current_patient", null);
            return;
        }
        if (py_bool((distance > this.max_distance_to_interact_with_object))) {
            this.switch_task_move_to_location(patient.world_coords, patient);
            return;
        }
        patient.ai.bleeding = false;
        patient.ai.blood_pressure += 15;
        py_set(py_get(this.memory, "task_medic"), "current_patient", null);
        this.speak("You will live soldier. All patched up.");
        this.owner.world.medic_heals += 1;
    }
    // ---------------------------------------------------------------------------
    update_task_move_to_location() {
        // update task
        let last_think_time: any, think_interval: any, distance: any, b: any, vehicle_order: any;
        // note - we should not make a prone state change decision here. leave that to update_task_think
        last_think_time = py_get(py_get(this.memory, "task_move_to_location"), "last_think_time");
        think_interval = py_get(py_get(this.memory, "task_move_to_location"), "think_interval");
        this.recent_noise_or_move = true;
        this.last_noise_or_move_time = this.owner.world.world_seconds;
        if (py_bool(((this.owner.world.world_seconds - last_think_time) > think_interval))) {
            // reset time
            py_set(py_get(this.memory, "task_move_to_location"), "last_think_time", this.owner.world.world_seconds);
            // if there is a moving object, reset the destination to match in case it moved
            if (py_bool((py_get(py_get(this.memory, "task_move_to_location"), "moving_object") !== null))) {
                // if its a vehicle check if its full
                if (py_bool(py_get(py_get(this.memory, "task_move_to_location"), "moving_object").is_vehicle)) {
                    if (py_bool((py_get(py_get(this.memory, "task_move_to_location"), "moving_object").ai.check_if_vehicle_is_full() === true))) {
                        this.speak("Vehicle looks full");
                        py_mapping_pop(this.memory, "task_move_to_location", null, true);
                        py_mapping_pop(this.memory, "task_enter_vehicle", null, true);
                        this.switch_task_think();
                        return;
                    }
                }
                py_set(py_get(this.memory, "task_move_to_location"), "destination", copy(py_get(py_get(this.memory, "task_move_to_location"), "moving_object").world_coords));
                // reset bot facing angle
                this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, py_get(py_get(this.memory, "task_move_to_location"), "destination"));
                this.owner.reset_image = true;
            }
            // the walk is the subtask of fetching a magazine. bail out of both
            // when the squadmate, the magazine, or the distance gives up.
            if (py_bool(this.get_object_from_human_failed())) {
                py_mapping_pop(this.memory, "task_move_to_location", null, true);
                py_mapping_pop(this.memory, "task_get_object_from_human", null, true);
                this.switch_task_think();
                return;
            }
            // -- think about walking --
            distance = math_2d.get_distance(this.owner.world_coords, py_get(py_get(this.memory, "task_move_to_location"), "destination"));
            // should we get a vehicle instead of hoofing it to wherever we are going?
            if (py_bool((distance > this.max_walk_distance))) {
                b = this.owner.world.get_closest_vehicle(this.owner, py_mul(this.max_walk_distance, 0.6));
                if (py_bool((b !== null))) {
                    // get_closest_vehicle only returns vehicles that aren't full
                    // won't return planes if not a pilot
                    // won't return AFVs if not AFV trained
                    vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = copy(py_get(py_get(this.memory, "task_move_to_location"), "destination"));
                    vehicle_order.exit_vehicle_when_finished = true;
                    vehicle_order.is_retreat = py_mapping_get(py_get(this.memory, "task_move_to_location"), "is_retreat", false);
                    this.switch_task_enter_vehicle(b, vehicle_order);
                } else {
                    // no vehicles ? guess we are walking
                }
            } else if (py_bool((distance < this.max_distance_to_interact_with_object))) {
                // we've arrived !
                py_mapping_pop(this.memory, "task_move_to_location", null, true);
                this.switch_task_think();
            }
        } else {
            // -- walk --
            // move
            this.owner.world_coords = math_2d.moveTowardsTarget(this.get_calculated_speed(), this.owner.world_coords, py_get(py_get(this.memory, "task_move_to_location"), "destination"), this.owner.world.time_passed_seconds);
            // add some fatigue
            this.fatigue += py_mul(this.fatigue_add_rate, this.owner.world.time_passed_seconds);
        }
    }
    // ---------------------------------------------------------------------------
    update_task_get_object_from_human() {
        // walk to a soldier and take a specific object from their inventory
        let human: any, obj: any, distance: any;
        if (py_bool(this.get_object_from_human_failed())) {
            py_mapping_pop(this.memory, "task_get_object_from_human", null, true);
            this.switch_task_think();
            return;
        }
        human = py_get(py_get(this.memory, "task_get_object_from_human"), "human");
        obj = py_get(py_get(this.memory, "task_get_object_from_human"), "object");
        distance = math_2d.get_distance(this.owner.world_coords, human.world_coords);
        if (py_bool((distance > this.max_distance_to_interact_with_object))) {
            this.speak("I need ammunition");
            this.add_journal_entry(`Getting ${py_str(obj.name)} from ${py_str(human.name)}`);
            this.switch_task_move_to_location(human.world_coords, human);
            return;
        }
        human.ai.event_remove_inventory(obj);
        this.event_add_inventory(obj);
        this.speak(py_add("Grabbed a ", obj.name));
        this.add_journal_entry(`Took ${py_str(obj.name)} from ${py_str(human.name)}`);
        py_mapping_pop(this.memory, "task_get_object_from_human", null, true);
        this.switch_task_think();
    }
    // ---------------------------------------------------------------------------
    update_task_out_of_ammo() {
        // resupply the primary gun from the squad, or replace the gun
        let human: any, magazine: any, containers: any, gun: any;
        // rounds in the gun or in inventory. engage/reload handles the rest.
        if (py_bool((this.primary_weapon !== null))) {
            if (py_bool(this.check_ammo_bool(this.primary_weapon, this.owner))) {
                py_mapping_pop(this.memory, "task_out_of_ammo", null, true);
                this.switch_task_think();
                return;
            }
            [human, magazine] = this.find_squad_magazine(this.primary_weapon);
            if (py_bool((magazine !== null))) {
                py_mapping_pop(this.memory, "task_out_of_ammo", null, true);
                this.switch_task_get_object_from_human(human, magazine);
                return;
            }
            // squad has no rounds. search crates and bodies before dropping the gun,
            // so a magazine in one of them can still be loaded into it.
            containers = this.containers_with_ammo(this.owner.world_coords, 500, this.primary_weapon);
            if (py_bool((py_len(containers) > 0))) {
                py_mapping_pop(this.memory, "task_out_of_ammo", null, true);
                this.switch_task_loot_container(py_get(containers, 0), containers, true);
                return;
            }
            // no squadmate and no nearby container can feed this gun
            this.drop_object(this.primary_weapon);
            // dropping clears the slot, then equips the next gun in inventory
            if (py_bool((this.primary_weapon !== null))) {
                py_mapping_pop(this.memory, "task_out_of_ammo", null, true);
                this.switch_task_think();
                return;
            }
        }
        gun = this.find_weapon_in_grid_square();
        py_mapping_pop(this.memory, "task_out_of_ammo", null, true);
        if (py_bool((gun !== null))) {
            this.switch_task_pickup_objects([gun]);
            return;
        }
        // still nothing. a container may hold a gun, or magazines for one.
        containers = this.containers_with_ammo(this.owner.world_coords, 500, null);
        if (py_bool((py_len(containers) > 0))) {
            this.switch_task_loot_container(py_get(containers, 0), containers, true);
            return;
        }
        this.switch_task_think();
    }
    // ---------------------------------------------------------------------------
    update_task_pickup_objects() {
        // Pick up and process nearby objects from task memory
        let
            objects: any,
            remove_queue: any,
            nearest_distance: any,
            nearest_object: any,
            b: any,
            distance: any,
            picked_gun: any,
            containers: any;
        objects = py_get(py_get(this.memory, "task_pickup_objects"), "objects");
        remove_queue = [];
        nearest_distance = 2000;
        nearest_object = null;
        for (b of py_iter(objects)) {
            if (py_bool((this.owner.world.check_object_exists(b) === false))) {
                remove_queue.push(b);
            } else {
                distance = math_2d.get_distance(this.owner.world_coords, b.world_coords);
                if (py_bool((distance < this.max_distance_to_interact_with_object))) {
                    // -- pickup object --
                    // remove as we will be picking it up
                    remove_queue.push(b);
                    if (py_bool(b.is_gun)) {
                        py_set(py_get(this.memory, "task_pickup_objects"), "picked_gun", true);
                    }
                    this.pickup_object(b);
                    // we want to break here because pickup_object can add more objects to our objects list
                    break;
                } else if (py_bool((distance > this.max_walk_distance))) {
                    // maybe should add a option to ignore this but for the most part you want to forget distant objects
                    remove_queue.push(b);
                // the distance is intermediate. we still want to pick the item up
                // track which object is closest
                } else if (py_bool((distance < nearest_distance))) {
                    nearest_object = b;
                    nearest_distance = distance;
                }
            }
        }
        // process remove queue
        for (b of py_iter(remove_queue)) {
            py_list_remove(objects, b);
        }
        // go towards the closest one
        if (py_bool((nearest_object !== null))) {
            this.switch_task_move_to_location(nearest_object.world_coords, null);
        } else if (py_bool(py_eq(py_len(objects), 0))) {
            picked_gun = py_mapping_get(py_get(this.memory, "task_pickup_objects"), "picked_gun", false);
            py_mapping_pop(this.memory, "task_pickup_objects", null, true);
            // a dropped gun lands within 15 of the body. the body is a
            // container and still has that gun's magazines.
            if (py_bool((((_t: any) => py_bool(_t) ? ((this.primary_weapon !== null)) : _t)((((_t: any) => py_bool(_t) ? ((this.owner.is_player === false)) : _t)(picked_gun)))))) {
                containers = this.containers_with_ammo(this.owner.world_coords, 60, this.primary_weapon);
                if (py_bool((py_len(containers) > 0))) {
                    this.switch_task_loot_container(py_get(containers, 0), containers, true);
                    return;
                }
            }
            this.switch_task_wait(random.randint(5, 15));
        }
    }
    // ---------------------------------------------------------------------------
    update_task_player_control() {
        // Handle player control for AI human
        // controls got moved to world. nothing left over here for now
    }
    // ---------------------------------------------------------------------------
    update_task_reload() {
        // Reload weapon from task memory
        // this is used to reload a hand held gun or at weapon
        if (py_bool(((this.owner.world.world_seconds - py_get(py_get(this.memory, "task_reload"), "reload_start_time")) > py_get(py_get(this.memory, "task_reload"), "weapon").ai.reload_speed))) {
            this.reload_weapon(py_get(py_get(this.memory, "task_reload"), "weapon"), this.owner, null);
            py_mapping_pop(this.memory, "task_reload", null, true);
            this.switch_task_think();
        }
    }
    // ---------------------------------------------------------------------------
    update_task_sit_down() {
        // update task_sit_down
        let recent_fire: any, distance: any, temp: any;
        // civilians bail out of sitting when they hear gunfire
        if (py_bool(this.is_civilian)) {
            recent_fire = (py_add(this.owner.grid_square.last_gun_fired, 30) > this.owner.world.world_seconds);
            if (py_bool(recent_fire)) {
                py_mapping_pop(this.memory, "task_sit_down", null, true);
                this.civilian_flee_gunfire();
                return;
            }
        }
        if (py_bool(py_eq(py_get(py_get(this.memory, "task_sit_down"), "status"), "searching"))) {
            distance = 1000;
            // don't want the soldiers wandering off too far
            if (py_bool(py_in(["german", "soviet", "american"], this.squad.faction))) {
                distance = 500;
            }
            temp = this.owner.world.get_closest_object(this.owner.world_coords, this.owner.grid_square.wo_objects_furniture, distance);
            if (py_bool((temp === null))) {
                // give up for now
                py_mapping_pop(this.memory, "task_sit_down", null, true);
                return;
            } else {
                py_set(py_get(this.memory, "task_sit_down"), "status", "moving_to_object");
                py_set(py_get(this.memory, "task_sit_down"), "furniture_object", temp);
            }
        }
        if (py_bool(py_eq(py_get(py_get(this.memory, "task_sit_down"), "status"), "moving_to_object"))) {
            distance = math_2d.get_distance(this.owner.world_coords, py_get(py_get(this.memory, "task_sit_down"), "furniture_object").world_coords);
            if (py_bool((distance < this.max_distance_to_interact_with_object))) {
                // sit down
                py_set(py_get(this.memory, "task_sit_down"), "status", "sitting");
                py_set(py_get(this.memory, "task_sit_down"), "sit_start_time", this.owner.world.world_seconds);
            } else {
                this.switch_task_move_to_location(py_get(py_get(this.memory, "task_sit_down"), "furniture_object").world_coords, null);
            }
        }
        if (py_bool(py_eq(py_get(py_get(this.memory, "task_sit_down"), "status"), "sitting"))) {
            // should get up after a time limit passes
            if (py_bool(((this.owner.world.world_seconds - py_get(py_get(this.memory, "task_sit_down"), "sit_start_time")) > py_get(py_get(this.memory, "task_sit_down"), "sit_duration")))) {
                py_mapping_pop(this.memory, "task_sit_down", null, true);
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_think() {
        // task think - thinking about what to do next
        let
            recent_danger: any,
            retreat_order: any,
            retreat_dist: any,
            has_target: any,
            in_range: any,
            closest: any,
            dist: any,
            desired_prone: any,
            spawn_coords: any,
            retreat_distance: any,
            vec_to_spawn: any,
            vec_normalized: any,
            destination: any,
            vehicle_target: any,
            distance: any,
            candidates: any,
            gun: any,
            human_target: any,
            wounded_humans: any,
            damaged_vehicles: any,
            squad_leader_vehicle: any;
        // the ugly function where we have to determine what we are doing
        // !! probably need to check the last time we were here so we aren't
        // hitting this too often as it is likely computationally intense
        // note - this function uses heavy use of 'return' to control flow
        // -- priorities --
        // player will switch_task for a couple things like reloading
        if (py_bool(this.owner.is_player)) {
            this.switch_task_player_control();
            return;
        }
        // -- check if we should prone / un-prone / flee --
        recent_danger = (py_add(this.owner.grid_square.last_gun_fired, 30) > this.owner.world.world_seconds);
        // civilians flee gunfire to a neighboring grid square (prefer buildings)
        if (py_bool((((_t: any) => py_bool(_t) ? (recent_danger) : _t)(this.is_civilian)))) {
            this.civilian_flee_gunfire();
            return;
        }
        // honor an active squad fallback order before stopping to fight or go prone
        if (py_bool((((_t: any) => py_bool(_t) ? ((!(py_bool(this.in_vehicle())))) : _t)((!(py_bool(this.is_civilian))))))) {
            retreat_order = this.squad_retreat_order();
            if (py_bool((((_t: any) => py_bool(_t) ? ((retreat_order.world_coords !== null)) : _t)((retreat_order !== null))))) {
                retreat_dist = math_2d.get_distance(this.owner.world_coords, retreat_order.world_coords);
                if (py_bool((retreat_dist > 300))) {
                    this.switch_task_move_to_location(retreat_order.world_coords, null, true);
                    return;
                }
            }
        }
        has_target = py_bool(this.human_targets);
        in_range = false;
        if (py_bool((((_t: any) => py_bool(_t) ? (has_target) : _t)(this.primary_weapon)))) {
            closest = py_get(this.human_targets, 0);
            if (py_bool(closest)) {
                dist = math_2d.get_distance(this.owner.world_coords, closest.world_coords);
                in_range = (dist < py_mul(this.primary_weapon.ai.range, 1.1));
            }
        }
        desired_prone = false;
        if (py_bool((((_t: any) => py_bool(_t) ? (in_range) : _t)(recent_danger)))) {
            desired_prone = true;
        } else if (py_bool((((_t: any) => py_bool(_t) ? (in_range) : _t)(has_target)))) {
            desired_prone = true;
        } else if (py_bool(recent_danger)) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((this.morale_check() === false)) : _t)((this.morale < 70))))) {
                if (py_bool((this.owner.is_player === false))) {
                    spawn_coords = this.squad.faction_tactical.spawn_location;
                    retreat_distance = random.randint(200, 400);
                    vec_to_spawn = [(py_get(spawn_coords, 0) - py_get(this.owner.world_coords, 0)), (py_get(spawn_coords, 1) - py_get(this.owner.world_coords, 1))];
                    vec_normalized = math_2d.get_normalized(vec_to_spawn);
                    destination = [py_add(py_get(this.owner.world_coords, 0), py_mul(py_get(vec_normalized, 0), retreat_distance)), py_add(py_get(this.owner.world_coords, 1), py_mul(py_get(vec_normalized, 1), retreat_distance))];
                    if (py_bool((this.prone === false))) {
                        this.prone_state_change();
                    }
                    this.switch_task_move_to_location(destination, null);
                    return;
                }
            } else {
                desired_prone = true;
            }
        }
        // still want to be low even if target out of range
        // else: stay standing during safe long walks
        if (py_bool((!py_eq(desired_prone, this.prone)))) {
            this.prone_state_change();
        }
        // -- check for AT targets as a high priority --
        // note - vehicle_targets only, and only inside launcher range.
        // get_target(False, True) falls through to infantry, and the old
        // journal claimed "AT weapon acquired" on every think even though
        // the launcher was already equipped.
        if (py_bool((((_t: any) => py_bool(_t) ? (this.vehicle_targets) : _t)((this.antitank !== null))))) {
            if (py_bool(this.check_ammo_bool(this.antitank, this.owner))) {
                vehicle_target = py_get(this.vehicle_targets, 0);
                distance = math_2d.get_distance(this.owner.world_coords, vehicle_target.world_coords);
                if (py_bool((distance < this.antitank.ai.range))) {
                    py_list_pop(this.vehicle_targets, 0);
                    this.switch_task_engage_enemy(vehicle_target);
                    return;
                }
            }
        }
        // -- primary weapon --
        // re-equip a gun from inventory if the slot is empty (e.g. after drop)
        if (py_bool((this.primary_weapon === null))) {
            this.update_equipment_slots();
        }
        if (py_bool((this.primary_weapon === null))) {
            // need to get a gun from the world
            distance = 4000;
            if (py_bool(this.human_targets)) {
                distance = 800;
            } else if (py_bool(this.vehicle_targets)) {
                distance = 2000;
            // no human targets
            // ai that is small arms trained will pick up weapons
            } else if (py_bool(this.is_small_arms_trained)) {
                distance = 1600;
            }
            // this also means that humans that are not small armed trained, and have no targets will not pickup guns
            if (py_bool((distance < 4000))) {
                candidates = [];
                for (gun of py_iter(this.owner.grid_square.wo_objects_gun)) {
                    if (py_bool(this.weapon_is_useful(gun))) {
                        candidates.push(gun);
                    }
                }
                gun = this.owner.world.get_closest_object(this.owner.world_coords, candidates, distance);
                if (py_bool((gun !== null))) {
                    this.switch_task_pickup_objects([gun]);
                    return;
                }
            }
        // -- we have a gun. is it usable? --
        } else if (py_bool(this.check_ammo_bool(this.primary_weapon, this.owner))) {
            // focus on soft targets, AT weapon specific check was done earlier (above)
            human_target = this.get_target(true, false);
            if (py_bool((human_target !== null))) {
                this.switch_task_engage_enemy(human_target);
                return;
            }
        } else {
            // a fetch already in progress resumes after the walk
            if (py_bool(py_in(this.memory, "task_get_object_from_human"))) {
                py_set(this.memory, "current_task", "task_get_object_from_human");
                return;
            }
            if (py_bool(py_in(this.memory, "task_loot_container"))) {
                py_set(this.memory, "current_task", "task_loot_container");
                return;
            }
            this.switch_task_out_of_ammo();
            return;
        }
        // -- check if we have older tasks to resume --
        // this is important for compound tasks
        if (py_bool(py_in(this.memory, "task_medic"))) {
            py_set(this.memory, "current_task", "task_medic");
            return;
        }
        if (py_bool(py_in(this.memory, "task_enter_vehicle"))) {
            py_set(this.memory, "current_task", "task_enter_vehicle");
            return;
        }
        if (py_bool(py_in(this.memory, "task_pickup_objects"))) {
            py_set(this.memory, "current_task", "task_pickup_objects");
            return;
        }
        if (py_bool(py_in(this.memory, "task_get_object_from_human"))) {
            py_set(this.memory, "current_task", "task_get_object_from_human");
            return;
        }
        if (py_bool(py_in(this.memory, "task_loot_container"))) {
            py_set(this.memory, "current_task", "task_loot_container");
            return;
        }
        if (py_bool(py_in(this.memory, "task_sit_down"))) {
            py_set(this.memory, "current_task", "task_sit_down");
            return;
        }
        if (py_bool(py_in(this.memory, "task_mechanic"))) {
            py_set(this.memory, "current_task", "task_mechanic");
            return;
        }
        if (py_bool(py_in(this.memory, "task_trader"))) {
            py_set(this.memory, "current_task", "task_trader");
            return;
        }
        // -- unique job role stuff --
        if (py_bool(this.is_medic)) {
            wounded_humans = this.get_nearby_wounded_humans(this.squad.faction_tactical.allied_humans, 1000);
            if (py_bool((py_len(wounded_humans) > 0))) {
                this.switch_task_medic(wounded_humans);
                return;
            }
        }
        if (py_bool(this.is_mechanic)) {
            damaged_vehicles = this.get_nearby_damaged_vehicles(1000);
            if (py_bool((py_len(damaged_vehicles) > 0))) {
                this.switch_task_mechanic(damaged_vehicles);
                return;
            }
        }
        // -- radio check --
        // this may eventually become a task. unsure
        if (py_bool(this.large_pickup)) {
            if (py_bool(this.large_pickup.is_radio)) {
                this.radio_operator_ai.update();
            }
        }
        // civilians do not squad-lead or stick to a leader. they idle locally
        // (sit, wander, trade) instead of marching as a military squad
        if (py_bool(this.is_civilian)) {
            this.switch_task_think_idle();
            return;
        }
        // -- squad stuff (lower importance)--
        if (py_bool((this.squad.squad_leader === null))) {
            this.squad.squad_leader = this.owner;
        }
        if (py_bool(py_eq(this.squad.squad_leader, this.owner))) {
            // only the field commander writes orders for other squads.
            // a replacement squad leader runs the normal squad-leader task.
            if (py_bool(this.is_field_commander)) {
                this.switch_task_command();
            } else {
                this.switch_task_squad_leader(null);
            }
            return;
        }
        // being in a squad wwhen we aren't lead basically just means staying close to the squad lead
        distance = math_2d.get_distance(this.owner.world_coords, this.squad.squad_leader.world_coords);
        // are we close enough to squad?
        if (py_bool((distance > this.squad.max_distance_human))) {
            this.switch_task_move_to_location(this.squad.squad_leader.world_coords, null);
            return;
        // we are close to the squad
        // enter squad lead vehicle if they are in one
        } else if (py_bool(this.squad.squad_leader.ai.in_vehicle())) {
            squad_leader_vehicle = py_get(py_get(this.squad.squad_leader.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((squad_leader_vehicle.ai.requires_afv_training === false)))((((_t: any) => py_bool(_t) ? (this.is_afv_trained) : _t)(squad_leader_vehicle.ai.requires_afv_training)))))) {
                if (py_bool((squad_leader_vehicle.ai.check_if_vehicle_is_full() === false))) {
                    this.switch_task_enter_vehicle(squad_leader_vehicle, null);
                }
            }
        }
        // -- ok now we've really run out of things to do. do things that don't matter
        // ! NOTE Squad Lead will never get this far
        this.switch_task_think_idle();
    }
    // ---------------------------------------------------------------------------
    update_task_think_idle() {
        // update task_think_idle
        let decision: any, coords: any, containers: any, b: any;
        // update task_think was getting too long
        // this task is used to figure out something to do when the bot is idle (has nothing urgent to do)
        decision = random.randint(0, 10);
        if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(decision, 6)) : _t)(this.is_civilian)))) {
            this.switch_task_trader();
            return;
        }
        if (py_bool(py_eq(decision, 1))) {
            // go for a walk
            coords = [py_add(py_get(this.owner.world_coords, 0), random.randint((-(45)), 45)), py_add(py_get(this.owner.world_coords, 1), random.randint((-(45)), 45))];
            this.switch_task_move_to_location(coords, null);
        } else if (py_bool(py_eq(decision, 2))) {
            // check containers
            containers = this.owner.world.get_objects_within_range(this.owner.world_coords, this.owner.grid_square.wo_objects_container, 1000);
            if (py_bool((py_len(containers) > 0))) {
                this.switch_task_loot_container(random.choice(containers));
            }
        } else if (py_bool(py_eq(decision, 3))) {
            // eat
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((this.thirst > 20)))((this.hunger > 20))))) {
                for (b of py_iter(this.inventory)) {
                    if (py_bool(b.is_consumable)) {
                        this.eat(b);
                        break;
                    }
                }
            }
        } else if (py_bool(py_eq(decision, 4))) {
            this.switch_task_sit_down();
        } else if (py_bool(py_eq(decision, 5))) {
            if (py_bool((this.closest_building !== null))) {
                this.switch_task_move_to_location(this.closest_building.world_coords, null);
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_wait() {
        // update task wait
        if (py_bool((this.owner.world.world_seconds > py_get(py_get(this.memory, "task_wait"), "end_time")))) {
            this.switch_task_think();
        }
    }
    // -----------------------------------------------------------------------
    use_medical_object(medical: any) {
        // Apply medical object effects to heal or treat damage
        // MEDICAL - a medical object
        // should eventually handle bandages, morphine, etc etc
        // probably need attributes similar to consumables
        // should select the correct medical item to fix whatever the issue is
        this.add_journal_entry(`Used medical: ${py_str(medical.name)}`);
        this.speak(py_add("Using medical ", medical.name));
        this.bleeding = false;
        this.blood_pressure += medical.ai.health_effect;
        this.hunger += medical.ai.hunger_effect;
        this.thirst += medical.ai.hunger_effect;
        this.fatigue += medical.ai.fatigue_effect;
        // calling this by itself should remove all references to the object
        this.event_remove_inventory(medical);
    }
}
