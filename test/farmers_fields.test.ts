/**
 * Eastern Front farmers' fields: sprites, map generation, and clearance.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import {
    FIELD_IDENTITIES,
    FIELD_TILE_SIZE,
    FENCE_LENGTH,
    FENCE_WIDTH,
    HAYSTACK_SIZE,
    is_field_identity,
} from "../code/engine/farm_identities.js";
import {
    farm_object_hits_building,
    field_tile_corners,
    rect_overlaps_any_corridor,
} from "../code/engine/farm_fields.js";
import {
    building_half_extent,
    corridors_from_map_objects,
    rotated_rect_corners,
} from "../code/engine/road_types.js";
import { TREE_IDENTITIES } from "../code/engine/tree_identities.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { WorldGridSquare } from "../code/engine/world_grid_square.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function png_size(file: string): number[] {
    const data = fs.readFileSync(file);
    assert.equal(data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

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

test("farm field, fence, and haystack objects instantiate as ground or cover props", () => {
    const world = new World();
    for (let i = 0; i < FIELD_IDENTITIES.length; i++) {
        const identity = FIELD_IDENTITIES[i];
        const field = world_builder.spawn_object(world, [20, 30], identity, false);
        assert.ok(field, identity + " should spawn");
        assert.equal(field.world_builder_identity, identity);
        assert.equal(field.is_ground_texture, true);
        assert.equal(field.render_level, 0);
        assert.equal(field.collision, false);
        const image_path = path.join(ROOT, "code", "images", identity + ".png");
        assert.equal(fs.existsSync(image_path), true, image_path);
        assert.deepEqual(png_size(image_path), [FIELD_TILE_SIZE, FIELD_TILE_SIZE]);
    }

    const fence = world_builder.spawn_object(world, [0, 0], "wooden_fence", false);
    assert.ok(fence);
    assert.equal(fence.collision, true);
    assert.ok(fence.bounding_circles.length >= 3);
    assert.ok(fence.render_level > 0);
    assert.deepEqual(
        png_size(path.join(ROOT, "code", "images", "wooden_fence.png")),
        [FENCE_LENGTH, FENCE_WIDTH],
    );

    const hay = world_builder.spawn_object(world, [0, 0], "haystack", false);
    assert.ok(hay);
    assert.equal(hay.collision, true);
    assert.ok(hay.collision_radius >= 36);
    assert.deepEqual(
        png_size(path.join(ROOT, "code", "images", "haystack.png")),
        [HAYSTACK_SIZE, HAYSTACK_SIZE],
    );

    const square = new WorldGridSquare(0, 0, [0, 0], [1000, 1000], 1000);
    square.add_wo_object({
        world_builder_identity: "haystack",
        world_coords: [200, 200],
        name: "haystack",
        no_update: true,
        is_human: false,
        is_building: false,
        is_vehicle: false,
        is_gun_magazine: false,
        is_gun: false,
        is_container: false,
        is_radio: false,
        is_furniture: false,
    });
    square.compute_terrain_values();
    assert.equal(square.get_terrain_type([200, 200]), 1);
});

test("generated maps include fields, windbreaks, fences, and haystacks", () => {
    let maps_with_fields = 0;
    let maps_with_fence = 0;
    let maps_with_hay = 0;
    let maps_with_windbreak = 0;
    const seen_fields = new Set();
    for (let n = 0; n < 12; n++) {
        const objects = map_generator.generate_map(["town", "town"]);
        let fields = 0;
        let fences = 0;
        let hay = 0;
        let trees_near_fields = 0;
        const field_tiles = [];
        for (let i = 0; i < objects.length; i++) {
            const id = objects[i].world_builder_identity;
            if (is_field_identity(id)) {
                fields += 1;
                seen_fields.add(id);
                field_tiles.push(objects[i]);
            } else if (id === "wooden_fence") {
                fences += 1;
            } else if (id === "haystack") {
                hay += 1;
            }
        }
        for (let i = 0; i < objects.length; i++) {
            if (!TREE_IDENTITIES.has(objects[i].world_builder_identity)) {
                continue;
            }
            for (let f = 0; f < field_tiles.length; f++) {
                const dx = objects[i].world_coords[0] - field_tiles[f].world_coords[0];
                const dy = objects[i].world_coords[1] - field_tiles[f].world_coords[1];
                if (dx * dx + dy * dy < 420 * 420) {
                    trees_near_fields += 1;
                    break;
                }
            }
        }
        if (fields > 0) maps_with_fields += 1;
        if (fences > 0) maps_with_fence += 1;
        if (hay > 0) maps_with_hay += 1;
        if (trees_near_fields > 0) maps_with_windbreak += 1;
        assert.ok(fields > 0, "map " + n + " has no farm fields");
        assert.ok(fences > 0, "map " + n + " has no wooden fences");
        assert.ok(hay > 0, "map " + n + " has no haystacks");
        assert.ok(trees_near_fields > 0, "map " + n + " has no windbreak trees");
    }
    assert.equal(maps_with_fields, 12);
    assert.equal(maps_with_fence, 12);
    assert.equal(maps_with_hay, 12);
    assert.equal(maps_with_windbreak, 12);
    for (let i = 0; i < FIELD_IDENTITIES.length; i++) {
        assert.equal(seen_fields.has(FIELD_IDENTITIES[i]), true, FIELD_IDENTITIES[i]);
    }
});

test("100 generated maps keep fields, fences, haystacks, and windbreaks off roads and buildings", () => {
    const layouts = [
        ["town"],
        ["town", "town"],
        ["town", "town", "town"],
        ["town", "airport"],
        ["town", "town", "airport"],
    ];
    for (let n = 0; n < 100; n++) {
        const areas = layouts[n % layouts.length];
        const objects = map_generator.generate_map(areas);
        const corridors = corridors_from_map_objects(objects);
        const buildings = [];
        const fields = [];
        const props = [];
        const runway = [];
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            const id = obj.world_builder_identity;
            if (map_generator.is_building_identity(id)) {
                buildings.push(obj);
            } else if (is_field_identity(id)) {
                fields.push(obj);
            } else if (id === "wooden_fence" || id === "haystack") {
                props.push(obj);
            } else if (id === "concrete_square") {
                runway.push(obj);
            }
        }
        assert.ok(fields.length > 0, "map " + n + " has no fields");
        for (let i = 0; i < fields.length; i++) {
            const corners = field_tile_corners(fields[i]);
            assert.equal(
                rect_overlaps_any_corridor(corners, corridors),
                false,
                "field overlaps a road on map " + n,
            );
            for (let b = 0; b < buildings.length; b++) {
                const half = building_half_extent(buildings[b].world_builder_identity);
                const brot = Number(buildings[b].rotation);
                const bcorners = rotated_rect_corners(
                    buildings[b].world_coords[0], buildings[b].world_coords[1], brot, half
                );
                assert.equal(
                    sat_overlap(corners, bcorners),
                    false,
                    "field overlaps " + buildings[b].world_builder_identity + " on map " + n,
                );
            }
            for (let r = 0; r < runway.length; r++) {
                const dx = fields[i].world_coords[0] - runway[r].world_coords[0];
                const dy = fields[i].world_coords[1] - runway[r].world_coords[1];
                assert.ok(
                    dx * dx + dy * dy > 260 * 260,
                    "field overlaps a runway tile on map " + n,
                );
            }
        }
        for (let i = 0; i < props.length; i++) {
            const extra = props[i].world_builder_identity === "haystack" ? 28 : 18;
            let hit = false;
            for (let c = 0; c < corridors.length; c++) {
                const corr = corridors[c];
                const dx = props[i].world_coords[0];
                const dy = props[i].world_coords[1];
                const sx = corr.start[0];
                const sy = corr.start[1];
                const vx = corr.end[0] - sx;
                const vy = corr.end[1] - sy;
                const len2 = vx * vx + vy * vy;
                let t = len2 < 1e-6 ? 0 : ((dx - sx) * vx + (dy - sy) * vy) / len2;
                if (t < 0) t = 0;
                if (t > 1) t = 1;
                const ox = dx - (sx + vx * t);
                const oy = dy - (sy + vy * t);
                const half = corr.corridor_half + extra;
                if (ox * ox + oy * oy <= half * half) {
                    hit = true;
                    break;
                }
            }
            assert.equal(hit, false, props[i].world_builder_identity + " overlaps a road on map " + n);
            for (let b = 0; b < buildings.length; b++) {
                assert.equal(
                    farm_object_hits_building(props[i], buildings[b], extra),
                    false,
                    props[i].world_builder_identity + " overlaps a building on map " + n,
                );
            }
        }
        if (areas.indexOf("airport") !== -1) {
            assert.equal(runway.length, 400, "runway tile count changed on map " + n);
            let min_x = runway[0].world_coords[0];
            let max_x = runway[0].world_coords[0];
            let min_y = runway[0].world_coords[1];
            let max_y = runway[0].world_coords[1];
            for (let i = 0; i < runway.length; i++) {
                const x = runway[i].world_coords[0];
                const y = runway[i].world_coords[1];
                if (x < min_x) min_x = x;
                if (x > max_x) max_x = x;
                if (y < min_y) min_y = y;
                if (y > max_y) max_y = y;
            }
            const span_x = max_x - min_x;
            const span_y = max_y - min_y;
            assert.ok(
                (span_x > 7000 && span_y < 400) || (span_y > 7000 && span_x < 400),
                "runway split or reshaped on map " + n,
            );
        }
    }
});
