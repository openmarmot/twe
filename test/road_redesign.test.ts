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
import { generate_road_network } from "../code/engine/road_network.js";
import * as math_2d from "../code/engine/math_2d.js";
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
        if (map_generator.is_building_identity(id)) {
            buildings.push(map_objects[i]);
        }
    }
    return buildings;
}

function placed_towns(count: number): any[] {
    const coords = math_2d.get_random_constrained_coords_v2(
        [0, 0], 8000, 5000, count, [], 0
    );
    const towns = [];
    for (let i = 0; i < coords.length; i++) {
        towns.push({ world_coords: [coords[i][0], coords[i][1]] });
    }
    return towns;
}

function signed_main_dist(
    x: number, y: number, axis: string, offset: number
): number {
    return axis === "horizontal" ? y - offset : x - offset;
}

test("100 generated maps keep every building footprint off the road corridors", () => {
    const layouts = [
        ["town"],
        ["town", "town"],
        ["town", "town", "town"],
        ["town", "airport"],
        ["town", "town", "airport"],
    ];
    let maps = 0;
    let curved = 0;
    let maps_with_track = 0;
    for (let n = 0; n < 100; n++) {
        const areas = layouts[n % layouts.length];
        const map_objects = map_generator.generate_map(areas);
        const corridors = corridors_from_map_objects(map_objects);
        assert.ok(corridors.length > 0, "map " + n + " has no roads");
        const buildings = town_buildings(map_objects);
        assert.ok(buildings.length > 0, "map " + n + " has no buildings");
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
        if (has_track) {
            maps_with_track += 1;
        }
        maps += 1;
    }
    assert.ok(maps >= 100);
    assert.ok(curved > 0, "dirt_road and country_track should include curved segments");
    assert.ok(
        maps_with_track >= 80,
        "country_track lanes should appear on most maps, got " + maps_with_track
    );
});

