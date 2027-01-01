/**
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * The world class should handle all of the world logic and world objects.
 * It should not have any specific graphic engine code (pygame, etc)
 *
 */

import * as random from "../ts_compat/random.js";
import { py_float_str, py_is_float_field, py_round, py_str, py_str_round } from "../ts_compat/py_runtime.js";

import { World_Menu } from "./world_menu.js";
import * as math_2d from "./math_2d.js";
import * as world_builder from "./world_builder.js";
import * as log from "./log.js";
import { AIFactionTactical } from "../ai/ai_faction_tactical.js";
import { TREE_IDENTITIES } from "./tree_identities.js";
import { GROUND_DECOR_IDENTITIES } from "./ground_identities.js";
import * as world_radio from "./world_radio.js";
import { WorldGridManager } from "./world_grid_manager.js";
import * as self_debug_world from "./self_debug_world.js";
import { VehicleCrewAction } from "../ai/ai_human_vehicle_crew_action.js";
import * as wall_materials from "./wall_materials.js";
import * as weather from "./weather.js";
void self_debug_world;
void VehicleCrewAction;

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
            throw new Error("threads can only be started once");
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
            throw new Error("cannot join thread before it is started");
        }
    }
}

function format_float_list(coords: any): string {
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
    ...TREE_IDENTITIES,
    "main_road",
    "main_road_t",
    "main_road_cross",
    "main_road_end",
    "dirt_road",
    "dirt_road_t",
    "dirt_road_cross",
    "dirt_road_end",
    "dirt_road_join",
    "country_track",
    "country_track_t",
    "country_track_cross",
    "country_track_end",
    "country_track_join",
    "concrete_square",
    "grid_50_foot",
    "field_plowed",
    "field_stubble",
    "field_pasture",
    "wooden_fence",
    "barbed_wire_fence",
    "haystack",
    "airfield_grass",
    "airfield_grass_b",
    "airfield_grass_c",
    "airfield_worn_track",
    "airfield_worn_track_b",
    "airfield_worn_track_c",
    "airfield_gravel",
    "airfield_gravel_b",
    "airfield_gravel_c",
    "landing_t",
    "slit_trench",
    "revetment_fighter",
    "revetment_twin",
    "flak_pit_light",
    "flak_pit_heavy",
    "camo_net",
    "windsock",
    ...GROUND_DECOR_IDENTITIES,
]);

function object_can_leave_map(b: any): boolean {
    // loose world objects can cross the map edge. shots, smoke, buildings,
    // turrets, and the terrain the map is made of cannot.
    if (b == null || b.world_coords == null) {
        return false;
    }
    if (
        b.is_projectile
        || b.is_ground_texture
        || b.is_building
        || b.is_particle_effect
        || b.is_map_pointer
        || b.is_turret
        || b.is_hit_marker
    ) {
        return false;
    }
    if (MAP_FIXTURE_IDENTITIES.has(b.world_builder_identity)) {
        return false;
    }
    return true;
}

function zoom_index(levels: number[], scale: number): number {
    // Half-to-even to 3 decimals, then the nearest level on a miss.
    // A distance tie keeps the earlier index.
    const rounded = py_round(scale, 3);
    const found = levels.indexOf(rounded);
    if (found !== -1) {
        return found;
    }
    let best = 0;
    let best_distance = Math.abs(levels[0] - scale);
    for (let i = 1; i < levels.length; i++) {
        const distance = Math.abs(levels[i] - scale);
        if (distance < best_distance) {
            best = i;
            best_distance = distance;
        }
    }
    return best;
}

export function he_peak_blast_power(he_filler_grams: any): number {
    // Hopkinson-Cranz scaling: peak overpressure follows the cube root of
    // charge mass. Anchored so 100 g TNT-equivalent (a hand grenade or a
    // 45-50 mm HE shell) peaks at 100, a kill on a standing man.
    // 15-20 mm (~4-10 g) peaks near 34-46 and only wounds a man at the burst.
    // 75-88 mm (~650-950 g) peaks near 187-212. 122 mm (3600 g) peaks near 330.
    const filler = Number(he_filler_grams) || 0;
    if (filler <= 0) {
        return 100;
    }
    return 100 * Math.pow(filler / 100, 1 / 3);
}

