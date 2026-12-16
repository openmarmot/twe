/**
 * Spawn parity for every human object definition.
 *
 * Fixtures come from test/generate_chunk_4b_fixtures.py. Each case uses its
 * own seed. The snapshot walks inventory and equipped gear the same way the
 * Python generator does.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { WorldObject } from "../code/engine/world_object.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as name_gen from "../code/engine/name_gen.js";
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

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_4b_humans.json", "utf8"));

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

function isPlainObject(value: any): boolean {
    if (value === null || typeof value !== "object") {
        return false;
    }
    if (Array.isArray(value) || value instanceof WorldObject) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

function norm(value: any, seen: WeakSet<any>): any {
    if (value === undefined) {
        return null;
    }
    if (value instanceof WorldObject) {
        return snap(value, seen);
    }
    if (value === null || typeof value === "boolean" || typeof value === "string" || typeof value === "number") {
        return value;
    }
    if (typeof value === "function") {
        return { "_callable": value.name || "fn" };
    }
    if (value instanceof Set) {
        const items = [];
        for (const item of value) {
            items.push(norm(item, seen));
        }
        return { "_set": items };
    }
    if (Array.isArray(value)) {
        return value.map((item) => norm(item, seen));
    }
    if (isPlainObject(value)) {
        const out: Record<string, any> = {};
        for (const key of Object.keys(value)) {
            out[key] = norm(value[key], seen);
        }
        return out;
    }
    if (value !== null && typeof value === "object") {
        return { "_class": value.constructor ? value.constructor.name : "object" };
    }
    return value;
}

function snap(obj: any, seen?: WeakSet<any>): any {
    if (seen === undefined) {
        seen = new WeakSet();
    }
    if (seen.has(obj)) {
        return { "_cycle": obj.world_builder_identity || obj.name };
    }
    seen.add(obj);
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
        if (key === "inventory" && Array.isArray(value)) {
            ai["inventory"] = value.map((item: any) => snap(item, seen));
            continue;
        }
        if (value instanceof WorldObject) {
            ai[key] = snap(value, seen);
            continue;
        }
        ai[key] = norm(value, seen);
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
        bounding_circles: norm(obj.bounding_circles, seen),
        default_scale: obj.default_scale === undefined ? null : obj.default_scale,
        is_flags: is_flags,
        ai_class: obj.ai.constructor.name,
        ai: ai,
    };
}

function deepEqual(actual: any, expected: any, path: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", path);
        assert.ok(near(actual, expected), path + " " + actual + " vs " + expected);
        return;
    }
    if (expected === null || expected === undefined) {
        assert.equal(actual ?? null, null, path);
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
    if (typeof expected === "object") {
        const plain = (actual instanceof WorldObject) ? snap(actual) : norm(actual, new WeakSet());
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

class SpawnWorld {
    add_queue: any[];
    remove_queue: any[];
    world_seconds: number;

    constructor() {
        this.add_queue = [];
        this.remove_queue = [];
        this.world_seconds = 0;
    }
}

function reset_name_pools(): void {
    // Same seed and refill as generate_chunk_4b_fixtures.py. Names are popped
    // from that shuffle, so the spawns have to run in fixture order.
    random.seed(44001);
    name_gen.german_draw.length = 0;
    name_gen.soviet_draw.length = 0;
    name_gen.polish_draw.length = 0;
    name_gen.refill(name_gen.german_draw, name_gen.german_names);
    name_gen.refill(name_gen.soviet_draw, name_gen.soviet_names);
    name_gen.refill(name_gen.polish_draw, name_gen.polish_names);
}

test("chunk 4b human registry", () => {
    for (const key of fixture.registered) {
        assert.equal(typeof OBJECT_REGISTRY[key], "function", key);
    }
    assert.equal(fixture.registered.length, fixture.cases.length);
});

test("spawn every human definition", () => {
    reset_name_pools();
    for (const c of fixture.cases) {
        random.seed(c.seed);
        const spawned = world_builder.spawn_object(new SpawnWorld(), c.coords.slice(), c.type, false);
        assert.ok(spawned, c.type);
        deepEqual(snap(spawned), c.result, c.type);
    }
});

void world_builder;
