/**
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * The world class should handle all of the world logic and world objects.
 * It should not have any specific graphic engine code (pygame, etc)
 *
 */

// import built in modules
import * as random from "../ts_compat/random.js";
import { PyError, py_bool, py_float_str, py_in, py_is_float_field, py_len, py_list_pop, py_mark_float, py_min_key, py_not, py_print, py_round, py_str, py_str_round } from "../ts_compat/py_runtime.js";

// import custom packages
import { World_Menu } from "./world_menu.js";
import * as math_2d from "./math_2d.js";
import * as world_builder from "./world_builder.js";
import * as log from "./log.js";
import { AIFactionTactical } from "../ai/ai_faction_tactical.js";
import * as world_radio from "./world_radio.js";
import { WorldGridManager } from "./world_grid_manager.js";
import * as self_debug_world from "./self_debug_world.js";
import { VehicleCrewAction } from "../ai/ai_human_vehicle_crew_action.js";
void self_debug_world;
void VehicleCrewAction;

// global variables

// threading.Thread targets run to completion inside start(), in the order
// start() is called. The Python threads share one random stream, so a real
// interleaving would not be reproducible. join() still waits, and an exception
// in the target is printed and swallowed the way threading.excepthook does.
class Thread {
    target: any;
    _started: boolean;

    constructor(target: any) {
        this.target = target;
        this._started = false;
    }

    start(): void {
        if (this._started) {
            throw new PyError("RuntimeError", "threads can only be started once");
        }
        this._started = true;
        try {
            this.target();
        } catch (err) {
            console.error("Exception in thread:");
            console.error(err);
        }
    }

    join(): void {
        if (!this._started) {
            throw new PyError("RuntimeError", "cannot join thread before it is started");
        }
    }
}

function py_extend(target: any[], source: any): void {
    // list += other. Extends in place, in iteration order.
    for (const item of source) {
        target.push(item);
    }
}

function py_float_list_str(coords: any): string {
    // str() of a list whose elements are floats. Whole values keep ".0".
    const parts = [];
    for (const item of coords) {
        if (typeof item === "number") {
            parts.push(py_float_str(item));
        } else {
            parts.push(py_str(item));
        }
    }
    return "[" + parts.join(", ") + "]";
}

// planted map pieces. a wood_log is not in this set: it can be carried off
// the map. projectiles and effects are excluded by their flags instead.
const MAP_FIXTURE_IDENTITIES = new Set([
    "pinus_sylvestris",
    "road_300",
    "concrete_square",
    "grid_50_foot",
]);

function object_can_leave_map(b: any): boolean {
    // loose world objects can cross the map edge. shots, smoke, buildings,
    // turrets, and the terrain the map is made of cannot.
    if (b == null || b.world_coords == null) {
        return false;
    }
    if (
        py_bool(b.is_projectile)
        || py_bool(b.is_ground_texture)
        || py_bool(b.is_building)
        || py_bool(b.is_particle_effect)
        || py_bool(b.is_map_pointer)
        || py_bool(b.is_turret)
        || py_bool(b.is_hit_marker)
    ) {
        return false;
    }
    if (MAP_FIXTURE_IDENTITIES.has(b.world_builder_identity)) {
        return false;
    }
    return true;
}

function zoom_index(levels: number[], scale: number): number {
    // list.index, then the ValueError snap used by zoom_in / zoom_out.
    const rounded = py_round(scale, 3);
    const found = levels.indexOf(rounded);
    if (found !== -1) {
        return found;
    }
    const indexes = [];
    for (let i = 0; i < levels.length; i++) {
        indexes.push(i);
    }
    return py_min_key(indexes, (i: number) => Math.abs(levels[i] - scale));
}

export function explosion_power(distance: any, explosion_radius: any, lethal_radius: any = null, edge_power: any = 0): number {
    // blast power at distance. 100 is a kill on a standing man. 0 is outside the burst.
    //
    // With no lethal radius the power falls in a straight line from 100 at the
    // center to 0 at explosion_radius. That is the cannon-shell curve.
    //
    // A grenade passes a lethal radius. Inside it the power stays 100. From
    // there it falls to edge_power at explosion_radius, which is the casualty
    // edge, not a scratch.
    if (explosion_radius <= 0 || distance >= explosion_radius) {
        return 0;
    }
    if (lethal_radius === null || lethal_radius <= 0 || lethal_radius >= explosion_radius) {
        return 100 * (1 - (distance / explosion_radius));
    }
    if (distance <= lethal_radius) {
        return 100;
    }
    const span = explosion_radius - lethal_radius;
    const fraction = (distance - lethal_radius) / span;
    return 100 - fraction * (100 - edge_power);
}

export class World {
    // world class. holds everything to do with simulating the living world

    map_square_name: any;
    exit_world: boolean;
    return_to_main_menu: boolean;
    vehicle_diagnostics: boolean;
    vehicle_diagnostics_vehicle: any;
    spawn_center: number[];
    spawn_north: number[];
    spawn_south: number[];
    spawn_west: number[];
    spawn_east: number[];
    spawn_far_east: number[];
    tactical_ai: any;
    exit_queue: any[];
    add_queue: any[];
    remove_queue: any[];
    world_areas: any[];
    map_size: number;
    map_check_interval: number;
    last_map_check: number;
    exited_object_count: number;
    world_menu: any;
    player: any;
    player_spawn_faction: string;
    is_paused: boolean;
    debug_mode: boolean;
    display_vehicle_text: boolean;
    vehicle_text_queue: any[];
    debug_text_queue: any[];
    text_queue: any[];
    text_queue_clear_rate: number;
    text_queue_display_size: number;
    time_since_last_text_clear: number;
    map_enabled: boolean;
    aar_mode_enabled: boolean;
    friendly_fire: boolean;
    friendly_fire_squad: boolean;
    friendly_fire_explosive: boolean;
    friendly_fire_explosive_squad: boolean;
    friendly_fire_vehicle: boolean;
    air_density: number;
    world_seconds: number;
    time_passed_seconds: number;
    fps: number;
    minimum_fps: number;
    weapon_use: any;
    medic_heals: number;
    mechanic_fixes: number;
    helmet_bounces: number;
    body_armor_bounces: number;
    hit_markers: boolean;
    display_weapon_range: boolean;
    grid_manager: any;
    zoom_levels: number[];
    scale_limit: number[];
    scale: number;

