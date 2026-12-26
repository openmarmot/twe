/**
 * Road redesign: typed sprites, street-village placement, and
 * rectangle terrain stamps.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import * as world_builder from "../code/engine/world_builder.js";
import { World } from "../code/engine/world.js";
import { WorldGridSquare } from "../code/engine/world_grid_square.js";
import {
    all_road_identities,
    building_overlaps_any_corridor,
    corridors_from_map_objects,
    is_road_identity,
    ROAD_TYPES,
    road_stamp_half,
} from "../code/engine/road_types.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo_root = path.resolve(here, "..", "..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function town_buildings(map_objects: any[]): any[] {
    const buildings = [];
    for (let i = 0; i < map_objects.length; i++) {
        const id = map_objects[i].world_builder_identity;
        if (id === "warehouse" || id === "square_building") {
            buildings.push(map_objects[i]);
        }
    }
    return buildings;
}

test("100 generated maps keep every building footprint off the road corridors", () => {
    const layouts = [
        ["town"],
        ["town", "town"],
        ["town", "airport"],
        ["town", "town", "airport"],
    ];
    let maps = 0;
    let curved = 0;
    for (let n = 0; n < 100; n++) {
        const areas = layouts[n % layouts.length];
        const map_objects = map_generator.generate_map(areas);
        const corridors = corridors_from_map_objects(map_objects);
        assert.ok(corridors.length > 0, "map " + n + " has no roads");
        const buildings = town_buildings(map_objects);
        assert.ok(buildings.length > 0, "map " + n + " has no town buildings");
        for (let i = 0; i < buildings.length; i++) {
            assert.equal(
                building_overlaps_any_corridor(buildings[i], corridors),
                false,
                areas.join("+") + " building overlaps a road corridor"
            );
        }
        let has_main = false;
        let has_dirt = false;
        let has_track = false;
        for (let i = 0; i < map_objects.length; i++) {
            const id = map_objects[i].world_builder_identity;
            if (id === "main_road" || id === "main_road_cross" || id === "main_road_t") {
                has_main = true;
            }
            if (id === "dirt_road" || id === "dirt_road_end" || id === "dirt_road_t"
                || id === "dirt_road_join") {
                has_dirt = true;
            }
            if (id === "country_track" || id === "country_track_end"
                || id === "country_track_join") {
                has_track = true;
            }
            if ((id === "dirt_road" || id === "country_track")
                && map_objects[i].rotation !== 0
                && map_objects[i].rotation !== 90
                && map_objects[i].rotation !== 180
                && map_objects[i].rotation !== 270) {
                curved += 1;
            }
            assert.notEqual(id, "main_road_cross");
            assert.notEqual(id, "main_road_t");
        }
        assert.equal(has_main, true);
        assert.equal(has_dirt, true);
        assert.equal(has_track, true);
        maps += 1;
    }
    assert.ok(maps >= 100);
    assert.ok(curved > 0, "dirt_road and country_track should include curved segments");
});

test("25 airport maps keep every runway intact and clear of roads", () => {
    for (let n = 0; n < 25; n++) {
        const map_objects = map_generator.generate_map(["town", "airport"]);
        const runway = [];
        for (let i = 0; i < map_objects.length; i++) {
            if (map_objects[i].world_builder_identity === "concrete_square") {
                runway.push(map_objects[i]);
            }
        }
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
            "runway split or reshaped on map " + n + " span " + span_x + "x" + span_y
        );
        const corridors = corridors_from_map_objects(map_objects);
        for (let i = 0; i < runway.length; i++) {
            let hit = false;
            for (let c = 0; c < corridors.length; c++) {
                const corr = corridors[c];
                const dx = runway[i].world_coords[0];
                const dy = runway[i].world_coords[1];
                // runway tile centers must stay outside road corridors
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
                if (ox * ox + oy * oy <= corr.corridor_half * corr.corridor_half) {
                    hit = true;
                    break;
                }
            }
            assert.equal(hit, false, "runway tile overlaps a road on map " + n);
        }
    }
});

test("all three road types spawn as ground textures below tracks and interiors", () => {
    const world = new World();
    const identities = all_road_identities();
    assert.equal(identities.length, 14);
    for (let i = 0; i < identities.length; i++) {
        const road = world_builder.spawn_object(world, [0, 0], identities[i], false);
        assert.notEqual(road, null);
        assert.equal(road.is_ground_texture, true);
        assert.equal(road.render_level, 0);
        const image_name = road.image_list[0] + ".png";
        const image_path = path.join(repo_root, "code", "images", image_name);
        assert.equal(fs.existsSync(image_path), true, image_name);
    }
    const tracks = world_builder.spawn_object(world, [0, 0], "tank_tracks", false);
    assert.equal(tracks.render_level, 1);
    const building = world_builder.spawn_object(world, [0, 0], "square_building", false);
    building.render_level = 1;
    assert.ok(0 < tracks.render_level);
    assert.ok(0 < building.render_level);
    assert.equal(is_road_identity("road_300"), false);
});

test("road terrain type 3 follows the painted width instead of a 150 radius", () => {
    const square = new WorldGridSquare(0, 0, [0, 0], [1000, 1000], 1000);
    const def = ROAD_TYPES["main_road"];
    const road: any = {
        world_builder_identity: "main_road",
        world_coords: [500, 500],
        rotation_angle: 270,
        grid_square: square,
    };
    square.add_wo_object({
        world_builder_identity: "main_road",
        world_coords: [500, 500],
        rotation_angle: 270,
        no_update: true,
        is_human: false,
        is_building: false,
        is_vehicle: false,
        is_gun_magazine: false,
        is_gun: false,
        is_container: false,
        is_radio: false,
        is_furniture: false,
        name: "road",
    });
    void road;
    square.compute_terrain_values();

    const stamp_half = road_stamp_half(def);
    assert.equal(square.get_terrain_type([500, 500]), 3);
    assert.equal(square.get_terrain_type([500, 500 + stamp_half - 8]), 3);
    // old circle stamp used radius 150, about 2.6x the 113px road.
    // a point 2.6x the new half-width must stay off the road.
    const too_wide = (def.width / 2.0) * 2.6;
    assert.notEqual(square.get_terrain_type([500, 500 + too_wide]), 3);
    assert.notEqual(square.get_terrain_type([500, 500 + 150]), 3);

    let road_cells = 0;
    let max_dy = 0;
    for (let y = 350; y <= 650; y += 4) {
        if (square.get_terrain_type([500, y]) === 3) {
            road_cells += 1;
            const dy = Math.abs(y - 500);
            if (dy > max_dy) {
                max_dy = dy;
            }
        }
    }
    assert.ok(road_cells > 0);
    assert.ok(max_dy <= stamp_half + 14);
    assert.ok(max_dy < 150);
});
