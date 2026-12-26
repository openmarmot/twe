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
import {
    building_half_extent,
    building_overlaps_any_corridor,
    corridors_from_map_objects,
    rotated_rect_corners,
} from "../code/engine/road_types.js";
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

function sat_overlap(a: number[][], b: number[][]): boolean {
    const polys = [a, b];
    for (let p = 0; p < polys.length; p++) {
        const poly = polys[p];
        for (let i = 0; i < poly.length; i++) {
            const j = (i + 1) % poly.length;
            const ex = poly[j][0] - poly[i][0];
            const ey = poly[j][1] - poly[i][1];
            const ax = -ey;
            const ay = ex;
            let amin = Infinity;
            let amax = -Infinity;
            let bmin = Infinity;
            let bmax = -Infinity;
            for (let k = 0; k < a.length; k++) {
                const pa = a[k][0] * ax + a[k][1] * ay;
                if (pa < amin) amin = pa;
                if (pa > amax) amax = pa;
            }
            for (let k = 0; k < b.length; k++) {
                const pb = b[k][0] * ax + b[k][1] * ay;
                if (pb < bmin) bmin = pb;
                if (pb > bmax) bmax = pb;
            }
            if (amax < bmin || bmax < amin) {
                return false;
            }
        }
    }
    return true;
}

function buildings_overlap(a: any, b: any): boolean {
    const ha = building_half_extent(a.world_builder_identity);
    const hb = building_half_extent(b.world_builder_identity);
    const ca = rotated_rect_corners(a.world_coords[0], a.world_coords[1], a.rotation, ha);
    const cb = rotated_rect_corners(b.world_coords[0], b.world_coords[1], b.rotation, hb);
    return sat_overlap(ca, cb);
}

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
        const objects = map_generator.generate_map(["town"]);
        const towns = [];
        for (let i = 0; i < objects.length; i++) {
            if (objects[i].world_builder_identity === "world_area_town") {
                towns.push(objects[i]);
            }
        }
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
            if (map_generator.is_house_identity(id)
                || map_generator.is_industrial_identity(id)) {
                houses += 1;
            }
        }
        assert.ok(towns.length >= 1);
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
        const corridors = corridors_from_map_objects(objects);
        for (let i = 0; i < objects.length; i++) {
            if (map_generator.is_building_identity(objects[i].world_builder_identity)) {
                buildings.push(objects[i]);
            }
        }
        assert.ok(buildings.length > 0);
        for (let bi = 0; bi < buildings.length; bi++) {
            const b = buildings[bi];
            assert.equal(
                building_overlaps_any_corridor(b, corridors),
                false,
                "building-road overlap on map " + n + " " + b.world_builder_identity,
            );
            for (let bj = bi + 1; bj < buildings.length; bj++) {
                assert.equal(
                    buildings_overlap(b, buildings[bj]),
                    false,
                    "building-building overlap on map " + n,
                );
            }
        }
    }
});
