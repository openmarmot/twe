/**
 * Spawn parity for every vehicle object definition (chunk 4A).
 *
 * Fixtures come from test/generate_chunk_4a_fixtures.py. Each case uses its
 * own seed. Turrets are spawned into a stand-in world, the same way the
 * Python definitions call spawn_object(..., true).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { VehicleRole } from "../code/engine/vehicle_role.js";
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

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_4a_objects.json", "utf8"));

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
    if (Array.isArray(expected)) {
        assert.ok(Array.isArray(actual), path + " expected array");
        assert.equal(actual.length, expected.length, path + " length");
        for (let i = 0; i < expected.length; i++) {
            deepEqual(actual[i], expected[i], path + "[" + i + "]");
        }
        return;
    }
    if (expected !== null && typeof expected === "object") {
        const actualKeys = Object.keys(actual).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, path + " keys");
        for (const key of expectedKeys) {
            deepEqual(actual[key], expected[key], path + "." + key);
        }
        return;
    }
    assert.deepEqual(actual, expected, path);
}

class Snapper {
    ids: Map<any, number>;
    next_id: number;

    constructor() {
        this.ids = new Map();
        this.next_id = 0;
    }

    ref(obj: any): any {
        if (this.ids.has(obj)) {
            return { _ref: this.ids.get(obj) };
        }
        const id = this.next_id;
        this.next_id += 1;
        this.ids.set(obj, id);
        return null;
    }

    norm(value: any): any {
        if (value instanceof WorldObject) {
            return this.snap(value);
        }
        if (value instanceof VehicleRole) {
            return this.snap_role(value);
        }
        if (value === null || value === undefined || typeof value !== "object") {
            return value === undefined ? null : value;
        }
        if (Array.isArray(value)) {
            return value.map((item) => this.norm(item));
        }
        const out: Record<string, any> = {};
        const keys = Object.keys(value).sort();
        for (const key of keys) {
            out[key] = this.norm(value[key]);
        }
        return out;
    }

    snap_role(role: any): any {
        const existing = this.ref(role);
        if (existing !== null) {
            return existing;
        }
        return {
            _class: "VehicleRole",
            role_name: role.role_name,
            is_driver: role.is_driver,
            is_gunner: role.is_gunner,
            is_assistant_gunner: role.is_assistant_gunner,
            is_radio_operator: role.is_radio_operator,
            is_commander: role.is_commander,
            is_passenger: role.is_passenger,
            role_occupied: role.role_occupied,
            seat_visible: role.seat_visible,
            seat_rotates_with_turret: role.seat_rotates_with_turret,
            seat_rotation: role.seat_rotation,
            seat_offset: [role.seat_offset[0], role.seat_offset[1]],
            vehicle: this.norm(role.vehicle),
            turret: this.norm(role.turret),
            radio: this.norm(role.radio),
            human: this.norm(role.human),
        };
    }

    snap(obj: any): any {
        const existing = this.ref(obj);
        if (existing !== null) {
            return existing;
        }
        const ai: Record<string, any> = {};
        const keys = Object.keys(obj.ai).sort();
        for (const key of keys) {
            if (key === "owner") {
                continue;
            }
            const value = obj.ai[key];
            if (key === "task_map") {
                ai["task_map"] = Object.keys(value).sort();
                continue;
            }
            ai[key] = this.norm(value);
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
            bounding_circles: this.norm(obj.bounding_circles),
            default_scale: obj.default_scale === undefined ? null : obj.default_scale,
            drag_coefficient: obj.drag_coefficient,
            frontal_area: obj.frontal_area,
            altitude: obj.altitude,
            heading: obj.heading.slice(),
            is_flags: is_flags,
            ai_class: obj.ai.constructor.name,
            ai: ai,
        };
    }
}

class SpawnWorld {
    add_queue: any[];
    remove_queue: any[];

    constructor() {
        this.add_queue = [];
        this.remove_queue = [];
    }
}

test("chunk 4a vehicle registry", () => {
    for (const key of fixture.registered) {
        assert.equal(typeof OBJECT_REGISTRY[key], "function", key);
    }
});

for (const c of fixture.cases) {
    test("spawn " + c.type, () => {
        random.seed(c.seed);
        const spawned = world_builder.spawn_object(new SpawnWorld(), c.coords.slice(), c.type, false);
        assert.ok(spawned, c.type);
        deepEqual(new Snapper().snap(spawned), c.result, c.type);
    });
}