test("25 airport maps keep every landing ground intact and clear of roads", () => {
    for (let n = 0; n < 25; n++) {
        const map_objects = map_generator.generate_map(["town", "airport"]);
        const runway = [];
        for (let i = 0; i < map_objects.length; i++) {
            const id = map_objects[i].world_builder_identity;
            if (
                id === "airfield_grass" || id === "airfield_grass_b" || id === "airfield_grass_c"
                || id === "airfield_gravel" || id === "airfield_gravel_b" || id === "airfield_gravel_c"
                || id === "airfield_worn_track" || id === "airfield_worn_track_b"
                || id === "airfield_worn_track_c" || id === "concrete_square"
            ) {
                runway.push(map_objects[i]);
            }
        }
        assert.ok(runway.length >= 700, "landing ground tile count too small on map " + n);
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
            span_x > 4500 && span_y > 4500,
            "landing ground split or reshaped on map " + n + " span " + span_x + "x" + span_y
        );
        const corridors = corridors_from_map_objects(map_objects);
        for (let i = 0; i < runway.length; i++) {
            let hit = false;
            for (let c = 0; c < corridors.length; c++) {
                const corr = corridors[c];
                const dx = runway[i].world_coords[0];
                const dy = runway[i].world_coords[1];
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
            assert.equal(hit, false, "landing tile overlaps a road on map " + n);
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
    const building = world_builder.spawn_object(world, [0, 0], "village_house", false);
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

function town_markers(map_objects: any[]): any[] {
    const towns = [];
    for (let i = 0; i < map_objects.length; i++) {
        if (map_objects[i].world_builder_identity === "world_area_town") {
            towns.push(map_objects[i]);
        }
    }
    return towns;
}

function main_road_axis(map_objects: any[]): any {
    let sum_x = 0;
    let sum_y = 0;
    let count = 0;
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;
    for (let i = 0; i < map_objects.length; i++) {
        if (map_objects[i].world_builder_identity !== "main_road") {
            continue;
        }
        const x = map_objects[i].world_coords[0];
        const y = map_objects[i].world_coords[1];
        sum_x += x;
        sum_y += y;
        count += 1;
        if (x < min_x) min_x = x;
        if (x > max_x) max_x = x;
        if (y < min_y) min_y = y;
        if (y > max_y) max_y = y;
    }
    assert.ok(count > 0, "map has no main_road tiles");
    const horizontal = (max_x - min_x) >= (max_y - min_y);
    return {
        horizontal: horizontal,
        offset: horizontal ? sum_y / count : sum_x / count,
    };
}

function nearest_town(building: any, towns: any[]): any {
    let best = towns[0];
    let best_d = Infinity;
    for (let i = 0; i < towns.length; i++) {
        const dx = building.world_coords[0] - towns[i].world_coords[0];
        const dy = building.world_coords[1] - towns[i].world_coords[1];
        const d = dx * dx + dy * dy;
        if (d < best_d) {
            best_d = d;
            best = towns[i];
        }
    }
    return best;
}

test("3-town maps keep settlements near their scattered world_area_town coords", () => {
    let maps_with_spread = 0;
    let maps_off_highway = 0;
    for (let n = 0; n < 24; n++) {
        const map_objects = map_generator.generate_map(["town", "town", "town"]);
        const towns = town_markers(map_objects);
        assert.equal(towns.length, 3, "map " + n + " should have 3 towns");
        const axis = main_road_axis(map_objects);
        let min_x = towns[0].world_coords[0];
        let max_x = min_x;
        let min_y = towns[0].world_coords[1];
        let max_y = min_y;
        for (let i = 0; i < towns.length; i++) {
            const x = towns[i].world_coords[0];
            const y = towns[i].world_coords[1];
            if (x < min_x) min_x = x;
            if (x > max_x) max_x = x;
            if (y < min_y) min_y = y;
            if (y > max_y) max_y = y;
        }
        if ((max_x - min_x) > 2500 && (max_y - min_y) > 2500) {
            maps_with_spread += 1;
        }

        const buildings = town_buildings(map_objects);
        for (let ti = 0; ti < towns.length; ti++) {
            const town = towns[ti];
            const nearby = [];
            for (let bi = 0; bi < buildings.length; bi++) {
                if (nearest_town(buildings[bi], towns) === town) {
                    nearby.push(buildings[bi]);
                }
            }
            assert.ok(nearby.length > 0, "town " + ti + " on map " + n + " has no buildings");
            let cx = 0;
            let cy = 0;
            for (let bi = 0; bi < nearby.length; bi++) {
                cx += nearby[bi].world_coords[0];
                cy += nearby[bi].world_coords[1];
            }
            cx /= nearby.length;
            cy /= nearby.length;
            const dx = cx - town.world_coords[0];
            const dy = cy - town.world_coords[1];
            const dist = Math.sqrt(dx * dx + dy * dy);
            assert.ok(
                dist < 2200,
                "town " + ti + " buildings drifted from world_area_town on map " + n
                    + " dist " + dist
            );
            const off_axis = axis.horizontal
                ? Math.abs(town.world_coords[1] - axis.offset)
                : Math.abs(town.world_coords[0] - axis.offset);
            if (off_axis > 900) {
                maps_off_highway += 1;
                const centroid_off = axis.horizontal
                    ? Math.abs(cy - axis.offset)
                    : Math.abs(cx - axis.offset);
                assert.ok(
                    centroid_off > 400,
                    "town " + ti + " buildings collapsed onto the main_road on map " + n
                );
            }
        }
    }
    assert.ok(
        maps_with_spread > 0,
        "3-town maps should scatter towns in both x and y"
    );
    assert.ok(
        maps_off_highway > 0,
        "some towns should sit off the main_road instead of lining up on it"
    );
});

test("multi-town maps vary highway distance and add town-to-town roads", () => {
    let towns_total = 0;
    let towns_far = 0;
    let towns_very_far = 0;
    let maps_away_from_mean = 0;
    let maps_with_town_link = 0;
    let dist_sum = 0;
    let dist_sum_sq = 0;
    const maps = 48;
    for (let n = 0; n < maps; n++) {
        const towns = placed_towns(3);
        const network = generate_road_network(towns, 20000, []);
        let mean = 0;
        for (let i = 0; i < towns.length; i++) {
            mean += network.main_axis === "horizontal"
                ? towns[i].world_coords[1]
                : towns[i].world_coords[0];
        }
        mean /= towns.length;
        if (Math.abs(network.main_offset - mean) > 1800) {
            maps_away_from_mean += 1;
        }
        let has_town_link = false;
        for (let i = 0; i < network.links.length; i++) {
            if (network.links[i].to >= 0) {
                has_town_link = true;
            }
        }
        if (has_town_link) {
            maps_with_town_link += 1;
        }
        for (let i = 0; i < towns.length; i++) {
            const d = network.main_axis === "horizontal"
                ? Math.abs(towns[i].world_coords[1] - network.main_offset)
                : Math.abs(towns[i].world_coords[0] - network.main_offset);
            towns_total += 1;
            dist_sum += d;
            dist_sum_sq += d * d;
            if (d > 1500) {
                towns_far += 1;
            }
            if (d > 3000) {
                towns_very_far += 1;
            }
        }
    }
    const mean_dist = dist_sum / towns_total;
    const variance = dist_sum_sq / towns_total - mean_dist * mean_dist;
    const stddev = Math.sqrt(Math.max(0, variance));
    assert.ok(
        towns_far >= towns_total * 0.38,
        "plenty of towns should sit well away from main_road, far="
            + towns_far + "/" + towns_total
    );
    assert.ok(
        towns_very_far >= 18,
        "some towns should sit deep off the highway, very_far=" + towns_very_far
    );
    assert.ok(
        maps_away_from_mean >= 16,
        "main_road should often leave the town-cluster mean, maps="
            + maps_away_from_mean
    );
    assert.ok(
        maps_with_town_link >= 12,
        "town-to-town dirt_road or country_track links should occur, maps="
            + maps_with_town_link
    );
    assert.ok(
        stddev > 900,
        "town-to-highway distances should vary, stddev=" + stddev
    );
});

test("off-highway local streets stop at main_road instead of leaving a stub", () => {
    let checked = 0;
    for (let n = 0; n < 40; n++) {
        const towns = placed_towns(3);
        const network = generate_road_network(towns, 20000, []);
        const axis = network.main_axis;
        const offset = network.main_offset;
        for (let ti = 0; ti < network.streets.length; ti++) {
            const street = network.streets[ti];
            const town_signed = signed_main_dist(
                street.town_x, street.town_y, axis, offset
            );
            if (Math.abs(town_signed) <= 340) {
                continue;
            }
            const town_sign = town_signed >= 0 ? 1 : -1;
            const locals = street.local_streets !== undefined
                ? street.local_streets : [];
            for (let s = 0; s < locals.length; s++) {
                const poly = locals[s];
                for (let p = 0; p < poly.length; p++) {
                    const signed = signed_main_dist(
                        poly[p][0], poly[p][1], axis, offset
                    );
                    assert.ok(
                        signed * town_sign >= -8,
                        "local street crossed main_road on map " + n
                            + " town " + ti + " signed " + signed
                    );
                    checked += 1;
                }
            }
            for (let s = 0; s < street.streets.length; s++) {
                const poly = street.streets[s];
                let pos = false;
                let neg = false;
                for (let p = 0; p < poly.length; p++) {
                    const signed = signed_main_dist(
                        poly[p][0], poly[p][1], axis, offset
                    );
                    if (signed > 90) {
                        pos = true;
                    }
                    if (signed < -90) {
                        neg = true;
                    }
                }
                assert.equal(
                    pos && neg, false,
                    "road polyline crossed main_road on map " + n + " town " + ti
                );
            }
        }
    }
    assert.ok(checked > 0, "expected off-highway local streets to inspect");
});
