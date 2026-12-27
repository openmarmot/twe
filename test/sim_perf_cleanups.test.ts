/**
 * Simulation performance cleanups: persistent world update list, finished
 * decal parking, cached nearby buildings, and inventory-version ammo checks.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function place(world: World, coords: number[], identity: string): any {
    const obj = world_builder.spawn_object(world, coords, identity, false);
    world.add_object(obj);
    return obj;
}

function update_ids(world: World): Set<any> {
    return new Set(world.grid_manager.get_all_wo_update());
}

function uncached_check_ammo(gun: any, holder: any): [number, number, number] {
    let ammo_gun = 0;
    if (gun.ai != null && gun.ai.multi_barrel) {
        ammo_gun = gun.ai.rounds_loaded();
    } else if (gun.ai.magazine !== null) {
        ammo_gun = gun.ai.magazine.ai.projectiles.length;
    }
    let ammo_inventory = 0;
    let magazine_count = 0;
    for (const item of holder.ai.inventory) {
        if (item.is_gun_magazine && item.ai.compatible_guns.includes(gun.world_builder_identity)) {
            ammo_inventory += item.ai.projectiles.length;
            magazine_count += 1;
        }
    }
    if (holder.is_vehicle) {
        for (const item of holder.ai.ammo_rack) {
            if (item.is_gun_magazine && item.ai.compatible_guns.includes(gun.world_builder_identity)) {
                ammo_inventory += item.ai.projectiles.length;
                magazine_count += 1;
            }
        }
    }
    return [ammo_gun, ammo_inventory, magazine_count];
}

test("finished tank_tracks and dirt leave the per-tick update list and still clean up", () => {
    const world = new World();
    world.scale = 1;
    world.fps = 60;
    world.minimum_fps = 20;

    const tracks = place(world, [0, 0], "tank_tracks");
    const dirt = place(world, [20, 0], "dirt");
    tracks.grid_square.visible = true;
    dirt.grid_square.visible = true;
    assert.equal(update_ids(world).has(tracks), true);
    assert.equal(update_ids(world).has(dirt), true);

    tracks.ai.alive_time_max = 0.01;
    dirt.ai.alive_time_max = 0.01;
    world.time_passed_seconds = 0.02;
    tracks.update();
    dirt.update();

    assert.equal(tracks.ai.self_delete_when_not_visible, true);
    assert.equal(dirt.ai.self_delete_when_not_visible, true);
    assert.equal(tracks.no_update, true);
    assert.equal(dirt.no_update, true);
    assert.equal(update_ids(world).has(tracks), false);
    assert.equal(update_ids(world).has(dirt), false);
    assert.equal(world.pending_decal_cleanup.has(tracks), true);
    assert.equal(world.pending_decal_cleanup.has(dirt), true);
    assert.equal(tracks.in_world, true);
    assert.equal(dirt.in_world, true);

    tracks.grid_square.visible = false;
    world.scale = 0.01;
    world.update(0.5, 60);

    assert.equal(tracks.in_world, false);
    assert.equal(dirt.in_world, false);
    assert.equal(world.pending_decal_cleanup.has(tracks), false);
    assert.equal(world.pending_decal_cleanup.has(dirt), false);
    assert.equal(world.grid_manager.get_all_objects().includes(tracks), false);
    assert.equal(world.grid_manager.get_all_objects().includes(dirt), false);
});

test("persistent update list stays in sync across add, remove, and no_update changes", () => {
    const world = new World();
    const soldier = place(world, [0, 0], "german_soldier");
    const first = world.grid_manager.get_all_wo_update();
    assert.equal(first.includes(soldier), true);
    const cached_again = world.grid_manager.get_all_wo_update();
    assert.equal(cached_again, first);

    world.grid_manager.set_object_no_update(soldier, true);
    assert.equal(soldier.no_update, true);
    assert.equal(world.grid_manager.get_all_wo_update().includes(soldier), false);
    assert.equal(soldier.grid_square.wo_objects_update.includes(soldier), false);

    world.grid_manager.set_object_no_update(soldier, false);
    assert.equal(soldier.no_update, false);
    assert.equal(world.grid_manager.get_all_wo_update().includes(soldier), true);

    world.remove_object(soldier);
    assert.equal(world.grid_manager.get_all_wo_update().includes(soldier), false);

    const other = place(world, [40, 0], "german_soldier");
    assert.equal(world.grid_manager.get_all_wo_update().includes(other), true);
});

function assert_includes_all(actual: any[], expected: any[], label: string): void {
    for (const item of expected) {
        assert.equal(actual.includes(item), true, label);
    }
}

test("cached nearby buildings match an uncached scan and invalidate on add or remove", () => {
    const world = new World();
    const observer = place(world, [0, 0], "german_soldier");
    const house = place(world, [0, 200], "village_house");

    const uncached = world.grid_manager.scan_nearby_buildings(observer.world_coords, 500);
    const cached = observer.ai._get_nearby_buildings(500);
    assert_includes_all(cached, uncached, "cached list missed a building from the uncached scan");
    assert.equal(cached.includes(house), true);

    const cached_again = observer.ai._get_nearby_buildings(500);
    assert.equal(cached_again, cached);

    const neighbor = place(world, [80, 0], "german_soldier");
    assert.equal(neighbor.grid_square, observer.grid_square);
    const shared = neighbor.ai._get_nearby_buildings(500);
    assert.equal(shared, cached);

    const blocker = place(world, [0, 80], "wooden_cottage");
    const after_add = observer.ai._get_nearby_buildings(500);
    const uncached_after_add = world.grid_manager.scan_nearby_buildings(observer.world_coords, 500);
    assert_includes_all(after_add, uncached_after_add, "cache stayed stale after a building was added");
    assert.equal(after_add.includes(blocker), true);
    assert.notEqual(after_add, cached);

    world.remove_object(blocker);
    const after_remove = observer.ai._get_nearby_buildings(500);
    const uncached_after_remove = world.grid_manager.scan_nearby_buildings(observer.world_coords, 500);
    assert_includes_all(after_remove, uncached_after_remove, "cache stayed stale after a building was removed");
    assert.equal(after_remove.includes(blocker), false);
});

test("units at opposite corners of a grid square keep every building in their search radius", () => {
    const world = new World();
    const soldier_a = place(world, [50, 50], "german_soldier");
    const soldier_b = place(world, [900, 900], "german_soldier");
    assert.equal(soldier_a.grid_square, soldier_b.grid_square);

    const near_a = place(world, [80, 200], "village_house");
    const east_of_b = place(world, [1400, 900], "wooden_cottage");
    const south_of_b = place(world, [900, 1300], "wooden_cottage");

    const radius = 500;
    const a_first = soldier_a.ai._get_nearby_buildings(radius);
    const b_after_a = soldier_b.ai._get_nearby_buildings(radius);
    const a_uncached = world.grid_manager.scan_nearby_buildings(soldier_a.world_coords, radius);
    const b_uncached = world.grid_manager.scan_nearby_buildings(soldier_b.world_coords, radius);

    assert_includes_all(a_first, a_uncached, "soldier A missed a building in range");
    assert_includes_all(b_after_a, b_uncached, "soldier B inherited soldier A's incomplete building list");
    assert.equal(a_first.includes(near_a), true);
    assert.equal(b_after_a.includes(east_of_b), true);
    assert.equal(b_after_a.includes(south_of_b), true);
    assert.equal(b_after_a, a_first);
});

test("fractional nearby-building radii never miss a building between bucket edges", () => {
    const world = new World();
    const observer = place(world, [50, 50], "german_soldier");
    const building = place(world, [50 + 828.5, 50], "village_house");

    const first = observer.ai._get_nearby_buildings(828.1);
    const second = observer.ai._get_nearby_buildings(828.9);
    const uncached_wide = world.grid_manager.scan_nearby_buildings(observer.world_coords, 828.9);

    assert.equal(uncached_wide.includes(building), true);
    assert.equal(second.includes(building), true);
    assert_includes_all(second, uncached_wide, "radius 828.9 missed a building found by the uncached scan");
    assert.equal(first.includes(building) || second.includes(building), true);
});

test("cached check_ammo matches uncached scans and invalidates on inventory changes", () => {
    const world = new World();
    const soldier = place(world, [0, 0], "german_kar98k");
    const gun = soldier.ai.primary_weapon;
    assert.notEqual(gun, null);

    const first = soldier.ai.check_ammo(gun, soldier);
    assert.deepEqual(first, uncached_check_ammo(gun, soldier));
    const scans_after_first = soldier.ai._check_ammo_scan_count;
    const second = soldier.ai.check_ammo(gun, soldier);
    assert.deepEqual(second, first);
    assert.equal(soldier.ai._check_ammo_scan_count, scans_after_first);

    const extra = world_builder.spawn_object(world, [0, 0], "kar98k_magazine", false);
    soldier.ai.event_add_inventory(extra);
    const after_add = soldier.ai.check_ammo(gun, soldier);
    assert.deepEqual(after_add, uncached_check_ammo(gun, soldier));
    assert.equal(after_add[2], first[2] + 1);
    assert.equal(soldier.ai._check_ammo_scan_count, scans_after_first + 1);

    soldier.ai.event_remove_inventory(extra);
    const after_remove = soldier.ai.check_ammo(gun, soldier);
    assert.deepEqual(after_remove, uncached_check_ammo(gun, soldier));
    assert.equal(after_remove[2], first[2]);

    const loaded_before = gun.ai.magazine.ai.projectiles.length;
    gun.ai.magazine.ai.projectiles.pop();
    const after_fire = soldier.ai.check_ammo(gun, soldier);
    assert.deepEqual(after_fire, uncached_check_ammo(gun, soldier));
    assert.equal(after_fire[0], loaded_before - 1);

    const reload_mag = world_builder.spawn_object(world, [0, 0], "kar98k_magazine", false);
    soldier.ai.event_add_inventory(reload_mag);
    const scans_before_reload = soldier.ai._check_ammo_scan_count;
    world.player = soldier;
    const reloaded = soldier.ai.reload_weapon(gun, soldier, reload_mag);
    assert.equal(reloaded, true);
    const after_reload = soldier.ai.check_ammo(gun, soldier);
    assert.deepEqual(after_reload, uncached_check_ammo(gun, soldier));
    assert.ok(soldier.ai._check_ammo_scan_count > scans_before_reload);
    assert.equal(after_reload[0], reload_mag.ai.projectiles.length);

    const tank = place(world, [400, 0], "german_panzer_iv_ausf_g");
    const tank_gun = tank.ai.turrets[0].ai.primary_weapon;
    const tank_first = soldier.ai.check_ammo(tank_gun, tank);
    assert.deepEqual(tank_first, uncached_check_ammo(tank_gun, tank));
    const tank_scans = tank.ai._check_ammo_scan_count;
    const tank_second = soldier.ai.check_ammo(tank_gun, tank);
    assert.deepEqual(tank_second, tank_first);
    assert.equal(tank.ai._check_ammo_scan_count, tank_scans);

    const rack_mag = tank.ai.ammo_rack[0];
    tank.ai.ammo_rack.splice(0, 1);
    const tank_after_direct = soldier.ai.check_ammo(tank_gun, tank);
    assert.deepEqual(tank_after_direct, uncached_check_ammo(tank_gun, tank));
    assert.equal(tank_after_direct[2], tank_first[2] - 1);
    void rack_mag;
});
