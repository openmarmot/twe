/**
 * Fixes for issues #249, #250, #251, and #254.
 *
 * A drained radio turns itself off. Dani pounces from her own grid square.
 * Bicycle pedals list their fuel, and a building collision can spawn dirt
 * from a standalone import. An American-only map square logs and resets,
 * and armor_thickness stops on a bad parameter.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { py_bool, py_list } from "../code/ts_compat/py_runtime.js";
import { AIBattery } from "../code/ai/ai_battery.js";
import { AIBuilding } from "../code/ai/ai_building.js";
import { AIDani } from "../code/ai/ai_dani.js";
import { AIRadio } from "../code/ai/ai_radio.js";
import * as log from "../code/engine/log.js";
import { MapSquare } from "../code/engine/map_square.js";
import { create as create_bicycle_pedals } from "../code/engine/object_defs/components/bicycle_pedals.js";
import { WorldObject } from "../code/engine/world_object.js";
import { main as armor_thickness_main } from "../code/tools/armor_thickness.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

test("a drained radio battery turns power off", () => {
    const world = {
        time_passed_seconds: 3600,
        player: null,
        text_queue: [],
    };
    const owner = {
        world: world,
        world_coords: [0, 0],
        in_world: true,
    };
    const radio = new AIRadio(owner);
    const battery = new WorldObject(world, ["battery_vehicle_6v"], AIBattery);
    // Feldfunk cell: 2.8 V, 0.5 Ah. One hour at the radio's discharge rate
    // empties it. The cutoff is anything under 1 Ah.
    battery.ai.voltage = 2.8;
    battery.ai.max_capacity = 0.5;
    battery.ai.state_of_charge = 0.5;
    radio.battery = battery;
    radio.turn_power_on();
    assert.equal(radio.power_on, true);

    radio.update();

    assert.equal(radio.power_on, false);
    assert.ok(battery.ai.state_of_charge < 1);
});

test("AIDani pounces from its grid square and ignores a missing square", () => {
    const target = {
        world_coords: [200, 0],
        is_consumable: false,
        name: "crate",
    };
    const world = {
        world_seconds: 10,
        time_passed_seconds: 0.05,
        player: { world_coords: [0, 0] },
        text_queue: [],
    };
    const owner: any = {
        world: world,
        world_coords: [0, 0],
        grid_square: { wo_objects: [target] },
        rotation_angle: 0,
        reset_image: false,
    };
    const dani = new AIDani(owner);
    dani.switch_task_pounce(target);
    dani.update();
    assert.equal(dani.memory["current_task"], "task_pounce");
    assert.ok(owner.world_coords[0] > 0);
    assert.equal(owner.world_coords[1], 0);

    owner.grid_square = null;
    dani.switch_task_pounce(target);
    dani.update();
    assert.equal(dani.memory["current_task"], "task_think");

    owner.grid_square = undefined;
    dani.switch_task_pounce(target);
    dani.update();
    assert.equal(dani.memory["current_task"], "task_think");
});

test("bicycle pedals fuel is a list and a building collision spawns dirt", () => {
    const pedals = create_bicycle_pedals({}, [0, 0]);
    assert.equal(Array.isArray(pedals.ai.fuel_type), true);
    assert.deepEqual(py_list(pedals.ai.fuel_type), []);
    assert.equal(py_bool(pedals.ai.fuel_type), false);
    const walked: any[] = [];
    for (const fuel of pedals.ai.fuel_type) {
        walked.push(fuel);
    }
    assert.deepEqual(walked, []);

    const world = { add_queue: [] as any[] };
    const building = new AIBuilding({
        world: world,
        world_coords: [4, 8],
        name: "factory_hall",
    });
    building.event_collision({
        is_projectile: true,
        is_grenade: false,
        world_coords: [4, 9],
    });
    assert.equal(world.add_queue.length, 1);
    assert.equal(world.add_queue[0].name, "dirt");
    assert.equal(world.add_queue[0].world_builder_identity, "dirt");
});

test("an American-only map square logs and resets its image", () => {
    const before = log.data_log.length;
    const square = new MapSquare("north", [0, 0]);
    square.reset_image = false;
    square.map_objects = [{ world_builder_identity: "american_rifleman" }];

    square.update_map_control();

    assert.equal(square.map_control, "american");
    assert.equal(square.american_count, 1);
    assert.equal(square.image_index, 0);
    assert.equal(square.reset_image, true);
    const added = log.data_log.slice(before);
    assert.equal(added.length, 1);
    assert.equal(added[0]["classification"], "warn");
    assert.equal(added[0]["data"], "map_square.update_map_control - square is american. not ready for this");
});

test("armor_thickness returns on non-numeric parameters", () => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
        lines.push(args.map((part) => String(part)).join(" "));
    };
    try {
        armor_thickness_main(["armor_thickness.js", "nope", "60"]);
        armor_thickness_main(["armor_thickness.js", "20", "0"]);
    } finally {
        console.log = original;
    }
    assert.equal(lines[0], "Parameters must be numbers");
    assert.equal(lines.filter((line) => line === "Parameters must be numbers").length, 1);
    assert.equal(lines[lines.length - 1], "effective armor thickness: 20.0");
});
