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

import { py_float_str, py_is_float_field, py_mark_float, py_round } from "../ts_compat/py_runtime.js";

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
        this.memory["current_task"] = "none";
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
        this.inventory_version = 0;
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
        this.indirect_human_targets = [];
        this.indirect_vehicle_targets = [];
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
        if ((message === this.last_journal_message)) {
            time_since_last = (this.owner.world.world_seconds - this.last_journal_time);
            if ((time_since_last < 60)) {
                return;
            }
        }
        this.last_journal_message = message;
        this.last_journal_time = this.owner.world.world_seconds;
        this.journal.push(`${this.last_journal_time.toFixed(2)}: ${message}`);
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
        if ((this.owner.grid_square === null)) {
            return;
        }
        // large buildings register in their center square, so a wing that
        // overhangs this square still has to count for in_building
        let nearby_buildings: any;
        if ((this.owner.world.grid_manager !== undefined) && (typeof this.owner.world.grid_manager.get_buildings_near_world_coords === "function")) {
            nearby_buildings = this.owner.world.grid_manager.get_buildings_near_world_coords(
                this.owner.world_coords, 1000
            );
        } else {
            nearby_buildings = this.owner.grid_square.wo_objects_building;
        }
        for (b of nearby_buildings) {
            distance = math_2d.get_distance(this.owner.world_coords, b.world_coords);
            if ((distance < closest_distance)) {
                closest_distance = distance;
                this.closest_building = b;
            }
            // check if we are in/overlapping any buildings
            if ((distance < (this.owner.collision_radius + b.collision_radius))) {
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
        if ((grid_square === null)) {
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
        if (weapon.ai.damaged || weapon.ai.action_jammed) {
            return [false, "weapon damaged"];
        }
        if ((weapon.ai.magazine === null)) {
            return [false, "no magazine"];
        }
        if ((weapon.ai.magazine.ai.projectiles.length === 0)) {
            return [false, "no ammo"];
        }
        distance = math_2d.get_distance(this.owner.world_coords, target.world_coords);
        if ((distance > weapon.ai.range)) {
            return [false, "out of range"];
        }
        if (target.is_vehicle) {
            projectile = weapon.ai.magazine.ai.projectiles[0];
            rotation_angle = math_2d.get_rotation(this.owner.world_coords, target.world_coords);
            [hit_side, relative_angle] = math_2d.calculate_hit_side(target.rotation_angle, rotation_angle);
            [penetration, pen_value, armor_value, _] = penetration_calculator.calculate_penetration(projectile, distance, "steel", target.ai.passenger_compartment_armor[hit_side], hit_side, relative_angle);
            if ((penetration === true)) {
                return [penetration, ""];
            }
            // - penetration false --
            // this basically simulates to what degree the ai would know the
            // exact answer that we get from penetration_calculator.
            if (((armor_value - pen_value) < (armor_value * this.armor_knowledge))) {
                return [true, ""];
            }
            // ideal relative angles for a flat hit on each face (see penetration_calculator)
            side_centers = {"rear": 0, "right": 90, "front": 180, "left": 270};
            const can_pen_face = (side: any, check_distance: any): any => {
                let armor_dict: any, p: any, _: any;
                // hits can land on passenger compartment or hull; either is a usable shot
                for (armor_dict of [target.ai.passenger_compartment_armor, target.ai.vehicle_armor]) {
                    [p, _, _, _] = penetration_calculator.calculate_penetration(projectile, check_distance, "steel", armor_dict[side], side, side_centers[side]);
                    if (p) {
                        return true;
                    }
                }
                return false;
            };
            // side/rear would pen at *current* range -> reposition for angle, not charge in
            for (side of ["left", "right", "rear"]) {
                if (can_pen_face(side, distance)) {
                    return [false, "need better angle"];
                }
            }
            // nothing weak enough now: would a shorter range unlock pen?
            // ~2000 GU maps to ~1000m in the pen tables (see misc_notes/game_unit_conversions.txt)
            close_distance = Math.min(2000, Math.max(800, (distance * 0.55)));
            if ((close_distance < (distance - 150))) {
                for (side of ["front", "left", "right", "rear"]) {
                    if (can_pen_face(side, close_distance)) {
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
        if ((this.blood_pressure < 100)) {
            adjust_max += 1;
        }
        if ((this.blood_pressure < 50)) {
            adjust_max += 10;
        }
        if ((this.is_small_arms_trained === false)) {
            adjust_max += 20;
        }
        // fatigue
        if ((this.fatigue > 3)) {
            adjust_max += 5;
        }
        if ((this.fatigue > 5)) {
            adjust_max += 6;
        }
        // morale based
        if ((this.morale < 30)) {
            adjust_max += 10;
        } else if ((this.morale < 60)) {
            adjust_max += 5;
        }
        // distance based
        if ((distance > 500)) {
            adjust_max += 5;
        }
        if ((distance > 1000)) {
            adjust_max += 7;
        }
        if ((distance > 1500)) {
            adjust_max += 12;
        }
        if ((distance > 2000)) {
            adjust_max += 29;
        }
        // prone bonus
        if (this.prone) {
            adjust_max -= 10;
            // extra bipod bonus
            if (weapon.ai.bipod) {
                adjust_max -= 5;
            }
        }
        // scope
        if (weapon.ai.scope) {
            adjust_max -= (5 * weapon.ai.scope_magnification);
        }
        // skills
        if (this.is_expert_marksman) {
            adjust_max -= 15;
        }
        // recent experience
        if ((this.confirmed_kills > 0)) {
            adjust_max -= 5;
        }
        // reset lower bounds
        if ((adjust_max < 0)) {
            adjust_max = 0;
        }
        adjust0 = random.uniform((-(adjust_max)), adjust_max);
        adjust1 = random.uniform((-(adjust_max)), adjust_max);
        // final results
        target_coords = [(target_coords[0] + adjust0), (target_coords[1] + adjust1)];
        // - compound effect for long range fire -
        if ((distance > 1000) && !(weapon.ai.bipod)) {
            target_coords = [(target_coords[0] + adjust0), (target_coords[1] + adjust1)];
        }
        if ((distance > 2000)) {
            target_coords = [(target_coords[0] + adjust0), (target_coords[1] + adjust1)];
        }
        calculated_range = (distance + random.uniform((-(adjust_max)), (adjust_max + 500)));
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
        if ((hit === 1)) {
            // head
            if ((this.wearable_head === null)) {
                this.blood_pressure -= random.randint(30, 100);
                bleeding_hit = true;
            } else {
                [hit_side, relative_angle] = math_2d.calculate_hit_side(this.owner.rotation_angle, projectile.rotation_angle);
                [penetration, pen_value, armor_value, _] = penetration_calculator.calculate_penetration(projectile, distance, "steel", this.wearable_head.ai.armor[hit_side], hit_side, relative_angle);
                if (penetration) {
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
        } else if ((hit === 2)) {
            // upper body
            if ((this.wearable_upper_body === null)) {
                this.blood_pressure -= random.randint(50, 80);
                bleeding_hit = true;
            } else {
                [hit_side, relative_angle] = math_2d.calculate_hit_side(this.owner.rotation_angle, projectile.rotation_angle);
                [penetration, pen_value, armor_value, _] = penetration_calculator.calculate_penetration(projectile, distance, "steel", this.wearable_upper_body.ai.armor[hit_side], hit_side, relative_angle);
                if (penetration) {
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
        } else if ((hit === 3)) {
            // lower body
            this.blood_pressure -= random.randint(30, 60);
            bleeding_hit = true;
        } else if ((hit === 4)) {
            // feet
            this.blood_pressure -= random.randint(30, 40);
            bleeding_hit = true;
        } else if ((hit === 5)) {
            // hands
            this.blood_pressure -= random.randint(30, 40);
            bleeding_hit = true;
        }
        // extra damage from large caliber projectiles
        if ((penetration_calculator.projectile_data[projectile.ai.projectile_type]["diameter"] > 12)) {
            this.blood_pressure -= 30;
            bleeding_hit = true;
        }
        if ((penetration_calculator.projectile_data[projectile.ai.projectile_type]["diameter"] > 20)) {
            // do additional damage for large projectiless
            this.blood_pressure -= 30;
            bleeding_hit = true;
        }
        if (bleeding_hit) {
            // morale damage
            this.morale = Math.max(0, (this.morale - random.randint(10, 20)));
            this.bleeding = true;
            world_builder.spawn_object(this.owner.world, this.owner.world_coords, "blood_splatter", true);
            if (this.owner.is_player) {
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
        if (((gun.ai != null && "multi_barrel" in gun.ai) ? gun.ai["multi_barrel"] : false)) {
            ammo_gun = gun.ai.rounds_loaded();
        } else if ((gun.ai.magazine !== null)) {
            ammo_gun = gun.ai.magazine.ai.projectiles.length;
        }
        const holder_ai = object_with_inventory.ai;
        const inventory = holder_ai.inventory;
        const ammo_rack = object_with_inventory.is_vehicle ? holder_ai.ammo_rack : null;
        const inventory_version = holder_ai.inventory_version ?? 0;
        const inventory_length = inventory.length;
        const rack_length = ammo_rack !== null ? ammo_rack.length : 0;
        const gun_id = gun.world_builder_identity;
        let cache = holder_ai._check_ammo_cache;
        if (cache === undefined || cache === null) {
            cache = new Map();
            holder_ai._check_ammo_cache = cache;
        }
        const cached = cache.get(gun_id);
        if (cached !== undefined &&
            cached.inventory_version === inventory_version &&
            cached.ammo_loaded === ammo_gun &&
            cached.inventory_length === inventory_length &&
            cached.rack_length === rack_length) {
            return [ammo_gun, cached.ammo_inventory, cached.magazine_count];
        }
        ammo_inventory = 0;
        magazine_count = 0;
        for (b of inventory) {
            if (b.is_gun_magazine) {
                if (b.ai.compatible_guns.includes(gun.world_builder_identity)) {
                    ammo_inventory += b.ai.projectiles.length;
                    magazine_count += 1;
                }
            }
        }
        if (ammo_rack !== null) {
            for (b of ammo_rack) {
                if (b.is_gun_magazine) {
                    if (b.ai.compatible_guns.includes(gun.world_builder_identity)) {
                        ammo_inventory += b.ai.projectiles.length;
                        magazine_count += 1;
                    }
                }
            }
        }
        cache.set(gun_id, {
            inventory_version: inventory_version,
            ammo_loaded: ammo_gun,
            inventory_length: inventory_length,
            rack_length: rack_length,
            ammo_inventory: ammo_inventory,
            magazine_count: magazine_count,
        });
        holder_ai._check_ammo_scan_count = (holder_ai._check_ammo_scan_count ?? 0) + 1;
        return [ammo_gun, ammo_inventory, magazine_count];
    }
    // ---------------------------------------------------------------------------
    check_ammo_bool(gun: any, object_with_inventory: any) {
        // returns True/False as to whether gun has ammo
        let ammo_gun: any, ammo_inventory: any, magazine_count: any;
        [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(gun, object_with_inventory);
        if ((ammo_gun > 0)) {
            return true;
        }
        if ((ammo_inventory > 0)) {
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
        if ((gun === null) || (this.squad === null)) {
            return [null, null];
        }
        gun_id = gun.world_builder_identity;
        best_human = null;
        best_magazine = null;
        best_distance = null;
        for (member of this.squad.members) {
            if ((member === this.owner) || (member.is_human === false)) {
                continue;
            }
            if ((member.ai.blood_pressure < 1)) {
                continue;
            }
            if ((this.owner.world.check_object_exists(member) === false)) {
                continue;
            }
            distance = math_2d.get_distance(this.owner.world_coords, member.world_coords);
            if ((distance > this.max_walk_distance)) {
                continue;
            }
            // a closer squadmate is already chosen
            if (((best_distance !== null) && (distance >= best_distance))) {
                continue;
            }
            loaded_magazine = null;
            if ((member.ai.primary_weapon !== null)) {
                loaded_magazine = member.ai.primary_weapon.ai.magazine;
            }
            fullest = null;
            fullest_count = 0;
            for (item of member.ai.inventory) {
                if ((item === loaded_magazine) || (item.is_gun_magazine === false)) {
                    continue;
                }
                if (!(item.ai.compatible_guns.includes(gun_id))) {
                    continue;
                }
                count = item.ai.projectiles.length;
                if ((count > fullest_count)) {
                    fullest = item;
                    fullest_count = count;
                }
            }
            if ((fullest === null)) {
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
        if ((gun === null)) {
            return false;
        }
        if (((gun.ai != null && "multi_barrel" in gun.ai) ? gun.ai["multi_barrel"] : false)) {
            if ((gun.ai.rounds_loaded() > 0)) {
                return true;
            }
        } else if ((gun.ai.magazine !== null) && (gun.ai.magazine.ai.projectiles.length > 0)) {
            return true;
        }
        [_human, magazine] = this.find_squad_magazine(gun);
        if ((magazine !== null)) {
            return true;
        }
        // the gun is on the ground next to the body that still has its magazines
        if ((this.containers_with_ammo(gun.world_coords, 60, gun).length > 0)) {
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
        for (square of squares) {
            for (container of square.wo_objects_container) {
                distance = math_2d.get_distance(world_coords, container.world_coords);
                if ((distance <= max_distance)) {
                    found.push([distance, container]);
                }
            }
        }
        found.sort((a, b) => a[0] - b[0]);
        return found.map(([_distance, container]) => (container));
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
        if ((gun !== null)) {
            gun_id = gun.world_builder_identity;
        }
        for (container of this.containers_within(world_coords, max_distance)) {
            inventory = ((container.ai != null && "inventory" in container.ai) ? container.ai["inventory"] : []);
            for (item of inventory) {
                if ((gun === null) && item.is_gun) {
                    matches.push(container);
                    break;
                }
                if ((item.is_gun_magazine === false)) {
                    continue;
                }
                if ((item.ai.projectiles.length === 0)) {
                    continue;
                }
                if ((gun_id === null) || item.ai.compatible_guns.includes(gun_id)) {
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
        if ((grid_square === null)) {
            return null;
        }
        best = null;
        best_distance = null;
        for (gun of grid_square.wo_objects_gun) {
            // an empty gun nobody can feed is dropped again on the next think
            if ((this.weapon_is_useful(gun) === false)) {
                continue;
            }
            distance = math_2d.get_distance(this.owner.world_coords, gun.world_coords);
            if (((best === null) || (distance < best_distance))) {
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
        if (!(Object.prototype.hasOwnProperty.call(this.memory, "task_get_object_from_human"))) {
            return false;
        }
        human = this.memory["task_get_object_from_human"]["human"];
        obj = this.memory["task_get_object_from_human"]["object"];
        if (((human === null) || (obj === null))) {
            return true;
        }
        if ((human.ai.blood_pressure < 1)) {
            return true;
        }
        if ((this.owner.world.check_object_exists(human) === false)) {
            return true;
        }
        if (!(human.ai.inventory.includes(obj)) || (obj.ai.projectiles.length === 0)) {
            return true;
        }
        distance = math_2d.get_distance(this.owner.world_coords, human.world_coords);
        if ((distance > this.max_walk_distance)) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    recently_fired() {
        // True if this human shot within the recent-noise window.
        if ((this.last_shot_time < 0)) {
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
        if ((this.is_wearing_camo === false)) {
            return false;
        }
        if (this.in_building) {
            return false;
        }
        if ((this.memory["current_task"] === "task_move_to_location")) {
            return false;
        }
        // half a second, not the 30s noise flag. a halt gets the smock back
        if (this.recent_noise_or_move) {
            if (((this.owner.world.world_seconds - this.last_noise_or_move_time) < 0.5)) {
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
        if ((target.is_human === false)) {
            return false;
        }
        if (target.ai.recently_fired()) {
            return false;
        }
        terrain = target.ai.terrain;
        if ((terrain === 2)) {
            return true;
        }
        if (((terrain === 1) && vegetation_hides)) {
            return true;
        }
        if (((terrain === 1) && allow_camo) && target.ai.wearing_camo_still()) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    check_visibility(target: any, distance: any) {
        // check whether we can see a target at a distance
        if ((distance < 400)) {
            // close enough that terrain does not matter
            return true;
        }
        if ((distance < 800)) {
            // trees hide a human who has not fired recently.
            // a still camo soldier is also hidden in vegetation
            if (this.terrain_hides_human(target, false)) {
                return false;
            }
            // humans see everything else at this range
            return true;
        }
        if ((distance < 1500)) {
            if (target.is_human) {
                // if in building, only seen if noise/move
                if (target.ai.in_building) {
                    if (target.ai.recent_noise_or_move) {
                        return true;
                    }
                    return false;
                }
                // vegetation and trees hide a human who has not fired recently
                if (this.terrain_hides_human(target, true)) {
                    return false;
                }
                return true;
            }
            // vehicles are ALWAYS seen by humans at this range
            return true;
        }
        if ((distance < 2500)) {
            if (target.is_human) {
                // buildings hide completely at this range
                if (target.ai.in_building) {
                    return false;
                }
                // a shot gives away a human in the trees. walking does not.
                // a still camo soldier in vegetation is hidden like the trees
                if (target.ai.recently_fired()) {
                    return true;
                }
                if (this.terrain_hides_human(target, false)) {
                    return false;
                }
                if (target.ai.recent_noise_or_move) {
                    return true;
                }
                return false;
            }
            // vehicle
            if (target.ai.recent_noise_or_move) {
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
        if ((distance < 200)) {
            return true;
        }
        if ((distance < 400)) {
            // trees hide a human who has not fired recently.
            // camo does not: a vehicle still resolves infantry inside 400
            if (this.terrain_hides_human(target, false, false)) {
                return false;
            }
            return true;
        }
        if ((distance < 800)) {
            if (target.is_human) {
                // if in building, only seen if noise/move
                if (target.ai.in_building) {
                    if (target.ai.recent_noise_or_move) {
                        return true;
                    }
                    return false;
                }
                // vegetation and trees hide a human who has not fired recently
                if (this.terrain_hides_human(target, true)) {
                    return false;
                }
                return true;
            }
            // vehicles are ALWAYS seen at this range
            return true;
        }
        if ((distance < 1500)) {
            if (target.is_human) {
                // if in building, only seen if noise/move
                if (target.ai.in_building) {
                    if (target.ai.recent_noise_or_move) {
                        return true;
                    }
                    return false;
                }
                if ((target.ai.prone === false)) {
                    if (this.terrain_hides_human(target, true)) {
                        return false;
                    }
                    return true;
                }
                return false;
            }
            // vehicles are seen at this range
            return true;
        }
        if ((distance < 2000)) {
            if (target.is_human) {
                if (target.ai.in_building || target.ai.prone) {
                    return false;
                }
                // a shot gives away a human in the trees. walking does not.
                // a still camo soldier in vegetation is hidden like the trees
                if (target.ai.recently_fired()) {
                    return true;
                }
                if (this.terrain_hides_human(target, false)) {
                    return false;
                }
                if (target.ai.recent_noise_or_move) {
                    return true;
                }
                return false;
            }
            // vehicles are visible at this range
            return true;
        }
        if ((distance < 3200)) {
            if (target.is_human) {
                return false;
            }
            // vehicles are visible at this range
            return true;
        }
        if ((distance < 4500)) {
            if (target.is_human) {
                return false;
            }
            if (target.ai.recent_noise_or_move) {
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
        if (OBJECT_TO_DROP.is_large_human_pickup) {
            this.large_pickup = null;
            this.add_journal_entry(`Dropped large item: ${OBJECT_TO_DROP.name}`);
        } else {
            this.add_journal_entry(`Dropped: ${OBJECT_TO_DROP.name}`);
            this.event_remove_inventory(OBJECT_TO_DROP);
            // make sure the obj world_coords reflect the obj that had it in inventory
            OBJECT_TO_DROP.world_coords = copy(this.owner.world_coords);
            // grenades get 'dropped' when they are thrown and are special
            if ((OBJECT_TO_DROP.is_grenade === false)) {
                math_2d.randomize_position_and_rotation(OBJECT_TO_DROP);
            }
            this.owner.world.add_queue.push(OBJECT_TO_DROP);
        }
    }
    // ---------------------------------------------------------------------------
    eat(CONSUMABLE: any) {
        // Consume consumable and apply effects to human stats
        // eat the consumable object. or part of it anyway
        this.add_journal_entry(`Ate: ${CONSUMABLE.name}`);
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
        //         Pads the grid query so large footprints whose centers sit
        //         outside the search radius still get considered. Callers that
        //         evaluate diagonal targets should pass the farthest candidate
        //         distance, not the axis-aligned search radius.
        //         Units in the same grid square share a cached scan from the
        //         square center until a building is added or removed. The
        //         cached list is a superset of buildings any unit in the
        //         square could need, so LOS cannot miss a blocker.
        const grid_manager = this.owner.world.grid_manager;
        if (typeof grid_manager.get_cached_nearby_buildings === "function") {
            return grid_manager.get_cached_nearby_buildings(
                this.owner.grid_square,
                this.owner.world_coords,
                max_search_distance,
            );
        }
        let pad: any, squares: any, origin: any, buildings: any, g: any, b: any, d: any, reach: any;
        pad = 600;
        squares = grid_manager.get_grid_squares_near_world_coords(this.owner.world_coords, (max_search_distance + pad));
        origin = this.owner.world_coords;
        buildings = [];
        for (g of squares) {
            for (b of g.wo_objects_building) {
                d = math_2d.get_distance(origin, b.world_coords);
                reach = math_2d.building_footprint_radius(b);
                if ((d <= (max_search_distance + reach))) {
                    buildings.push(b);
                }
            }
        }
        return buildings;
    }
    // ---------------------------------------------------------------------------
    _building_contains_endpoint(building: any, coords: any, unit: any) {
        // True only when this endpoint is inside the wall-enclosed interior.
        // building_list and collision_radius also cover ground just outside
        // the walls, which must not exempt the building from LOS.
        void unit;
        return math_2d.point_inside_building(coords, building);
    }
    // ---------------------------------------------------------------------------
    has_line_of_sight(target: any, buildings: any, origin_coords: any = null) {
        // True if no intervening building wall blocks the segment to target.
        //
        //         The observer's own building and the target's own building do
        //         not block: infantry can shoot out of windows, and a spotted
        //         occupant can be engaged from outside. Any other building
        //         still blocks when the segment hits a wall circle. Doorways,
        //         courtyards, and ruin gaps stay open.
        let origin: any, dest: any, building: any;
        origin = (origin_coords !== null) ? origin_coords : this.owner.world_coords;
        dest = target.world_coords;
        for (building of buildings) {
            if (this._building_contains_endpoint(building, origin, this.owner)) {
                continue;
            }
            if (this._building_contains_endpoint(building, dest, target)) {
                continue;
            }
            if (math_2d.segment_hits_building(origin, dest, building)) {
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
            spotted_indirect: any,
            seen_vehicles: any,
            closest_distance: any,
            closest_object: any,
            is_vehicle_crew: any,
            b: any,
            vehicle: any,
            target: any,
            d: any,
            spotted_flag: any,
            los_search_distance: any;
        // max_search_distance - determines how many grid squares out the search goes
        this.human_targets = [];
        this.vehicle_targets = [];
        this.indirect_human_targets = [];
        this.indirect_vehicle_targets = [];
        // this should be set dynamically by the AI based on what they want to know
        possible_humans = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.owner.world_coords, max_search_distance, true, false);
        // nearby-square query is axis-aligned, so a diagonal candidate can sit
        // up to sqrt(2) * max_search_distance away. buildings along that ray
        // have to be included or LOS skips a blocker.
        los_search_distance = (max_search_distance * Math.SQRT2);
        buildings = this._get_nearby_buildings(los_search_distance);
        spotted = [];
        spotted_indirect = [];
        // List of (distance, target) tuples
        seen_vehicles = new Set();
        // For unique vehicle tracking
        closest_distance = Infinity;
        // Better than arbitrary 1000
        closest_object = null;
        is_vehicle_crew = (this.memory["current_task"] === "task_vehicle_crew");
        for (b of possible_humans) {
            // Quick check if they are dead/dying
            if ((b.ai.blood_pressure < 1)) {
                continue;
            }
            const hostile = this.squad.faction_tactical.hostile_factions_set;
            if (hostile !== undefined) {
                if (!(hostile.has(b.ai.squad.faction))) {
                    continue;
                }
            } else if (!(this.squad.faction_tactical.hostile_factions.includes(b.ai.squad.faction))) {
                continue;
            }
            if ((b.ai.memory["current_task"] === "task_vehicle_crew")) {
                vehicle = b.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
                if (seen_vehicles.has(vehicle)) {
                    continue;
                }
                seen_vehicles.add(vehicle);
                target = vehicle;
            } else {
                target = b;
            }
            d = math_2d.get_distance(this.owner.world_coords, target.world_coords);
            if (is_vehicle_crew) {
                spotted_flag = this.check_visibility_from_vehicle(target, d);
            } else {
                spotted_flag = this.check_visibility(target, d);
            }
            if (!(spotted_flag)) {
                continue;
            }
            spotted_indirect.push([d, target]);
            // geometric LOS: drop targets behind buildings from direct-fire lists
            if (!(this.has_line_of_sight(target, buildings))) {
                continue;
            }
            spotted.push([d, target]);
            if ((d < closest_distance)) {
                closest_distance = d;
                closest_object = target;
            }
        }
        spotted_indirect.sort((a, b) => a[0] - b[0]);
        for ([d, target] of spotted_indirect) {
            if (target.is_human) {
                this.indirect_human_targets.push(target);
            } else {
                this.indirect_vehicle_targets.push(target);
            }
        }
        if (!(spotted.length > 0)) {
            return;
        }
        // Early exit if no targets
        // Sort by distance (ascending)
        spotted.sort((a, b) => a[0] - b[0]);
        // Split into human and vehicle targets (preserves sorted order)
        for ([d, target] of spotted) {
            if (target.is_human) {
                this.human_targets.push(target);
            } else {
                this.vehicle_targets.push(target);
            }
        }
        if ((closest_object !== null)) {
            if (is_vehicle_crew) {
                // i think its better to NOT do anything here.
                // vehicle gunners have a lot of logic to pick new targets now
            // don't override exiting a vehicle or an ordered foot retreat
            } else if (!((this.memory["current_task"] === "task_exit_vehicle")) && (this.is_retreating_on_foot() === false)) {
                if ((this.primary_weapon !== null)) {
                    if (this.check_ammo_bool(this.primary_weapon, this.owner)) {
                        this.switch_task_engage_enemy(closest_object);
                    }
                } else {
                    log.add_data("warn", ("close enemy and no primary weapon. not handled. faction:" + this.squad.faction), true);
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    event_collision(event_data: any) {
        // Handle collision event processing for projectiles
        let distance: any, collision_description: any, starting_health: any, run_distance: any, destination: any;
        if (event_data.is_projectile) {
            // a man on the ground is a poor target for grenade and shell splinters
            if (((event_data.ai.projectile_type === "shrapnel") && (this.prone)) && (random.randint(0, 1) === 0)) {
                this.collision_log.push("shrapnel passed over");
                return;
            }
            distance = math_2d.get_distance(this.owner.world_coords, event_data.ai.starting_coords);
            collision_description = ((("hit by " + event_data.ai.projectile_type) + " projectile at a distance of ") + py_float_str(py_round(distance, 1)));
            starting_health = this.blood_pressure;
            this.calculate_projectile_damage(event_data, distance);
            // data collection
            if ((event_data.ai.shooter !== null)) {
                collision_description += (" from " + event_data.ai.shooter.name);
                if ((event_data.ai.shooter.ai.primary_weapon !== null)) {
                    collision_description += ("'s " + event_data.ai.weapon.name);
                }
                this.collision_log.push(collision_description);
                // kill tracking
                if (event_data.ai.shooter.is_human) {
                    if ((this.blood_pressure < 30)) {
                        // protects from recording hits on something that was already dead
                        if ((starting_health > 0)) {
                            if ((this.blood_pressure < 1)) {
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
                log.add_data("error", (("projectile " + event_data.name) + " shooter is none"), true);
            }
            // react
            if (["task_vehicle_crew", "task_exit_vehicle"].includes(this.memory["current_task"])) {
                // - we are in a vehicle -
            // - we are on foot -
            } else if ((this.owner.is_player === false)) {
                if (this.is_civilian) {
                    this.civilian_flee_gunfire("Hit by gunfire, fleeing");
                } else {
                    // soldier repositions to get away from the fire
                    // low morale soldiers run further
                    run_distance = 30;
                    if ((this.morale < 30)) {
                        run_distance = 120;
                    } else if ((this.morale < 60)) {
                        run_distance = 70;
                    }
                    destination = [(this.owner.world_coords[0] + random.randint((-(run_distance)), run_distance)), (this.owner.world_coords[1] + random.randint((-(run_distance)), run_distance))];
                    if ((this.prone === false)) {
                        this.prone_state_change();
                    }
                    this.switch_task_move_to_location(destination, null);
                }
            }
        } else if (event_data.is_grenade) {
            // not sure what to do here. the grenade explodes too fast to really do anything
            // attempt to throw the grenade back
            if ((random.randint(1, 5) === 1)) {
                event_data.ai.redirect(event_data.ai.equipper.world_coords);
            } else if (this.in_vehicle()) {
                log.add_data("warn", "hit by a grenade while in a vehicle", true);
            } else {
                // - we are on foot -
                if ((this.prone === true)) {
                    this.prone_state_change();
                }
                destination = [(this.owner.world_coords[0] + random.randint((-(60)), 60)), (this.owner.world_coords[1] + random.randint((-(60)), 60))];
                this.switch_task_move_to_location(destination, null);
            }
        } else if (event_data.is_throwable) {
            // throwable but not a grenade
            this.speak("Oww!");
            this.add_journal_entry(`hit by a ${event_data.name}`);
        } else {
            log.add_data("debug", ("unidentified collision: " + event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_add_inventory(event_data: any) {
        // add object to inventory. does not remove obj from world
        this.recent_noise_or_move = true;
        this.last_noise_or_move_time = this.owner.world.world_seconds;
        if (!(this.inventory.includes(event_data))) {
            if (event_data.is_large_human_pickup) {
                // note - this will happen when a large_human_pickup is in another container
                // for example if a fuel can is in a kubelwagen
                // this does NOT happen when an object is picked up from the world as it is intercepted
                // before it gets this far
                // add to world.
                if ((event_data.in_world === false)) {
                    this.owner.world.add_queue.push(event_data);
                }
                this.large_pickup = event_data;
            } else {
                this.inventory.push(event_data);
                this.inventory_version += 1;
                if (event_data.is_gun) {
                    if ((this.primary_weapon !== null)) {
                        if ((this.primary_weapon === event_data)) {
                            log.add_data("error", `error in event_add_inventory ${event_data.name} is already primary_weapon`, true);
                        }
                        // drop the current obj and pick up the new one
                        this.drop_object(this.primary_weapon);
                    }
                    if (this.owner.is_player) {
                        this.owner.world.text_queue.splice(0, 0, (("[ " + event_data.name) + " equipped ]"));
                    }
                    this.primary_weapon = event_data;
                    event_data.ai.equipper = this.owner;
                } else if (event_data.is_throwable) {
                    if ((this.throwable === null)) {
                        if (this.owner.is_player) {
                            this.owner.world.text_queue.splice(0, 0, (("[ " + event_data.name) + " equipped ]"));
                        }
                        this.throwable = event_data;
                        event_data.ai.equipper = this.owner;
                    }
                } else if (event_data.is_handheld_antitank) {
                    if ((this.antitank !== null)) {
                        // drop the current obj and pick up the new one
                        this.drop_object(this.antitank);
                    }
                    if (this.owner.is_player) {
                        this.owner.world.text_queue.splice(0, 0, (("[ " + event_data.name) + " equipped ]"));
                    }
                    this.antitank = event_data;
                    event_data.ai.equipper = this.owner;
                } else if (event_data.is_wearable) {
                    if ((event_data.ai.wearable_region === "head")) {
                        if ((this.wearable_head === null)) {
                            this.wearable_head = event_data;
                        }
                    } else if ((event_data.ai.wearable_region === "upper_body")) {
                        if ((this.wearable_upper_body === null)) {
                            this.wearable_upper_body = event_data;
                        }
                    }
                }
            }
        } else {
            log.add_data("error", ("ai_human.event_add_inventory - obj already in inventory: " + event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_explosion(event_data: any) {
        // explosion event
        let power: any, coords: any;
        // event_data is the explosion power as a float.
        // a man already on the ground takes less of the blast.
        power = event_data;
        // _blast_float is set by create_explosion when the curve returns a
        // float, including a whole value such as 100.0. Prone halves that
        // with a float literal, which promotes an int power too.
        let power_float = this._blast_float === true || (typeof power === "number" && !Number.isInteger(power));
        if (this.prone) {
            power = (power * 0.5);
            power_float = true;
        }
        this.morale = Math.max(0, (this.morale - random.randint(20, 40)));
        this.blood_pressure -= power;
        if (power_float || py_is_float_field(this, "blood_pressure")) {
            py_mark_float(this, "blood_pressure");
        }
        world_builder.spawn_object(this.owner.world, this.owner.world_coords, "blood_splatter", true);
        this.collision_log.push("hurt by explosion");
        // a standing man close to the burst is knocked down
        if (((power >= 40) && ((this.prone === false))) && (this.in_vehicle() === false)) {
            this.prone_state_change();
        }
        // short move to simulate being stunned
        if ((this.owner.is_player === false)) {
            if (!((this.memory["current_task"] === "task_vehicle_crew"))) {
                // move slightly
                coords = [(this.owner.world_coords[0] + random.randint((-(15)), 15)), (this.owner.world_coords[1] + random.randint((-(15)), 15))];
                this.switch_task_move_to_location(coords, null);
            }
        }
    }
    // ---------------------------------------------------------------------------
    event_remove_inventory(event_data: any) {
        // remove object from inventory. does NOT add to world
        if (this.inventory.includes(event_data)) {
            { const _at = this.inventory.indexOf(event_data); if (_at !== -1) this.inventory.splice(_at, 1); }
            this.inventory_version += 1;
            // NOTE - if this object is meant to be added to the world it should be done by whatever calls this
            if ((this.primary_weapon === event_data)) {
                this.primary_weapon = null;
                event_data.ai.equipper = null;
                this.update_equipment_slots();
            } else if ((this.throwable === event_data)) {
                this.throwable = null;
                // equipper is used to figure out who threw the grenade
                // need a better way to handle this in the future
                this.update_equipment_slots();
            } else if ((this.antitank === event_data)) {
                this.antitank = null;
                event_data.ai.equipper = null;
                this.update_equipment_slots();
            } else if ((this.large_pickup === event_data)) {
                // large_pickup should not go through this method
            } else if ((this.wearable_head === event_data)) {
                this.wearable_head = null;
            }
        } else {
            // need to add a method call here that will search inventory and add new weapon/grendade/whatever if available
            log.add_data("error", ("ai_human.event_remove_inventory object is not in inventory: " + event_data.name), true);
        }
    }
    // ---------------------------------------------------------------------------
    event_speak(event_data: any) {
        // speak event
        // note - this replaces the 'react' system
        // event_data ['command',relevant_data]
        if ((event_data[0] === "task_enter_vehicle")) {
            // should probably sanity check this first
            this.switch_task_enter_vehicle(event_data[1], null);
        } else if ((event_data[0] === "ask to join squad")) {
            if ((event_data[1] === this.squad)) {
                this.speak("I'm already in that squad");
            } else if ((event_data[1].faction === this.squad.faction)) {
                // yes - lets join this squad
                event_data[1].add_to_squad(this.owner);
                this.speak("joined squad");
            } else {
                this.speak("no");
            }
        } else if ((event_data[0] === "ask to upgrade gear")) {
            this.speak("wut?");
            log.add_data("warn", "ask upgrade gear not implemented", true);
        } else {
            this.speak("I don't understand");
            log.add_data("error", (("speak inscruction: " + event_data[0]) + " not handled"), true);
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
        if (weapon.ai.check_if_can_fire()) {
            target_type = (target.is_human ? ("soldiers") : (target.name));
            this.add_journal_entry(`Engaging ${target_type}`);
            this.recent_noise_or_move = true;
            this.last_noise_or_move_time = this.owner.world.world_seconds;
            this.last_shot_time = this.owner.world.world_seconds;
            aim_coords = target.world_coords;
            // guess how long it will take for the bullet to arrive
            distance = math_2d.get_distance(this.owner.world_coords, target.world_coords);
            time_passed = (distance / weapon.ai.muzzle_velocity);
            if (target.is_vehicle) {
                if ((target.ai.current_speed > 0)) {
                    aim_coords = math_2d.moveAlongVector(target.ai.current_speed, target.world_coords, target.heading, time_passed);
                }
            }
            if (target.is_human) {
                if (target.ai.in_vehicle()) {
                    vehicle = target.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
                    if ((vehicle.ai.current_speed > 0)) {
                        aim_coords = math_2d.moveAlongVector(vehicle.ai.current_speed, vehicle.world_coords, vehicle.heading, time_passed);
                    }
                } else if ((target.ai.memory["current_task"] === "task_move_to_location")) {
                    destination = target.ai.memory["task_move_to_location"]["destination"];
                    aim_coords = math_2d.moveTowardsTarget(target.ai.get_calculated_speed(), aim_coords, destination, time_passed);
                }
            }
            // adjust for human accuracy factors
            [aim_coords, calculated_range] = this.calculate_human_accuracy(aim_coords, distance, weapon);
            weapon.rotation_angle = math_2d.get_rotation(this.owner.world_coords, aim_coords);
            weapon.ai.calculated_range = calculated_range;
            weapon.ai.fire();
            this.current_burst += 1;
            if ((this.current_burst > this.max_burst)) {
                // stop firing, give the ai a chance to rethink and re-engage
                this.current_burst = 0;
                // note - this may be detrimental. needs a rethink - 11/14/24
                this.memory["current_task"] = "None";
            }
        }
    }
    // ---------------------------------------------------------------------------
    fire_player(weapon: any, mouse_coords: any) {
        // Fire weapon at mouse coordinates
        let adjusted_coords: any, calculated_range: any, rotation_angle: any;
        // mouse_coords - mouse screen coords
        if (weapon.ai.check_if_can_fire()) {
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
        if ((this.fatigue < 3)) {
            calc_speed *= 1.5;
        }
        if ((this.fatigue > 5)) {
            calc_speed *= 0.95;
        }
        if ((this.fatigue > 10)) {
            calc_speed *= 0.9;
        }
        if ((this.fatigue > 20)) {
            calc_speed *= 0.9;
        }
        if ((this.fatigue > 30)) {
            calc_speed *= 0.9;
        }
        if (this.prone) {
            calc_speed *= 0.5;
        }
        if ((this.blood_pressure < 100)) {
            calc_speed *= 0.9;
        }
        if ((this.blood_pressure < 50)) {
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
        nearby = this.owner.world.grid_manager.get_grid_squares_near_world_coords(this.owner.world_coords, (grid_size * 1.5));
        other_squares = nearby.filter((s) => (s !== current)).map((s) => (s));
        buildings = [];
        for (s of other_squares) {
            for (const _ext of s.wo_objects_building) {
                buildings.push(_ext);
            }
        }
        if (buildings.length > 0) {
            return copy(random.choice(buildings).world_coords);
        }
        if (other_squares.length > 0) {
            square = random.choice(other_squares);
            return [(square.center[0] + random.randint((-(100)), 100)), (square.center[1] + random.randint((-(100)), 100))];
        }
        return [(this.owner.world_coords[0] + random.randint((-(grid_size)), grid_size)), (this.owner.world_coords[1] + random.randint((-(grid_size)), grid_size))];
    }
    // ---------------------------------------------------------------------------
    civilian_flee_gunfire(reason: any = "Heard gunfire, fleeing") {
        // Stand up and run to a neighboring grid square.
        if (this.prone) {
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
        for (vehicle of this.owner.grid_square.wo_objects_vehicle) {
            if (vehicle.ai.vehicle_disabled) {
                if ((math_2d.get_distance(this.owner.world_coords, vehicle.world_coords) < max_range)) {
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
        for (human of human_list) {
            if ((human.ai.blood_pressure < 80) && (human.ai.blood_pressure > 0)) {
                if ((math_2d.get_distance(this.owner.world_coords, human.world_coords) < max_range)) {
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
        if (prefer_soft_target) {
            if (this.human_targets.length > 0 && this.vehicle_targets.length > 0) {
                if ((this.vehicle_targets[0].ai.passenger_compartment_armor["right"][0] < 2)) {
                    return this.vehicle_targets.shift();
                }
            }
        }
        if (prefer_vehicle) {
            if (this.vehicle_targets.length > 0) {
                return this.vehicle_targets.shift();
            }
        }
        if (this.human_targets.length > 0) {
            return this.human_targets.shift();
        }
        if (this.vehicle_targets.length > 0) {
            return this.vehicle_targets.shift();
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
        for (b of near_squad) {
            if ((b.ai.is_afv_trained === false)) {
                squad_afv_training = false;
                break;
            }
        }
        // remove yourself to prevent recursion
        { const _at = near_squad.indexOf(this.owner); if (_at !== -1) near_squad.splice(_at, 1); }
        vehicle_distance = 600;
        possible_vehicles = this.owner.world.grid_manager.get_objects_from_grid_squares_near_world_coords(this.owner.world_coords, vehicle_distance, false, true);
        near_vehicle = this.owner.world.get_objects_within_range(this.owner.world_coords, possible_vehicles, vehicle_distance);
        for (b of near_vehicle) {
            // skip disabled vehicles
            if (b.ai.vehicle_disabled) {
                continue;
            }
            // skip AFVs if the whole squad isn't trained
            if ((b.ai.requires_afv_training && (squad_afv_training === false))) {
                continue;
            }
            // skip non-transport vehicles out of ammo
            if (b.ai.vehicle_out_of_ammo && (b.ai.is_transport === false)) {
                continue;
            }
            if ((near_squad.length === 0)) {
                break;
            }
            // calculate occupants
            occupants = 0;
            // count the occupants already in the vehicle
            for (c of b.ai.vehicle_crew) {
                if (c.role_occupied) {
                    occupants += 1;
                }
            }
            for (c of this.owner.world.grid_manager.get_objects_from_all_grid_squares(true, false)) {
                if (Object.prototype.hasOwnProperty.call(c.ai.memory, "task_enter_vehicle")) {
                    if ((c.ai.memory["task_enter_vehicle"]["vehicle"] === b)) {
                        occupants += 1;
                    }
                }
            }
            while ((occupants < b.ai.vehicle_crew.length)) {
                if ((near_squad.length > 0)) {
                    // want to exclude the player as otherwise the ai will take over, but want to also let the player know somehow
                    if (near_squad[0].is_player) {
                        this.speak("Get in the vehicle");
                        near_squad.shift();
                    } else if (near_squad[0].ai.in_vehicle()) {
                        // already in a vehicle, so no further action needed
                        near_squad.shift();
                    } else {
                        near_squad[0].ai.switch_task_enter_vehicle(b, vehicle_order);
                        occupants += 1;
                        near_squad.shift();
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
        if ((event_data === null)) {
            log.add_data("error", `ai_human.handle_event data for event ${event} is None`, true);
            return;
        }
        if ((event === "add_inventory")) {
            this.event_add_inventory(event_data);
        } else if ((event === "collision")) {
            this.event_collision(event_data);
        } else if ((event === "remove_inventory")) {
            this.event_remove_inventory(event_data);
        } else if ((event === "speak")) {
            this.event_speak(event_data);
        } else if ((event === "explosion")) {
            this.event_explosion(event_data);
        } else if ((event === "vehicle_hit")) {
            // this is called by ai_vehicle.add_hit_data
            if (this.in_vehicle()) {
                this.memory["task_vehicle_crew"]["vehicle_hits"].push(event_data);
            } else {
            }
        } else {
            // this actually happens pretty frequently
            log.add_data("error", ("ai_human.handle_event cannot handle event" + event), true);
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
        if (this.in_vehicle()) {
            turret = this.memory["task_vehicle_crew"]["vehicle_role"].turret;
            vehicle = this.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            // make sure the player is actually in a turret
            if (!((turret === null))) {
                // already reloading - ignore further R presses until done
                current_action = this.memory["task_vehicle_crew"]["current_action"];
                if ([VehicleCrewAction.RELOADING_PRIMARY, VehicleCrewAction.RELOADING_COAX].includes(current_action)) {
                    return;
                }
                // open unified menu if main gun and/or coax need reload with ammo available
                can_reload = false;
                if ((turret.ai.primary_weapon !== null)) {
                    [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(turret.ai.primary_weapon, vehicle);
                    if (((ammo_gun === 0) && (ammo_inventory > 0))) {
                        can_reload = true;
                    }
                }
                if ((turret.ai.coaxial_weapon !== null)) {
                    [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(turret.ai.coaxial_weapon, vehicle);
                    if (((ammo_gun === 0) && (ammo_inventory > 0))) {
                        can_reload = true;
                    }
                }
                if (can_reload) {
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
            if ((this.antitank !== null)) {
                [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.antitank, this.owner);
                if (((ammo_gun === 0) && (ammo_inventory > 0))) {
                    this.switch_task_reload(this.antitank);
                    this.speak(`reloading ${this.antitank.name}`);
                    return;
                }
            }
            // check primary weapon if we didn't reload the AT weapon
            // player gun reload is special - the player doesn't check ammo in gun so they can reload
            // partially full magazines
            if ((this.primary_weapon !== null)) {
                [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.primary_weapon, this.owner);
                if ((ammo_inventory > 0)) {
                    this.switch_task_reload(this.primary_weapon);
                    this.speak(`reloading ${this.primary_weapon.name}`);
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
        if (this.prone) {
            this.prone_state_change();
        }
        if ((this.antitank !== null)) {
            if (this.owner.is_player) {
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
            if (!((this.antitank.ai.last_fired_time === fired_at))) {
                this.last_shot_time = this.antitank.ai.last_fired_time;
            }
            this.add_journal_entry(`Fired ${this.antitank.name}`);
            // drop panzerfausts always
            if (this.antitank.name.includes("panzerfaust")) {
                this.drop_object(this.antitank);
                return;
            }
            // attempt reload. drop if fail
            if ((this.owner.is_player === false)) {
                [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.antitank, this.owner);
                if ((ammo_gun === 0) && (ammo_inventory === 0)) {
                    // drop the tube now that it is empty
                    this.drop_object(this.antitank);
                } else if (((ammo_gun === 0) && (ammo_inventory > 0))) {
                    this.switch_task_reload(this.antitank);
                }
            }
        }
    }
    // ---------------------------------------------------------------------------
    in_vehicle() {
        // simple check if the ai is currently in a vehicle
        // this was being checked a lot, so this reduces spelling mistakes
        if ((this.memory["current_task"] === "task_vehicle_crew")) {
            return true;
        }
        return false;
    }
    // ---------------------------------------------------------------------------
    morale_check() {
        // checks morale, returns results
        let check: any;
        check = random.randint(0, 100);
        if ((this.morale < check)) {
            return false;
        }
        return true;
    }
    // ---------------------------------------------------------------------------
    pickup_object(world_object: any) {
        // pick up a world object
        let in_use: any, b: any;
        // called by world_menu and task_pickup_objects
        if (world_object.is_large_human_pickup) {
            // need to make sure nobody else is already carrying it
            in_use = false;
            for (b of this.owner.world.grid_manager.get_objects_from_all_grid_squares(true, false)) {
                if ((b.ai.large_pickup === world_object)) {
                    in_use = true;
                }
            }
            if (in_use) {
                log.add_data("warn", "Error large pick up is already picked up", true);
            } else {
                this.large_pickup = world_object;
                this.add_journal_entry(`Picked up large item: ${world_object.name}`);
            }
        } else {
            this.speak(("Picking up a " + world_object.name));
            this.add_journal_entry(`Picked up: ${world_object.name}`);
            this.event_add_inventory(world_object);
            this.owner.world.remove_queue.push(world_object);
        }
    }
    // ---------------------------------------------------------------------------
    player_vehicle_role_change(requested_role: any) {
        // player changes vehicle roles
        let vehicle: any, role: any;
        // this is called by world_menu
        if (this.in_vehicle()) {
            vehicle = this.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            // remove yourself from any existing roles
            // first remove yourself from any existing crew spots
            for (role of vehicle.ai.vehicle_crew) {
                if (role.role_occupied) {
                    if ((role.human === this.owner)) {
                        role.human = null;
                        role.role_occupied = false;
                        if (role.is_driver) {
                            // turn on the brakes to prevent roll away
                            vehicle.ai.brake_power = 1;
                        }
                    }
                }
            }
            // --- add to the desired role --
            if (vehicle.ai.vehicle_crew.includes(requested_role)) {
                // set the role in memory
                this.memory["task_vehicle_crew"]["vehicle_role"] = requested_role;
                this.owner.render = requested_role.seat_visible;
                // occupied?
                if (requested_role.role_occupied) {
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
            log.add_data("warn", ("ai_human.player_vehicle_role - current task is not task_vehicle_crew," + String(this.memory["current_task"])), true);
        }
    }
    // ---------------------------------------------------------------------------
    prone_state_change() {
        // if prone, stand up. If standing, go prone
        // reverse state
        this.prone = (!(this.prone));
        if (this.prone) {
            this.owner.image_index = 1;
        } else {
            this.owner.image_index = 0;
        }
        // good to do this as it changed
        this.owner.reset_image = true;
        // add fatigue only when standing up (from prone to standing)
        if (!(this.prone)) {
            this.fatigue += 15;
        }
    }
    // ---------------------------------------------------------------------------
    start_player_vehicle_reload(magazine: any, reload_action: any, weapon_label: any) {
        // begin timed vehicle gun reload with a chosen magazine
        // called by world_menu.vehicle_reload_menu after ammo type selection
        this.memory["task_vehicle_crew"]["reload_start_time"] = this.owner.world.world_seconds;
        this.memory["task_vehicle_crew"]["current_action"] = reload_action;
        this.memory["task_vehicle_crew"]["current_action_details"] = `reloading ${weapon_label}`;
        this.memory["task_vehicle_crew"]["reload_magazine"] = magazine;
        this.speak(`reloading ${weapon_label}`);
    }
    // -----------------------------------------------------------------------
    reload_weapon(weapon: any, obj_with_inventory: any, new_magazine: any) {
        // reload weapon. return bool as to whether it was successful
        let success: any, old_magazine: any, biggest: any, b: any;
        // new_magazine - magazine obj that you want to reload with. if None the function finds a compatible one
        this.add_journal_entry(`Reloaded: ${weapon.name}`);
        this.speak("reloading!");
        if (weapon.is_gun || weapon.is_handheld_antitank) {
            // one reload fills every barrel. the gunner still calls this once.
            if (((weapon.ai != null && "multi_barrel" in weapon.ai) ? weapon.ai["multi_barrel"] : false)) {
                success = weapon.ai.reload_all(obj_with_inventory, new_magazine);
                if ((success === false)) {
                    this.speak("No new magazines available");
                    log.add_data("error", `ai_human.reload_weapon ${weapon.name}- no suitable magazines found`, true);
                }
                return success;
            }
            // first get the current magazine
            old_magazine = null;
            if ((weapon.ai.magazine !== null)) {
                if (weapon.ai.magazine.ai.removable) {
                    old_magazine = weapon.ai.magazine;
                }
            }
            // find a new magazine, sorting by size
            if ((new_magazine === null)) {
                biggest = 0;
                for (b of obj_with_inventory.ai.inventory) {
                    if (b.is_gun_magazine) {
                        if (b.ai.compatible_guns.includes(weapon.world_builder_identity)) {
                            if ((b.ai.projectiles.length > biggest)) {
                                new_magazine = b;
                                biggest = b.ai.projectiles.length;
                            }
                        }
                    }
                }
            }
            if ((new_magazine === null) && obj_with_inventory.is_vehicle) {
                biggest = 0;
                for (b of obj_with_inventory.ai.ammo_rack) {
                    if (b.is_gun_magazine) {
                        if (b.ai.compatible_guns.includes(weapon.world_builder_identity)) {
                            if ((b.ai.projectiles.length > biggest)) {
                                new_magazine = b;
                                biggest = b.ai.projectiles.length;
                            }
                        }
                    }
                }
            }
            // add a new magazine (either the old magazine was removed, or was never there)
            if ((new_magazine !== null)) {
                if ((old_magazine !== null)) {
                    // empty disintegrating magazines get de-referenced and dissapear
                    if (old_magazine.ai.disintegrating && (old_magazine.ai.projectiles.length === 0)) {
                        // discard magazine
                    } else {
                        obj_with_inventory.ai.event_add_inventory(old_magazine);
                    }
                }
                // remove the new magazine from inventory
                if (obj_with_inventory.ai.inventory.includes(new_magazine)) {
                    obj_with_inventory.ai.event_remove_inventory(new_magazine);
                } else if (obj_with_inventory.is_vehicle) {
                    if (obj_with_inventory.ai.ammo_rack.includes(new_magazine)) {
                        obj_with_inventory.ai.event_remove_inventory(new_magazine);
                    } else {
                        log.add_data("error", "ai_human.reload_weapon - new magazine not in inventory or ammo rack", true);
                    }
                }
                weapon.ai.magazine = new_magazine;
                return true;
            } else {
                this.speak("No new magazines available");
                log.add_data("error", `ai_human.reload_weapon ${weapon.name}- no suitable magazines found`, true);
                return false;
            }
        } else {
            log.add_data("error", `ai_human.reload_weapon ${weapon.name}- not supported`, true);
            return false;
        }
    }
    // ---------------------------------------------------------------------------
    speak(what: any) {
        // say something if the ai is close to the player
        let distance: any, s: any, recent_entry: any;
        // simple way of preventing repeats
        if (!((what === this.last_speak))) {
            this.last_speak = what;
            distance = math_2d.get_distance(this.owner.world_coords, this.owner.world.player.world_coords);
            if ((distance < 400)) {
                s = (("[" + this.owner.name) + "] ");
                if ((what === "status")) {
                    recent_entry = this.get_recent_journal_entry(300);
                    if (recent_entry) {
                        s += recent_entry;
                    } else {
                        s += "just hanging out";
                    }
                } else if ((what === "bandage")) {
                    s += " applying bandage";
                } else if ((what === "joined squad")) {
                    s += " joined squad";
                } else if ((what === "react to being shot")) {
                    s += " Aagh! I'm hit !!";
                } else if ((what === "scream")) {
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
        for (let _journal_i = this.journal.length - 1; _journal_i >= 0; _journal_i--) {
            entry = this.journal[_journal_i];
            timestamp_str = entry.split(":")[0];
            const _time_text = String(timestamp_str).trim();
            if (!/^[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)$/.test(_time_text)) {
                continue;
            }
            timestamp = Number(_time_text);
            if ((current_time - timestamp) <= max_age_seconds) {
                return entry;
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
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_engage_enemy(enemy: any) {
        // switch task
        let task_name: any, task_details: any;
        // destination : this is a world_coords
        task_name = "task_engage_enemy";
        task_details = {"enemy": enemy, "last_think_time": 0, "think_interval": 0.5};
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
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
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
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
        if ((containers === null)) {
            containers = [container];
        } else {
            containers = containers.slice();
        }
        if ((containers.length === 0)) {
            return;
        }
        task_details = {"container": containers[0], "containers": containers, "then_think": then_think};
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_medic(wounded_humans: any) {
        // switch to task_think
        let task_name: any, task_details: any;
        task_name = "task_medic";
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"wounded_humans": wounded_humans, "current_patient": null};
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_mechanic(damaged_vehicles: any) {
        // switch to task_think
        let task_name: any, task_details: any;
        task_name = "task_mechanic";
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"damaged_vehicles": damaged_vehicles, "current_vehicle": null};
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    is_retreating_on_foot() {
        // true while walking on an ordered fallback
        let task_mem: any;
        if (!(((Object.prototype.hasOwnProperty.call(this.memory, "current_task") ? this.memory["current_task"] : null) === "task_move_to_location"))) {
            return false;
        }
        task_mem = (Object.prototype.hasOwnProperty.call(this.memory, "task_move_to_location") ? this.memory["task_move_to_location"] : null);
        if ((task_mem === null)) {
            return false;
        }
        return (Object.prototype.hasOwnProperty.call(task_mem, "is_retreat") ? task_mem["is_retreat"] : false);
    }
    // ---------------------------------------------------------------------------
    squad_retreat_order() {
        // the squad leader's active retreat TacticalOrder, or None
        let leader: any, task_mem: any, orders: any, order: any;
        if ((this.squad === null)) {
            return null;
        }
        leader = this.squad.squad_leader;
        if ((leader === null) || (leader.is_human === false)) {
            return null;
        }
        task_mem = (Object.prototype.hasOwnProperty.call(leader.ai.memory, "task_squad_leader") ? leader.ai.memory["task_squad_leader"] : null);
        if ((task_mem === null)) {
            return null;
        }
        orders = (Object.prototype.hasOwnProperty.call(task_mem, "orders") ? task_mem["orders"] : null);
        if (!((orders != null && orders.length > 0))) {
            return null;
        }
        order = orders[0];
        if (order.is_retreat) {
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
        if (is_retreat && this.prone) {
            this.prone_state_change();
        }
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
        this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, destination);
        // tell graphics engine to redo the image
        this.owner.reset_image = true;
    }
    // ---------------------------------------------------------------------------
    switch_task_get_object_from_human(human: any, world_object: any) {
        // switch to task_get_object_from_human
        let task_name: any;
        task_name = "task_get_object_from_human";
        this.memory[task_name] = {"human": human, "object": world_object};
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_out_of_ammo() {
        // switch to task_out_of_ammo
        let task_name: any;
        task_name = "task_out_of_ammo";
        this.memory[task_name] = {};
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_pickup_objects(objects: any) {
        // switch task
        let task_name: any, obj: any, task_details: any;
        task_name = "task_pickup_objects";
        // if this task already exists we just want to update it
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // just add the extra objects on
            for (obj of objects) {
                if (!(this.memory[task_name]["objects"].includes(obj))) {
                    this.memory[task_name]["objects"].push(obj);
                }
            }
        } else {
            // otherwise create a new one
            task_details = {"objects": objects, "picked_gun": false};
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_player_control() {
        // switch task
        let task_name: any, task_details: any;
        task_name = "task_player_control";
        task_details = {};
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_reload(weapon: any) {
        // switch to task_reload
        let task_name: any, task_details: any;
        task_name = "task_reload";
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"reload_start_time": this.owner.world.world_seconds, "weapon": weapon};
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_sit_down() {
        // switch task
        let task_name: any, task_details: any;
        task_name = "task_sit_down";
        task_details = {"status": "searching", "furniture_object": null, "sit_start_time": 0, "sit_duration": 300};
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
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
        if (!(((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name)))) {
            this.memory[task_name] = {"last_think_time": 0, "think_interval": 0, "orders": []};
        }
        this.memory[task_name]["orders"] = [order];
        // review the new order on the next squad-leader think
        this.memory[task_name]["last_think_time"] = 0;
        this.memory[task_name]["think_interval"] = 0;
        if (this.in_vehicle()) {
            return;
        }
        current = (Object.prototype.hasOwnProperty.call(this.memory, "current_task") ? this.memory["current_task"] : null);
        if (["task_engage_enemy", "task_player_control", "task_medic", "task_mechanic"].includes(current)) {
            return;
        }
        if ((current === "task_move_to_location")) {
            delete this.memory["task_move_to_location"];
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_command() {
        // switch to the command group task
        let task_name: any;
        task_name = "task_command";
        if (!(((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name)))) {
            // last_think_time in the past so the first think assigns immediately
            this.memory[task_name] = {"last_think_time": (-(100)), "think_interval": 0, "hold_coords": null};
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_squad_leader(order: any) {
        // switch task
        let task_name: any, task_details: any;
        // order - a TacticalOrder object. can be none
        task_name = "task_squad_leader";
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // something here eventually?
            if ((order !== null)) {
                this.memory["task_squad_leader"]["orders"] = [order];
            }
        } else {
            task_details = {"last_think_time": 0, "think_interval": 0, "orders": []};
            if ((order !== null)) {
                task_details["orders"] = [order];
            }
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_think() {
        // switch to task_think
        let task_name: any, task_details: any;
        task_name = "task_think";
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"something": "something"};
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_think_idle() {
        // switch to task_think_idle
        let task_name: any, task_details: any;
        task_name = "task_think_idle";
        if (((task_name != null) && Object.prototype.hasOwnProperty.call(this.memory, task_name))) {
            // eventually will probably having something to update here
        } else {
            // otherwise create a new one
            task_details = {"something": "something"};
            this.memory[task_name] = task_details;
        }
        this.memory["current_task"] = task_name;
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
        if (((Object.prototype.hasOwnProperty.call(this.memory, "current_task") ? this.memory["current_task"] : null) === "task_vehicle_crew") && Object.prototype.hasOwnProperty.call(this.memory, "task_vehicle_crew")) {
            prev_role = this.memory["task_vehicle_crew"]["vehicle_role"];
            if ((prev_role !== null) && (prev_role.human === this.owner)) {
                prev_role.human = null;
                prev_role.role_occupied = false;
                if ((prev_role.role_name === "driver")) {
                    prev_role.vehicle.ai.brake_power = 1;
                }
                delete this.memory["task_vehicle_crew"];
            }
        }
        // first remove yourself from any existing crew spots
        for (role of vehicle.ai.vehicle_crew) {
            if ((role.human === this.owner)) {
                role.human = null;
                role.role_occupied = false;
                if ((role.role_name === "driver")) {
                    // turn on the brakes to prevent roll away
                    vehicle.ai.brake_power = 1;
                }
            }
        }
        // AI vehicle role assignment logic
        vehicle_role = (vehicle.ai.vehicle_crew.find((role) => !(role.role_occupied)) ?? null);
        if (((this.owner.is_player === false) && (vehicle_role !== null))) {
            // Check if both driver and gunner roles are available
            driver_available = vehicle.ai.vehicle_crew.some((role) => ((((!(role.role_occupied)) && (role.is_driver)))));
            gunner_available = vehicle.ai.vehicle_crew.some((role) => ((((!(role.role_occupied)) && (role.is_gunner)))));
            // Prefer gunner if both roles available and close enemies exist
            if ((driver_available && gunner_available)) {
                if (this.human_targets.length > 0 || this.vehicle_targets.length > 0) {
                    vehicle_role = (vehicle.ai.vehicle_crew.find((role) => !(role.role_occupied) && role.is_gunner) ?? vehicle_role);
                }
            }
        }
        // Mark role as occupied
        if ((vehicle_role !== null)) {
            vehicle_role.role_occupied = true;
            vehicle_role.human = this.owner;
            this.owner.render = vehicle_role.seat_visible;
        }
        if ((vehicle_role === null)) {
            log.add_data("error", ("ai_human.switch_task_vehicle_crew No role found!! Vehicle is full=" + (vehicle.ai.check_if_vehicle_is_full() ? "True" : "False")), true);
        }
        // update the position to reflect the new seat
        vehicle.ai.update_child_position_rotation();
        task_name = "task_vehicle_crew";
        task_details = {"vehicle_role": vehicle_role, "current_action": VehicleCrewAction.NONE, "current_action_details": "", "target": null, "calculated_turret_angle": null, "engage_primary_weapon": false, "engage_coaxial_weapon": false, "engage_indirect_fire": false, "calculated_vehicle_angle": null, "calculated_distance_to_target": null, "last_think_time": 0, "think_interval": 0.5, "reload_start_time": 0, "vehicle_order": vehicle_order, "fire_missions": [], "vehicle_hits": []};
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    switch_task_wait(wait_time_seconds: any) {
        // switch task wait
        let task_name: any, task_details: any;
        task_name = "task_wait";
        task_details = {"end_time": (this.owner.world.world_seconds + wait_time_seconds)};
        this.memory[task_name] = task_details;
        this.memory["current_task"] = task_name;
    }
    // ---------------------------------------------------------------------------
    "throw"(target_coords: any, mouse_screen_coords: any = null) {
        // throw like you know the thing. cmon man
        let scale: any, dx: any, dy: any, distance: any;
        // stand up
        if (this.prone) {
            this.prone_state_change();
        }
        if ((this.throwable !== null)) {
            this.add_journal_entry(`Threw: ${this.throwable.name}`);
            // this does all the needed internal ai stuff for the throwable
            this.throwable.ai["throw"]();
            this.add_journal_entry(`Threw a ${this.throwable.name}`);
            // set rotation and heading
            if (this.owner.is_player) {
                // do computations based off of where the mouse is. TARGET_COORDS is ignored
                this.throwable.rotation_angle = math_2d.get_rotation(this.owner.screen_coords, mouse_screen_coords);
                this.throwable.heading = math_2d.get_heading_vector(this.owner.screen_coords, mouse_screen_coords);
                // screen position is world position times scale, so the cursor
                // distance is a throw distance. past the grenade's range it
                // lands at maximum.
                if ((mouse_screen_coords !== null) && this.owner.world.scale !== 0) {
                    scale = this.owner.world.scale;
                    dx = ((mouse_screen_coords[0] - this.owner.screen_coords[0]) / scale);
                    dy = ((mouse_screen_coords[1] - this.owner.screen_coords[1]) / scale);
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
        if (from_object.is_liquid && to_object.is_container) {
            source_amount = from_object.volume;
            // add up total destination volume
            destination_amount = 0;
            for (b of to_object.ai.inventory) {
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
        if ((this.blood_pressure > this.blood_pressure_min)) {
            // update the current task
            if (((this.memory["current_task"] != null) && Object.prototype.hasOwnProperty.call(this.memory, this.memory["current_task"]))) {
                if (((this.memory["current_task"] != null) && Object.prototype.hasOwnProperty.call(this.task_map, this.memory["current_task"]))) {
                    // call the associated update function for the current task
                    this.task_map[this.memory["current_task"]]();
                } else {
                    log.add_data("error", (("current task " + this.memory["current_task"]) + " not in task map"), true);
                }
            } else {
                this.switch_task_think();
            }
            // identify and categorize targets. should not be run for the player as it can result in new current_task
            if (((this.owner.world.world_seconds - this.last_target_eval_time) > this.target_eval_rate) && (this.owner.is_player === false)) {
                this.last_target_eval_time = this.owner.world.world_seconds;
                this.target_eval_rate = random.uniform(1, 6.5);
                // determine target search distance
                // default value for objects that don't really need to run this
                max_search_distance = 500;
                if (this.in_vehicle()) {
                    vehicle_role = this.memory["task_vehicle_crew"]["vehicle_role"];
                    if (vehicle_role.is_commander) {
                        max_search_distance = 5000;
                    } else if (vehicle_role.is_gunner) {
                        // faster re-eval rate
                        this.target_eval_rate = random.uniform(0.8, 1);
                        max_search_distance = (vehicle_role.turret.ai.primary_weapon.ai.range + 500);
                    } else if (vehicle_role.is_passenger) {
                        // passengers need some search for knowing when to bail out, etc
                        max_search_distance = 1500;
                    } else if (vehicle_role.is_driver) {
                        // needs some search to make decisions
                        max_search_distance = 1500;
                    }
                } else if (this.primary_weapon || this.antitank) {
                    max_search_distance = 3000;
                }
                this.evaluate_targets(max_search_distance);
            }
            // building awareness stuff. ai and human need this
            if (((this.owner.world.world_seconds - this.last_building_check_time) > this.building_check_rate)) {
                this.last_building_check_time = this.owner.world.world_seconds;
                this.building_check();
            }
            // terrain underfoot. first sample is delayed by a random gap so
            // humans spawned together do not all read the grid on one tick
            if ((this.last_terrain_check_time === null)) {
                this.last_terrain_check_time = this.owner.world.world_seconds;
                this.terrain_check_rate = random.uniform(0.3, 2.5);
            } else if (((this.owner.world.world_seconds - this.last_terrain_check_time) > this.terrain_check_rate)) {
                this.last_terrain_check_time = this.owner.world.world_seconds;
                this.terrain_check();
            }
            if (this.recent_noise_or_move) {
                if (((this.owner.world.world_seconds - this.last_noise_or_move_time) > this.recent_noise_or_move_reset_seconds)) {
                    this.recent_noise_or_move = false;
                }
                // reset large pickup positiion if we moved
                // this is a lazy way to check if we moved. could probably add a bool..
                if ((this.large_pickup !== null)) {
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
        if ((this.primary_weapon === null)) {
            for (b of this.inventory) {
                if (b.is_gun) {
                    this.primary_weapon = b;
                    b.ai.equipper = this.owner;
                    break;
                }
            }
        }
        // secondary weapon
        // throwable
        if ((this.throwable === null)) {
            for (b of this.inventory) {
                if (b.is_throwable) {
                    this.throwable = b;
                    b.ai.equipper = this.owner;
                    break;
                }
            }
        }
        // anti-tank
        if ((this.antitank === null)) {
            for (b of this.inventory) {
                if (b.is_handheld_antitank) {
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
        if ((this.blood_pressure > 0)) {
            if (this.bleeding) {
                if (((this.owner.world.world_seconds - this.last_bleed_time) > this.bleed_interval)) {
                    this.last_bleed_time = (this.owner.world.world_seconds + random.uniform(0, 2));
                    world_builder.spawn_object(this.owner.world, this.owner.world_coords, "small_blood", true);
                    this.blood_pressure -= (10 + random.uniform(0, 3));
                    py_mark_float(this, "blood_pressure");
                    // only self heal if not passed out
                    if ((this.blood_pressure > this.blood_pressure_min)) {
                        if ((random.randint(0, 3) === 0)) {
                            for (b of this.inventory) {
                                if (b.is_medical) {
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
                this.morale = Math.max(0, Math.min(this.max_morale, (this.morale + (0.1 * this.owner.world.time_passed_seconds))));
            }
            // -- body attribute stuff --
            if ((this.fatigue > 0)) {
                this.fatigue -= (this.fatigue_remove_rate * this.owner.world.time_passed_seconds);
                py_mark_float(this, "fatigue");
            }
            this.hunger += (this.hunger_rate * this.owner.world.time_passed_seconds);
            py_mark_float(this, "hunger");
            this.thirst += (this.thirst_rate * this.owner.world.time_passed_seconds);
            py_mark_float(this, "thirst");
            // passed out
            if ((this.blood_pressure < this.blood_pressure_min)) {
                if ((this.prone === false)) {
                    this.prone_state_change();
                }
                if (this.in_vehicle()) {
                    // re-use this function to exit the vehicle cleanly
                    this.switch_task_exit_vehicle();
                    this.update_task_exit_vehicle();
                } else if ((this.memory["current_task"] === "task_exit_vehicle")) {
                    this.update_task_exit_vehicle();
                }
            }
        } else {
            // -- handle death --
            // -- create death log --
            death_log = {"name": this.owner.name, "faction": this.squad.faction, "last collision": "none", "primary weapon": "none", "confirmed kills": String(this.confirmed_kills), "probably kills": String(this.probable_kills)};
            if ((this.primary_weapon !== null)) {
                death_log["primary weapon"] = this.primary_weapon.name;
            }
            if ((this.collision_log.length > 0)) {
                death_log["last collision"] = this.collision_log[this.collision_log.length - 1];
            }
            log.human_death_log.push(death_log);
            console.log(`
=== DEATH: ${this.owner.name} ===`);
            console.log(`Faction: ${this.squad.faction}`);
            console.log(`Primary weapon: ${death_log["primary weapon"]}`);
            if ((this.primary_weapon !== null)) {
                console.log(`Rounds fired: ${this.primary_weapon.ai.rounds_fired}`);
                console.log(`Rounds hit: ${this.primary_weapon.ai.rounds_hit}`);
            }
            console.log(`Confirmed kills: ${this.confirmed_kills}`);
            console.log(`Probable kills: ${this.probable_kills}`);
            console.log(`Last collision: ${death_log["last collision"]}`);
            if (this.journal.length > 0) {
                console.log("Journal:");
                for (entry of this.journal) {
                    console.log(`  ${entry}`);
                }
            } else {
                console.log("Journal: (empty)");
            }
            console.log(("=".repeat(40) + "\n"));
            // --
            // drop primary weapon
            if ((this.primary_weapon !== null)) {
                this.drop_object(this.primary_weapon);
            }
            // drop large pickup
            if ((this.large_pickup !== null)) {
                this.drop_object(this.large_pickup);
            }
            if (this.in_vehicle()) {
                // re-use this function to exit the vehicle cleanly
                this.switch_task_exit_vehicle();
                this.update_task_exit_vehicle();
            } else if ((this.memory["current_task"] === "task_exit_vehicle")) {
                this.update_task_exit_vehicle();
            }
            // remove from squad
            if ((this.squad !== null)) {
                if (this.squad.members.includes(this.owner)) {
                    // one death. the rest of the squad loses morale
                    for (member of this.squad.members) {
                        if ((member === this.owner)) {
                            continue;
                        }
                        member.ai.morale = Math.max(0, (member.ai.morale - 10));
                    }
                    { const _at = this.squad.members.indexOf(this.owner); if (_at !== -1) this.squad.members.splice(_at, 1); }
                    if ((this.owner === this.squad.squad_leader)) {
                        // keep the remaining queue so a replacement can pick it up
                        const leader_task = (Object.prototype.hasOwnProperty.call(this.memory, "task_squad_leader") ? this.memory["task_squad_leader"] : null);
                        if ((leader_task !== null) && (leader_task.orders != null) && (leader_task.orders.length > 0)) {
                            this.squad.saved_leader_orders = leader_task.orders.slice();
                        }
                        this.squad.squad_leader = null;
                    }
                } else {
                    // note this just in case but the bug causing this was fixed.
                    console.log((("!! Error : " + this.owner.name) + " not in squad somehow"));
                }
            }
            // spawn body
            world_builder.spawn_container_body(("body: " + this.owner.name), this.owner, 2);
            this.owner.world.remove_queue.push(this.owner);
            if (this.owner.is_player) {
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
        this.large_pickup.rotation_angle = math_2d.get_normalized_angle((this.owner.rotation_angle + 0));
        this.large_pickup.world_coords = math_2d.calculate_relative_position(this.owner.world_coords, this.owner.rotation_angle, this.large_pickup.large_pickup_offset);
        this.large_pickup.reset_image = true;
    }
    // ---------------------------------------------------------------------------
    update_task_engage_enemy() {
        // Engage enemy targets with weapons or tactics
        let enemy: any, can_vehicle: any, last_think_time: any, think_interval: any;
        enemy = this.memory["task_engage_enemy"]["enemy"];
        if (enemy.is_human) {
            if ((enemy.ai.blood_pressure < 1)) {
                delete this.memory["task_engage_enemy"];
                this.switch_task_think();
                return;
            }
        } else if (enemy.is_vehicle) {
            if (enemy.ai.vehicle_disabled) {
                delete this.memory["task_engage_enemy"];
                this.switch_task_think();
                return;
            }
        }
        // primary can be None (unarmed medics, empty gun dropped, etc.).
        // human engage needs a gun; vehicle engage can still use AT/grenades.
        if ((this.primary_weapon === null)) {
            can_vehicle = ((enemy.is_vehicle && ((((this.antitank !== null) || ((this.throwable !== null)))))));
            if (!(can_vehicle)) {
                delete this.memory["task_engage_enemy"];
                this.switch_task_think();
                return;
            }
        }
        last_think_time = this.memory["task_engage_enemy"]["last_think_time"];
        think_interval = this.memory["task_engage_enemy"]["think_interval"];
        if (((this.owner.world.world_seconds - last_think_time) > think_interval)) {
            // -- think --
            // reset time
            this.memory["task_engage_enemy"]["last_think_time"] = this.owner.world.world_seconds;
            this.memory["task_engage_enemy"]["think_interval"] = random.uniform(0.1, 1.5);
            if (enemy.is_human) {
                this.update_task_engage_enemy_human();
            } else if (enemy.is_vehicle) {
                this.update_task_engage_enemy_vehicle();
            } else {
                log.add_data("error", `ai_human.update_task_engage_enemy unkown object ${enemy.name}`, true);
            }
        // -- fire --
        // only fire with a primary; AT/grenade actions happen on think ticks
        } else if ((this.primary_weapon !== null)) {
            this.fire(this.primary_weapon, enemy);
            this.fatigue += (this.fatigue_add_rate * this.owner.world.time_passed_seconds);
            py_mark_float(this, "fatigue");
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
        if ((this.primary_weapon === null)) {
            delete this.memory["task_engage_enemy"];
            this.switch_task_think();
            return;
        }
        enemy = this.memory["task_engage_enemy"]["enemy"];
        distance = math_2d.get_distance(this.owner.world_coords, enemy.world_coords);
        if ((distance < this.primary_weapon.ai.range)) {
            // maybe only when not in buildings??
            if (!(this.prone)) {
                this.prone_state_change();
            }
            // out of ammo ?
            [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.primary_weapon, this.owner);
            if ((ammo_gun === 0)) {
                if ((ammo_inventory > 0)) {
                    this.switch_task_reload(this.primary_weapon);
                    return;
                } else {
                    // need ammo or new gun. hand it over to think to deal with this
                    delete this.memory["task_engage_enemy"];
                    this.switch_task_think();
                    return;
                }
            }
            // also check if we should chuck a grenade at it
            if ((this.throwable !== null)) {
                if ((distance < this.throwable.ai.range) && (distance > this.throwable.ai.min_range)) {
                    if (enemy.is_human) {
                        aim_coords = enemy.world_coords;
                        if (enemy.ai.in_vehicle()) {
                            vehicle = enemy.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
                            if ((vehicle.ai.current_speed > 0)) {
                                speed = Math.max((((this.throwable.ai != null && "max_speed" in this.throwable.ai) ? this.throwable.ai["max_speed"] : 150) || 150), 1);
                                if (((this.throwable.ai != null && "explode_on_contact" in this.throwable.ai) ? this.throwable.ai["explode_on_contact"] : false)) {
                                    flight_time = (distance / speed);
                                } else {
                                    max_flight = ((((this.throwable.ai != null && "max_flight_time" in this.throwable.ai) ? this.throwable.ai["max_flight_time"] : 2.0) || (2.0)));
                                    flight_time = Math.min((distance / speed), max_flight);
                                }
                                aim_coords = math_2d.moveAlongVector(vehicle.ai.current_speed, vehicle.world_coords, vehicle.heading, flight_time);
                            }
                        } else if (((Object.prototype.hasOwnProperty.call(enemy.ai.memory, "current_task") ? enemy.ai.memory["current_task"] : null) === "task_move_to_location")) {
                            destination = enemy.ai.memory["task_move_to_location"]["destination"];
                            speed = Math.max((((this.throwable.ai != null && "max_speed" in this.throwable.ai) ? this.throwable.ai["max_speed"] : 150) || 150), 1);
                            if (((this.throwable.ai != null && "explode_on_contact" in this.throwable.ai) ? this.throwable.ai["explode_on_contact"] : false)) {
                                flight_time = (distance / speed);
                            } else {
                                max_flight = ((((this.throwable.ai != null && "max_flight_time" in this.throwable.ai) ? this.throwable.ai["max_flight_time"] : 2.0) || (2.0)));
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
            if ((new_enemy === null)) {
                // no closer targets. is the target really far out of range?
                if ((distance > (this.primary_weapon.ai.range + (this.primary_weapon.ai.range * 0.5)))) {
                    delete this.memory["task_engage_enemy"];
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
        enemy = this.memory["task_engage_enemy"]["enemy"];
        distance = math_2d.get_distance(this.owner.world_coords, enemy.world_coords);
        // note this means that pazerfaust + shrek units will not engage vehicles with their guns
        // panzershrek should probably be dropped when empty
        if ((this.antitank !== null)) {
            if ((distance < this.antitank.ai.range)) {
                this.launch_antitank(enemy.world_coords);
            }
        } else {
            if ((this.throwable !== null)) {
                if (((distance < this.throwable.ai.range) && (distance > 60))) {
                    speed_ok = (enemy.ai.current_speed < 160);
                    armor_ok = (((enemy.ai.passenger_compartment_armor["top"][0] < 6) || (this.throwable.ai.use_antitank)));
                    if ((speed_ok && armor_ok) || (random.random() < 0.5)) {
                        aim_coords = enemy.world_coords;
                        if ((enemy.ai.current_speed > 0)) {
                            speed = Math.max((((this.throwable.ai != null && "max_speed" in this.throwable.ai) ? this.throwable.ai["max_speed"] : 150) || 150), 1);
                            if (((this.throwable.ai != null && "explode_on_contact" in this.throwable.ai) ? this.throwable.ai["explode_on_contact"] : false)) {
                                flight_time = (distance / speed);
                            } else {
                                max_flight = ((((this.throwable.ai != null && "max_flight_time" in this.throwable.ai) ? this.throwable.ai["max_flight_time"] : 2.0) || (2.0)));
                                flight_time = Math.min((distance / speed), max_flight);
                            }
                            aim_coords = math_2d.moveAlongVector(enemy.ai.current_speed, enemy.world_coords, enemy.heading, flight_time);
                        }
                        this.speak(`Throwing ${this.throwable.name} !!!!`);
                        this["throw"](aim_coords);
                    }
                }
            }
            if ((this.primary_weapon === null)) {
                // grenade-only unit: stay on task for more throws, or bail if no throwable
                if ((this.throwable === null)) {
                    delete this.memory["task_engage_enemy"];
                    this.switch_task_think();
                }
                return;
            }
            // out of ammo ?
            [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(this.primary_weapon, this.owner);
            if ((ammo_gun === 0)) {
                if ((ammo_inventory > 0)) {
                    this.switch_task_reload(this.primary_weapon);
                    return;
                } else {
                    // need ammo or new gun. hand it over to think to deal with this
                    delete this.memory["task_engage_enemy"];
                    this.switch_task_think();
                    return;
                }
            }
            [engage, engage_reason] = this.calculate_engagement(this.primary_weapon, enemy);
            if ((engage === false)) {
                // could speak the reason possibly
                delete this.memory["task_engage_enemy"];
                this.switch_task_think();
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_enter_vehicle() {
        // update task_enter_vehicle
        let vehicle: any, distance: any, precheck: any, role: any, vehicle_order: any;
        // Note - this task can also handle the player trying to enter a vehicle
        vehicle = this.memory["task_enter_vehicle"]["vehicle"];
        if ((this.owner.world.check_object_exists(vehicle) === false)) {
            this.speak((("Where did that " + vehicle.name) + " go?"));
            delete this.memory["task_enter_vehicle"];
            this.switch_task_think();
            return;
        }
        if (vehicle.ai.vehicle_disabled) {
            this.speak(`This ${vehicle.name} is destroyed!`);
            delete this.memory["task_enter_vehicle"];
            this.switch_task_think();
            return;
        }
        distance = math_2d.get_distance(this.owner.world_coords, vehicle.world_coords);
        // check if the vehicle is getting further away
        if ((distance > (this.memory["task_enter_vehicle"]["original_distance_to_vehicle"] + 100))) {
            this.speak("My ride is driving away!");
            delete this.memory["task_enter_vehicle"];
            this.switch_task_think();
        }
        // check if we are close enough to enter
        if ((distance < this.max_distance_to_interact_with_object) || this.owner.is_player) {
            precheck = true;
            if ((vehicle.ai.check_if_vehicle_is_full() === true)) {
                precheck = false;
                this.speak("No more room in this vehicle!");
            }
            if (precheck) {
                // check that everyone is the same faction
                for (role of vehicle.ai.vehicle_crew) {
                    if (role.role_occupied) {
                        if (!((role.human.ai.squad.faction === this.squad.faction))) {
                            precheck = false;
                            this.speak("This vehicle is crewed by the enemy!");
                            break;
                        }
                    }
                }
            }
            if (precheck) {
                // put your large items in the trunk
                if (this.large_pickup) {
                    vehicle.add_inventory(this.large_pickup);
                    this.owner.world.remove_queue.push(this.large_pickup);
                    this.large_pickup = null;
                }
                // this will decide crew position as well
                vehicle_order = this.memory["task_enter_vehicle"]["vehicle_order"];
                delete this.memory["task_enter_vehicle"];
                // make sure we aren't prone
                if (this.prone) {
                    this.prone_state_change();
                }
                this.add_journal_entry(`Entered vehicle: ${vehicle.name}`);
                this.switch_task_vehicle_crew(vehicle, vehicle_order);
            } else {
                // something went wrong, cancel the task
                delete this.memory["task_enter_vehicle"];
                this.switch_task_think();
            }
        // -- too far away to enter, what do we do --
        } else if ((distance < this.max_walk_distance)) {
            this.switch_task_move_to_location(vehicle.world_coords, vehicle);
        } else {
            // vehicle is way too far away, just cancel task
            this.speak(`The ${vehicle.name} is too far away. Let's rethink this.`);
            delete this.memory["task_enter_vehicle"];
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
        vehicle_role = this.memory["task_vehicle_crew"]["vehicle_role"];
        if ((vehicle_role.human === this.owner)) {
            vehicle_role.human = null;
            vehicle_role.role_occupied = false;
        } else {
            // before this was put in we might have been wiping the wrong role
            // this should never trip, if it does we have a bug
            log.add_data("error", `update_task_exit_vehicle vehicle_role.human does not match`, true);
        }
        if ((vehicle_role.role_name === "driver")) {
            // turn on the brakes to prevent roll away
            vehicle_role.vehicle.ai.brake_power = 1;
        }
        // make sure we are visible again
        this.owner.render = true;
        this.owner.reset_image = true;
        // needed for dead guys i think because they don't move
        // delete vehicle role memory
        delete this.memory["task_vehicle_crew"];
        // delete this task as it is now complete
        delete this.memory["task_exit_vehicle"];
        this.memory["current_task"] = "";
        this.add_journal_entry(`Exited vehicle: ${vehicle_role.vehicle.name}`);
        // maybe grab your large pick up if you put it in the trunk
        if ((this.blood_pressure > 0)) {
            this.speak("Jumping out");
            if ((this.owner.is_player === false)) {
                // check if any enemies are in target lists (implies they are in range)
                // different reaction if the vehicle is disabled
                if (vehicle_role.vehicle.ai.vehicle_disabled) {
                    spawn_coords = this.squad.faction_tactical.spawn_location;
                    distance_to_spawn = math_2d.get_distance(this.owner.world_coords, spawn_coords);
                    // only want to move away slightly before re-engaging
                    if ((this.human_targets.length > 0)) {
                        retreat_distance = random.randint(100, 200);
                    } else {
                        retreat_distance = random.randint(1400, 1500);
                        // calculate target point towards spawn
                        vec_to_spawn = [(spawn_coords[0] - this.owner.world_coords[0]), (spawn_coords[1] - this.owner.world_coords[1])];
                        vec_normalized = math_2d.get_normalized(vec_to_spawn);
                        target_coords = [(this.owner.world_coords[0] + (vec_normalized[0] * retreat_distance)), (this.owner.world_coords[1] + (vec_normalized[1] * retreat_distance))];
                        // randomize target coords by 100
                        target_coords = math_2d.randomize_coordinates(target_coords, 100);
                        this.switch_task_move_to_location(target_coords, null);
                        return;
                    }
                }
                // move slightly
                // this seems to be needed to prevent the ai from immediately jumping back in
                coords = [(this.owner.world_coords[0] + random.randint((-(15)), 15)), (this.owner.world_coords[1] + random.randint((-(15)), 15))];
                this.switch_task_move_to_location(coords, null);
            } else {
            }
        } else {
            // this is also needed to prevent dead passengers from being under a disabled vehicle
            this.owner.world_coords = [(this.owner.world_coords[0] + random.randint(5, 15)), (this.owner.world_coords[1] + random.randint(5, 15))];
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
        details = (Object.prototype.hasOwnProperty.call(this.memory, "task_loot_container") ? this.memory["task_loot_container"] : null);
        if ((details === null)) {
            this.switch_task_think();
            return;
        }
        containers = (Object.prototype.hasOwnProperty.call(details, "containers") ? details["containers"] : []).slice();
        current = (Object.prototype.hasOwnProperty.call(details, "container") ? details["container"] : null);
        if (containers.includes(current)) {
            { const _at = containers.indexOf(current); if (_at !== -1) containers.splice(_at, 1); }
        }
        remaining = [];
        for (container of containers) {
            if (this.owner.world.check_object_exists(container)) {
                remaining.push(container);
            }
        }
        if ((Object.prototype.hasOwnProperty.call(details, "then_think") ? details["then_think"] : null)) {
            if ((this.primary_weapon !== null) && this.check_ammo_bool(this.primary_weapon, this.owner)) {
                remaining = [];
            }
            if ((remaining.length > 0)) {
                details["containers"] = remaining;
                details["container"] = remaining[0];
                return;
            }
        }
        delete this.memory["task_loot_container"];
        if (wait_when_done && ((Object.prototype.hasOwnProperty.call(details, "then_think") ? details["then_think"] : null) !== true)) {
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
        container = this.memory["task_loot_container"]["container"];
        if ((this.owner.world.check_object_exists(container) === false)) {
            this.next_loot_container(false);
            return;
        }
        distance = math_2d.get_distance(this.owner.world_coords, container.world_coords);
        if ((distance < this.max_distance_to_interact_with_object)) {
            then_think = (Object.prototype.hasOwnProperty.call(this.memory["task_loot_container"], "then_think") ? this.memory["task_loot_container"]["then_think"] : false);
            // -- loot container --
            need_medical = true;
            need_consumable = true;
            need_grenade = true;
            need_antitank = false;
            need_gun = (this.primary_weapon === null);
            // check our inventory
            for (b of this.inventory) {
                if (b.is_medical) {
                    need_medical = false;
                } else if (b.is_consumable) {
                    need_consumable = false;
                } else if (b.is_grenade) {
                    need_grenade = false;
                } else if (b.is_handheld_antitank) {
                    need_antitank = false;
                }
            }
            // grab stuff based on what we want
            take = [];
            gun_magazines = [];
            for (b of container.ai.inventory) {
                if ((b.is_medical && need_medical)) {
                    take.push(b);
                    need_medical = false;
                } else if ((b.is_consumable && need_consumable)) {
                    take.push(b);
                    need_consumable = false;
                } else if ((b.is_grenade && need_grenade)) {
                    take.push(b);
                    need_grenade = false;
                } else if ((b.is_handheld_antitank && need_antitank)) {
                    take.push(b);
                    need_antitank = false;
                } else if ((b.is_gun && need_gun)) {
                    take.push(b);
                    need_gun = false;
                } else if (b.is_gun_magazine) {
                    gun_magazines.push(b);
                }
            }
            // handle gun magazine decisions
            if ((gun_magazines.length > 0)) {
                gun = null;
                // check if we are grabbing a gun
                for (b of take) {
                    if (b.is_gun) {
                        gun = b;
                    }
                }
                // if not, set it to the gun we have, if we have one
                if ((gun === null)) {
                    if ((this.primary_weapon !== null)) {
                        gun = this.primary_weapon;
                    }
                }
                // if we have a gun now, grab compatible magazines
                // only grab 2 magazines though
                grabbed = 0;
                if ((gun !== null)) {
                    for (b of gun_magazines) {
                        if (b.ai.compatible_guns.includes(gun.world_builder_identity)) {
                            if ((grabbed < 2)) {
                                take.push(b);
                                grabbed += 1;
                            }
                        }
                    }
                }
            }
            // do this only after we've figured out what we want to grab
            // an ammo search does not take a random object
            if (((take.length === 0) && (then_think === false))) {
                chance = random.randint(1, 5);
                if ((chance === 1) && (container.ai.inventory.length > 0)) {
                    take.push(container.ai.inventory[0]);
                }
            }
            // take items!
            for (c of take) {
                container.remove_inventory(c);
                this.event_add_inventory(c);
                this.speak(("Grabbed a " + c.name));
                this.add_journal_entry(`Looted from ${container.name}: ${c.name}`);
            }
            this.next_loot_container(true);
            return;
        }
        if ((distance > this.max_walk_distance)) {
            // maybe should add a option to ignore this but for the most part you want to forget distant objects
            // an ammo queue skips this one and tries the next
            if ((Object.prototype.hasOwnProperty.call(this.memory["task_loot_container"], "then_think") ? this.memory["task_loot_container"]["then_think"] : null)) {
                this.next_loot_container(false);
            } else {
                delete this.memory["task_loot_container"];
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
        if ((this.memory["task_mechanic"]["current_vehicle"] === null)) {
            if ((this.memory["task_mechanic"]["damaged_vehicles"].length === 0)) {
                delete this.memory["task_mechanic"];
                this.switch_task_wait(random.randint(15, 30));
                return;
            }
            this.memory["task_mechanic"]["current_vehicle"] = this.memory["task_mechanic"]["damaged_vehicles"].pop();
        }
        current_vehicle = this.memory["task_mechanic"]["current_vehicle"];
        distance = math_2d.get_distance(this.owner.world_coords, current_vehicle.world_coords);
        if ((distance > 1000)) {
            this.memory["task_mechanic"]["current_vehicle"] = null;
            return;
        }
        if ((distance > this.max_distance_to_interact_with_object)) {
            this.switch_task_move_to_location(current_vehicle.world_coords, current_vehicle);
            return;
        }
        // engine
        for (b of current_vehicle.ai.engines) {
            if (b.ai.damaged) {
                b.ai.damaged = false;
            }
        }
        // turret
        for (b of current_vehicle.ai.turrets) {
            if (b.ai.turret_jammed) {
                b.ai.turret_jammed = false;
            }
        }
        current_vehicle.ai.vehicle_disabled = false;
        // clear out this vehicle so a new one is picked next cycle
        this.memory["task_mechanic"]["current_vehicle"] = null;
        this.owner.world.mechanic_fixes += 1;
    }
    // ---------------------------------------------------------------------------
    update_task_medic() {
        // update task medic
        let patient: any, distance: any;
        // simple task. takes care of all the wounded and then pops itself.
        if ((this.memory["task_medic"]["current_patient"] === null)) {
            if ((this.memory["task_medic"]["wounded_humans"].length === 0)) {
                delete this.memory["task_medic"];
                this.switch_task_wait(random.randint(10, 15));
                return;
            }
            this.memory["task_medic"]["current_patient"] = this.memory["task_medic"]["wounded_humans"].pop();
        }
        patient = this.memory["task_medic"]["current_patient"];
        // is the patient alive?
        if ((patient.ai.blood_pressure < 1)) {
            // dead patient
            this.speak("whoops, there goes another patient");
            this.memory["task_medic"]["current_patient"] = null;
            return;
        }
        // patient distance checks
        distance = math_2d.get_distance(this.owner.world_coords, patient.world_coords);
        if ((distance > 1000)) {
            this.memory["task_medic"]["current_patient"] = null;
            return;
        }
        if ((distance > this.max_distance_to_interact_with_object)) {
            this.switch_task_move_to_location(patient.world_coords, patient);
            return;
        }
        patient.ai.bleeding = false;
        patient.ai.blood_pressure += 15;
        this.memory["task_medic"]["current_patient"] = null;
        this.speak("You will live soldier. All patched up.");
        this.owner.world.medic_heals += 1;
    }
    // ---------------------------------------------------------------------------
    update_task_move_to_location() {
        // update task
        let last_think_time: any, think_interval: any, distance: any, b: any, vehicle_order: any;
        // note - we should not make a prone state change decision here. leave that to update_task_think
        last_think_time = this.memory["task_move_to_location"]["last_think_time"];
        think_interval = this.memory["task_move_to_location"]["think_interval"];
        this.recent_noise_or_move = true;
        this.last_noise_or_move_time = this.owner.world.world_seconds;
        if (((this.owner.world.world_seconds - last_think_time) > think_interval)) {
            // reset time
            this.memory["task_move_to_location"]["last_think_time"] = this.owner.world.world_seconds;
            // if there is a moving object, reset the destination to match in case it moved
            if ((this.memory["task_move_to_location"]["moving_object"] !== null)) {
                // if its a vehicle check if its full
                if (this.memory["task_move_to_location"]["moving_object"].is_vehicle) {
                    if ((this.memory["task_move_to_location"]["moving_object"].ai.check_if_vehicle_is_full() === true)) {
                        this.speak("Vehicle looks full");
                        delete this.memory["task_move_to_location"];
                        delete this.memory["task_enter_vehicle"];
                        this.switch_task_think();
                        return;
                    }
                }
                this.memory["task_move_to_location"]["destination"] = copy(this.memory["task_move_to_location"]["moving_object"].world_coords);
                // reset bot facing angle
                this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, this.memory["task_move_to_location"]["destination"]);
                this.owner.reset_image = true;
            }
            // the walk is the subtask of fetching a magazine. bail out of both
            // when the squadmate, the magazine, or the distance gives up.
            if (this.get_object_from_human_failed()) {
                delete this.memory["task_move_to_location"];
                delete this.memory["task_get_object_from_human"];
                this.switch_task_think();
                return;
            }
            // -- think about walking --
            distance = math_2d.get_distance(this.owner.world_coords, this.memory["task_move_to_location"]["destination"]);
            // should we get a vehicle instead of hoofing it to wherever we are going?
            if ((distance > this.max_walk_distance)) {
                b = this.owner.world.get_closest_vehicle(this.owner, (this.max_walk_distance * 0.6));
                if ((b !== null)) {
                    // get_closest_vehicle only returns vehicles that aren't full
                    // won't return planes if not a pilot
                    // won't return AFVs if not AFV trained
                    vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = copy(this.memory["task_move_to_location"]["destination"]);
                    vehicle_order.exit_vehicle_when_finished = true;
                    vehicle_order.is_retreat = (Object.prototype.hasOwnProperty.call(this.memory["task_move_to_location"], "is_retreat") ? this.memory["task_move_to_location"]["is_retreat"] : false);
                    this.switch_task_enter_vehicle(b, vehicle_order);
                } else {
                    // no vehicles ? guess we are walking
                }
            } else if ((distance < this.max_distance_to_interact_with_object)) {
                // we've arrived !
                delete this.memory["task_move_to_location"];
                this.switch_task_think();
            }
        } else {
            // -- walk --
            // move
            this.owner.world_coords = math_2d.moveTowardsTarget(this.get_calculated_speed(), this.owner.world_coords, this.memory["task_move_to_location"]["destination"], this.owner.world.time_passed_seconds);
            // add some fatigue
            this.fatigue += (this.fatigue_add_rate * this.owner.world.time_passed_seconds);
            py_mark_float(this, "fatigue");
        }
    }
    // ---------------------------------------------------------------------------
    update_task_get_object_from_human() {
        // walk to a soldier and take a specific object from their inventory
        let human: any, obj: any, distance: any;
        if (this.get_object_from_human_failed()) {
            delete this.memory["task_get_object_from_human"];
            this.switch_task_think();
            return;
        }
        human = this.memory["task_get_object_from_human"]["human"];
        obj = this.memory["task_get_object_from_human"]["object"];
        distance = math_2d.get_distance(this.owner.world_coords, human.world_coords);
        if ((distance > this.max_distance_to_interact_with_object)) {
            this.speak("I need ammunition");
            this.add_journal_entry(`Getting ${obj.name} from ${human.name}`);
            this.switch_task_move_to_location(human.world_coords, human);
            return;
        }
        human.ai.event_remove_inventory(obj);
        this.event_add_inventory(obj);
        this.speak(("Grabbed a " + obj.name));
        this.add_journal_entry(`Took ${obj.name} from ${human.name}`);
        delete this.memory["task_get_object_from_human"];
        this.switch_task_think();
    }
    // ---------------------------------------------------------------------------
    update_task_out_of_ammo() {
        // resupply the primary gun from the squad, or replace the gun
        let human: any, magazine: any, containers: any, gun: any;
        // rounds in the gun or in inventory. engage/reload handles the rest.
        if ((this.primary_weapon !== null)) {
            if (this.check_ammo_bool(this.primary_weapon, this.owner)) {
                delete this.memory["task_out_of_ammo"];
                this.switch_task_think();
                return;
            }
            [human, magazine] = this.find_squad_magazine(this.primary_weapon);
            if ((magazine !== null)) {
                delete this.memory["task_out_of_ammo"];
                this.switch_task_get_object_from_human(human, magazine);
                return;
            }
            // squad has no rounds. search crates and bodies before dropping the gun,
            // so a magazine in one of them can still be loaded into it.
            containers = this.containers_with_ammo(this.owner.world_coords, 500, this.primary_weapon);
            if ((containers.length > 0)) {
                delete this.memory["task_out_of_ammo"];
                this.switch_task_loot_container(containers[0], containers, true);
                return;
            }
            // no squadmate and no nearby container can feed this gun
            this.drop_object(this.primary_weapon);
            // dropping clears the slot, then equips the next gun in inventory
            if ((this.primary_weapon !== null)) {
                delete this.memory["task_out_of_ammo"];
                this.switch_task_think();
                return;
            }
        }
        gun = this.find_weapon_in_grid_square();
        delete this.memory["task_out_of_ammo"];
        if ((gun !== null)) {
            this.switch_task_pickup_objects([gun]);
            return;
        }
        // still nothing. a container may hold a gun, or magazines for one.
        containers = this.containers_with_ammo(this.owner.world_coords, 500, null);
        if ((containers.length > 0)) {
            this.switch_task_loot_container(containers[0], containers, true);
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
        objects = this.memory["task_pickup_objects"]["objects"];
        remove_queue = [];
        nearest_distance = 2000;
        nearest_object = null;
        for (b of objects) {
            if ((this.owner.world.check_object_exists(b) === false)) {
                remove_queue.push(b);
            } else {
                distance = math_2d.get_distance(this.owner.world_coords, b.world_coords);
                if ((distance < this.max_distance_to_interact_with_object)) {
                    // -- pickup object --
                    // remove as we will be picking it up
                    remove_queue.push(b);
                    if (b.is_gun) {
                        this.memory["task_pickup_objects"]["picked_gun"] = true;
                    }
                    this.pickup_object(b);
                    // we want to break here because pickup_object can add more objects to our objects list
                    break;
                } else if ((distance > this.max_walk_distance)) {
                    // maybe should add a option to ignore this but for the most part you want to forget distant objects
                    remove_queue.push(b);
                // the distance is intermediate. we still want to pick the item up
                // track which object is closest
                } else if ((distance < nearest_distance)) {
                    nearest_object = b;
                    nearest_distance = distance;
                }
            }
        }
        // process remove queue
        for (b of remove_queue) {
            { const _at = objects.indexOf(b); if (_at !== -1) objects.splice(_at, 1); }
        }
        // go towards the closest one
        if ((nearest_object !== null)) {
            this.switch_task_move_to_location(nearest_object.world_coords, null);
        } else if ((objects.length === 0)) {
            picked_gun = (Object.prototype.hasOwnProperty.call(this.memory["task_pickup_objects"], "picked_gun") ? this.memory["task_pickup_objects"]["picked_gun"] : false);
            delete this.memory["task_pickup_objects"];
            // a dropped gun lands within 15 of the body. the body is a
            // container and still has that gun's magazines.
            if ((picked_gun && ((this.owner.is_player === false))) && (this.primary_weapon !== null)) {
                containers = this.containers_with_ammo(this.owner.world_coords, 60, this.primary_weapon);
                if ((containers.length > 0)) {
                    this.switch_task_loot_container(containers[0], containers, true);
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
        if (((this.owner.world.world_seconds - this.memory["task_reload"]["reload_start_time"]) > this.memory["task_reload"]["weapon"].ai.reload_speed)) {
            this.reload_weapon(this.memory["task_reload"]["weapon"], this.owner, null);
            delete this.memory["task_reload"];
            this.switch_task_think();
        }
    }
    // ---------------------------------------------------------------------------
    update_task_sit_down() {
        // update task_sit_down
        let recent_fire: any, distance: any, temp: any;
        // civilians bail out of sitting when they hear gunfire
        if (this.is_civilian) {
            recent_fire = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);
            if (recent_fire) {
                delete this.memory["task_sit_down"];
                this.civilian_flee_gunfire();
                return;
            }
        }
        if ((this.memory["task_sit_down"]["status"] === "searching")) {
            distance = 1000;
            // don't want the soldiers wandering off too far
            if (["german", "soviet", "american"].includes(this.squad.faction)) {
                distance = 500;
            }
            temp = this.owner.world.get_closest_object(this.owner.world_coords, this.owner.grid_square.wo_objects_furniture, distance);
            if ((temp === null)) {
                // give up for now
                delete this.memory["task_sit_down"];
                return;
            } else {
                this.memory["task_sit_down"]["status"] = "moving_to_object";
                this.memory["task_sit_down"]["furniture_object"] = temp;
            }
        }
        if ((this.memory["task_sit_down"]["status"] === "moving_to_object")) {
            distance = math_2d.get_distance(this.owner.world_coords, this.memory["task_sit_down"]["furniture_object"].world_coords);
            if ((distance < this.max_distance_to_interact_with_object)) {
                // sit down
                this.memory["task_sit_down"]["status"] = "sitting";
                this.memory["task_sit_down"]["sit_start_time"] = this.owner.world.world_seconds;
            } else {
                this.switch_task_move_to_location(this.memory["task_sit_down"]["furniture_object"].world_coords, null);
            }
        }
        if ((this.memory["task_sit_down"]["status"] === "sitting")) {
            // should get up after a time limit passes
            if (((this.owner.world.world_seconds - this.memory["task_sit_down"]["sit_start_time"]) > this.memory["task_sit_down"]["sit_duration"])) {
                delete this.memory["task_sit_down"];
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
        if (this.owner.is_player) {
            this.switch_task_player_control();
            return;
        }
        // -- check if we should prone / un-prone / flee --
        recent_danger = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);
        // civilians flee gunfire to a neighboring grid square (prefer buildings)
        if ((this.is_civilian && recent_danger)) {
            this.civilian_flee_gunfire();
            return;
        }
        // honor an active squad fallback order before stopping to fight or go prone
        if (!(this.is_civilian) && !(this.in_vehicle())) {
            retreat_order = this.squad_retreat_order();
            if ((retreat_order !== null) && (retreat_order.world_coords !== null)) {
                retreat_dist = math_2d.get_distance(this.owner.world_coords, retreat_order.world_coords);
                if ((retreat_dist > 300)) {
                    this.switch_task_move_to_location(retreat_order.world_coords, null, true);
                    return;
                }
            }
        }
        has_target = this.human_targets.length > 0;
        in_range = false;
        if ((this.primary_weapon && has_target)) {
            closest = this.human_targets[0];
            if (closest) {
                dist = math_2d.get_distance(this.owner.world_coords, closest.world_coords);
                in_range = (dist < (this.primary_weapon.ai.range * 1.1));
            }
        }
        desired_prone = false;
        if ((recent_danger && in_range)) {
            desired_prone = true;
        } else if ((has_target && in_range)) {
            desired_prone = true;
        } else if (recent_danger) {
            if ((this.morale < 70) && (this.morale_check() === false)) {
                if ((this.owner.is_player === false)) {
                    spawn_coords = this.squad.faction_tactical.spawn_location;
                    retreat_distance = random.randint(200, 400);
                    vec_to_spawn = [(spawn_coords[0] - this.owner.world_coords[0]), (spawn_coords[1] - this.owner.world_coords[1])];
                    vec_normalized = math_2d.get_normalized(vec_to_spawn);
                    destination = [(this.owner.world_coords[0] + (vec_normalized[0] * retreat_distance)), (this.owner.world_coords[1] + (vec_normalized[1] * retreat_distance))];
                    if ((this.prone === false)) {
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
        if (!((desired_prone === this.prone))) {
            this.prone_state_change();
        }
        // -- check for AT targets as a high priority --
        // note - vehicle_targets only, and only inside launcher range.
        // get_target(False, True) falls through to infantry, and the old
        // journal claimed "AT weapon acquired" on every think even though
        // the launcher was already equipped.
        if ((this.antitank !== null) && this.vehicle_targets.length > 0) {
            if (this.check_ammo_bool(this.antitank, this.owner)) {
                vehicle_target = this.vehicle_targets[0];
                distance = math_2d.get_distance(this.owner.world_coords, vehicle_target.world_coords);
                if ((distance < this.antitank.ai.range)) {
                    this.vehicle_targets.shift();
                    this.switch_task_engage_enemy(vehicle_target);
                    return;
                }
            }
        }
        // -- primary weapon --
        // re-equip a gun from inventory if the slot is empty (e.g. after drop)
        if ((this.primary_weapon === null)) {
            this.update_equipment_slots();
        }
        if ((this.primary_weapon === null)) {
            // need to get a gun from the world
            distance = 4000;
            if (this.human_targets.length > 0) {
                distance = 800;
            } else if (this.vehicle_targets.length > 0) {
                distance = 2000;
            // no human targets
            // ai that is small arms trained will pick up weapons
            } else if (this.is_small_arms_trained) {
                distance = 1600;
            }
            // this also means that humans that are not small armed trained, and have no targets will not pickup guns
            if ((distance < 4000)) {
                candidates = [];
                for (gun of this.owner.grid_square.wo_objects_gun) {
                    if (this.weapon_is_useful(gun)) {
                        candidates.push(gun);
                    }
                }
                gun = this.owner.world.get_closest_object(this.owner.world_coords, candidates, distance);
                if ((gun !== null)) {
                    this.switch_task_pickup_objects([gun]);
                    return;
                }
            }
        // -- we have a gun. is it usable? --
        } else if (this.check_ammo_bool(this.primary_weapon, this.owner)) {
            // focus on soft targets, AT weapon specific check was done earlier (above)
            human_target = this.get_target(true, false);
            if ((human_target !== null)) {
                this.switch_task_engage_enemy(human_target);
                return;
            }
        } else {
            // a fetch already in progress resumes after the walk
            if (Object.prototype.hasOwnProperty.call(this.memory, "task_get_object_from_human")) {
                this.memory["current_task"] = "task_get_object_from_human";
                return;
            }
            if (Object.prototype.hasOwnProperty.call(this.memory, "task_loot_container")) {
                this.memory["current_task"] = "task_loot_container";
                return;
            }
            this.switch_task_out_of_ammo();
            return;
        }
        // -- check if we have older tasks to resume --
        // this is important for compound tasks
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_medic")) {
            this.memory["current_task"] = "task_medic";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_enter_vehicle")) {
            this.memory["current_task"] = "task_enter_vehicle";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_pickup_objects")) {
            this.memory["current_task"] = "task_pickup_objects";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_get_object_from_human")) {
            this.memory["current_task"] = "task_get_object_from_human";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_loot_container")) {
            this.memory["current_task"] = "task_loot_container";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_sit_down")) {
            this.memory["current_task"] = "task_sit_down";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_mechanic")) {
            this.memory["current_task"] = "task_mechanic";
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.memory, "task_trader")) {
            this.memory["current_task"] = "task_trader";
            return;
        }
        // -- unique job role stuff --
        if (this.is_medic) {
            wounded_humans = this.get_nearby_wounded_humans(this.squad.faction_tactical.allied_humans, 1000);
            if ((wounded_humans.length > 0)) {
                this.switch_task_medic(wounded_humans);
                return;
            }
        }
        if (this.is_mechanic) {
            damaged_vehicles = this.get_nearby_damaged_vehicles(1000);
            if ((damaged_vehicles.length > 0)) {
                this.switch_task_mechanic(damaged_vehicles);
                return;
            }
        }
        // -- radio check --
        // this may eventually become a task. unsure
        if (this.large_pickup) {
            if (this.large_pickup.is_radio) {
                this.radio_operator_ai.update();
            }
        }
        // civilians do not squad-lead or stick to a leader. they idle locally
        // (sit, wander, trade) instead of marching as a military squad
        if (this.is_civilian) {
            this.switch_task_think_idle();
            return;
        }
        // -- squad stuff (lower importance)--
        if ((this.squad.squad_leader === null)) {
            this.squad.squad_leader = this.owner;
        }
        if ((this.squad.squad_leader === this.owner)) {
            // only the field commander writes orders for other squads.
            // a replacement squad leader runs the normal squad-leader task.
            if (this.is_field_commander) {
                this.switch_task_command();
            } else {
                this.switch_task_squad_leader(null);
                const saved_orders = this.squad.saved_leader_orders;
                if ((saved_orders != null) && (saved_orders.length > 0)) {
                    const leader_task = this.memory["task_squad_leader"];
                    if ((leader_task.orders == null) || (leader_task.orders.length === 0)) {
                        leader_task.orders = saved_orders;
                    }
                    this.squad.saved_leader_orders = null;
                }
            }
            return;
        }
        // being in a squad wwhen we aren't lead basically just means staying close to the squad lead
        distance = math_2d.get_distance(this.owner.world_coords, this.squad.squad_leader.world_coords);
        // are we close enough to squad?
        if ((distance > this.squad.max_distance_human)) {
            this.switch_task_move_to_location(this.squad.squad_leader.world_coords, null);
            return;
        // we are close to the squad
        // enter squad lead vehicle if they are in one
        } else if (this.squad.squad_leader.ai.in_vehicle()) {
            squad_leader_vehicle = this.squad.squad_leader.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            if ((squad_leader_vehicle.ai.requires_afv_training && (this.is_afv_trained)) || (squad_leader_vehicle.ai.requires_afv_training === false)) {
                if ((squad_leader_vehicle.ai.check_if_vehicle_is_full() === false)) {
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
        if (this.is_civilian && (decision === 6)) {
            this.switch_task_trader();
            return;
        }
        if ((decision === 1)) {
            // go for a walk
            coords = [(this.owner.world_coords[0] + random.randint((-(45)), 45)), (this.owner.world_coords[1] + random.randint((-(45)), 45))];
            this.switch_task_move_to_location(coords, null);
        } else if ((decision === 2)) {
            // check containers
            containers = this.owner.world.get_objects_within_range(this.owner.world_coords, this.owner.grid_square.wo_objects_container, 1000);
            if ((containers.length > 0)) {
                this.switch_task_loot_container(random.choice(containers));
            }
        } else if ((decision === 3)) {
            // eat
            if ((this.hunger > 20) || (this.thirst > 20)) {
                for (b of this.inventory) {
                    if (b.is_consumable) {
                        this.eat(b);
                        break;
                    }
                }
            }
        } else if ((decision === 4)) {
            this.switch_task_sit_down();
        } else if ((decision === 5)) {
            if ((this.closest_building !== null)) {
                this.switch_task_move_to_location(this.closest_building.world_coords, null);
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_wait() {
        // update task wait
        if ((this.owner.world.world_seconds > this.memory["task_wait"]["end_time"])) {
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
        this.add_journal_entry(`Used medical: ${medical.name}`);
        this.speak(("Using medical " + medical.name));
        this.bleeding = false;
        this.blood_pressure += medical.ai.health_effect;
        this.hunger += medical.ai.hunger_effect;
        this.thirst += medical.ai.hunger_effect;
        this.fatigue += medical.ai.fatigue_effect;
        // calling this by itself should remove all references to the object
        this.event_remove_inventory(medical);
    }
}