    // ---------------------------------------------------------------------------
    constructor() {
        // initialize world
        // name of the map square that world was loaded from. set by strategic_map.load_world()
        // this is None for a quick battle
        this.map_square_name = null;

        // triggers a unload of the world and the transition to strategic_map
        this.exit_world = false;

        // quick battle (map_square_name is null) has nowhere on the strategic
        // map to return to. world_menu sets this so the graphics engine can
        // switch back to the main menu without exiting the process.
        this.return_to_main_menu = false;

        // triggers a switch to the vehicle diagnostics mode
        this.vehicle_diagnostics = false;
        // the specific vehicle for the diagnostics page
        this.vehicle_diagnostics_vehicle = null;

        // spawn locations
        this.spawn_center = [0.0, 0.0];
        this.spawn_north = [0.0, -8000.0];
        this.spawn_south = [0.0, 8000.0];
        this.spawn_west = [-8000.0, 0.0];
        this.spawn_east = [8000.0, 0.0];
        this.spawn_far_east = [10000.0, 0.0];

        // reset world_radio to defaults so there are no old radio objects from previous worlds
        world_radio.reset_world_radio();

        // tactical AIs. This also adds radios !
        this.tactical_ai = {};
        this.tactical_ai["german"] = new AIFactionTactical(
            this, "german", [], ["soviet"], 3
        );
        this.tactical_ai["soviet"] = new AIFactionTactical(
            this, "soviet", [], ["german"], 5
        );
        this.tactical_ai["american"] = new AIFactionTactical(this, "american", [], [], 10);
        this.tactical_ai["civilian"] = new AIFactionTactical(this, "civilian", [], [], 12);

        // world objects that need to exit the map
        this.exit_queue = [];

        // objects to be added to the world
        this.add_queue = [];

        // objects to be removed from the world
        this.remove_queue = [];

        // world areas
        this.world_areas = [];

        // size of the map in every direction from 0,0
        this.map_size = 100000;
        this.map_check_interval = 5;
        this.last_map_check = 0;
        this.exited_object_count = 0;

        this.world_menu = new World_Menu(this);

        this.player = null;

        // faction set for player. set when world is created
        this.player_spawn_faction = "";

        // a way to pause the action
        this.is_paused = false;

        // debug text and other stuff checks this condition
        this.debug_mode = false;

        // display vehicle text. set by world menu
        this.display_vehicle_text = false;
        this.vehicle_text_queue = [];

        // debug info queue
        this.debug_text_queue = [];

        // general text queue
        this.text_queue = [];
        // used for temporary text. call add_text to add
        this.text_queue_clear_rate = 4;
        this.text_queue_display_size = 5;
        this.time_since_last_text_clear = 0;

        // bool
        this.map_enabled = false;

        // automatic screenshots
        this.aar_mode_enabled = false;

        // checked by ai_gun.fire() and world_builder.spawn_shrapnel_cloud
        // True== get hurt, False== don't get hurt
        this.friendly_fire = false; // complete friendly fire
        this.friendly_fire_squad = false; // only at the squad level
        this.friendly_fire_explosive = true; // grenade shrap clouds
        this.friendly_fire_explosive_squad = true; // only at the squad level
        this.friendly_fire_vehicle = (
            false // False means friendly vehicles are added to the ignore list
        );

        // physics stuff

        // air density in kg/m^3. good default is 1.225
        this.air_density = 1.225;

        // seconds that the world has existed for
        // can be used by other classes for time keeping
        this.world_seconds = 0;

        // seconds between the last update. updated by self.update()
        this.time_passed_seconds = 0;

        // the current fps. updated by self.update()
        this.fps = 0;

        // below this there are negative effects
        // mg42 needs a min of 30
        this.minimum_fps = 38;

        // -- some stat counters for the debug info screen --
        this.weapon_use = {};
        // incremented when a medic heals someone
        this.medic_heals = 0;
        // incremented when a mechanic fixes a vehicle
        this.mechanic_fixes = 0;
        // count on how many times a helmet bounces a projectile
        this.helmet_bounces = 0;
        // count how many times a body armor bounces a projectile
        this.body_armor_bounces = 0;

        // whether hit markers exist or not
        this.hit_markers = true;

        // checked by graphics_2d_pygame render
        this.display_weapon_range = false;

        this.grid_manager = new WorldGridManager();

        // Discrete zoom levels. Lower values = zoomed out (see farther).
        // Min (0.01) and max (2.5) kept; many more intermediate steps added
        // for smoother control, especially at long range.
        this.zoom_levels = [
            0.01, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.075,
            0.1, 0.125, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5,
            0.6, 0.75, 0.8, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5
        ];

        // scale min/max limit (derived from zoom_levels)
        this.scale_limit = [this.zoom_levels[0], this.zoom_levels[this.zoom_levels.length - 1]];

        // scale this is set by the player with []
        // start at the most zoomed-in level
        this.scale = this.zoom_levels[this.zoom_levels.length - 1];
    }

