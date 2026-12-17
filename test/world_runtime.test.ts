/**
 * Runtime edges that the world.ts compat cleanup has to keep:
 * half-to-even world time, float-field marks read by the screenshot name,
 * front-of-queue text expiry, identity membership, and debug HUD text.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import { py_is_float_field, py_mark_float, py_str_round } from "../code/ts_compat/py_runtime.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

test("world_seconds uses half-to-even and records a float for screenshots", () => {
    const fresh = new World();
    fresh.update(1, 60);
    assert.equal(fresh.world_seconds, 1);
    assert.equal(py_is_float_field(fresh, "world_seconds"), false);
    assert.equal(py_str_round(fresh.world_seconds, 2, py_is_float_field(fresh, "world_seconds")), "1");

    const world = new World();
    world.update(0.125, 60);
    // Math.round(0.125 * 100) / 100 is 0.13. Python round is 0.12.
    assert.equal(world.world_seconds, 0.12);
    assert.equal(py_is_float_field(world, "world_seconds"), true);
    assert.equal(py_str_round(world.world_seconds, 2, py_is_float_field(world, "world_seconds")), "0.12");

    world.update(1, 60);
    assert.equal(world.world_seconds, 1.12);
    assert.equal(py_is_float_field(world, "world_seconds"), true);
    assert.equal(py_str_round(world.world_seconds, 2, true), "1.12");
});

test("text queue drops the oldest line and leaves an empty queue alone", () => {
    const world = new World();
    world.text_queue = ["first", "second", "third"];
    world.time_since_last_text_clear = world.text_queue_clear_rate;
    world.update(0, 60);
    assert.deepEqual(world.text_queue, ["first", "second", "third"]);

    world.time_since_last_text_clear = world.text_queue_clear_rate;
    world.update(0.01, 60);
    assert.deepEqual(world.text_queue, ["second", "third"]);
    assert.equal(world.time_since_last_text_clear, 0);

    world.text_queue = [];
    world.time_since_last_text_clear = 100;
    assert.doesNotThrow(() => {
        world.update(0.05, 60);
    });
    assert.deepEqual(world.text_queue, []);
});

test("check_object_exists matches object identity", () => {
    const world = new World();
    const present: any = { name: "crate" };
    present.grid_square = { wo_objects: [present] };
    assert.equal(world.check_object_exists(present), true);

    const lookalike: any = { name: "crate" };
    lookalike.grid_square = { wo_objects: [present] };
    assert.equal(world.check_object_exists(lookalike), false);

    const queued: any = { name: "queued" };
    queued.grid_square = { wo_objects: [queued] };
    world.remove_queue.push(queued);
    assert.equal(world.check_object_exists(queued), false);

    const loose = { name: "loose", grid_square: null };
    assert.equal(world.check_object_exists(loose), false);
});

test("zoom snaps a tie to the earlier level", () => {
    const world = new World();
    // 1.125 is equally far from 1 and 1.25. The earlier level wins.
    world.scale = 1.125;
    world.zoom_out();
    assert.equal(world.scale, 0.8);

    world.scale = 1.125;
    world.zoom_in();
    assert.equal(world.scale, 1.25);

    world.scale = 0.0155;
    world.zoom_in();
    assert.equal(world.scale, 0.02);
});

test("debug and vehicle text keep Python number and bool formatting", () => {
    const world = new World();
    world.scale = 1;
    world.exited_object_count = 2;
    world.helmet_bounces = 3;
    world.player = {
        name: "Hans",
        scale_modifier: 0,
        world_coords: [10, -0],
        screen_coords: [1, 2.5],
        altitude: 0,
        ai: {
            memory: { "current_task": "task_player_control" },
            fatigue: 100,
            get_calculated_speed(): number {
                return 1;
            },
            building_list: [1, 2, 3],
            in_vehicle(): boolean {
                return this.memory["current_task"] === "task_vehicle_crew";
            },
        },
        grid_square: {
            get_terrain_type(): number {
                return 4;
            },
        },
    };

    world.update_debug_info();
    const debug = world.debug_text_queue;
    assert.equal(debug[0], "World scale: 1.0");
    assert.ok(debug.includes("Grid Square Count: 0"));
    assert.ok(debug.includes("Exited objects count: 2"));
    assert.ok(debug.includes("Helmet bounces: 3"));
    assert.ok(debug.includes("Player Scale Modifier: 0"));
    assert.ok(debug.includes("Player World Coords: [10, -0.0]"));
    assert.ok(debug.includes("Player Screen Coords: [1.0, 2.5]"));
    assert.ok(debug.includes("Player altitude: 0"));
    assert.ok(debug.includes("Player Fatigue: 100"));
    assert.ok(debug.includes("Player Speed: 1.0"));
    assert.ok(debug.includes("Player building overlap count: 3"));
    assert.ok(debug.includes("Terrain at player coords: 4"));

    py_mark_float(world.player.ai, "fatigue");
    world.player.ai.fatigue = 0;
    world.update_debug_info();
    assert.ok(world.debug_text_queue.includes("Player Fatigue: 0.0"));

    world.player.ai.memory = {
        "current_task": "task_vehicle_crew",
        "task_vehicle_crew": {
            "vehicle_role": {
                is_driver: true,
                is_gunner: false,
                is_commander: false,
                vehicle: {
                    name: "kubelwagen",
                    is_airplane: false,
                    ai: {
                        engines_on: false,
                        electrical_system_functioning: true,
                        read_fuel_gauge(): number[] {
                            return [0, 20];
                        },
                        current_speed: 1.25,
                        max_dynamic_speed: 2.25,
                        acceleration: 0,
                        throttle: 0,
                        brake_power: 1,
                        wheel_steering: -1,
                        vehicle_crew: [{
                            role_occupied: true,
                            is_gunner: true,
                            is_driver: false,
                            human: {
                                name: "Fritz",
                                ai: {
                                    vehicle_targets: ["a", "b"],
                                    memory: {
                                        "task_vehicle_crew": {
                                            "current_action": VehicleCrewAction.DRIVING,
                                        },
                                    },
                                },
                            },
                        }],
                    },
                },
            },
        },
    };
    world.update_vehicle_text();
    const hud = world.vehicle_text_queue;
    assert.ok(hud.includes("Engines on: False"));
    assert.ok(hud.includes("Electrical system on: True"));
    assert.ok(hud.includes("Fuel Gauge: 0/20"));
    assert.ok(hud.includes("Speed: 1.2"));
    assert.ok(hud.includes("max dynamic speed: 2.2 current speed: 1.2"));
    assert.ok(hud.includes("acceleration: 0.0"));
    assert.ok(hud.includes("throttle: 0"));
    assert.ok(hud.includes("brake: 1"));
    assert.ok(hud.includes("wheel steering: -1"));
    assert.ok(hud.includes("Gunner Fritz Vehicle Targets: 2 Action: VehicleCrewAction.DRIVING"));
});