export function he_fragment_pen_scale(he_filler_grams: any): number {
    // Shell splinters keep the grenade "shrapnel" row and scale its
    // penetration with the same cube-root of filler. Grenades pass 0 and
    // stay at 1. The clamp keeps 15 mm fragments able to wound unarmored
    // men and keeps 122 mm fragments from acting like armor-piercing shot.
    const filler = Number(he_filler_grams) || 0;
    if (filler <= 0) {
        return 1;
    }
    const scale = Math.pow(filler / 100, 1 / 3);
    if (scale < 0.5) {
        return 0.5;
    }
    if (scale > 2.5) {
        return 2.5;
    }
    return scale;
}

export function explosion_power(
    distance: any,
    explosion_radius: any,
    lethal_radius: any = null,
    edge_power: any = 0,
    he_filler_grams: any = 0,
): number {
    // blast power at distance. 100 is a kill on a standing man. 0 is outside the burst.
    //
    // With no lethal radius the power falls in a straight line from the peak
    // at the center to 0 at explosion_radius. Cannon shells with
    // he_filler_grams > 0 use he_peak_blast_power. Callers that omit filler
    // keep the old peak of 100.
    //
    // A grenade passes a lethal radius. Inside it the power stays 100. From
    // there it falls to edge_power at explosion_radius, which is the casualty
    // edge, not a scratch.
    if (explosion_radius <= 0 || distance >= explosion_radius) {
        return 0;
    }
    if (lethal_radius === null || lethal_radius <= 0 || lethal_radius >= explosion_radius) {
        const peak = he_peak_blast_power(he_filler_grams);
        return peak * (1 - (distance / explosion_radius));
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
    pending_decal_cleanup: Set<any>;
    last_decal_cleanup_seconds: number;
    decal_cleanup_interval: number;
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
    month: number;
    temperature_c: number;
    wind_direction_deg: number;
    wind_speed_kmh: number;
    weather_ready: boolean;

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

        // finished tank_tracks / dirt / other wait-until-hidden decals.
        // they leave the per-tick update list and are swept on a slow timer.
        this.pending_decal_cleanup = new Set();
        this.last_decal_cleanup_seconds = 0;
        this.decal_cleanup_interval = 0.5;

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

        // month, temperature, and wind. battle load overwrites these.
        const start_weather = weather.default_weather();
        this.month = start_weather.month;
        this.temperature_c = start_weather.temperature_c;
        this.wind_direction_deg = start_weather.wind_direction_deg;
        this.wind_speed_kmh = start_weather.wind_speed_kmh;
        this.weather_ready = false;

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

    activate_context_menu(): void {
        // called when player hits tab, activates a menu based on the context

        if (this.world_menu.active_menu === "none") {
            if (this.player.ai.in_vehicle()) {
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

    add_object(world_object: any): void {
        // add object to the world
        // !! NOTE this should not be called by objects directly. use the add_queue instead

        // reset the image so that the graphics engine can make sure it matches the current view scale
        world_object.reset_image = true;

        world_object.in_world = true;

        // Buildings keep the pose they spawn with. Bake wall circles once
        // here, after map load has applied the final rotation.
        if (world_object.bounding_circles && world_object.bounding_circles.length > 0) {
            math_2d.bake_building_wall_circles(world_object);
        }

        // init the grid square
        this.grid_manager.update_wo_object_square(world_object);

        // set or reset spawn time in world_seconds
        world_object.spawn_time = this.world_seconds;
    }

    blast_cover_scale(burst: number[], target: number[], cover: any[]): number {
        // Walls between the burst and the target cut blast by material.
        let scale = 1;
        for (let i = 0; i < cover.length; i++) {
            const wall = cover[i];
            if (!wall_materials.object_has_wall(wall)) {
                continue;
            }
            if (math_2d.wall_lies_between(burst, target, wall)) {
                scale = scale * wall_materials.wall_blast_factor(wall);
            }
        }
        return scale;
    }

    check_collision_return_object(
        collider: any, ignore_list: any, objects: any, consider_prone: boolean = false
    ): any {
        // collision check. returns colliding object or None
        // note - this no longer hands out collision events

        // collider - worldobject doing the colliding
        // ignore_list - list of objects to ignore
        // objects - array of objects to check collision against

        // note - this function skips collision on disabled vehicles
        let collided = math_2d.checkCollisionCircleOneResult(
            collider, objects, ignore_list
        );
        if (collided !== null) {
            if (collided.is_human) {
                if (collided.ai.in_vehicle()) {
                    collided = collided.ai.memory["task_vehicle_crew"][
                        "vehicle_role"
                    ].vehicle;
                } else {
                    // check if object misses due to prone
                    if (consider_prone && collided.ai.prone) {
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

    check_object_exists(wo_obj: any): boolean {
        // returns a bool as to whether the object is in the world

        if (this.add_queue.includes(wo_obj)) {
            log.add_data(
                "debug",
                "check_object_exists on object: " + wo_obj.name + " in add_queue",
                true,
            );
            return false;
        }

        if (wo_obj.grid_square) {
            if (!wo_obj.grid_square.wo_objects.includes(wo_obj)) {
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

        if (this.remove_queue.includes(wo_obj)) {
            log.add_data(
                "debug",
                "check_object_exists on object: " + wo_obj.name + " in remove_queue",
                true,
            );
            return false;
        } else if (this.exit_queue.includes(wo_obj)) {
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
        visual_caliber: any = 0,
        he_filler_grams: any = 0,
    ): void {
        // create a explosion that deals damage
        // originator - the ai_human that fired the weapon
        // weaponName - the weapon that created the explosion
        // fragment_range - how far splinters travel, in game units.
        //   None keeps the short cannon-shell cloud.
        // lethal_radius, edge_power - grenade blast curve. see explosion_power.
        // he_filler_grams - TNT-equivalent filler. 0 keeps peak blast 100
        //   and grenade-weight splinters.

        // damage objects within damage radius
        const possible = this.grid_manager.get_objects_from_grid_squares_near_world_coords(
            world_coords, explosion_radius, true, true
        );

        const cover = this.grid_manager.scan_nearby_buildings(
            world_coords, explosion_radius
        );

        for (const b of possible) {
            const distance = math_2d.get_distance(world_coords, b.world_coords);
            if (distance < explosion_radius) {
                let power = explosion_power(
                    distance, explosion_radius, lethal_radius, edge_power, he_filler_grams
                );
                power = power * this.blast_cover_scale(world_coords, b.world_coords, cover);
                if (b.is_human && !b.ai.in_vehicle()) {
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
                if (b.is_vehicle) {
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
                he_filler_grams,
            );
        }

        // spawn effects
        world_builder.spawn_object(this, world_coords, "dirt", true);
        world_builder.spawn_explosion_and_fire(
            this, world_coords, fire_duration, smoke_duration,
            explosion_radius, visual_caliber,
        );
        if (world_builder.explosion_visual_tier(explosion_radius, visual_caliber) === "large") {
            world_builder.spawn_scorch_marks(this, world_coords, 2);
        }
    }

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
                if (hit.is_vehicle) {
                    hit.ai.handle_hit_with_flame();
                } else if (hit.is_human) {
                    if (hit.ai.memory["current_task"] !== "task_vehicle_crew") {
                        hit.ai.handle_hit_with_flame();
                    }
                }
            }
        }
    }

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

        if (obj.is_turret) {
            if (obj.ai.vehicle !== null) {
                // reset to (any) human that is crewing the vehicle
                for (const role of obj.ai.vehicle.ai.vehicle_crew) {
                    if (role.role_occupied) {
                        obj = role.human;
                        break;
                    }
                }
            }
        }

        // this should always be true at this point
        if (obj.is_human) {
            if (this.friendly_fire === false) {
                ignore_list.push(...obj.ai.squad.faction_tactical.allied_humans);
            } else if (this.friendly_fire_squad === false) {
                // just add the squad
                ignore_list.push(...obj.ai.squad.members);
            }

            if (this.friendly_fire_vehicle === false) {
                ignore_list.push(...obj.ai.squad.faction_tactical.allied_crewed_vehicles);
            }

            if (obj.is_player) {
                // pass
            }

            if (obj.ai.in_vehicle()) {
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
                    if (b.role_occupied) {
                        ignore_list.push(b.human);
                    }
                }
            }

            if (obj.ai.in_building) {
                // A soldier inside is assumed to find a window, so a shot
                // from inside ignores that building's own walls. Walls of
                // every other building still count.
                ignore_list.push(...obj.ai.building_list);
            }
        } else {
            log.add_data(
                "error", "world.generate_ignore_list obj is not human" + obj.name, true
            );
        }

        return ignore_list;
    }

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

            if (b.ai.vehicle_disabled) {
                continue;
            }

            // first check if its full
            if (b.ai.check_if_vehicle_is_full()) {
                continue;
            }

            if (b.is_airplane && human.ai.is_pilot === false) {
                continue;
            }

            if (b.ai.requires_afv_training && human.ai.is_afv_trained === false) {
                continue;
            }

            // factions
            for (const role of b.ai.vehicle_crew) {
                if (role.role_occupied) {
                    if (role.human.ai.squad.faction !== human.ai.squad.faction) {
                        acceptable = false;
                    }
                }
            }

            // skip non-transport vehicles out of ammo
            if (b.ai.vehicle_out_of_ammo && b.ai.is_transport === false) {
                acceptable = false;
            }

            if (acceptable) {
                const d = math_2d.get_distance(human.world_coords, b.world_coords);
                if (d < best_distance) {
                    best_distance = d;
                    best_object = b;
                }
            }
        }

        return best_object;
    }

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

    handle_keydown(key: any, mouse_screen_coords: any = null): void {
        // handle keydown events. called by graphics engine
        // these are for one off (not repeating) key presses

        this.world_menu.handle_input(key);

        if (this.player.ai.in_vehicle()) {
            if (this.player.ai.memory["task_vehicle_crew"][
                "vehicle_role"
            ].vehicle.is_airplane) {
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

        if (this.world_menu.active_menu !== "debug") {
            if (key === "[") {
                this.zoom_out();
            }

            if (key === "]") {
                this.zoom_in();
            }
        }
    }

    handle_key_press(key: any, mouse_screen_coords: any = null): void {
        // handle key press
        // these are for key presses that can be continuous

        // stop player from moving when dead
        if (this.player.ai.blood_pressure > 0) {
            // key press is when a key is held down
            // key - string  example 'w'
            if (this.player.ai.in_vehicle()) {
                const role = this.player.ai.memory["task_vehicle_crew"]["vehicle_role"];
                const vehicle = role.vehicle;
                const turret = role.turret;

                if (role.is_driver) {
                    if (vehicle.is_airplane) {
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
                }
                // A dual-role pilot is both driver and gunner. Flight keys stay
                // on the driver path; F still fires the assigned turret.
                if (role.is_gunner) {
                    if (role.is_driver === false && key === "w") {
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
                    if (key === "s" && (role.is_driver === false || vehicle.is_airplane === false)) {
                        if (turret !== null && turret.ai.coaxial_weapon) {
                            // no calculated range for player
                            turret.ai.coaxial_weapon.ai.calculated_range = (
                                turret.ai.coaxial_weapon.ai.range
                            );
                            turret.ai.handle_fire_coax();
                        }
                    }
                    if (role.is_driver === false && key === "a") {
                        turret.ai.handle_rotate_left();
                    } else if (role.is_driver === false && key === "d") {
                        turret.ai.handle_rotate_right();
                    } else if (key === "f") {
                        // no calculated range for player
                        turret.ai.primary_weapon.ai.calculated_range = (
                            turret.ai.primary_weapon.ai.range
                        );
                        turret.ai.handle_fire();
                        // airplane pilots keep S for the elevator, so F also
                        // fires the coaxial battery on a dual-role seat
                        if (role.is_driver && vehicle.is_airplane && turret.ai.coaxial_weapon) {
                            turret.ai.coaxial_weapon.ai.calculated_range = (
                                turret.ai.coaxial_weapon.ai.range
                            );
                            turret.ai.handle_fire_coax();
                        }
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

    kill_all_nonplayer_humans(): void {
        // kill all nonplayer humans
        for (const b of this.grid_manager.get_objects_from_all_grid_squares(true, false)) {
            if (b.is_player === false) {
                b.ai.blood_pressure = 0;
            }
        }
        log.add_data("note", "world.kill_all_nonplayer_humans executed", true);
    }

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

    dismount_vehicle_occupants(vehicle: any): void {
        // clear every occupied seat. uses the human's own exit-vehicle task
        // when that memory is present, then makes sure the seat is empty.
        const crew = vehicle.ai && vehicle.ai.vehicle_crew;
        if (!crew) {
            return;
        }
        for (const role of crew) {
            if (!role.role_occupied || role.human == null) {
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
            if (role.human !== null || role.role_occupied) {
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

    process_exit_queue(): void {
        // process objects that need to leave the map

        for (const b of this.exit_queue) {
            let message = b.name + " has exited the world area";
            if (b.is_human) {
                message += "\n  - faction: " + b.ai.squad.faction;

                // exit vehicle

            }

            if (b.is_vehicle) {
                for (const c of b.ai.turrets) {
                    this.remove_queue.push(c);
                }

                for (const c of this.grid_manager.get_all_objects()) {
                    if (c.is_hit_marker) {
                        if (c.ai.hit_object === b) {
                            this.remove_queue.push(c);
                        }
                    }
                }

                // crew leave their seats before the vehicle is removed, so a
                // passenger is not left pointing at an object that is gone
                this.dismount_vehicle_occupants(b);

            }

            console.log(message);

            console.log("!!!! Process Exit Queue Needs a Rewrite !!!!! ");

            // remove from the world
            this.remove_queue.push(b);

            this.exited_object_count += 1;
        }

        // clear the queue
        this.exit_queue = [];
    }

    remove_hit_markers(): void {
        // Remove hit marker objects from grid

        // if this is slow we could create our own wo_ category for hit markers
        for (const b of this.grid_manager.get_all_objects()) {
            if (b.is_hit_marker) {
                this.remove_queue.push(b);
            }
        }
    }

    remove_object(world_object: any): void {
        // remove object from world.
        // !! note - objects should add themselves to the remove_queue instead of calling this directly

        world_object.in_world = false;

        this.pending_decal_cleanup.delete(world_object);

        // remove from grid square
        this.grid_manager.remove_object_from_world_grid(world_object);
    }

    sweep_pending_decal_cleanup(): void {
        // Drop finished decals that are off-screen or below their zoom floor.
        // Visible on-screen marks stay until a later sweep.
        if (this.pending_decal_cleanup.size === 0) {
            return;
        }
        const finished = [];
        for (const wo of this.pending_decal_cleanup) {
            if (wo.in_world === false || wo.grid_square === null) {
                finished.push(wo);
                continue;
            }
            if (wo.grid_square.visible === false ||
                this.scale < wo.minimum_visible_scale) {
                wo.wo_stop();
                finished.push(wo);
            }
        }
        for (let i = 0; i < finished.length; i++) {
            this.pending_decal_cleanup.delete(finished[i]);
        }
    }

    reset_all(): void {
        // resize all world_objects
        for (const b of this.grid_manager.get_all_objects()) {
            b.reset_image = true;
        }
    }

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
        let airport_map = false;
        for (const w of this.world_areas) {
            if (w.area_type === "airport") {
                airport_map = true;
                break;
            }
        }
        // Airport fights start closer so the attackers reach the field
        // without a long empty approach. Other maps keep the old standoff.
        const standoff_a = airport_map ? random.randint(2800, 4800) : random.randint(6000, 12000);
        const standoff_b = airport_map ? random.randint(2800, 4800) : random.randint(6000, 12000);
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

    spawn_hit_markers(): void {
        // Spawn hit markers on damaged or wrecked vehicles

        for (const b of this.grid_manager.get_all_objects()) {
            if (b.is_vehicle || b.is_vehicle_wreck) {
                for (const hit of b.ai.collision_log) {
                    const marker = world_builder.spawn_object(
                        this, b.world_coords, "hit_marker", true
                    );
                    marker.ai.setup(b, hit);
                }
            }
        }
    }

    spawn_player(): boolean {
        // spawns player
        // ! note - this should be done after squads are created
        const candidates = [];
        for (const squad of this.tactical_ai[this.player_spawn_faction].squads) {
            candidates.push(...squad.members);
        }

        if (candidates.length === 0) {
            // Airport maps can have no civilians. An AI test still needs a
            // camera body, so use any living soldier rather than leaving
            // world.player null.
            for (const faction of Object.keys(this.tactical_ai)) {
                for (const squad of this.tactical_ai[faction].squads) {
                    candidates.push(...squad.members);
                }
            }
        }

        if (candidates.length > 0) {
            this.player = random.choice(candidates);
            this.player.is_player = true;
            if (this.player.ai.in_vehicle()) {
                // pass
            } else {
                // same memory shape as AIHuman.switch_task_player_control.
                // current_task alone is not enough: update() treats a task
                // name that is missing from memory as unknown and thinks.
                this.player.ai.switch_task_player_control();
            }
            console.log("You are now " + this.player.name);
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

        this.spawn_player();
    }

    toggle_hit_markers(): void {
        // enable/disable hit markers
        if (this.hit_markers) {
            this.hit_markers = false;
            this.remove_hit_markers();
            log.add_data("note", "Removed hit markers", true);
        } else {
            this.hit_markers = true;
            this.spawn_hit_markers();
            log.add_data("note", "Spawned hit markers", true);
        }
    }

    toggle_map(): void {
        // enable/disable map features

        if (this.map_enabled) {
            this.map_enabled = false;
            for (const b of this.grid_manager.get_all_objects()) {
                if (b.is_map_pointer) {
                    this.remove_queue.push(b);
                }
            }
        } else {
            this.map_enabled = true;
            console.log("map enabled :", "green= world area");

            for (const b of this.world_areas) {
                world_builder.spawn_map_pointer(this, b.world_coords, "normal");
            }
        }
    }

    update(time_passed_seconds: any, fps: any): void {
        // Update world simulation state

        this.time_passed_seconds = time_passed_seconds;
        this.fps = fps;

        if (this.is_paused === false) {
            // Keep full precision so game time tracks elapsed dt at any
            // frame rate. Display paths round when they show the clock.
            this.world_seconds += this.time_passed_seconds;

            // cycle the text queue
            this.time_since_last_text_clear += this.time_passed_seconds;
            if (this.time_since_last_text_clear > this.text_queue_clear_rate) {
                this.time_since_last_text_clear = 0;
                if (this.text_queue.length > 0) {
                    this.text_queue.shift();
                }
            }

            this.grid_manager.update_world_objects();

            // finished decals no longer tick every frame. sweep them slowly
            // so off-screen / zoomed-out marks still leave the world.
            if (this.world_seconds - this.last_decal_cleanup_seconds >= this.decal_cleanup_interval) {
                this.last_decal_cleanup_seconds = this.world_seconds;
                this.sweep_pending_decal_cleanup();
            }

            // update world areas
            for (const b of this.world_areas) {
                b.update();
            }

            for (const ai of Object.values(this.tactical_ai) as any[]) {
                ai.update();
            }

            this.world_menu.update();

            if (this.debug_mode) {
                this.update_debug_info();
            }

            if (this.display_vehicle_text) {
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

    update_debug_info(): void {
        // Update debug information display

        this.debug_text_queue = [];
        this.debug_text_queue.push("World scale: " + py_float_str(this.scale));
        this.debug_text_queue.push(weather.format_weather_debug_line(this));
        this.debug_text_queue.push(
            "Grid Square Count: " + this.grid_manager.index_map.size
        );
        this.debug_text_queue.push(
            "World Objects: " + this.grid_manager.get_all_objects().length
        );
        this.debug_text_queue.push(
            "World Objects that Update: " + this.grid_manager.get_all_wo_update().length
        );
        this.debug_text_queue.push(
            "Exited objects count: " + this.exited_object_count
        );
        for (const weapon_name of Object.keys(this.weapon_use)) {
            const count = this.weapon_use[weapon_name];
            this.debug_text_queue.push(
                weapon_name + " use: " + count
            );
        }
        this.debug_text_queue.push("Helmet bounces: " + this.helmet_bounces);
        this.debug_text_queue.push("Body armor bounces: " + this.body_armor_bounces);
        this.debug_text_queue.push("Medic Heals: " + this.medic_heals);
        this.debug_text_queue.push("Mechanic Fixes: " + this.mechanic_fixes);
        this.debug_text_queue.push("----- Player Stats -----");
        this.debug_text_queue.push("Player Name: " + this.player.name);
        this.debug_text_queue.push(
            "Player memory current task: " + this.player.ai.memory["current_task"]
        );
        this.debug_text_queue.push(
            "Player Scale Modifier: " + this.player.scale_modifier
        );
        this.debug_text_queue.push(
            "Player World Coords: " + py_str(math_2d.get_round_vector_2(this.player.world_coords))
        );
        this.debug_text_queue.push(
            "Player Screen Coords: " + format_float_list(this.player.screen_coords)
        );
        this.debug_text_queue.push("Player altitude: " + this.player.altitude);
        this.debug_text_queue.push(
            "Player Fatigue: " + py_str_round(this.player.ai.fatigue, 1, py_is_float_field(this.player.ai, "fatigue"))
        );
        this.debug_text_queue.push(
            "Player Speed: " + py_float_str(this.player.ai.get_calculated_speed())
        );
        this.debug_text_queue.push(
            "Player building overlap count: " + this.player.ai.building_list.length
        );
        this.debug_text_queue.push(
            "Terrain at player coords: " + this.player.grid_square.get_terrain_type(this.player.world_coords)
        );

        this.debug_text_queue.push("----- Faction Stats ------");
        for (const b of Object.values(this.tactical_ai) as any[]) {
            this.debug_text_queue.push(b.faction + " humans: " + b.allied_humans.length);
            this.debug_text_queue.push(
                b.faction + " vehicles: " + b.allied_crewed_vehicles.length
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

    update_vehicle_text(): void {
        // this is the vehicle HUD text. basically debug text
        // at the moment this is turned on from the vehicle context menu

        this.vehicle_text_queue = [];

        if (this.player.ai.in_vehicle()) {
            const vehicle_role = this.player.ai.memory["task_vehicle_crew"]["vehicle_role"];
            const vehicle = vehicle_role.vehicle;
            this.vehicle_text_queue.push("Vehicle: " + vehicle.name);

            if (vehicle_role.is_driver) {
                // gauges
                this.vehicle_text_queue.push("Engines on: " + (vehicle.ai.engines_on ? "True" : "False"));
                this.vehicle_text_queue.push(
                    "Electrical system on: " + (vehicle.ai.electrical_system_functioning ? "True" : "False")
                );
                const fuel = vehicle.ai.read_fuel_gauge();
                const current_fuel = fuel[0];
                const max_fuel = fuel[1];
                this.vehicle_text_queue.push("Fuel Gauge: " + current_fuel + "/" + max_fuel);
                this.vehicle_text_queue.push(
                    "Speed: " + py_float_str(py_round(vehicle.ai.current_speed, 1))
                );

                this.vehicle_text_queue.push(
                    "max dynamic speed: " + py_float_str(py_round(vehicle.ai.max_dynamic_speed, 1)) + " current speed: " + py_float_str(py_round(vehicle.ai.current_speed, 1))
                );
                this.vehicle_text_queue.push(
                    "acceleration: " + py_float_str(vehicle.ai.acceleration)
                );
                this.vehicle_text_queue.push("throttle: " + vehicle.ai.throttle);
                this.vehicle_text_queue.push("brake: " + vehicle.ai.brake_power);
                this.vehicle_text_queue.push(
                    "wheel steering: " + vehicle.ai.wheel_steering
                );

                // airplane specific
                if (vehicle.is_airplane) {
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

            if (vehicle_role.is_driver) {
                for (const role of vehicle.ai.vehicle_crew) {
                    if (role.role_occupied) {
                        if (role.is_gunner) {
                            this.vehicle_text_queue.push(
                                "Gunner " + role.human.name + " Vehicle Targets: " + role.human.ai.vehicle_targets.length + " Action: " + role.human.ai.memory["task_vehicle_crew"]["current_action"]
                            );
                        }
                    }
                }
            }

            if (vehicle_role.is_commander) {
                for (const role of vehicle.ai.vehicle_crew) {
                    if (role.role_occupied) {
                        if (role.is_gunner) {
                            this.vehicle_text_queue.push(
                                "Gunner " + role.human.name + " Vehicle Targets: " + role.human.ai.vehicle_targets.length + " Action: " + role.human.ai.memory["task_vehicle_crew"]["current_action"]
                            );
                        }
                        if (role.is_driver) {
                            this.vehicle_text_queue.push(
                                "Driver " + role.human.name + ": " + role.human.ai.memory["task_vehicle_crew"]["current_action"]
                            );
                        }
                    }
                }
            }

            if (vehicle_role.is_gunner) {
                const turret = vehicle_role.turret;
                this.vehicle_text_queue.push(
                    "Vehicle angle: " + py_float_str(vehicle.rotation_angle)
                );
                this.vehicle_text_queue.push("Turret angle: " + py_float_str(turret.rotation_angle));

                if (turret.ai.primary_weapon) {
                    this.vehicle_text_queue.push("");
                    const weapon = turret.ai.primary_weapon;
                    this.vehicle_text_queue.push("Weapon: " + weapon.name);
                    if (weapon.ai.action_jammed) {
                        this.vehicle_text_queue.push(" - action jammed");
                    }
                    if (weapon.ai.damaged) {
                        this.vehicle_text_queue.push(" - damaged");
                    }
                    const ammo = this.player.ai.check_ammo(weapon, vehicle);
                    const ammo_gun = ammo[0];
                    const ammo_inventory = ammo[1];
                    this.vehicle_text_queue.push(
                        " - ammo " + ammo_gun + "/" + ammo_inventory
                    );
                }

                if (turret.ai.coaxial_weapon) {
                    this.vehicle_text_queue.push("");
                    const weapon = turret.ai.coaxial_weapon;
                    this.vehicle_text_queue.push("Weapon: " + weapon.name);
                    if (weapon.ai.action_jammed) {
                        this.vehicle_text_queue.push(" - action jammed");
                    }
                    if (weapon.ai.damaged) {
                        this.vehicle_text_queue.push(" - damaged");
                    }
                    const ammo = this.player.ai.check_ammo(weapon, vehicle);
                    const ammo_gun = ammo[0];
                    const ammo_inventory = ammo[1];
                    this.vehicle_text_queue.push(
                        " - ammo " + ammo_gun + "/" + ammo_inventory
                    );
                }
            }
        }
    }

    zoom_out(): void {
        // zoom out (see more of the world)
        const idx = zoom_index(this.zoom_levels, this.scale);
        if (idx > 0) {
            this.scale = this.zoom_levels[idx - 1];
            this.reset_all();
        }
    }

    zoom_in(): void {
        // zoom in (see less of the world)
        const idx = zoom_index(this.zoom_levels, this.scale);
        if (idx < this.zoom_levels.length - 1) {
            this.scale = this.zoom_levels[idx + 1];
            this.reset_all();
        }
    }
}