    // ---------------------------------------------------------------------------
    activate_context_menu(): void {
        // called when player hits tab, activates a menu based on the context

        if (this.world_menu.active_menu === "none") {
            if (py_bool(this.player.ai.in_vehicle())) {
                const vehicle = this.player.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ].vehicle;
                this.world_menu.activate_menu(vehicle);
            } else {
                this.world_menu.activate_menu(this.player);
            }
        } else if (this.world_menu.active_menu !== "death") {
            // death menu should not be closable (prevents stuck game state)
            this.world_menu.deactivate_menu();
        }
    }

    // ---------------------------------------------------------------------------
    add_object(world_object: any): void {
        // add object to the world
        // !! NOTE this should not be called by objects directly. use the add_queue instead

        // reset the image so that the graphics engine can make sure it matches the current view scale
        world_object.reset_image = true;

        world_object.in_world = true;

        // init the grid square
        this.grid_manager.update_wo_object_square(world_object);

        // set or reset spawn time in world_seconds
        world_object.spawn_time = this.world_seconds;
    }

    // ---------------------------------------------------------------------------
    check_collision_return_object(
        collider: any, ignore_list: any, objects: any, consider_prone: boolean = false
    ): any {
        // collision check. returns colliding object or None
        // note - this no longer hands out collision events

        // collider - worldobject doing the colliding
        // ignore_list - list of objects to ignore
        // objects - array of objects to check collision against

        // this logic should just fold into the math2d function

        // note - this function skips collision on disabled vehicles
        let collided = math_2d.checkCollisionCircleOneResult(
            collider, objects, ignore_list
        );
        if (collided !== null) {
            if (py_bool(collided.is_human)) {
                if (py_bool(collided.ai.in_vehicle())) {
                    collided = collided.ai.memory["task_vehicle_crew"][
                        "vehicle_role"
                    ].vehicle;
                } else {
                    // check if object misses due to prone
                    if (py_bool(consider_prone) && py_bool(collided.ai.prone)) {
                        const chance = random.randint(0, 3);
                        if (chance !== 0) {
                            // missed due to prone
                            collided = null;
                        }
                    }
                }
            }
        }

        return collided;
    }

    // ---------------------------------------------------------------------------
    check_map_bounds(): void {
        // check if anything is out of bounds.
        // humans and vehicles, and loose objects such as a wood_log that was
        // carried past the edge. projectiles, planted terrain, buildings, and
        // effects stay where they are.
        const check_objects = this.grid_manager.get_all_objects();
        for (const b of check_objects) {
            if (!object_can_leave_map(b)) {
                continue;
            }
            if (
                b.world_coords[0] > this.map_size
                || b.world_coords[0] < -this.map_size
                || b.world_coords[1] > this.map_size
                || b.world_coords[1] < -this.map_size
            ) {
                this.exit_queue.push(b);
            }
        }
    }

    // ---------------------------------------------------------------------------
    check_object_exists(wo_obj: any): boolean {
        // returns a bool as to whether the object is in the world

        if (py_in(this.add_queue, wo_obj)) {
            log.add_data(
                "debug",
                "check_object_exists on object: " + wo_obj.name + " in add_queue",
                true,
            );
            return false;
        }

        if (py_bool(wo_obj.grid_square)) {
            if (!py_in(wo_obj.grid_square.wo_objects, wo_obj)) {
                log.add_data(
                    "debug",
                    "check_object_exists on object: " + wo_obj.name + " that is not in its grid square",
                    true,
                );
                return false;
            }
        } else {
            log.add_data(
                "debug",
                "check_object_exists on object: " + wo_obj.name + " that does not have a grid square",
                true,
            );
            return false;
        }

        if (py_in(this.remove_queue, wo_obj)) {
            log.add_data(
                "debug",
                "check_object_exists on object: " + wo_obj.name + " in remove_queue",
                true,
            );
            return false;
        } else if (py_in(this.exit_queue, wo_obj)) {
            log.add_data(
                "debug",
                "check_object_exists on object: " + wo_obj.name + " in exit_queue",
                true,
            );
            return false;
        } else {
            return true;
        }
    }

    // ------------------------------------------------------------------------------
    create_explosion(
        world_coords: any,
        explosion_radius: any,
        shrapnel_count: any,
        originator: any,
        weapon: any,
        fire_duration: any,
        smoke_duration: any,
        fragment_range: any = null,
        lethal_radius: any = null,
        edge_power: any = 0,
    ): void {
        // create a explosion that deals damage
        // originator - the ai_human that fired the weapon
        // weaponName - the weapon that created the explosion
        // fragment_range - how far splinters travel, in game units.
        //   None keeps the short cannon-shell cloud.
        // lethal_radius, edge_power - grenade blast curve. see explosion_power.

        // damage objects within damage radius
        const possible = this.grid_manager.get_objects_from_grid_squares_near_world_coords(
            world_coords, explosion_radius, true, true
        );

        for (const b of possible) {
            const distance = math_2d.get_distance(world_coords, b.world_coords);
            if (distance < explosion_radius) {
                const power = explosion_power(
                    distance, explosion_radius, lethal_radius, edge_power
                );
                if (py_bool(b.is_human) && py_not(b.ai.in_vehicle())) {
                    // Outside the burst and the lethal-radius cap return ints
                    // (0 and 100). The two division curves return floats,
                    // even when the value is a whole number.
                    const outside = explosion_radius <= 0 || distance >= explosion_radius;
                    const lethal_cap = !outside && lethal_radius !== null && lethal_radius > 0 && lethal_radius < explosion_radius && distance <= lethal_radius;
                    b.ai._blast_float = !outside && !lethal_cap;
                    b.ai.handle_event("explosion", power);
                    delete b.ai._blast_float;
                }
                // vehicle will also handle any passengers
                if (py_bool(b.is_vehicle)) {
                    b.ai.handle_event(
                        "explosion", { "power": power, "coords": world_coords }
                    );
                }
            }
        }

        // stun objects within stun radius

        // shrapnel
        if (shrapnel_count > 0) {
            world_builder.spawn_shrapnel_cloud(
                this,
                world_coords,
                shrapnel_count,
                originator,
                weapon,
                fragment_range,
            );
        }

        // spawn effects
        world_builder.spawn_object(this, world_coords, "dirt", true);
        world_builder.spawn_explosion_and_fire(
            this, world_coords, fire_duration, smoke_duration
        );
    }

    // ------------------------------------------------------------------------------
    create_fire(
        world_coords: any, flame_amount: any, flame_radius: any, fire_duration: any, smoke_duration: any
    ): void {
        // create a fire that does damage
        const possible = this.grid_manager.get_objects_from_grid_squares_near_world_coords(
            world_coords, flame_radius, true, true
        );
        for (let flame = 0; flame < flame_amount; flame++) {
            const coords = math_2d.randomize_coordinates(
                world_coords, random.randint(1, 15)
            );
            world_builder.spawn_explosion_and_fire(
                this, coords, fire_duration, smoke_duration
            );
            const hit_list = math_2d.checkCollisionCircleCoordsAllResults(
                coords, flame_radius, possible, []
            );

            for (const hit of hit_list) {
                if (py_bool(hit.is_vehicle)) {
                    hit.ai.handle_hit_with_flame();
                } else if (py_bool(hit.is_human)) {
                    if (hit.ai.memory["current_task"] !== "task_vehicle_crew") {
                        hit.ai.handle_hit_with_flame();
                    }
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    generate_ignore_list(obj: any): any[] {
        // generates a ignore list for collision checking
        // obj - the world object that needs the ignore list
        // this is for objects that use ai_human

        // rare error that I haven't figured out yet. not sure what circumstances can result in this
        if (obj === null) {
            log.add_data(
                "error", "world.generate_ignore_list input obj is None", true
            );
            return [];
        }

        const ignore_list = [obj];

        if (py_bool(obj.is_turret)) {
            if (obj.ai.vehicle !== null) {
                // reset to (any) human that is crewing the vehicle
                for (const role of obj.ai.vehicle.ai.vehicle_crew) {
                    if (py_bool(role.role_occupied)) {
                        obj = role.human;
                        break;
                    }
                }
            }
        }

        // this should always be true at this point
        if (py_bool(obj.is_human)) {
            if (this.friendly_fire === false) {
                py_extend(ignore_list, obj.ai.squad.faction_tactical.allied_humans);
            } else if (this.friendly_fire_squad === false) {
                // just add the squad
                py_extend(ignore_list, obj.ai.squad.members);
            }

            if (this.friendly_fire_vehicle === false) {
                py_extend(ignore_list, obj.ai.squad.faction_tactical.allied_crewed_vehicles);
            }

            if (py_bool(obj.is_player)) {
                // pass
            }

            if (py_bool(obj.ai.in_vehicle())) {
                // add the vehicle otherwise it tends to get hit
                ignore_list.push(
                    obj.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle
                );
                for (const b of obj.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ].vehicle.ai.turrets) {
                    ignore_list.push(b);
                }

                // add the vehicle crew
                for (const b of obj.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ].vehicle.ai.vehicle_crew) {
                    if (py_bool(b.role_occupied)) {
                        ignore_list.push(b.human);
                    }
                }
            }

            if (py_bool(obj.ai.in_building)) {
                // add possible buildings the equipper is in.
                // assuming they are shooting out windows so should not hit the building
                py_extend(ignore_list, obj.ai.building_list);
            }
        } else {
            log.add_data(
                "error", "world.generate_ignore_list obj is not human" + obj.name, true
            );
        }

        return ignore_list;
    }

    // ---------------------------------------------------------------------------
    get_closest_object(world_coords: any, object_list: any, max_distance: any): any {
        // can be used on its own or referenced like get_closest_gun() does
        let best_distance = max_distance;
        let best_object = null;
        for (const b of object_list) {
            const d = math_2d.get_distance(world_coords, b.world_coords);
            if (d < best_distance) {
                best_distance = d;
                best_object = b;
            }
        }

        return best_object;
    }

    // ---------------------------------------------------------------------------
    get_closest_vehicle(human: any, max_distance: any): any {
        // gets the closest vehicle that has passenger space and is the right faction
        // human - the bot that wants to get in the vehicle
        // max_distance - maximum distance away that is ok
        let best_distance = max_distance;
        let best_object = null;

        const possible_vehicles = (
            this.grid_manager.get_objects_from_grid_squares_near_world_coords(
                human.world_coords, max_distance, false, true
            )
        );

        for (const b of possible_vehicles) {
            let acceptable = true;

            if (py_bool(b.ai.vehicle_disabled)) {
                continue;
            }

            // first check if its full
            if (py_bool(b.ai.check_if_vehicle_is_full())) {
                continue;
            }

            if (py_bool(b.is_airplane) && human.ai.is_pilot === false) {
                continue;
            }

            if (py_bool(b.ai.requires_afv_training) && human.ai.is_afv_trained === false) {
                continue;
            }

            // factions
            for (const role of b.ai.vehicle_crew) {
                if (py_bool(role.role_occupied)) {
                    if (role.human.ai.squad.faction !== human.ai.squad.faction) {
                        acceptable = false;
                    }
                }
            }

            // skip non-transport vehicles out of ammo
            if (py_bool(b.ai.vehicle_out_of_ammo) && b.ai.is_transport === false) {
                acceptable = false;
            }

            if (py_bool(acceptable)) {
                const d = math_2d.get_distance(human.world_coords, b.world_coords);
                if (d < best_distance) {
                    best_distance = d;
                    best_object = b;
                }
            }
        }

        return best_object;
    }

    // ---------------------------------------------------------------------------
    get_objects_within_range(WORLD_COORDS: any, object_list: any, max_distance: any): any[] {
        // check distance on objects from an array and returns the ones that are in range
        const near_objects = [];
        for (const b of object_list) {
            const d = math_2d.get_distance(WORLD_COORDS, b.world_coords);
            if (d < max_distance) {
                near_objects.push(b);
            }
        }
        return near_objects;
    }

    // ---------------------------------------------------------------------------
    handle_keydown(key: any, mouse_screen_coords: any = null): void {
        // handle keydown events. called by graphics engine
        // these are for one off (not repeating) key presses

        this.world_menu.handle_input(key);

        if (py_bool(this.player.ai.in_vehicle())) {
            if (py_bool(this.player.ai.memory["task_vehicle_crew"][
                "vehicle_role"
            ].vehicle.is_airplane)) {
                if (key === "p") {
                    this.player.ai.switch_task_exit_vehicle(
                        this.player.ai.memory["task_vehicle_crew"][
                            "vehicle_role"
                        ].vehicle
                    );
                    this.player.ai.speak("bailing out!");
                    // note - physics needs to be udpdate to handle falling
                }
            }
        } else {
            // controls for when you are walking about
            if (key === "g") {
                this.player.ai.throw([], mouse_screen_coords);
            } else if (key === "p") {
                this.player.ai.prone_state_change();
            } else if (key === "t") {
                this.player.ai.launch_antitank([], mouse_screen_coords);
            }
        }

        // general controls
        if (key === "r") {
            this.player.ai.handle_player_reload();
        }

        if (key === "tab") {
            this.activate_context_menu();
        }

        if (key === "space") {
            this.display_weapon_range = !this.display_weapon_range;
        }

        if (key === "m") {
            this.toggle_map();
        }

        if (key === "[") {
            this.zoom_out();
        }

        if (key === "]") {
            this.zoom_in();
        }
    }

    // ---------------------------------------------------------------------------
    handle_key_press(key: any, mouse_screen_coords: any = null): void {
        // handle key press
        // these are for key presses that can be continuous

        // stop player from moving when dead
        if (this.player.ai.blood_pressure > 0) {
            // key press is when a key is held down
            // key - string  example 'w'
            if (py_bool(this.player.ai.in_vehicle())) {
                const role = this.player.ai.memory["task_vehicle_crew"]["vehicle_role"];
                const vehicle = role.vehicle;
                const turret = role.turret;

                if (py_bool(role.is_driver)) {
                    if (py_bool(vehicle.is_airplane)) {
                        // ---- controls for airplanes ------------
                        if (key === "w") {
                            vehicle.ai.handle_elevator_up();
                        } else if (key === "s") {
                            vehicle.ai.handle_elevator_down();
                            if (vehicle.altitude < 1) {
                                vehicle.ai.brake_power = 1;
                            }
                        } else if (key === "a") {
                            vehicle.ai.handle_aileron_left();
                            vehicle.ai.handle_rudder_left();
                            if (vehicle.altitude < 1) {
                                vehicle.ai.handle_steer_left();
                            }
                        } else if (key === "d") {
                            vehicle.ai.handle_aileron_right();
                            vehicle.ai.handle_rudder_right();
                            if (vehicle.altitude < 1) {
                                vehicle.ai.handle_steer_right();
                            }
                        } else if (key === "up") {
                            // pass
                        } else if (key === "down") {
                            // pass
                        } else if (key === "left") {
                            vehicle.ai.handle_throttle_down();
                        } else if (key === "right") {
                            vehicle.ai.handle_throttle_up();
                        }
                    } else {
                        // ---- controls for ground vehicles ------------

                        if (key === "w") {
                            vehicle.ai.throttle = 1;
                            vehicle.ai.brake_power = 0;
                        } else if (key === "s") {
                            vehicle.ai.brake_power = 1;
                            vehicle.ai.throttle = 0;
                        } else if (key === "a") {
                            vehicle.ai.handle_steer_left();
                        } else if (key === "d") {
                            vehicle.ai.handle_steer_right();
                        }
                    }
                } else if (py_bool(role.is_gunner)) {
                    if (key === "w") {
                        this.player.ai.memory["task_vehicle_crew"]["current_action"] = (
                            VehicleCrewAction.ROTATING_TURRET
                        );
                        const angle = math_2d.get_rotation(
                            turret.screen_coords, mouse_screen_coords
                        );
                        this.player.ai.memory["task_vehicle_crew"][
                            "calculated_turret_angle"
                        ] = angle;
                    }
                    if (key === "s") {
                        if (py_bool(turret.ai.coaxial_weapon)) {
                            // no calculated range for player
                            turret.ai.coaxial_weapon.ai.calculated_range = (
                                turret.ai.coaxial_weapon.ai.range
                            );
                            turret.ai.handle_fire_coax();
                        }
                    }
                    if (key === "a") {
                        turret.ai.handle_rotate_left();
                    } else if (key === "d") {
                        turret.ai.handle_rotate_right();
                    } else if (key === "f") {
                        // no calculated range for player
                        turret.ai.primary_weapon.ai.calculated_range = (
                            turret.ai.primary_weapon.ai.range
                        );
                        turret.ai.handle_fire();
                    }
                }
            } else {
                // ---- controls for walking around ------------
                let action = false;
                const speed = this.player.ai.get_calculated_speed();
                if (key === "w") {
                    this.player.world_coords[1] -= speed * this.time_passed_seconds;
                    this.player.rotation_angle = 0;
                    this.player.reset_image = true;
                    action = true;
                } else if (key === "s") {
                    this.player.world_coords[1] += speed * this.time_passed_seconds;
                    this.player.rotation_angle = 180;
                    this.player.reset_image = true;
                    action = true;
                } else if (key === "a") {
                    this.player.world_coords[0] -= speed * this.time_passed_seconds;
                    this.player.rotation_angle = 90;
                    this.player.reset_image = true;
                    action = true;
                } else if (key === "d") {
                    this.player.world_coords[0] += speed * this.time_passed_seconds;
                    this.player.rotation_angle = 270;
                    this.player.reset_image = true;
                    action = true;
                } else if (key === "f") {
                    // fire the gun
                    if (this.player.ai.primary_weapon !== null) {
                        this.player.ai.fire_player(
                            this.player.ai.primary_weapon, mouse_screen_coords
                        );
                    }
                    action = true;
                }

                if (action) {
                    this.player.ai.fatigue += (
                        this.player.ai.fatigue_add_rate * this.time_passed_seconds
                    );
                    this.player.ai.recent_noise_or_move = true;
                    this.player.ai.last_noise_or_move_time = this.world_seconds;
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    kill_all_nonplayer_humans(): void {
        // kill all nonplayer humans
        for (const b of this.grid_manager.get_objects_from_all_grid_squares(true, false)) {
            if (b.is_player === false) {
                b.ai.blood_pressure = 0;
            }
        }
        log.add_data("note", "world.kill_all_nonplayer_humans executed", true);
    }

    // ---------------------------------------------------------------------------
    process_add_remove_queue(): void {
        // processes the add and remove queues
        if (this.add_queue.length > 0) {
            for (const b of this.add_queue) {
                this.add_object(b);
            }
            this.add_queue = [];
        }

        if (this.remove_queue.length > 0) {
            for (const b of this.remove_queue) {
                this.remove_object(b);
            }
            this.remove_queue = [];
        }
    }

    // ---------------------------------------------------------------------------
    dismount_vehicle_occupants(vehicle: any): void {
        // clear every occupied seat. uses the human's own exit-vehicle task
        // when that memory is present, then makes sure the seat is empty.
        const crew = vehicle.ai && vehicle.ai.vehicle_crew;
        if (!crew) {
            return;
        }
        for (const role of crew) {
            if (!py_bool(role.role_occupied) || role.human == null) {
                continue;
            }
            const human = role.human;
            const ai = human.ai;
            const crew_task = ai && ai.memory ? ai.memory["task_vehicle_crew"] : null;
            if (
                ai
                && crew_task
                && crew_task["vehicle_role"] === role
                && typeof ai.switch_task_exit_vehicle === "function"
                && typeof ai.update_task_exit_vehicle === "function"
            ) {
                ai.switch_task_exit_vehicle();
                ai.update_task_exit_vehicle();
            }
            if (role.human !== null || py_bool(role.role_occupied)) {
                role.human = null;
                role.role_occupied = false;
                human.render = true;
                human.reset_image = true;
                if (ai && ai.memory) {
                    const still = ai.memory["task_vehicle_crew"];
                    if (still && still["vehicle_role"] === role) {
                        delete ai.memory["task_vehicle_crew"];
                    }
                    const task = ai.memory["current_task"];
                    if (task === "task_vehicle_crew" || task === "task_exit_vehicle") {
                        delete ai.memory["task_exit_vehicle"];
                        ai.memory["current_task"] = "";
                    }
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    process_exit_queue(): void {
        // process objects that need to leave the map

        for (const b of this.exit_queue) {
            let message = b.name + " has exited the world area";
            if (py_bool(b.is_human)) {
                message += "\n  - faction: " + b.ai.squad.faction;

                // exit vehicle

            }

            if (py_bool(b.is_vehicle)) {
                for (const c of b.ai.turrets) {
                    this.remove_queue.push(c);
                }

                for (const c of this.grid_manager.get_all_objects()) {
                    if (py_bool(c.is_hit_marker)) {
                        if (c.ai.hit_object === b) {
                            this.remove_queue.push(c);
                        }
                    }
                }

                // crew leave their seats before the vehicle is removed, so a
                // passenger is not left pointing at an object that is gone
                this.dismount_vehicle_occupants(b);

            }

            py_print(message);

            py_print("!!!! Process Exit Queue Needs a Rewrite !!!!! ");

            // remove from the world
            this.remove_queue.push(b);

            this.exited_object_count += 1;
        }

        // clear the queue
        this.exit_queue = [];
    }

    // ---------------------------------------------------------------------------
    remove_hit_markers(): void {
        // Remove hit marker objects from grid

        // if this is slow we could create our own wo_ category for hit markers
        for (const b of this.grid_manager.get_all_objects()) {
            if (py_bool(b.is_hit_marker)) {
                this.remove_queue.push(b);
            }
        }
    }

    // ---------------------------------------------------------------------------
    remove_object(world_object: any): void {
        // remove object from world.
        // !! note - objects should add themselves to the remove_queue instead of calling this directly

        world_object.in_world = false;

        // remove from grid square
        this.grid_manager.remove_object_from_world_grid(world_object);
    }

    // ------------------------------------------------------------------------------
    reset_all(): void {
        // resize all world_objects
        for (const b of this.grid_manager.get_all_objects()) {
            b.reset_image = true;
        }
    }

    // ---------------------------------------------------------------------------
    set_spawn_positions(): void {
        // sets initial tactical ai spawn positions
        let x_positive = 0;
        let x_negative = 0;
        let y_positive = 0;
        let y_negative = 0;

        for (const w of this.world_areas) {
            if (w.world_coords[0] > x_positive) {
                x_positive = w.world_coords[0];
            }
            if (w.world_coords[0] < x_negative) {
                x_negative = w.world_coords[0];
            }
            if (w.world_coords[1] > y_positive) {
                y_positive = w.world_coords[1];
            }
            if (w.world_coords[1] < y_negative) {
                y_negative = w.world_coords[1];
            }
        }

        // main offset past map extent + secondary-axis jitter
        // (same pattern as AIFactionTactical.get_reinforcement_spawn_location)
        const standoff_a = random.randint(6000, 12000);
        const standoff_b = random.randint(6000, 12000);
        const secondary_a = random.randint(-7000, 7000);
        const secondary_b = random.randint(-7000, 7000);

        // pick opposing axis, then assign factions to opposite sides
        let side_a: number[];
        let side_b: number[];
        if (random.randint(0, 1) === 0) {
            // east / west
            side_a = [-standoff_a + x_negative, secondary_a];
            side_b = [standoff_b + x_positive, secondary_b];
        } else {
            // north / south
            side_a = [secondary_a, -standoff_a + y_negative];
            side_b = [secondary_b, standoff_b + y_positive];
        }

        if (random.randint(0, 1) === 0) {
            this.tactical_ai["german"].spawn_location = side_a;
            this.tactical_ai["soviet"].spawn_location = side_b;
        } else {
            this.tactical_ai["german"].spawn_location = side_b;
            this.tactical_ai["soviet"].spawn_location = side_a;
        }
    }

    // ---------------------------------------------------------------------------
    spawn_hit_markers(): void {
        // Spawn hit markers on damaged or wrecked vehicles

        for (const b of this.grid_manager.get_all_objects()) {
            if (py_bool(b.is_vehicle) || py_bool(b.is_vehicle_wreck)) {
                for (const hit of b.ai.collision_log) {
                    const marker = world_builder.spawn_object(
                        this, b.world_coords, "hit_marker", true
                    );
                    marker.ai.setup(b, hit);
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    spawn_player(): boolean {
        // spawns player
        // ! note - this should be done after squads are created
        const candidates = [];
        for (const squad of this.tactical_ai[this.player_spawn_faction].squads) {
            py_extend(candidates, squad.members);
        }

        if (candidates.length > 0) {
            this.player = random.choice(candidates);
            this.player.is_player = true;
            if (py_bool(this.player.ai.in_vehicle())) {
                // pass
            } else {
                // same memory shape as AIHuman.switch_task_player_control.
                // current_task alone is not enough: update() treats a task
                // name that is missing from memory as unknown and thinks.
                this.player.ai.switch_task_player_control();
            }
            py_print("You are now " + this.player.name);
            return true;
        } else {
            log.add_data(
                "error",
                "world.spawn_player but there are no humans left in the world of the correct faction: "
                + this.player_spawn_faction,
                true,
            );
            return false;
        }
    }

    // ---------------------------------------------------------------------------
    start(): void {
        // performs world tasks necessary for a new world to start
        // called by world_builder.load_world()

        // precompute world_area locations
        log.add_data("note", "Computing World Area locations..", true);
        const threads = [];
        for (const area of this.world_areas) {
            const t = new Thread(() => {
                area.compute_locations();
            });
            threads.push(t);
            t.start();
        }

        // compute terrain values
        const terrain_thread = new Thread(() => {
            this.grid_manager.compute_terrain_values();
        });
        threads.push(terrain_thread);
        terrain_thread.start();

        // wait for threads to finish
        for (const t of threads) {
            t.join();
        }

        log.add_data("note", "Starting tactical AIs..", true);
        // set initial spawn points for each faction
        this.set_spawn_positions();
        // tactical_ai start. create squads, figure out initial coords, orders, etc
        for (const ai of Object.values(this.tactical_ai) as any[]) {
            ai.start();
        }

        // spawn player
        this.spawn_player();
    }

    // ---------------------------------------------------------------------------
    toggle_hit_markers(): void {
        // enable/disable hit markers
        if (py_bool(this.hit_markers)) {
            this.hit_markers = false;
            this.remove_hit_markers();
            log.add_data("note", "Removed hit markers", true);
        } else {
            this.hit_markers = true;
            this.spawn_hit_markers();
            log.add_data("note", "Spawned hit markers", true);
        }
    }

    // ---------------------------------------------------------------------------
    toggle_map(): void {
        // enable/disable map features

        if (py_bool(this.map_enabled)) {
            this.map_enabled = false;
            for (const b of this.grid_manager.get_all_objects()) {
                if (py_bool(b.is_map_pointer)) {
                    this.remove_queue.push(b);
                }
            }
        } else {
            this.map_enabled = true;
            py_print("map enabled :", "green= world area");

            for (const b of this.world_areas) {
                world_builder.spawn_map_pointer(this, b.world_coords, "normal");
            }
        }
    }

    // ---------------------------------------------------------------------------
    update(time_passed_seconds: any, fps: any): void {
        // Update world simulation state

        this.time_passed_seconds = time_passed_seconds;
        this.fps = fps;

        if (this.is_paused === false) {
            // world_seconds starts as the int 0. Adding a float dt promotes
            // it, and round() keeps that type, so 1.00 prints as "1.0".
            const previous = this.world_seconds;
            const dt = this.time_passed_seconds;
            const sum_is_float = py_is_float_field(this, "world_seconds")
                || !Number.isInteger(Number(previous))
                || !Number.isInteger(Number(dt));
            this.world_seconds = py_round(previous + dt, 2);
            if (sum_is_float) {
                py_mark_float(this, "world_seconds");
            }

            // cycle the text queue
            this.time_since_last_text_clear += this.time_passed_seconds;
            if (this.time_since_last_text_clear > this.text_queue_clear_rate) {
                this.time_since_last_text_clear = 0;
                if (this.text_queue.length > 0) {
                    py_list_pop(this.text_queue, 0);
                }
            }

            // update the world objects
            this.grid_manager.update_world_objects();

            // update world areas
            for (const b of this.world_areas) {
                b.update();
            }

            for (const ai of Object.values(this.tactical_ai) as any[]) {
                ai.update();
            }

            // update world menu -
            this.world_menu.update();

            if (py_bool(this.debug_mode)) {
                this.update_debug_info();
            }

            if (py_bool(this.display_vehicle_text)) {
                this.update_vehicle_text();
            }

            // check if anything is out of map bounds
            if (this.world_seconds - this.last_map_check > this.map_check_interval) {
                this.map_check_interval = random.randint(1, 10);
                this.last_map_check = this.world_seconds;
                this.check_map_bounds();

                // process anything that has exited
                this.process_exit_queue();
            }

            // add/remove objects to/from the world
            this.process_add_remove_queue();
        }
    }

    // ------------------------------------------------------------------------------
    update_debug_info(): void {
        // Update debug information display

        this.debug_text_queue = [];
        this.debug_text_queue.push("World scale: " + py_float_str(this.scale));
        this.debug_text_queue.push(
            "Grid Square Count: " + py_str(py_len(this.grid_manager.index_map))
        );
        this.debug_text_queue.push(
            "World Objects: " + py_str(py_len(this.grid_manager.get_all_objects()))
        );
        this.debug_text_queue.push(
            "World Objects that Update: " + py_str(py_len(this.grid_manager.get_all_wo_update()))
        );
        this.debug_text_queue.push(
            "Exited objects count: " + py_str(this.exited_object_count)
        );
        for (const weapon_name of Object.keys(this.weapon_use)) {
            const count = this.weapon_use[weapon_name];
            this.debug_text_queue.push(
                weapon_name + " use: " + py_str(count)
            );
        }
        this.debug_text_queue.push("Helmet bounces: " + py_str(this.helmet_bounces));
        this.debug_text_queue.push("Body armor bounces: " + py_str(this.body_armor_bounces));
        this.debug_text_queue.push("Medic Heals: " + py_str(this.medic_heals));
        this.debug_text_queue.push("Mechanic Fixes: " + py_str(this.mechanic_fixes));
        this.debug_text_queue.push("----- Player Stats -----");
        this.debug_text_queue.push("Player Name: " + this.player.name);
        this.debug_text_queue.push(
            "Player memory current task: " + this.player.ai.memory["current_task"]
        );
        this.debug_text_queue.push(
            "Player Scale Modifier: " + py_str(this.player.scale_modifier)
        );
        this.debug_text_queue.push(
            "Player World Coords: " + py_str(math_2d.get_round_vector_2(this.player.world_coords))
        );
        this.debug_text_queue.push(
            "Player Screen Coords: " + py_float_list_str(this.player.screen_coords)
        );
        this.debug_text_queue.push("Player altitude: " + py_str(this.player.altitude));
        this.debug_text_queue.push(
            "Player Fatigue: " + py_str_round(this.player.ai.fatigue, 1, py_is_float_field(this.player.ai, "fatigue"))
        );
        this.debug_text_queue.push(
            "Player Speed: " + py_float_str(this.player.ai.get_calculated_speed())
        );
        this.debug_text_queue.push(
            "Player building overlap count: " + py_str(py_len(this.player.ai.building_list))
        );
        this.debug_text_queue.push(
            "Terrain at player coords: " + py_str(this.player.grid_square.get_terrain_type(this.player.world_coords))
        );

        this.debug_text_queue.push("----- Faction Stats ------");
        for (const b of Object.values(this.tactical_ai) as any[]) {
            this.debug_text_queue.push(b.faction + " humans: " + py_str(py_len(b.allied_humans)));
            this.debug_text_queue.push(
                b.faction + " vehicles: " + py_str(py_len(b.allied_crewed_vehicles))
            );
        }

        // world area data
        for (const b of this.world_areas) {
            this.debug_text_queue.push(
                "Area "
                + b.name
                + " "
                + py_str(b.world_coords)
                + " is controlled by : "
                + b.faction
            );
        }
    }

    // ------------------------------------------------------------------------------
    update_vehicle_text(): void {
        // this is the vehicle HUD text. basically debug text
        // at the moment this is turned on from the vehicle context menu

        this.vehicle_text_queue = [];

        if (py_bool(this.player.ai.in_vehicle())) {
            const vehicle_role = this.player.ai.memory["task_vehicle_crew"]["vehicle_role"];
            const vehicle = vehicle_role.vehicle;
            this.vehicle_text_queue.push("Vehicle: " + vehicle.name);

            if (py_bool(vehicle_role.is_driver)) {
                // gauges
                this.vehicle_text_queue.push("Engines on: " + py_str(vehicle.ai.engines_on));
                this.vehicle_text_queue.push(
                    "Electrical system on: " + py_str(vehicle.ai.electrical_system_functioning)
                );
                const fuel = vehicle.ai.read_fuel_gauge();
                const current_fuel = fuel[0];
                const max_fuel = fuel[1];
                this.vehicle_text_queue.push("Fuel Gauge: " + py_str(current_fuel) + "/" + py_str(max_fuel));
                this.vehicle_text_queue.push(
                    "Speed: " + py_float_str(py_round(vehicle.ai.current_speed, 1))
                );

                this.vehicle_text_queue.push(
                    "max dynamic speed: " + py_float_str(py_round(vehicle.ai.max_dynamic_speed, 1)) + " current speed: " + py_float_str(py_round(vehicle.ai.current_speed, 1))
                );
                this.vehicle_text_queue.push(
                    "acceleration: " + py_float_str(vehicle.ai.acceleration)
                );
                this.vehicle_text_queue.push("throttle: " + py_str(vehicle.ai.throttle));
                this.vehicle_text_queue.push("brake: " + py_str(vehicle.ai.brake_power));
                this.vehicle_text_queue.push(
                    "wheel steering: " + py_str(vehicle.ai.wheel_steering)
                );

                // airplane specific
                if (py_bool(vehicle.is_airplane)) {
                    this.vehicle_text_queue.push(
                        "altitude: " + py_str_round(vehicle.altitude, 1)
                    );
                    this.vehicle_text_queue.push(
                        "rate of climb: " + py_str_round(vehicle.ai.rate_of_climb, 1, py_is_float_field(vehicle.ai, "rate_of_climb"))
                    );
                    this.vehicle_text_queue.push(
                        "ailerons: " + py_str_round(vehicle.ai.ailerons, 1)
                    );
                    this.vehicle_text_queue.push(
                        "elevator: " + py_str_round(vehicle.ai.elevator, 1)
                    );
                    this.vehicle_text_queue.push(
                        "rudder: " + py_str_round(vehicle.ai.rudder, 1)
                    );
                    this.vehicle_text_queue.push(
                        "flaps: " + py_str_round(vehicle.ai.flaps, 1)
                    );
                }
            }

            if (py_bool(vehicle_role.is_driver)) {
                for (const role of vehicle.ai.vehicle_crew) {
                    if (py_bool(role.role_occupied)) {
                        if (py_bool(role.is_gunner)) {
                            this.vehicle_text_queue.push(
                                "Gunner " + role.human.name + " Vehicle Targets: " + py_str(py_len(role.human.ai.vehicle_targets)) + " Action: " + py_str(role.human.ai.memory["task_vehicle_crew"]["current_action"])
                            );
                        }
                    }
                }
            }

            if (py_bool(vehicle_role.is_commander)) {
                for (const role of vehicle.ai.vehicle_crew) {
                    if (py_bool(role.role_occupied)) {
                        if (py_bool(role.is_gunner)) {
                            this.vehicle_text_queue.push(
                                "Gunner " + role.human.name + " Vehicle Targets: " + py_str(py_len(role.human.ai.vehicle_targets)) + " Action: " + py_str(role.human.ai.memory["task_vehicle_crew"]["current_action"])
                            );
                        }
                        if (py_bool(role.is_driver)) {
                            this.vehicle_text_queue.push(
                                "Driver " + role.human.name + ": " + py_str(role.human.ai.memory["task_vehicle_crew"]["current_action"])
                            );
                        }
                    }
                }
            }

            if (py_bool(vehicle_role.is_gunner)) {
                const turret = vehicle_role.turret;
                this.vehicle_text_queue.push(
                    "Vehicle angle: " + py_float_str(vehicle.rotation_angle)
                );
                this.vehicle_text_queue.push("Turret angle: " + py_float_str(turret.rotation_angle));

                if (py_bool(turret.ai.primary_weapon)) {
                    this.vehicle_text_queue.push("");
                    const weapon = turret.ai.primary_weapon;
                    this.vehicle_text_queue.push("Weapon: " + weapon.name);
                    if (py_bool(weapon.ai.action_jammed)) {
                        this.vehicle_text_queue.push(" - action jammed");
                    }
                    if (py_bool(weapon.ai.damaged)) {
                        this.vehicle_text_queue.push(" - damaged");
                    }
                    const ammo = this.player.ai.check_ammo(weapon, vehicle);
                    const ammo_gun = ammo[0];
                    const ammo_inventory = ammo[1];
                    this.vehicle_text_queue.push(
                        " - ammo " + py_str(ammo_gun) + "/" + py_str(ammo_inventory)
                    );
                }

                if (py_bool(turret.ai.coaxial_weapon)) {
                    this.vehicle_text_queue.push("");
                    const weapon = turret.ai.coaxial_weapon;
                    this.vehicle_text_queue.push("Weapon: " + weapon.name);
                    if (py_bool(weapon.ai.action_jammed)) {
                        this.vehicle_text_queue.push(" - action jammed");
                    }
                    if (py_bool(weapon.ai.damaged)) {
                        this.vehicle_text_queue.push(" - damaged");
                    }
                    const ammo = this.player.ai.check_ammo(weapon, vehicle);
                    const ammo_gun = ammo[0];
                    const ammo_inventory = ammo[1];
                    this.vehicle_text_queue.push(
                        " - ammo " + py_str(ammo_gun) + "/" + py_str(ammo_inventory)
                    );
                }
            }
        }
    }

    // ------------------------------------------------------------------------------
    zoom_out(): void {
        // zoom out (see more of the world)
        const idx = zoom_index(this.zoom_levels, this.scale);
        if (idx > 0) {
            this.scale = this.zoom_levels[idx - 1];
            this.reset_all();
        }
    }

    // ------------------------------------------------------------------------------
    zoom_in(): void {
        // zoom in (see less of the world)
        const idx = zoom_index(this.zoom_levels, this.scale);
        if (idx < this.zoom_levels.length - 1) {
            this.scale = this.zoom_levels[idx + 1];
            this.reset_all();
        }
    }
}
