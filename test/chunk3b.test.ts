/**
 * Parity for chunk 3B. test/chunk3b_fixtures.py runs the Python sources
 * and writes test/fixtures/chunk3b.json. This file repeats those steps.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIAnimatedSprite } from "../code/ai/ai_animated_sprite.js";
import { AIBank } from "../code/ai/ai_bank.js";
import { AIBuilding } from "../code/ai/ai_building.js";
import { AIDani } from "../code/ai/ai_dani.js";
import { AIEngine } from "../code/ai/ai_engine.js";
import { AIHitMarker } from "../code/ai/ai_hit_marker.js";
import { AIHumanCommand } from "../code/ai/ai_human_command.js";
import { AIHumanRadioOperator } from "../code/ai/ai_human_radio_operator.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import { AIHumanVehicleDriver } from "../code/ai/ai_human_vehicle_driver.js";
import { AIHumanVehicleGunner } from "../code/ai/ai_human_vehicle_gunner.js";
import { AIMapPointer } from "../code/ai/ai_map_pointer.js";
import { AIRadio } from "../code/ai/ai_radio.js";
import { AIRotor } from "../code/ai/ai_rotor.js";
import { AISquad } from "../code/ai/ai_squad.js";
import * as log from "../code/engine/log.js";
import { MapSquare } from "../code/engine/map_square.js";
import { VehicleDiagnostics } from "../code/engine/vehicle_diagnostics.js";
import { WorldArea } from "../code/engine/world_area.js";
import { WorldGridManager } from "../code/engine/world_grid_manager.js";
import { WorldGridSquare } from "../code/engine/world_grid_square.js";
import { check_task_move_to_location } from "../code/engine/self_debug_world.js";
import { py_round } from "../code/ts_compat/python_semantics.js";
import * as random from "../code/ts_compat/random.js";
import { effective_armor_thickness } from "../code/tools/armor_thickness.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk3b.json", "utf8"));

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

function deepEqual(actual: any, expected: any, path: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", path);
        assert.ok(near(actual, expected), path + " " + actual + " vs " + expected);
        return;
    }
    if (typeof expected === "boolean" || typeof expected === "string" || expected === null) {
        assert.equal(actual, expected, path);
        return;
    }
    if (!Array.isArray(expected) && expected !== null && typeof expected === "object") {
        const actualKeys = Object.keys(actual).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, path + " keys");
        for (const key of expectedKeys) {
            deepEqual(actual[key], expected[key], path + "." + key);
        }
        return;
    }
    assert.ok(Array.isArray(expected), path);
    assert.ok(Array.isArray(actual), path);
    assert.equal(actual.length, expected.length, path + " length");
    for (let i = 0; i < expected.length; i++) {
        deepEqual(actual[i], expected[i], path + "[" + i + "]");
    }
}

function wo(name: string, coords: number[], flags: any = {}): any {
    return {
        name: name,
        world_coords: coords.slice(),
        world_builder_identity: flags.ident || name,
        no_update: !!flags.no_update,
        is_human: !!flags.human,
        is_building: !!flags.building,
        is_vehicle: !!flags.vehicle,
        is_gun_magazine: false,
        is_gun: false,
        is_container: !!flags.container,
        is_radio: false,
        is_furniture: false,
        grid_square: null,
    };
}

test("armor slope matches Python round", () => {
    const got = fixture.armor.pairs.map((pair: number[]) => py_round(effective_armor_thickness(pair[0], pair[1]), 2));
    deepEqual(got, fixture.armor.rounded, "armor");
});

test("map square control, neighbors, and features", () => {
    const square = new MapSquare("east", [0, 0]);
    square.map_objects = [
        { world_builder_identity: "german_soldier" },
        { world_builder_identity: "german_pak" },
        { world_builder_identity: "civilian_man" },
    ];
    square.update_map_control();
    assert.equal(square.map_control, fixture.map_square.german.control);
    assert.equal(square.image_index, fixture.map_square.german.image);
    assert.equal(square.reset_image, fixture.map_square.german.reset);
    deepEqual(
        [square.german_count, square.soviet_count, square.american_count, square.civilian_count],
        fixture.map_square.german.counts,
        "counts"
    );
    square.map_objects.push({ world_builder_identity: "soviet_soldier" });
    square.update_map_control();
    assert.equal(square.map_control, fixture.map_square.contested.control);
    assert.equal(square.image_index, fixture.map_square.contested.image);

    const empty = new MapSquare("empty", [0, 0]);
    empty.map_control = "contested";
    empty.update_map_control();
    assert.equal(empty.map_control, fixture.map_square.cleared.control);
    assert.equal(empty.reset_image, fixture.map_square.cleared.reset);

    const american = new MapSquare("west", [0, 0]);
    american.reset_image = false;
    american.map_objects = [{ world_builder_identity: "american_soldier" }];
    assert.throws(
        () => american.update_map_control(),
        (err: any) => err instanceof TypeError && err.message === fixture.map_square.american_error
    );
    assert.equal(american.map_control, fixture.map_square.american_control);
    assert.equal(american.image_index, fixture.map_square.american_image);
    assert.equal(american.reset_image, fixture.map_square.american_reset);

    const home = new MapSquare("home", [0, 0]);
    home.map_control = "german";
    home.north = { map_control: "soviet" };
    home.south = { map_control: "neutral" };
    home.west = { map_control: "german" };
    home.east = { map_control: "contested" };
    home.update_hostile_count();
    assert.equal(home.hostile_count, fixture.hostile);

    const features = new MapSquare("feat", [0, 0]);
    features.map_objects = [
        { world_builder_identity: "world_area_town" },
        { world_builder_identity: "world_area_airport" },
        { world_builder_identity: "german_soldier" },
    ];
    features.update_map_features();
    assert.equal(features.town, fixture.features.town);
    assert.equal(features.airport, fixture.features.airport);
    assert.equal(features.rail_yard, fixture.features.rail_yard);

    log.data_log.length = 0;
    const unknown = new MapSquare("bad", [0, 0]);
    unknown.map_objects = [{ world_builder_identity: "world_area_dock" }];
    unknown.update_map_features();
    assert.equal(log.data_log[log.data_log.length - 1].data, fixture.feature_error);
});

test("world grid index, terrain, and object moves", () => {
    const manager = new WorldGridManager(1000);
    const indexed = fixture.grid.coords.map((coord: number[]) => {
        const square = manager.get_grid_square_for_world_coords(coord);
        return [square.i, square.j, square.top_left[0], square.top_left[1]];
    });
    deepEqual(indexed, fixture.grid.indexed, "index");
    const near = manager.get_grid_squares_near_world_coords([-100, 100], 1500);
    deepEqual(near.map((s) => [s.i, s.j]), fixture.grid.near, "near");
    assert.equal(manager.index_map.size, fixture.grid.square_count);

    const grid = new WorldGridSquare(0, 0, [0, 0], [1000, 1000], 1000);
    const human = wo("hans", [10, 10], { human: true });
    const truck = wo("truck", [20, 20], { vehicle: true, no_update: true });
    const shed = wo("shed", [30, 30], { building: true });
    const crate = wo("crate", [40, 40], { container: true });
    for (const obj of [human, truck, shed, crate]) {
        grid.add_wo_object(obj);
    }
    assert.equal(grid.wo_objects.length, fixture.square_lists.all);
    assert.equal(grid.wo_objects_update.length, fixture.square_lists.update);
    assert.equal(grid.wo_objects_human.length, fixture.square_lists.human);
    assert.equal(grid.wo_objects_vehicle.length, fixture.square_lists.vehicle);
    assert.equal(grid.wo_objects_building.length, fixture.square_lists.building);
    assert.equal(grid.wo_objects_container.length, fixture.square_lists.container);
    assert.equal(grid.wo_objects_projectile_collision.length, fixture.square_lists.collision);
    grid.remove_wo_object(human);
    assert.equal(grid.wo_objects.length, fixture.square_after_remove.all);
    assert.equal(grid.wo_objects_human.length, fixture.square_after_remove.human);
    assert.equal(grid.wo_objects_projectile_collision.length, fixture.square_after_remove.collision);

    const terrain = new WorldGridSquare(0, 0, [0, 0], [1000, 1000], 1000);
    const stamps: [string, number[]][] = [
        ["terrain_green", [500, 500]],
        ["pinus_sylvestris", [500, 500]],
        ["road_300", [500, 500]],
        ["terrain_green", [100, 100]],
    ];
    for (const stamp of stamps) {
        terrain.add_wo_object(wo(stamp[0], stamp[1], { ident: stamp[0], no_update: true }));
    }
    terrain.compute_terrain_values();
    const types = fixture.terrain.samples.map((sample: number[]) => terrain.get_terrain_type(sample));
    deepEqual(types, fixture.terrain.types, "terrain");

    const world_grid = new WorldGridManager(1000);
    const mover = wo("mover", [10, 10], { human: true });
    world_grid.update_wo_object_square(mover);
    deepEqual([mover.grid_square.i, mover.grid_square.j], fixture.move_square.first, "first");
    mover.world_coords = [1500, -50];
    world_grid.update_wo_object_square(mover);
    deepEqual([mover.grid_square.i, mover.grid_square.j], fixture.move_square.second, "second");
    assert.deepEqual(world_grid.get_all_objects().map((obj: any) => obj.name), fixture.move_square.names);
    assert.deepEqual(world_grid.get_all_wo_update().map((obj: any) => obj.name), fixture.move_square.updating);
    world_grid.remove_object_from_world_grid(mover);
    assert.equal(mover.grid_square === null, fixture.move_square.removed);
    assert.equal(world_grid.get_all_objects().length, fixture.move_square.left);
});

test("animated sprite, engine, building, dani, hit marker, rotor, pointer", () => {
    const stopped: number[] = [];
    const owner: any = {
        world: { fps: 60, minimum_fps: 20, time_passed_seconds: 1 },
        grid_square: { visible: true },
        minimum_visible_scale: 0.005,
        rotation_angle: 0,
        heading: [0, 1],
        world_coords: [0, 0],
        reset_image: false,
        wo_stop: () => { stopped.push(1); },
    };
    const sprite = new AIAnimatedSprite(owner);
    sprite.rotation_speed = 90;
    sprite.speed = 10;
    const frames = [];
    for (let i = 0; i < 6; i++) {
        sprite.update();
        frames.push({
            alive: sprite.alive,
            alive_time: sprite.alive_time,
            angle: owner.rotation_angle,
            coords: owner.world_coords.slice(),
            stopped: stopped.length,
        });
    }
    deepEqual(frames, fixture.sprite, "sprite");

    const engine = new AIEngine({ world: { time_passed_seconds: 2 } });
    engine.engine_on = true;
    engine.throttle_control = 0.5;
    engine.fuel_reservoir = 0.004;
    engine.update();
    const after_one = [engine.fuel_consumed, engine.engine_on];
    engine.update();
    deepEqual(after_one, fixture.engine.after_one, "engine1");
    deepEqual([engine.fuel_consumed, engine.engine_on], fixture.engine.after_two, "engine2");

    random.seed(2);
    const building_owner: any = {
        world: {
            time_passed_seconds: 0.1,
            player: { world_coords: [0, 0] },
        },
        world_coords: [100, 0],
        image_index: 0,
        reset_image: false,
        render_level: 6,
    };
    const building = new AIBuilding(building_owner);
    building.update();
    const near_image = building_owner.image_index;
    building_owner.world_coords = [1000, 0];
    building.time_since_vis_update = 10;
    building.update();
    assert.equal(near_image, fixture.building.near);
    assert.equal(building_owner.image_index, fixture.building.far);
    assert.equal(building_owner.render_level, fixture.building.level);

    random.seed(7);
    const cat_owner: any = {
        world: {
            world_seconds: 100,
            time_passed_seconds: 0.5,
            player: { world_coords: [0, 0] },
            text_queue: [],
        },
        world_coords: [0, 0],
        grid_square: { wo_objects: [] },
        rotation_angle: 0,
        reset_image: false,
    };
    const cat = new AIDani(cat_owner);
    cat.update();
    assert.equal(cat.memory["current_task"], fixture.dani.task);
    assert.equal(cat.speed, fixture.dani.speed);
    deepEqual(cat_owner.world_coords, fixture.dani.coords, "dani coords");
    assert.equal(cat_owner.rotation_angle, fixture.dani.angle);
    assert.deepEqual(cat_owner.world.text_queue, fixture.dani.text);
    assert.equal(cat.last_speak, fixture.dani.last_speak);

    const hit_owner: any = {
        world: { world_seconds: 10 },
        image_index: 0,
        reset_image: false,
        rotation_angle: 0,
        world_coords: [0, 0],
        wo_stop: () => { return; },
    };
    const marker = new AIHitMarker(hit_owner);
    const target: any = { rotation_angle: 90, world_coords: [10, 20] };
    const hit = { penetrated: true, rotation_offset: 15, position_offset: [2, -1] };
    marker.setup(target, hit);
    const setup = [hit_owner.world_coords.slice(), hit_owner.rotation_angle, marker.self_remove, hit_owner.image_index];
    target.world_coords = [30, 40];
    target.rotation_angle = 10;
    marker.update();
    deepEqual(setup, fixture.hit_marker.setup, "hit setup");
    deepEqual(
        [hit_owner.world_coords.slice(), hit_owner.rotation_angle, marker.last_position.slice()],
        fixture.hit_marker.moved,
        "hit moved"
    );

    const battery_updates: any[] = [];
    const radio_owner: any = {
        in_world: true,
        world_coords: [0, 0],
        world: {
            time_passed_seconds: 3600,
            player: { world_coords: [0, 0] },
            text_queue: [],
        },
    };
    const radio = new AIRadio(radio_owner);
    radio.turn_power_on();
    radio.battery = {
        ai: {
            discharge: (amount: number) => { battery_updates.push(["discharge", amount]); },
            state_of_charge: 0.2,
        },
        update: () => { battery_updates.push("update"); },
    };
    radio.update();
    assert.equal(radio.power_on, fixture.radio.power_on);
    assert.deepEqual(radio.receive_queue, fixture.radio.queue);
    deepEqual(battery_updates, fixture.radio.battery_events, "battery");

    const rotor_owner: any = {
        world: { time_passed_seconds: 0.5 },
        reset_image: false,
        rotation_angle: 0,
        world_coords: [0, 0],
        name: "rotor",
    };
    const rotor = new AIRotor(rotor_owner);
    rotor.engine = { ai: { engine_on: true } };
    rotor.vehicle = { world_coords: [8, 9], rotation_angle: 15 };
    rotor.position_offset = [1, -2];
    random.seed(1);
    rotor.event_collision(null);
    const health = rotor.health;
    rotor.update();
    assert.equal(health, fixture.rotor.health);
    deepEqual(
        [rotor.current_rotation_speed, rotor.rotor_rotation, rotor.rotation_change, rotor_owner.rotation_angle, rotor_owner.world_coords.slice()],
        [fixture.rotor.speed, fixture.rotor.rotation, fixture.rotor.change, fixture.rotor.angle, fixture.rotor.coords],
        "rotor"
    );

    const pointer_owner: any = {
        world: { player: { world_coords: [0, 0] } },
        rotation_angle: 0,
        heading: [0, 0],
        world_coords: [0, 0],
        reset_image: false,
    };
    const pointer = new AIMapPointer(pointer_owner);
    pointer.target_coords = [30, 40];
    pointer.update();
    deepEqual(
        [pointer_owner.rotation_angle, pointer_owner.heading.slice(), pointer_owner.world_coords.slice()],
        [fixture.pointer.angle, fixture.pointer.heading, fixture.pointer.coords],
        "pointer"
    );
});

test("bank, squad, radio operator, world area, command", () => {
    const bank = new AIBank();
    const number = bank.create_account();
    assert.deepEqual(bank.withdrawl(99, "reichsmark", 1), fixture.bank.missing);
    bank.currencies_accepted = ["reichsmark"];
    assert.throws(
        () => bank.deposit(number, "reichsmark", 5),
        (err: any) => err && err.kind === fixture.bank.deposit_error
    );
    bank.currencies = {};
    assert.deepEqual(bank.deposit(number, "reichsmark", 5), fixture.bank.accepted);
    bank.currencies_accepted.push("usd");
    assert.deepEqual(bank.deposit(number, "usd", 3), fixture.bank.wiped);
    assert.deepEqual(bank.accounts[number], fixture.bank.account_after_second_currency);
    assert.deepEqual(bank.currencies, fixture.bank.holdings);

    const squad = new AISquad(null);
    const leader: any = {
        name: "Otto",
        is_human: true,
        is_vehicle: false,
        ai: {
            is_field_commander: true,
            squad: null,
            memory: {
                "task_squad_leader": {
                    "orders": [{ order_text: "defend the crossroads" }],
                },
            },
        },
    };
    squad.add_to_squad(leader);
    log.data_log.length = 0;
    squad.add_to_squad({ name: "rifle", is_human: false, is_vehicle: false });
    squad.squad_leader = leader;
    assert.deepEqual(squad.members.map((m: any) => m.name), fixture.squad.members);
    assert.equal(leader.ai.squad === squad, fixture.squad.leader_squad_is_self);
    assert.equal(squad.field_commander().name, fixture.squad.commander);
    assert.equal(squad.command_order_text(), fixture.squad.text);
    assert.equal(log.data_log[log.data_log.length - 1].data, fixture.squad.rifle_error);

    const radio_set = { is_radio: true, ai: { radio: null } };
    const operator = new AIHumanRadioOperator({
        ai: {
            in_vehicle: () => true,
            memory: { "task_vehicle_crew": { "vehicle_role": { vehicle: { ai: { radio: radio_set } } } } },
            large_pickup: null,
            squad: { faction_tactical: { radio_frequency: 4 } },
        },
    });
    assert.equal(operator.get_radio() === radio_set, fixture.operator_vehicle_radio);

    const area = new WorldArea(null);
    area.world_coords = [0, 0];
    area.size = 100;
    area.locations = [[1, 2], [3, 4], [5, 6]];
    random.seed(4);
    const picks = [];
    for (let i = 0; i < 4; i++) {
        picks.push(area.get_location());
    }
    if (area.used_locations.length) {
        area.used_locations[0][0] = 999;
    }
    deepEqual(picks, fixture.area_locations.picks, "picks");
    deepEqual(area.locations, fixture.area_locations.left, "left");
    deepEqual(area.used_locations, fixture.area_locations.used, "used");

    const humans = [
        ["german", [10, 0]],
        ["german", [20, 0]],
        ["soviet", [0, 10]],
        ["civilian", [500, 500]],
    ].map((row) => ({
        world_coords: (row[1] as number[]).slice(),
        ai: { squad: { faction_tactical: { faction: row[0] } } },
    }));
    area.world = {
        time_passed_seconds: 1,
        grid_manager: {
            get_objects_from_grid_squares_near_world_coords: () => humans,
        },
    };
    area.update_control();
    assert.equal(area.faction, fixture.area_control.faction);
    assert.equal(area.is_contested, fixture.area_control.contested);
    deepEqual(
        [area.german_count, area.soviet_count, area.american_count, area.civilian_count],
        fixture.area_control.counts,
        "area counts"
    );

    const cmd = new AIHumanCommand({
        ai: {
            squad: {
                faction: "german",
                faction_tactical: {
                    get_area_friendly_count: () => 2,
                    get_area_enemy_count: () => 0,
                },
            },
        },
        world: { world_seconds: 1000 },
    });
    const readings = [
        cmd.reading_is_bad(5, 10, null),
        cmd.reading_is_bad(0, 10, null),
        cmd.reading_is_bad(5, 6, 8),
        cmd.reading_is_bad(5, 6, 4),
    ];
    deepEqual(readings, fixture.command.readings, "readings");
    assert.equal(cmd.desired_objective_squads({}, [1, 2, 3, 4]), fixture.command.desired);
    assert.equal(cmd.area_is_ours({ faction: "german", is_contested: false }), fixture.command.ours[0]);
    assert.equal(cmd.area_is_ours({ faction: "german", is_contested: true }), fixture.command.ours[1]);
});

test("driver angle wrap, engagement point, gunner rotation, diagnostics", () => {
    const calls: string[] = [];
    const veh: any = {
        rotation_angle: 350,
        ai: {
            throttle: 0,
            brake_power: 0,
            handle_steer_left: () => { calls.push("left"); },
            handle_steer_right: () => { calls.push("right"); },
            handle_steer_neutral: () => { calls.push("neutral"); },
            update_heading: () => { calls.push("heading"); },
        },
    };
    const driver = new AIHumanVehicleDriver({
        ai: {
            memory: {
                "task_vehicle_crew": {
                    "vehicle_role": { vehicle: veh },
                    "current_action": VehicleCrewAction.DRIVING,
                    "calculated_distance_to_target": 400,
                    "calculated_vehicle_angle": 10,
                },
            },
        },
    });
    driver.action();
    assert.equal(veh.ai.throttle, fixture.driver_angle.throttle);
    assert.equal(veh.ai.brake_power, fixture.driver_angle.brake);
    assert.deepEqual(calls, fixture.driver_angle.calls);
    assert.equal(veh.rotation_angle, fixture.driver_angle.rotation);

    random.seed(9);
    const dest = driver.calculate_engagement_position([0, 0], [100, 0], 80, 30);
    deepEqual(dest, fixture.engagement, "engagement");

    const gunner = new AIHumanVehicleGunner({});
    const turret = {
        ai: { vehicle: { rotation_angle: 350 }, rotation_range: [-20, 20] },
        rotation_angle: 0,
    };
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(10, turret), fixture.gunner.inside);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(40, turret), fixture.gunner.outside);
    assert.equal(gunner.is_subcaliber(fixture.gunner.tungsten_name), fixture.gunner.tungsten);
    assert.equal(gunner.is_subcaliber(fixture.gunner.other_name), fixture.gunner.other);
    assert.equal(gunner.is_subcaliber(null), fixture.gunner.missing);
    assert.equal(gunner.is_subcaliber("not_a_round"), fixture.gunner.unknown);

    const diag = new VehicleDiagnostics();
    diag.handle_keydown("esc");
    assert.equal(diag.exit, fixture.diagnostics.exited);
    diag.exit = false;
    diag.vehicle = {
        image_list: ["hull"],
        world_coords: [5, 6],
        ai: {
            vehicle_crew: [
                {
                    role_name: "driver",
                    role_occupied: true,
                    human: {
                        name: "Karl",
                        ai: {
                            blood_pressure: 80,
                            memory: { "task_vehicle_crew": { "current_action": VehicleCrewAction.DRIVING } },
                        },
                    },
                },
                { role_name: "gunner", role_occupied: false, human: null },
            ],
        },
    };
    diag.load_crew_screen();
    assert.deepEqual(diag.text_queue.map((row: any) => row[0]), fixture.diagnostics.lines);

    const issues: string[] = [];
    check_task_move_to_location(
        { name: "Eva", ai: { memory: { "task_move_to_location": { "destination": [1], "moving_object": null } } } },
        issues,
        {}
    );
    assert.deepEqual(issues, fixture.debug_move);
});

test("building projectile collision spawns registered dirt", () => {
    const world: any = { add_queue: [], remove_queue: [] };
    const owner: any = {
        world: world,
        world_coords: [0, 0],
        name: "warehouse",
    };
    const building = new AIBuilding(owner);
    const hit = { is_projectile: true, is_grenade: false, world_coords: [12, 34] };
    random.seed(21);
    building.handle_event("collision", hit);
    hit.world_coords[0] = 999;
    assert.equal(world.add_queue.length, 1);
    const dirt = world.add_queue[0];
    assert.equal(dirt.name, "dirt");
    assert.equal(dirt.world_builder_identity, "dirt");
    assert.deepEqual(dirt.world_coords, [12, 34]);
    assert.equal(dirt.world_coords === hit.world_coords, false);
    assert.equal(dirt.is_particle_effect, true);
    assert.equal(dirt.no_save, true);
    assert.equal(dirt.minimum_visible_scale, 0.4);
    assert.deepEqual(dirt.image_list, ["small_dirt"]);
    assert.equal(dirt.ai.speed, 0);
    assert.equal(dirt.ai.rotation_speed, 0);
    assert.equal(dirt.ai.rotate_time_max, 0);
    assert.equal(dirt.ai.move_time_max, 0);
    assert.equal(dirt.ai.alive_time_max, 75);
    assert.equal(dirt.ai.self_remove, true);
    assert.equal(dirt.ai.only_remove_when_not_visible, true);
    assert.equal(typeof dirt.rotation_angle, "number");
    assert.ok(dirt.rotation_angle >= 0 && dirt.rotation_angle <= 359);

    const before = world.add_queue.length;
    building.handle_event("collision", { is_projectile: false, is_grenade: true, world_coords: [1, 1] });
    assert.equal(world.add_queue.length, before);
});
