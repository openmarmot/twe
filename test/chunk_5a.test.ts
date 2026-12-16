/**
 * Parity for chunk 5A (engine/world.py).
 * test/generate_chunk_5a_fixtures.py runs the Python world and writes
 * test/fixtures/chunk_5a.json. This file repeats that seed and those calls.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AISquad } from "../code/ai/ai_squad.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as name_gen from "../code/engine/name_gen.js";
import { World, explosion_power } from "../code/engine/world.js";
import { WorldArea } from "../code/engine/world_area.js";
import * as world_builder from "../code/engine/world_builder.js";
import { py_mapping_get } from "../code/ts_compat/py_runtime.js";
import * as random from "../code/ts_compat/random.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_5a.json", "utf8"));

const SCENARIO_SEED = 51501;
const NAME_SEED = 77001;

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
        return true;
    }
    const diff = Math.abs(actual - expected);
    const scale = Math.max(Math.abs(actual), Math.abs(expected), 1);
    return diff <= 1e-6 || diff <= 1e-9 * scale;
}

function deepEqual(actual: any, expected: any, pathName: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", pathName);
        assert.ok(near(actual, expected), pathName + " " + actual + " vs " + expected);
        return;
    }
    if (typeof expected === "boolean" || typeof expected === "string" || expected === null) {
        assert.equal(actual, expected, pathName);
        return;
    }
    if (!Array.isArray(expected) && expected !== null && typeof expected === "object") {
        const actualKeys = Object.keys(actual).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, pathName + " keys");
        for (const key of expectedKeys) {
            deepEqual(actual[key], expected[key], pathName + "." + key);
        }
        return;
    }
    assert.ok(Array.isArray(expected), pathName);
    assert.ok(Array.isArray(actual), pathName);
    assert.equal(actual.length, expected.length, pathName + " length");
    for (let i = 0; i < expected.length; i++) {
        deepEqual(actual[i], expected[i], pathName + "[" + i + "]");
    }
}

function check(name: string, actual: any): void {
    deepEqual(actual, fixture[name], name);
}

function resetNames(): void {
    random.seed(NAME_SEED);
    name_gen.german_draw.length = 0;
    name_gen.soviet_draw.length = 0;
    name_gen.polish_draw.length = 0;
    name_gen.refill(name_gen.german_draw, name_gen.german_names);
    name_gen.refill(name_gen.soviet_draw, name_gen.soviet_names);
    name_gen.refill(name_gen.polish_draw, name_gen.polish_names);
}

function tag(obj: any): any {
    if (obj === null || obj === undefined) {
        return null;
    }
    const coords = obj.world_coords;
    const row: any = {
        id: obj.world_builder_identity,
        name: obj.name,
        x: coords[0],
        y: coords[1],
        rot: obj.rotation_angle,
        in_world: !!obj.in_world,
        player: !!obj.is_player,
        reset_image: !!obj.reset_image,
        spawn_time: obj.spawn_time,
    };
    if (obj.is_human) {
        row.kind = "human";
        row.blood = obj.ai.blood_pressure;
        row.prone = !!obj.ai.prone;
        row.fatigue = obj.ai.fatigue;
        row.task = py_mapping_get(obj.ai.memory, "current_task", null);
        row.morale = obj.ai.morale;
        row.squad = obj.ai.squad === null ? null : obj.ai.squad.faction;
    } else if (obj.is_vehicle) {
        row.kind = "vehicle";
        row.speed = obj.ai.current_speed;
        row.throttle = obj.ai.throttle;
        row.brake = obj.ai.brake_power;
        row.steer = obj.ai.wheel_steering;
        row.accel = obj.ai.acceleration;
        row.heading = [obj.heading[0], obj.heading[1]];
    } else if (obj.is_projectile) {
        row.kind = "projectile";
        row.flight = obj.ai.flightTime;
        row.ptype = obj.ai.projectile_type;
        row.heading = [obj.heading[0], obj.heading[1]];
    } else {
        row.kind = "other";
    }
    return row;
}

function tags(objects: any[]): any[] {
    const out = [];
    for (const obj of objects) {
        out.push(tag(obj));
    }
    return out;
}

function gridSnap(world: any): any[] {
    const squares = [];
    for (const square of world.grid_manager.index_map.values()) {
        squares.push({
            i: square.i,
            j: square.j,
            wo: tags(square.wo_objects),
            update: square.wo_objects_update.map((obj: any) => obj.name),
            human: square.wo_objects_human.map((obj: any) => obj.name),
            vehicle: square.wo_objects_vehicle.map((obj: any) => obj.name),
            collision: square.wo_objects_projectile_collision.map((obj: any) => obj.name),
        });
    }
    return squares;
}

function worldSnap(world: any): any {
    const areas = [];
    for (const area of world.world_areas) {
        areas.push({
            name: area.name,
            faction: area.faction,
            coords: [area.world_coords[0], area.world_coords[1]],
            g: area.german_count,
            s: area.soviet_count,
            a: area.american_count,
            c: area.civilian_count,
            locations: area.locations.length,
            first: area.locations.length === 0 ? null : [area.locations[0][0], area.locations[0][1]],
            last: area.locations.length === 0 ? null : [area.locations[area.locations.length - 1][0], area.locations[area.locations.length - 1][1]],
            contested: !!area.is_contested,
        });
    }
    const spawns: any = {};
    for (const name of Object.keys(world.tactical_ai)) {
        const ai = world.tactical_ai[name];
        spawns[name] = {
            spawn: [ai.spawn_location[0], ai.spawn_location[1]],
            humans: ai.allied_humans.length,
            hostiles: ai.hostile_humans.length,
            vehicles: ai.allied_crewed_vehicles.length,
            squads: ai.squads.length,
        };
    }
    return {
        seconds: world.world_seconds,
        dt: world.time_passed_seconds,
        fps: world.fps,
        paused: world.is_paused,
        scale: world.scale,
        scale_limit: [world.scale_limit[0], world.scale_limit[1]],
        map_enabled: world.map_enabled,
        hit_markers: world.hit_markers,
        display_weapon_range: world.display_weapon_range,
        debug: world.debug_mode,
        vehicle_text_on: world.display_vehicle_text,
        exited: world.exited_object_count,
        map_check_interval: world.map_check_interval,
        last_map_check: world.last_map_check,
        text_clear: world.time_since_last_text_clear,
        helmet_bounces: world.helmet_bounces,
        body_armor_bounces: world.body_armor_bounces,
        medic_heals: world.medic_heals,
        mechanic_fixes: world.mechanic_fixes,
        weapon_use: Object.assign({}, world.weapon_use),
        friendly_fire: world.friendly_fire,
        friendly_fire_squad: world.friendly_fire_squad,
        friendly_fire_vehicle: world.friendly_fire_vehicle,
        player: world.player === null ? null : world.player.name,
        player_faction: world.player_spawn_faction,
        menu: world.world_menu.active_menu,
        menu_state: world.world_menu.menu_state,
        text: world.text_queue.slice(),
        debug_text: world.debug_text_queue.slice(),
        vehicle_text: world.vehicle_text_queue.slice(),
        add: tags(world.add_queue),
        remove: tags(world.remove_queue),
        exit: tags(world.exit_queue),
        areas: areas,
        spawns: spawns,
        grid: gridSnap(world),
        objects: world.grid_manager.get_all_objects().length,
        updating: world.grid_manager.get_all_wo_update().length,
    };
}

function namesOf(result: any): any {
    if (result === null || result === undefined) {
        return null;
    }
    if (Array.isArray(result)) {
        return result.map((obj) => obj.name);
    }
    return result.name;
}

function makeSquad(world: any, faction: string, members: any[]): any {
    const squad = new AISquad(world);
    squad.faction = faction;
    squad.faction_tactical = world.tactical_ai[faction];
    for (const member of members) {
        squad.add_to_squad(member);
    }
    if (members.length > 0) {
        squad.squad_leader = members[0];
    }
    world.tactical_ai[faction].squads.push(squad);
    return squad;
}

function explosionCases(): any[] {
    const samples = [
        [0, 10, null, 0],
        [10, 10, null, 0],
        [11, 10, null, 0],
        [0, 0, null, 0],
        [5, 10, null, 0],
        [2, 10, 4, 25],
        [4, 10, 4, 25],
        [7, 10, 4, 25],
        [1, 10, 0, 25],
        [1, 10, 12, 25],
        [3, 8, 3, 0],
        [-1, 10, 4, 10],
    ];
    const cases = [];
    for (const sample of samples) {
        cases.push({
            distance: sample[0],
            radius: sample[1],
            lethal: sample[2],
            edge: sample[3],
            power: explosion_power(sample[0], sample[1], sample[2], sample[3]),
        });
    }
    return cases;
}

test("world matches the python simulation", () => {
    check("explosion_power", explosionCases());

    resetNames();
    random.seed(SCENARIO_SEED);
    const world = new World();
    world.player_spawn_faction = "german";

    const cross = new WorldArea(world);
    cross.name = "crossroads";
    cross.world_coords = [2000, 0];
    cross.faction = "german";
    cross.size = 2000;
    const orchard = new WorldArea(world);
    orchard.name = "orchard";
    orchard.world_coords = [-1500, 800];
    orchard.faction = "soviet";
    orchard.size = 2000;
    world.world_areas.push(cross);
    world.world_areas.push(orchard);

    const started = world.spawn_player();
    world.start();
    check("spawn_player_before_squads", started);
    check("after_start", worldSnap(world));

    const german_a = world_builder.spawn_object(world, [100, 100], "german_kar98k", false);
    const german_b = world_builder.spawn_object(world, [180, 140], "german_kar98k", false);
    const soviet_a = world_builder.spawn_object(world, [400, 120], "soviet_mosin_nagant", false);
    const soviet_b = world_builder.spawn_object(world, [470, 180], "soviet_mosin_nagant", false);
    const civilian = world_builder.spawn_object(world, [250, 320], "civilian_man", false);
    const bike = world_builder.spawn_object(world, [700, 220], "red_bicycle", false);
    const shot = world_builder.spawn_object(world, [330, 120], "projectile", false);
    const flyer = world_builder.spawn_object(world, [40, 40], "projectile", false);

    for (const obj of [german_a, german_b, soviet_a, soviet_b, civilian, bike, shot, flyer]) {
        obj.wo_start();
    }

    shot.ai.projectile_type = "9mm_124";
    shot.ai.speed = 900;
    shot.ai.maxTime = 8;
    shot.ai.starting_coords = [330, 120];
    shot.ai.weapon = german_b.ai.primary_weapon;
    shot.ai.shooter = german_b;
    shot.world_coords = [400, 120];
    check("collision_overlap", namesOf(
        world.check_collision_return_object(shot, [], [soviet_a, bike], false)
    ));
    check("collision_ignored", namesOf(
        world.check_collision_return_object(shot, [soviet_a], [soviet_a, bike], false)
    ));
    soviet_a.ai.prone = true;
    const proneHits = [];
    for (let i = 0; i < 6; i++) {
        proneHits.push(namesOf(
            world.check_collision_return_object(shot, [], [soviet_a], true)
        ));
    }
    check("collision_prone", proneHits);
    soviet_a.ai.prone = false;

    const role = bike.ai.vehicle_crew[0];
    role.role_occupied = true;
    role.human = soviet_b;
    soviet_b.ai.memory["current_task"] = "task_vehicle_crew";
    soviet_b.ai.memory["task_vehicle_crew"] = { vehicle_role: role };
    check("collision_crew", namesOf(
        world.check_collision_return_object(shot, [], [soviet_b], false)
    ));
    role.role_occupied = false;
    role.human = null;
    soviet_b.ai.memory["current_task"] = "none";
    delete soviet_b.ai.memory["task_vehicle_crew"];

    shot.world_coords = [330, 120];
    shot.heading = math_2d.get_heading_vector(shot.world_coords, soviet_a.world_coords);
    shot.rotation_angle = math_2d.get_rotation(shot.world_coords, soviet_a.world_coords);
    flyer.ai.projectile_type = "9mm_124";
    flyer.ai.speed = 250;
    flyer.ai.maxTime = 8;
    flyer.ai.starting_coords = [40, 40];
    flyer.heading = [0, -1];
    flyer.rotation_angle = 0;

    bike.ai.throttle = 1;
    bike.ai.throttle_zero = false;
    bike.ai.wheel_steering = 0.6;

    const germanSquad = makeSquad(world, "german", [german_a, german_b]);
    const sovietSquad = makeSquad(world, "soviet", [soviet_a, soviet_b]);
    const civilianSquad = makeSquad(world, "civilian", [civilian]);

    check("spawn_player", world.spawn_player());
    germanSquad.squad_leader = world.player;
    const walker = world.player === german_a ? german_b : german_a;
    walker.ai.switch_task_move_to_location([520, 140], null);
    soviet_b.ai.switch_task_move_to_location([620, 40], null);
    sovietSquad.squad_leader = soviet_b;
    civilianSquad.squad_leader = civilian;
    for (const human of [german_a, german_b, soviet_a, soviet_b, civilian]) {
        human.ai.last_target_eval_time = 0;
        human.ai.target_eval_rate = 100000;
        human.ai.human_targets = [];
        human.ai.vehicle_targets = [];
    }
    check("exists_before_add", world.check_object_exists(german_a));
    world.process_add_remove_queue();
    check("exists_after_add", world.check_object_exists(german_a));

    const loose = world_builder.spawn_object(world, [10, 10], "wood_log", false);
    check("exists_no_grid", world.check_object_exists(loose));
    world.add_queue.push(loose);
    check("exists_in_add_queue", world.check_object_exists(loose));
    world.add_queue = [];

    check("closest_object", namesOf(
        world.get_closest_object([160, 120], [german_a, german_b, soviet_a], 500)
    ));
    check("within_range", namesOf(
        world.get_objects_within_range([160, 120], [german_a, german_b, soviet_a, civilian], 80)
    ));
    check("closest_vehicle", namesOf(world.get_closest_vehicle(german_b, 2000)));
    check("closest_vehicle_short", namesOf(world.get_closest_vehicle(german_b, 50)));

    check("ignore_none", world.generate_ignore_list(null).map((obj: any) => obj === null ? null : obj.name));
    check("ignore_default", world.generate_ignore_list(german_b).map((obj: any) => obj.name));
    world.friendly_fire = true;
    check("ignore_squad_only", world.generate_ignore_list(german_b).map((obj: any) => obj.name));
    world.friendly_fire_squad = true;
    world.friendly_fire_vehicle = true;
    check("ignore_none_friends", world.generate_ignore_list(german_b).map((obj: any) => obj.name));
    world.friendly_fire = false;
    world.friendly_fire_squad = false;
    world.friendly_fire_vehicle = false;
    check("ignore_not_human", world.generate_ignore_list(bike).map((obj: any) => obj.name));

    check("after_spawn", worldSnap(world));

    const frames = [];
    for (let i = 0; i < 25; i++) {
        world.update(0.05, 60);
        if ((i + 1) % 5 === 0) {
            frames.push(worldSnap(world));
        }
    }
    check("frames", frames);

    world.create_explosion([250, 320], 80, 0, civilian, null, 0.4, 0.8, null, 20, 30);
    world.create_fire([400, 120], 2, 30, 0.3, 0.5);
    world.process_add_remove_queue();
    for (let i = 0; i < 3; i++) {
        world.update(0.05, 55);
    }
    check("after_blast", worldSnap(world));

    world.text_queue = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"];
    world.time_since_last_text_clear = 4.1;
    world.weapon_use["kar98k"] = 2;
    world.weapon_use["mosin_nagant"] = 1;
    world.medic_heals = 3;
    world.mechanic_fixes = 1;
    world.debug_mode = true;
    world.update(0.05, 48);
    check("after_debug", worldSnap(world));
    world.debug_mode = false;

    world.time_passed_seconds = 0.05;
    const keys = [];
    for (const key of ["w", "w", "a", "f", "p", "g", "t", "r"]) {
        if (key === "w" || key === "a" || key === "f") {
            world.handle_key_press(key, [400, 300]);
        } else {
            world.handle_keydown(key, [400, 300]);
        }
        keys.push({
            key: key,
            x: world.player.world_coords[0],
            y: world.player.world_coords[1],
            rot: world.player.rotation_angle,
            prone: !!world.player.ai.prone,
            fatigue: world.player.ai.fatigue,
            task: py_mapping_get(world.player.ai.memory, "current_task", null),
            menu: world.world_menu.active_menu,
            range: world.display_weapon_range,
            scale: world.scale,
        });
    }
    world.handle_keydown("space", null);
    world.handle_keydown("[", null);
    world.handle_keydown("]", null);
    world.handle_keydown("tab", null);
    keys.push({
        key: "menu-zoom",
        x: world.player.world_coords[0],
        y: world.player.world_coords[1],
        rot: world.player.rotation_angle,
        prone: !!world.player.ai.prone,
        fatigue: world.player.ai.fatigue,
        task: py_mapping_get(world.player.ai.memory, "current_task", null),
        menu: world.world_menu.active_menu,
        menu_state: world.world_menu.menu_state,
        range: world.display_weapon_range,
        scale: world.scale,
        map: world.map_enabled,
    });
    check("keys", keys);

    world.scale = 0.011;
    world.zoom_out();
    const snapped = world.scale;
    world.zoom_in();
    check("zoom_snap", { out: snapped, back: world.scale });

    role.role_occupied = true;
    role.human = world.player;
    const savedTask = py_mapping_get(world.player.ai.memory, "current_task", null);
    world.player.ai.memory["task_vehicle_crew"] = {
        vehicle_role: role,
        current_action: VehicleCrewAction.DRIVING,
    };
    world.player.ai.memory["current_task"] = "task_vehicle_crew";
    world.display_vehicle_text = true;
    world.update_vehicle_text();
    check("vehicle_text_driver", world.vehicle_text_queue.slice());

    const turret = world_builder.spawn_object(world, bike.world_coords, "pak40_turret", false);
    role.is_driver = false;
    role.is_gunner = true;
    role.turret = turret;
    bike.ai.turrets.push(turret);
    turret.ai.vehicle = bike;
    world.update_vehicle_text();
    check("vehicle_text_gunner", world.vehicle_text_queue.slice());
    role.is_driver = true;
    role.is_gunner = false;
    role.turret = null;
    role.role_occupied = false;
    role.human = null;
    world.player.ai.memory["current_task"] = savedTask;
    delete world.player.ai.memory["task_vehicle_crew"];
    world.display_vehicle_text = false;
    world.vehicle_text_queue = [];

    world.toggle_map();
    check("map_on_queue", tags(world.add_queue));
    world.process_add_remove_queue();
    world.toggle_map();
    check("map_off_queue", world.remove_queue.map((obj: any) => obj.name));
    world.process_add_remove_queue();

    bike.ai.collision_log.push({
        penetrated: false,
        rotation_offset: 15,
        position_offset: [4, -2],
    });
    world.toggle_hit_markers();
    world.process_add_remove_queue();
    world.toggle_hit_markers();
    check("hit_marker_queue", tags(world.add_queue));
    world.process_add_remove_queue();
    check("hit_markers_flag", world.hit_markers);

    world_builder.spawn_object(world, [90000, 90000], "wood_log", true);
    world.process_add_remove_queue();
    bike.world_coords = [world.map_size + 50, 10];
    world.check_map_bounds();
    check("exit_names", world.exit_queue.map((obj: any) => obj.name));
    world.process_exit_queue();
    check("after_exit", {
        exited: world.exited_object_count,
        remove: world.remove_queue.map((obj: any) => obj.name),
        exit: world.exit_queue.length,
    });
    world.process_add_remove_queue();

    const secondsBefore = world.world_seconds;
    world.is_paused = true;
    world.update(0.2, 10);
    check("paused", {
        seconds: world.world_seconds,
        before: secondsBefore,
        dt: world.time_passed_seconds,
        fps: world.fps,
    });
    world.is_paused = false;

    world.kill_all_nonplayer_humans();
    world.update(0.05, 60);
    check("after_npc_death", worldSnap(world));
    if (world.player !== null && world.player.ai.blood_pressure > 0) {
        world.player.ai.blood_pressure = 0;
        world.update(0.05, 60);
    }
    check("after_player_death", worldSnap(world));
});
