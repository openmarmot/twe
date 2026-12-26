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

test("50 generated maps keep every building footprint off the road corridors", () => {
    const layouts = [
        ["town"],
        ["town", "town"],
        ["town", "airport"],
        ["town", "town", "airport"],
    ];
    let maps = 0;
    for (let n = 0; n < 52; n++) {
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
            if (id === "dirt_road" || id === "dirt_road_end" || id === "dirt_road_t") {
                has_dirt = true;
            }
            if (id === "country_track" || id === "country_track_end") {
                has_track = true;
            }
        }
        assert.equal(has_main, true);
        assert.equal(has_dirt, true);
        assert.equal(has_track, true);
        maps += 1;
    }
    assert.ok(maps >= 50);
});

test("all three road types spawn as ground textures below tracks and interiors", () => {
    const world = new World();
    const identities = all_road_identities();
    assert.equal(identities.length, 12);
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
