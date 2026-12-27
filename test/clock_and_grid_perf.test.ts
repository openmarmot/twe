/**
 * Frame-rate-independent world time, and sparse numeric grid lookups that
 * keep overhanging-building collision from PR #323 intact.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { WorldGridManager, grid_square_key } from "../code/engine/world_grid_manager.js";
import { is_road_identity } from "../code/engine/road_types.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function accumulate_seconds(dt: number, frames: number): number {
    const world = new World();
    for (let i = 0; i < frames; i++) {
        world.update(dt, 1 / dt);
    }
    return world.world_seconds;
}

test("world_seconds tracks 20 real seconds at 30, 60, 144, and 500 fps", () => {
    const cases: [number, number][] = [
        [1 / 30, 30 * 20],
        [1 / 60, 60 * 20],
        [1 / 144, 144 * 20],
        [0.002, 500 * 20],
    ];
    for (const [dt, frames] of cases) {
        const elapsed = accumulate_seconds(dt, frames);
        assert.ok(
            Math.abs(elapsed - 20) < 1e-6,
            "dt=" + dt + " frames=" + frames + " elapsed=" + elapsed
        );
        assert.notEqual(elapsed, 0);
    }
});

test("numeric grid keys stay unique for positive, zero, and negative cells", () => {
    const manager = new WorldGridManager(1000);
    const coords: [number, number][] = [
        [0, 0],
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
        [-1, -1],
        [12, -8],
        [-40, 17],
        [1048575, -1048576],
        [-1048576, 1048575],
    ];
    const seen = new Map<number, [number, number]>();
    for (const [i, j] of coords) {
        const key = grid_square_key(i, j);
        assert.equal(Number.isSafeInteger(key), true);
        assert.equal(seen.has(key), false);
        seen.set(key, [i, j]);
        const square = manager.add_square(i, j);
        assert.equal(square.i, i);
        assert.equal(square.j, j);
        assert.equal(manager.get_square(i, j), square);
    }
    assert.equal(manager.index_map.size, coords.length);
    assert.equal(manager.get_square(99, -99), undefined);
});

test("nearby square queries skip missing cells and return no duplicates", () => {
    const manager = new WorldGridManager(1000);
    manager.add_square(0, 0);
    manager.add_square(0, 1);
    manager.add_square(1, 0);
    const before = manager.index_map.size;

    const nearby = manager.get_grid_squares_near_world_coords([500, 500], 1500);
    const unique = new Set(nearby);
    assert.equal(unique.size, nearby.length);
    assert.equal(nearby.length, 3);
    assert.equal(manager.index_map.size, before);

    const far = manager.get_grid_squares_near_world_coords([50000, -50000], 2500);
    assert.deepEqual(far, []);
    assert.equal(manager.index_map.size, before);

    const objects = manager.get_objects_from_grid_squares_near_world_coords(
        [50000, -50000], 2500, true, true
    );
    assert.deepEqual(objects, []);
    assert.equal(manager.index_map.size, before);
});

test("a road that spills into a later-created neighbor still stamps that square", () => {
    const manager = new WorldGridManager(1000);
    const home = manager.add_square(0, 0);
    const road: any = {
        world_builder_identity: "main_road",
        world_coords: [980, 500],
        rotation_angle: 90,
        grid_square: home,
        name: "road",
        no_update: true,
        is_human: false,
        is_building: false,
        is_vehicle: false,
        is_gun_magazine: false,
        is_gun: false,
        is_container: false,
        is_radio: false,
        is_furniture: false,
    };
    assert.equal(is_road_identity(road.world_builder_identity), true);
    home.add_wo_object(road);
    manager.compute_terrain_values();
    assert.equal(manager.get_square(0, 1), undefined);

    const neighbor = manager.add_square(0, 1);
    assert.equal(neighbor.get_terrain_type([1010, 500]), 3);
});

test("overhanging building collision lookups still see wings in neighbor squares", () => {
    const world = new World();
    const hangar = world_builder.spawn_object(world, [900, 500], "hangar", false);
    world.add_object(hangar);
    const occupant = world_builder.spawn_object(world, [1100, 500], "german_soldier", false);
    world.add_object(occupant);
    occupant.ai.building_check();
    assert.equal(occupant.grid_square === hangar.grid_square, false);
    assert.equal(occupant.ai.in_building, true);

    const shot = world_builder.spawn_object(world, [1125, 500], "projectile", false);
    world.add_object(shot);
    const objects = world.grid_manager.get_projectile_collision_objects(shot);
    assert.equal(objects.includes(hangar), true);
    const hit = world.check_collision_return_object(shot, [shot, occupant], objects, true);
    assert.equal(hit === hangar, true);

    const hall = world_builder.spawn_object(world, [900, 2500], "factory_hall", false);
    world.add_object(hall);
    const hall_shot = world_builder.spawn_object(world, [1060, 2500], "projectile", false);
    world.add_object(hall_shot);
    const hall_objects = world.grid_manager.get_projectile_collision_objects(hall_shot);
    assert.equal(hall_objects.includes(hall), true);
});
