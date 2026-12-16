/**
 * Spawn parity for the chunk-3A object definitions.
 *
 * Fixtures come from test/generate_chunk_3a_fixtures.py, which spawns the
 * same types through the Python world_builder. Each case uses its own seed.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { WorldObject } from "../code/engine/world_object.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const IS_FLAGS = [
    "is_player",
    "is_human",
    "is_vehicle",
    "is_airplane",
    "is_gun",
    "is_gun_magazine",
    "is_grenade",
    "is_handheld_antitank",
    "is_throwable",
    "is_radio",
    "is_large_human_pickup",
    "is_container",
    "is_ammo_container",
    "is_projectile",
    "is_consumable",
    "is_medical",
    "is_particle_effect",
    "is_turret",
    "is_rotor",
    "is_towable",
    "is_building",
    "is_map_pointer",
    "is_furniture",
    "is_ground_texture",
    "is_body",
    "is_vehicle_wreck",
    "is_hit_marker",
    "is_liquid",
    "is_solid",
    "is_gas",
    "is_melee",
    "is_gun_mag_carrier",
    "is_wearable",
];

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_3a_objects.json", "utf8"));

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

function toPlain(value: any): any {
    if (value === null || value === undefined || typeof value !== "object") {
        return value;
    }
    if (Array.isArray(value)) {
        return value.map(toPlain);
    }
    const out: Record<string, any> = {};
    for (const key of Object.keys(value)) {
        out[key] = toPlain(value[key]);
    }
    return out;
}

function deepEqual(actual: any, expected: any, path: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", path);
        assert.ok(near(actual, expected), path + " " + actual + " vs " + expected);
        return;
    }
    if (Array.isArray(expected)) {
        assert.ok(Array.isArray(actual), path + " expected array");
        assert.equal(actual.length, expected.length, path + " length");
        for (let i = 0; i < expected.length; i++) {
            deepEqual(actual[i], expected[i], path + "[" + i + "]");
        }
        return;
    }
    if (expected !== null && typeof expected === "object") {
        const plain = toPlain(actual);
        const actualKeys = Object.keys(plain).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, path + " keys");
        for (const key of expectedKeys) {
            deepEqual(plain[key], expected[key], path + "." + key);
        }
        return;
    }
    assert.deepEqual(actual, expected, path);
}

function snap(obj: any): any {
    const ai: Record<string, any> = {};
    for (const key of Object.keys(obj.ai)) {
        if (key === "owner") {
            continue;
        }
        const value = obj.ai[key];
        if (key === "task_map") {
            ai["task_map"] = Object.keys(value).sort();
            continue;
        }
        if (key === "inventory") {
            ai["inventory"] = value.map((item: any) => snap(item));
            continue;
        }
        if (value instanceof WorldObject) {
            ai[key] = snap(value);
            continue;
        }
        ai[key] = value;
    }
    const is_flags: Record<string, boolean> = {};
    for (const flag of IS_FLAGS) {
        is_flags[flag] = obj[flag];
    }
    return {
        name: obj.name,
        description: obj.description,
        world_builder_identity: obj.world_builder_identity,
        image_list: obj.image_list.slice(),
        weight: obj.weight,
        volume: obj.volume,
        rotation_angle: obj.rotation_angle,
        minimum_visible_scale: obj.minimum_visible_scale,
        no_update: obj.no_update,
        no_save: obj.no_save,
        collision: obj.collision,
        collision_radius: obj.collision_radius,
        render_level: obj.render_level,
        static_render_level: obj.static_render_level,
        world_coords: obj.world_coords.slice(),
        large_pickup_offset: obj.large_pickup_offset.slice(),
        bounding_circles: obj.bounding_circles,
        default_scale: obj.default_scale === undefined ? null : obj.default_scale,
        is_flags: is_flags,
        ai_class: obj.ai.constructor.name,
        ai: ai,
    };
}

test("chunk 3a registry and spawn lists", () => {
    for (const key of fixture.registered) {
        assert.equal(typeof OBJECT_REGISTRY[key], "function", key);
    }
    for (const key of fixture.spawn_skipped) {
        assert.equal(typeof OBJECT_REGISTRY[key], "function", key);
        assert.equal(fixture.cases.some((c: any) => c.type === key), false, key);
    }
    assert.deepEqual(world_builder.list_consumables, fixture.list_consumables);
    assert.deepEqual(world_builder.list_household_items, fixture.list_household_items);
});

for (const c of fixture.cases) {
    test("spawn " + c.type, () => {
        random.seed(c.seed);
        const spawned = world_builder.spawn_object({}, c.coords.slice(), c.type, false);
        assert.ok(spawned, c.type);
        deepEqual(snap(spawned), c.result, c.type);
    });
}
