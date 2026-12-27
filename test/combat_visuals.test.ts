/**
 * Combat visual scaling: HE blast size, caliber hit feedback,
 * timer-gated burning-vehicle smoke, ammo-rack cookoff, and the
 * dark_smoke sprite/definition.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo_root = path.resolve(here, "..", "..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

class Grid {
    visible: boolean;

    constructor() {
        this.visible = true;
    }

    get_terrain_type(): number {
        return 0;
    }
}

function count_named(world: World, name: string): number {
    let count = 0;
    for (const obj of world.add_queue) {
        if (obj.name === name) {
            count += 1;
        }
    }
    return count;
}

function queued(world: World): any[] {
    return world.add_queue.slice();
}

function make_world(): World {
    const world = new World();
    world.world_seconds = 0;
    world.time_passed_seconds = 0.05;
    world.add_queue = [];
    return world;
}

function make_t34(world: World): any {
    const vehicle = world_builder.spawn_object(world, [0, 0], "soviet_t34_76_model_1943", false);
    vehicle.world_coords = [0, 0];
    vehicle.rotation_angle = 0;
    vehicle.grid_square = new Grid();
    world.add_queue = [];
    return vehicle;
}

function make_shot(world: World, projectile_type: string, coords: number[] = [0, 0]): any {
    const shot = world_builder.spawn_object(world, coords, "projectile", false);
    shot.world_coords = coords.slice();
    shot.rotation_angle = 180;
    shot.heading = [-1, 0];
    shot.ai.projectile_type = projectile_type;
    shot.ai.starting_coords = [400, 0];
    shot.ai.shooter = null;
    shot.ai.weapon = { is_gun: false, ai: { rounds_hit: 0 } };
    world.add_queue = [];
    return shot;
}

function max_alive(objects: any[], name: string): number {
    let max = 0;
    for (const obj of objects) {
        if (obj.name === name && obj.ai && obj.ai.alive_time_max > max) {
            max = obj.ai.alive_time_max;
        }
    }
    return max;
}

test("dark_smoke sprite exists and its object definition loads", () => {
    const sprite = path.join(repo_root, "code", "images", "dark_smoke.png");
    assert.equal(fs.existsSync(sprite), true);
    const bytes = fs.readFileSync(sprite);
    assert.equal(bytes[0], 0x89);
    assert.equal(bytes.toString("ascii", 1, 4), "PNG");
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    assert.ok(width >= 24 && width <= 36, "width " + width);
    assert.ok(height >= 24 && height <= 36, "height " + height);

    assert.equal(typeof OBJECT_REGISTRY["dark_smoke"], "function");
    const world = make_world();
    const puff = world_builder.spawn_object(world, [10, 12], "dark_smoke", false);
    assert.equal(puff.name, "dark_smoke");
    assert.deepEqual(puff.image_list, ["dark_smoke"]);
    assert.equal(puff.is_particle_effect, true);
    assert.equal(puff.ai.self_remove, true);
});

test("HE explosion visuals stay compact for grenades and 20 mm, and scale up for 75-122 mm", () => {
    random.seed(2);
    const world = make_world();

    world.create_explosion([0, 0], 87, 0, null, null, 0.5, 1);
    const grenade = queued(world);
    const grenade_bursts = count_named(world, "small_explosion");
    const grenade_smoke_life = max_alive(grenade, "small_smoke");
    assert.equal(grenade_bursts, 1);
    assert.ok(count_named(world, "dark_smoke") <= 1);
    assert.ok(count_named(world, "light_smoke") >= 4);
    assert.ok(grenade_smoke_life <= 1.01, "grenade smoke life " + grenade_smoke_life);
    assert.ok(grenade.length < 30, "grenade objects " + grenade.length);

    world.add_queue = [];
    world.create_explosion([0, 0], 70, 0, null, null, 0.5, 1, null, null, 0, 20);
    assert.equal(count_named(world, "small_explosion"), 1);
    assert.ok(count_named(world, "dark_smoke") <= 1);
    assert.ok(count_named(world, "light_smoke") >= 4);
    assert.ok(queued(world).length < 30);

    world.add_queue = [];
    world.create_explosion([0, 0], 80, 0, null, null, 0.5, 1, null, null, 0, 50);
    const medium_bursts = count_named(world, "small_explosion");
    assert.ok(medium_bursts >= 2 && medium_bursts <= 3, "medium bursts " + medium_bursts);
    assert.ok(count_named(world, "dark_smoke") >= 2);
    assert.ok(count_named(world, "light_smoke") >= 5);
    assert.ok(max_alive(queued(world), "dark_smoke") >= 3);

    world.add_queue = [];
    world.create_explosion([0, 0], 80, 0, null, null, 0.5, 1, null, null, 0, 75);
    const medium75 = queued(world);
    const bursts75 = count_named(world, "small_explosion");
    const flashes75 = count_named(world, "small_flash");
    assert.ok(bursts75 >= 2 && bursts75 <= 3, "75 mm bursts " + bursts75);
    assert.ok(flashes75 >= 5 && flashes75 <= 6, "75 mm flashes " + flashes75);
    assert.ok(count_named(world, "dark_smoke") >= 2);
    assert.ok(count_named(world, "light_smoke") >= 5);
    assert.ok(max_alive(medium75, "small_explosion") >= 0.18);
    assert.ok(max_alive(medium75, "dark_smoke") >= 3);
    assert.ok(medium75.length < 40, "75 mm objects " + medium75.length);
    assert.ok(bursts75 > grenade_bursts);

    world.add_queue = [];
    world.create_explosion([0, 0], 140, 0, null, null, 0.5, 1, null, null, 0, 88);
    const large88 = queued(world);
    const bursts88 = count_named(world, "small_explosion");
    const flashes88 = count_named(world, "small_flash");
    assert.ok(bursts88 >= 3 && bursts88 <= 4, "88 mm bursts " + bursts88);
    assert.ok(flashes88 >= 6 && flashes88 <= 8, "88 mm flashes " + flashes88);
    assert.ok(count_named(world, "dark_smoke") >= 4);
    assert.ok(count_named(world, "light_smoke") >= 6);
    assert.ok(max_alive(large88, "small_explosion") >= 0.22);
    assert.ok(max_alive(large88, "dark_smoke") >= 3.5);
    assert.ok(count_named(world, "dirt") >= 3);
    assert.ok(large88.length < 50, "88 mm objects " + large88.length);

    world.add_queue = [];
    world.create_explosion([0, 0], 140, 0, null, null, 0.5, 1, null, null, 0, 122);
    const bursts122 = count_named(world, "small_explosion");
    assert.ok(bursts122 >= 3 && bursts122 <= 4, "122 mm bursts " + bursts122);
    assert.ok(count_named(world, "dark_smoke") >= 4);
    assert.ok(count_named(world, "light_smoke") >= 6);
    assert.ok(max_alive(queued(world), "dark_smoke") >= 3.5);
    assert.ok(queued(world).length < 50);
    assert.ok(bursts122 > grenade_bursts);
});

test("vehicle hits scale sparks and flashes by caliber, with bounce and APHE burst visuals", () => {
    random.seed(3);
    const world = make_world();
    const vehicle = make_t34(world);
    // keep AP hits from cooking off the rack and adding cookoff sparks
    vehicle.ai.ammo_rack = [];

    const mg = make_shot(world, "7.92x57_SMK");
    vehicle.ai.projectile_collision(mg);
    const mg_sparks = count_named(world, "spark");
    assert.ok(mg_sparks >= 1 && mg_sparks <= 2, "MG sparks " + mg_sparks);
    assert.equal(count_named(world, "small_flash"), 0);

    world.add_queue = [];
    const mid = make_shot(world, "PzGr40_50_L60");
    vehicle.ai.projectile_collision(mid);
    const mid_sparks = count_named(world, "spark");
    assert.ok(mid_sparks >= 4 && mid_sparks <= 6, "50 mm sparks " + mid_sparks);
    const mid_flashes = count_named(world, "small_flash");
    assert.ok(mid_flashes >= 1 && mid_flashes <= 2, "50 mm flashes " + mid_flashes);

    world.add_queue = [];
    const heavy = make_shot(world, "BR-365P");
    vehicle.ai.projectile_collision(heavy);
    const heavy_sparks = count_named(world, "spark");
    assert.ok(heavy_sparks >= 8 && heavy_sparks <= 12, "85 mm sparks " + heavy_sparks);
    assert.ok(count_named(world, "small_flash") >= 1);

    world.add_queue = [];
    const huge = make_shot(world, "BR-471");
    vehicle.ai.projectile_collision(huge);
    const huge_sparks = count_named(world, "spark");
    assert.ok(huge_sparks >= 12 && huge_sparks <= 16, "122 mm sparks " + huge_sparks);
    assert.ok(huge_sparks > mg_sparks);

    world.add_queue = [];
    const bounce_mg = make_shot(world, "7.92x57_SMK");
    vehicle.ai.projectile_bounce(bounce_mg);
    assert.equal(count_named(world, "small_smoke") + count_named(world, "dirt"), 0);

    world.add_queue = [];
    const bounce_heavy = make_shot(world, "BR-365P");
    vehicle.ai.projectile_bounce(bounce_heavy);
    const bounce_puffs = count_named(world, "small_smoke") + count_named(world, "dirt");
    assert.equal(bounce_puffs, 1);

    world.add_queue = [];
    const aphe = make_shot(world, "BR-365");
    vehicle.ai.handle_internal_burst(aphe);
    assert.ok(count_named(world, "small_flash") >= 1);
    assert.ok(count_named(world, "dark_smoke") >= 1);
    assert.ok(count_named(world, "small_smoke") >= 1);
    assert.ok(count_named(world, "light_smoke") >= 1);
});

function count_smoke(world: World): number {
    return count_named(world, "light_smoke")
        + count_named(world, "small_smoke")
        + count_named(world, "dark_smoke");
}

test("burning vehicles emit timer-gated mixed smoke and keep the 15 s fire roll", () => {
    random.seed(4);
    const world = make_world();
    const vehicle = make_t34(world);
    vehicle.ai.on_fire = true;
    vehicle.ai.fuel_leak = true;
    vehicle.ai.last_fire_check = 0;

    world.world_seconds = 0.05;
    vehicle.ai.update_vehicle_fire();
    const first_smoke = count_smoke(world);
    const first_fire = count_named(world, "small_fire");
    assert.ok(first_smoke >= 3 && first_smoke <= 5, "first smoke " + first_smoke);
    assert.ok(first_fire >= 1 && first_fire <= 2, "first fire " + first_fire);
    assert.ok(
        max_alive(queued(world), "dark_smoke") >= 4
        || max_alive(queued(world), "small_smoke") >= 4
        || max_alive(queued(world), "light_smoke") >= 4,
    );
    assert.ok(queued(world).length < 10, "visual tick objects " + queued(world).length);
    assert.equal(vehicle.ai.last_fire_check, 0);
    assert.equal(vehicle.ai.on_fire, true);

    const after_first = world.add_queue.length;
    for (let i = 0; i < 20; i++) {
        world.world_seconds += 0.05;
        vehicle.ai.update_vehicle_fire();
    }
    assert.equal(world.add_queue.length, after_first, "visual fire flooded per frame");

    world.world_seconds = vehicle.ai.last_visual_fire_time + vehicle.ai.visual_fire_interval;
    vehicle.ai.update_vehicle_fire();
    const second_smoke = count_smoke(world) - first_smoke;
    assert.ok(second_smoke >= 3 && second_smoke <= 5, "second smoke " + second_smoke);
    assert.ok(world.add_queue.length < 20);

    world.world_seconds = 16;
    const before_roll = world.add_queue.length;
    vehicle.ai.update_vehicle_fire();
    assert.equal(vehicle.ai.last_fire_check, 16);
    // spread/extinguish still runs: fire either goes out or the hull is disabled
    assert.ok(vehicle.ai.on_fire === false || vehicle.ai.vehicle_disabled === true);
    // the 15 s roll no longer dumps ~125 smoke objects
    assert.ok(world.add_queue.length - before_roll < 100);
});

test("ammo-rack cookoff spawns a larger blast than the old single fireball", () => {
    random.seed(5);
    const world = make_world();
    const vehicle = make_t34(world);
    vehicle.ai.ammo_rack = [];
    for (let i = 0; i < vehicle.ai.ammo_rack_capacity; i++) {
        vehicle.ai.ammo_rack.push({});
    }
    const shot = make_shot(world, "BR-365");
    const cooked = vehicle.ai.handle_component_damage("ammo_rack", shot);
    assert.equal(cooked, true);
    const bursts = count_named(world, "small_explosion");
    const sparks = count_named(world, "spark");
    assert.ok(bursts >= 3 && bursts <= 5, "cookoff bursts " + bursts);
    assert.ok(count_named(world, "small_flash") >= 6);
    assert.ok(count_named(world, "dark_smoke") >= 4);
    assert.ok(sparks >= 15 && sparks <= 25, "cookoff sparks " + sparks);
    assert.ok(world.add_queue.length < 80, "cookoff objects " + world.add_queue.length);
});
