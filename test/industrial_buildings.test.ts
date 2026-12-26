/**
 * Eastern Front industrial buildings: defs, sprites, map generation, overlaps.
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

const INDUSTRIAL_BUILDINGS = [
    "factory_hall",
    "machine_shop",
    "freight_depot",
    "grain_mill",
    "ruined_factory",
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

test("industrial buildings instantiate with sprites and bounding circles", () => {
    const world = new World();
    for (let i = 0; i < INDUSTRIAL_BUILDINGS.length; i++) {
        const identity = INDUSTRIAL_BUILDINGS[i];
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
        assert.equal(building_half_extent(identity), out_info.w / 2);
    }
});

test("map generation spawns industrial buildings around towns and rail yards", () => {
    const seen = new Set<string>();
    let town_maps_with_industry = 0;
    for (let n = 0; n < 24; n++) {
        const objects = map_generator.generate_map(["town"]);
        let found = false;
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (INDUSTRIAL_BUILDINGS.indexOf(id) !== -1) {
                seen.add(id);
                found = true;
            }
        }
        if (found) {
            town_maps_with_industry += 1;
        }
    }
    assert.ok(town_maps_with_industry >= 16);

    let yard_maps_with_industry = 0;
    for (let n = 0; n < 16; n++) {
        const objects = map_generator.generate_map(["rail_yard"]);
        let yards = 0;
        let industrial = 0;
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (id === "world_area_rail_yard") {
                yards += 1;
            }
            if (INDUSTRIAL_BUILDINGS.indexOf(id) !== -1) {
                seen.add(id);
                industrial += 1;
            }
        }
        assert.ok(yards >= 1);
        if (industrial >= 3) {
            yard_maps_with_industry += 1;
        }
    }
    assert.ok(yard_maps_with_industry >= 12);
    for (let i = 0; i < INDUSTRIAL_BUILDINGS.length; i++) {
        assert.equal(seen.has(INDUSTRIAL_BUILDINGS[i]), true, INDUSTRIAL_BUILDINGS[i]);
    }
});

test("generated maps keep industrial buildings off roads and off each other", () => {
    const maps = 100;
    const layouts = [
        ["town"],
        ["town", "town"],
        ["town", "airport"],
        ["town", "rail_yard"],
        ["town", "town", "airport"],
        ["rail_yard", "airport"],
    ];
    for (let n = 0; n < maps; n++) {
        const objects = map_generator.generate_map(layouts[n % layouts.length]);
        const buildings = [];
        const corridors = corridors_from_map_objects(objects);
        const runway = [];
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (map_generator.is_building_identity(id)) {
                buildings.push(objects[i]);
            }
            if (id === "concrete_square") {
                runway.push(objects[i]);
            }
        }
        assert.ok(buildings.length > 0);
        if (runway.length > 0) {
            assert.equal(runway.length, 400, "runway tile count changed on map " + n);
        }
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
            if (runway.length > 0 && map_generator.is_industrial_identity(b.world_builder_identity)) {
                const half = building_half_extent(b.world_builder_identity);
                for (let ri = 0; ri < runway.length; ri++) {
                    const dx = b.world_coords[0] - runway[ri].world_coords[0];
                    const dy = b.world_coords[1] - runway[ri].world_coords[1];
                    assert.ok(
                        dx * dx + dy * dy > (half + 40) * (half + 40),
                        "industrial building overlaps runway on map " + n,
                    );
                }
            }
        }
    }
});
