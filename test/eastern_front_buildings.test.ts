/**
 * Eastern Front village buildings: defs, sprites, map generation, overlaps.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import * as world_builder from "../code/engine/world_builder.js";
import { World } from "../code/engine/world.js";

const NEW_BUILDINGS = [
    "wooden_cottage",
    "village_house",
    "barn",
    "townhouse_l",
    "village_church",
    "ruined_house",
];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function png_info(file_path: string): { w: number, h: number, color: number } {
    const buf = fs.readFileSync(file_path);
    assert.equal(buf[0], 137);
    assert.equal(buf.toString("ascii", 1, 4), "PNG");
    return {
        w: buf.readUInt32BE(16),
        h: buf.readUInt32BE(20),
        color: buf[25],
    };
}

test("new Eastern Front buildings instantiate with sprites and bounding circles", () => {
    const world = new World();
    for (let i = 0; i < NEW_BUILDINGS.length; i++) {
        const identity = NEW_BUILDINGS[i];
        assert.equal(typeof OBJECT_REGISTRY[identity], "function");
        const building = world_builder.spawn_object(world, [40, 50], identity, false);
        assert.notEqual(building, null);
        assert.equal(building.is_building, true);
        assert.equal(building.image_list[0], identity + "_outside");
        assert.equal(building.image_list[1], identity + "_inside");
        assert.ok(building.bounding_circles.length >= 4);
        assert.ok(building.collision_radius > 50);

        const outside = path.join(ROOT, "code", "images", identity + "_outside.png");
        const inside = path.join(ROOT, "code", "images", identity + "_inside.png");
        assert.equal(fs.existsSync(outside), true);
        assert.equal(fs.existsSync(inside), true);
        const out_info = png_info(outside);
        const in_info = png_info(inside);
        assert.equal(out_info.color, 6);
        assert.equal(in_info.color, 6);
        assert.equal(out_info.w, in_info.w);
        assert.equal(out_info.h, in_info.h);
        assert.equal(out_info.w, out_info.h);
    }
});

test("street villages spawn the new buildings and keep one church at most", () => {
    let saw_new = false;
    for (let n = 0; n < 24; n++) {
        const objects = map_generator.generate_map_area_town([0, 0], "town");
        let churches = 0;
        let houses = 0;
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (NEW_BUILDINGS.indexOf(id) !== -1) {
                saw_new = true;
            }
            if (id === "village_church") {
                churches += 1;
            }
            if (map_generator.is_house_identity(id) || id === "warehouse") {
                houses += 1;
            }
        }
        assert.ok(churches <= 1);
        assert.ok(houses >= 4);
    }
    assert.equal(saw_new, true);
});

test("generated maps keep buildings off roads and off each other", () => {
    const maps = 100;
    for (let n = 0; n < maps; n++) {
        const objects = map_generator.generate_map(["town", "town", "airport"]);
        const buildings = [];
        const roads = [];
        const churches_by_town: number[] = [];
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (map_generator.is_building_identity(obj.world_builder_identity)) {
                buildings.push(obj);
            } else if (obj.world_builder_identity === "road_300") {
                roads.push(obj);
            }
        }
        assert.ok(buildings.length > 0);
        for (let bi = 0; bi < buildings.length; bi++) {
            const b = buildings[bi];
            const ba = map_generator.building_aabb(b);
            for (let ri = 0; ri < roads.length; ri++) {
                assert.equal(
                    map_generator.aabb_overlap(ba, map_generator.road_aabb(roads[ri]), 0),
                    false,
                    "building-road overlap on map " + n + " " + b.world_builder_identity,
                );
            }
            for (let bj = bi + 1; bj < buildings.length; bj++) {
                assert.equal(
                    map_generator.aabb_overlap(ba, map_generator.building_aabb(buildings[bj]), 0),
                    false,
                    "building-building overlap on map " + n,
                );
            }
        }
        void churches_by_town;
    }
});
