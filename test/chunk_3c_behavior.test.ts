/**
 * Behavior parity for projectile flight and collision, a gun firing a
 * magazine, a grenade fuse, and the turret/multi-gun paths those call.
 *
 * Fixtures come from test/generate_chunk_3c_behavior.py. Each case is seeded
 * the same way. The fake world stands in for world.py.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import * as world_builder from "../code/engine/world_builder.js";
import { AIGun } from "../code/ai/ai_gun.js";
import { AIGunMulti } from "../code/ai/ai_gun_multi.js";
import { AITurret } from "../code/ai/ai_turret.js";
import * as math_2d from "../code/engine/math_2d.js";
import { WorldObject } from "../code/engine/world_object.js";
import * as random from "../code/ts_compat/random.js";

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_3c_behavior.json", "utf8"));

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
        return true;
    }
    const diff = Math.abs(actual - expected);
    const scale = Math.max(Math.abs(actual), Math.abs(expected), 1);
    return diff <= 1e-6 || diff <= 1e-9 * scale;
}

function deepEqual(actual: any, expected: any, path: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", path);
        assert.ok(near(actual, expected), path + " " + actual + " vs " + expected);
        return;
    }
    if (expected === null || expected === undefined) {
        assert.equal(actual ?? null, null, path);
        return;
    }
    if (Array.isArray(expected)) {
        assert.ok(Array.isArray(actual), path + " expected array");
        assert.equal(actual.length, expected.length, path + " length");
        for (let i = 0; i < expected.length; i++) {
            deepEqual(actual[i], expected[i], path + "[" + i + "]");
        }
        return;
    }
    if (typeof expected === "object") {
        const actualKeys = Object.keys(actual).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, path + " keys");
        for (const key of expectedKeys) {
            deepEqual(actual[key], expected[key], path + "." + key);
        }
        return;
    }
    assert.deepEqual(actual, expected, path);
}

function orNull(value: any): any {
    return value === undefined ? null : value;
}

function effect_snap(obj: any): any {
    const ai = obj.ai;
    return {
        name: obj.name,
        coords: [obj.world_coords[0], obj.world_coords[1]],
        heading: [obj.heading[0], obj.heading[1]],
        rotation: obj.rotation_angle,
        image_list: obj.image_list.slice(),
        speed: orNull(ai.speed),
        alive_time_max: orNull(ai.alive_time_max),
        maxTime: orNull(ai.maxTime),
        projectile_type: orNull(ai.projectile_type),
        collision_radius: obj.collision_radius,
        render_level: obj.render_level,
    };
}

class FakeWorld {
    time_passed_seconds: number;
    world_seconds: number;
    add_queue: any[];
    remove_queue: any[];
    weapon_use: Record<string, number>;
    explosions: any[];
    fires: any[];
    friendly_fire_explosive: boolean;
    friendly_fire_explosive_squad: boolean;

    constructor() {
        this.time_passed_seconds = 0.05;
        this.world_seconds = 1.0;
        this.add_queue = [];
        this.remove_queue = [];
        this.weapon_use = {};
        this.explosions = [];
        this.fires = [];
        this.friendly_fire_explosive = true;
        this.friendly_fire_explosive_squad = true;
    }

    check_collision_return_object(collider: any, ignore_list: any, objects: any, consider_prone: boolean = false): any {
        let collided = math_2d.checkCollisionCircleOneResult(collider, objects, ignore_list);
        if (collided !== null && collided.is_human) {
            if (collided.ai.in_vehicle()) {
                collided = collided.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            } else if (consider_prone && collided.ai.prone) {
                const chance = random.randint(0, 3);
                if (chance !== 0) {
                    collided = null;
                }
            }
        }
        return collided;
    }

    create_explosion(world_coords: any, explosion_radius: any, shrapnel_count: any, originator: any, weapon: any,
        fire_duration: any, smoke_duration: any, fragment_range: any = null, lethal_radius: any = null, edge_power: any = 0): void {
        this.explosions.push({
            coords: [world_coords[0], world_coords[1]],
            radius: explosion_radius,
            shrapnel: shrapnel_count,
            originator: originator === null ? null : originator.name,
            weapon: weapon === null ? null : weapon.name,
            fire: fire_duration,
            smoke: smoke_duration,
            fragment_range: fragment_range,
            lethal_radius: lethal_radius,
            edge_power: edge_power,
        });
    }

    create_fire(world_coords: any, flame_amount: any, flame_radius: any, fire_duration: any, smoke_duration: any): void {
        this.fires.push({
            coords: [world_coords[0], world_coords[1]],
            flame_amount: flame_amount,
            flame_radius: flame_radius,
            fire: fire_duration,
            smoke: smoke_duration,
        });
    }

    generate_ignore_list(obj: any): any[] {
        if (obj === null) {
            return [];
        }
        return [obj];
    }
}

function grid(objects: any[]): any {
    return { wo_objects_projectile_collision: objects, last_gun_fired: null, visible: true };
}

function body(name: string, flags: any = {}): any {
    const obj: any = {
        name: name,
        world_coords: [0, 0],
        collision_radius: 5,
        is_vehicle: false,
        is_human: false,
        is_building: false,
        is_gun: false,
        is_projectile: false,
        is_grenade: false,
        bounding_circles: [],
        vehicle_disabled: false,
        events: [],
    };
    for (const key of Object.keys(flags)) {
        obj[key] = flags[key];
    }
    obj.ai = {
        handle_event: (event: any, _data: any) => { obj.events.push(event); },
        prone: false,
        in_vehicle: () => false,
        check_if_vehicle_is_occupied: () => false,
        vehicle_disabled: false,
    };
    return obj;
}

function attach(obj: any, world: any, square: any): any {
    obj.world = world;
    obj.grid_square = square;
    return obj;
}

function proj_state(projectile: any, world: any): any {
    return {
        coords: [projectile.world_coords[0], projectile.world_coords[1]],
        heading: [projectile.heading[0], projectile.heading[1]],
        rotation: projectile.rotation_angle,
        flight: projectile.ai.flightTime,
        maxTime: projectile.ai.maxTime,
        speed: projectile.ai.speed,
        last_check: projectile.ai.last_collision_check,
        ignore: projectile.ai.ignore_list.map((item: any) => item.name),
        removed: world.remove_queue.indexOf(projectile) !== -1,
        indirect: projectile.ai.indirect_fire_mode,
        rounds_hit: projectile.ai.weapon !== null ? projectile.ai.weapon.ai.rounds_hit : null,
    };
}

function queue_snap(world: any): any[] {
    return world.add_queue.map(effect_snap);
}

function make_projectile(world: any, square: any, projectile_type: string, speed: number, max_time: number): any {
    const projectile = world_builder.spawn_object(world, [0, 0], "projectile", false);
    attach(projectile, world, square);
    projectile.world_coords = [0.0, 0.0];
    projectile.heading = [1.0, 0.0];
    projectile.rotation_angle = 90.0;
    projectile.collision_radius = 5;
    projectile.ai.projectile_type = projectile_type;
    projectile.ai.speed = speed;
    projectile.ai.maxTime = max_time;
    projectile.ai.flightTime = 0.0;
    projectile.ai.starting_coords = [0.0, 0.0];
    const weapon = { name: "test_gun", is_gun: true, ai: { rounds_hit: 0 } };
    projectile.ai.weapon = weapon;
    projectile.ai.shooter = { name: "shooter" };
    return projectile;
}

function step(projectile: any, world: any, count: number, dt: number): void {
    world.time_passed_seconds = dt;
    for (let i = 0; i < count; i++) {
        projectile.ai.update();
    }
}

function case_flight_miss(): any {
    random.seed(501);
    const world = new FakeWorld();
    const projectile = make_projectile(world, grid([]), "9mm_124", 400, 10);
    step(projectile, world, 4, 0.05);
    return { state: proj_state(projectile, world), spawned: queue_snap(world) };
}

function case_indirect_ignores_target(): any {
    random.seed(502);
    const world = new FakeWorld();
    const target = body("wall", { world_coords: [40.0, 0.0], collision_radius: 30 });
    const projectile = make_projectile(world, grid([target]), "9mm_124", 400, 10);
    projectile.ai.indirect_fire_mode = true;
    step(projectile, world, 3, 0.05);
    return { state: proj_state(projectile, world), events: target.events.slice() };
}

function case_hit_stick(): any {
    random.seed(503);
    const world = new FakeWorld();
    const target = body("wall", { world_coords: [30.0, 0.0], collision_radius: 8 });
    const projectile = make_projectile(world, grid([target]), "9mm_124", 200, 10);
    step(projectile, world, 2, 0.1);
    return { state: proj_state(projectile, world), events: target.events.slice() };
}

function case_building_passthrough(): any {
    random.seed(504);
    const world = new FakeWorld();
    const target = body("house", { world_coords: [25.0, 0.0], collision_radius: 12, is_building: true });
    const projectile = make_projectile(world, grid([target]), "9mm_124", 250, 10);
    step(projectile, world, 4, 0.1);
    return { state: proj_state(projectile, world), events: target.events.slice() };
}

function case_heat_contact(): any {
    random.seed(505);
    const world = new FakeWorld();
    const target = body("man", { world_coords: [20.0, 0.0], collision_radius: 10, is_human: true });
    const projectile = make_projectile(world, grid([target]), "panzerfaust_60", 300, 10);
    step(projectile, world, 1, 0.1);
    return {
        state: proj_state(projectile, world),
        events: target.events.slice(),
        spawned: queue_snap(world),
        explosions: world.explosions,
    };
}

function case_timeout_dirt(): any {
    random.seed(506);
    const world = new FakeWorld();
    const projectile = make_projectile(world, grid([]), "9mm_124", 100, 0.01);
    step(projectile, world, 1, 0.05);
    return { state: proj_state(projectile, world), spawned: queue_snap(world) };
}

function case_timeout_explosion(): any {
    random.seed(507);
    const world = new FakeWorld();
    const projectile = make_projectile(world, grid([]), "37x252_Frag", 100, 0.01);
    step(projectile, world, 1, 0.05);
    return {
        state: proj_state(projectile, world),
        explosions: world.explosions,
        spawned_names: world.add_queue.map((obj: any) => obj.name),
    };
}

function case_unoccupied_vehicle(): any {
    random.seed(508);
    const world = new FakeWorld();
    const target = body("empty_tank", { world_coords: [20.0, 0.0], collision_radius: 12, is_vehicle: true });
    const projectile = make_projectile(world, grid([target]), "9mm_124", 200, 10);
    step(projectile, world, 3, 0.1);
    return { state: proj_state(projectile, world), events: target.events.slice() };
}

function case_gun_fire(): any {
    random.seed(509);
    const world = new FakeWorld();
    const gun = world_builder.spawn_object(world, [12.0, -4.0], "1911", false);
    const equipper: any = {
        name: "shooter",
        world_coords: [12.0, -4.0],
        grid_square: grid([]),
        is_human: true,
    };
    attach(gun, world, equipper.grid_square);
    gun.rotation_angle = 15.0;
    gun.ai.equipper = equipper;
    gun.ai.calculated_range = 400;
    for (const second of [1.0, 2.0, 3.0]) {
        world.world_seconds = second;
        gun.ai.fire();
    }
    return {
        left: gun.ai.magazine.ai.projectiles.length,
        fired: gun.ai.rounds_fired,
        hit: gun.ai.rounds_hit,
        by_type: Object.assign({}, gun.ai.rounds_fired_type),
        weapon_use: Object.assign({}, world.weapon_use),
        last_gun_fired: equipper.grid_square.last_gun_fired,
        accuracy: gun.ai.get_accuracy(),
        spawned: queue_snap(world),
    };
}

function case_accuracy_string(): any {
    const gun = new AIGun({});
    const out = [];
    gun.rounds_fired = 0;
    gun.rounds_hit = 0;
    out.push(gun.get_accuracy());
    gun.rounds_fired = 3;
    gun.rounds_hit = 1;
    out.push(gun.get_accuracy());
    gun.rounds_fired = 2;
    gun.rounds_hit = 2;
    out.push(gun.get_accuracy());
    gun.rounds_fired = 8;
    gun.rounds_hit = 1;
    out.push(gun.get_accuracy());
    return { strings: out };
}

function case_grenade_fuse(): any {
    random.seed(510);
    const world = new FakeWorld();
    const grenade = world_builder.spawn_object(world, [0.0, 0.0], "model24", false);
    attach(grenade, world, grid([]));
    grenade.world_coords = [0.0, 0.0];
    grenade.heading = [1.0, 0.0];
    grenade.rotation_angle = 90.0;
    grenade.ai.throw();
    world.time_passed_seconds = 0.5;
    for (let i = 0; i < 10; i++) {
        grenade.ai.update();
    }
    return {
        coords: [grenade.world_coords[0], grenade.world_coords[1]],
        thrown: grenade.ai.thrown,
        flight: grenade.ai.flightTime,
        fuse: grenade.ai.fuse_active_time,
        speed: grenade.ai.speed,
        removed: world.remove_queue.indexOf(grenade) !== -1,
        explosions: world.explosions,
        fires: world.fires,
    };
}

function case_grenade_distance(): any {
    const grenade = world_builder.spawn_object(null, [0, 0], "model24", false);
    const before = grenade.ai.max_flight_time;
    grenade.ai.set_flight_distance(100);
    const contact = world_builder.spawn_object(null, [0, 0], "rpg43", false);
    const contact_before = contact.ai.max_flight_time;
    contact.ai.set_flight_distance(50);
    return {
        before: before,
        after: grenade.ai.max_flight_time,
        contact_before: contact_before,
        contact_after: contact.ai.max_flight_time,
    };
}

function case_grenade_on_vehicle(): any {
    random.seed(511);
    const world = new FakeWorld();
    const vehicle = body("truck", { world_coords: [50.0, 0.0], collision_radius: 20, is_vehicle: true });
    const grenade = world_builder.spawn_object(world, [0.0, 0.0], "model24", false);
    attach(grenade, world, grid([vehicle]));
    grenade.world_coords = [0.0, 0.0];
    grenade.heading = [1.0, 0.0];
    grenade.rotation_angle = 90.0;
    grenade.ai.throw();
    world.time_passed_seconds = 0.05;
    for (let i = 0; i < 8; i++) {
        grenade.ai.update();
    }
    return {
        on_vehicle: grenade.ai.on_vehicle,
        vehicle: grenade.ai.vehicle === null ? null : grenade.ai.vehicle.name,
        coords: [grenade.world_coords[0], grenade.world_coords[1]],
        speed: grenade.ai.speed,
        thrown: grenade.ai.thrown,
        flight: grenade.ai.flightTime,
        ignore: grenade.ai.ignore_list.map((item: any) => item.name),
    };
}

function case_rpg_contact(): any {
    random.seed(512);
    const world = new FakeWorld();
    const target = body("plate", { world_coords: [30.0, 0.0], collision_radius: 10 });
    const grenade = world_builder.spawn_object(world, [0.0, 0.0], "rpg43", false);
    attach(grenade, world, grid([target]));
    grenade.world_coords = [0.0, 0.0];
    grenade.heading = [1.0, 0.0];
    grenade.rotation_angle = 90.0;
    grenade.ai.throw();
    world.time_passed_seconds = 0.1;
    for (let i = 0; i < 4; i++) {
        if (world.remove_queue.indexOf(grenade) !== -1) {
            break;
        }
        grenade.ai.update();
    }
    return {
        thrown: grenade.ai.thrown,
        removed: world.remove_queue.indexOf(grenade) !== -1,
        explosions: world.explosions.length,
        spawned: world.add_queue.length,
        events: target.events.slice(),
        coords: [grenade.world_coords[0], grenade.world_coords[1]],
    };
}

function case_redirect(): any {
    random.seed(513);
    const world = new FakeWorld();
    const grenade = world_builder.spawn_object(world, [5.0, 5.0], "model24", false);
    grenade.world_coords = [5.0, 5.0];
    grenade.heading = [1.0, 0.0];
    grenade.ai.thrown = true;
    grenade.ai.flightTime = 0.4;
    let error = null;
    try {
        grenade.ai.redirect([80.0, 10.0]);
    } catch (exc: any) {
        error = exc.message;
    }
    const shovel = world_builder.spawn_object(world, [5.0, 5.0], "german_field_shovel", false);
    shovel.world_coords = [5.0, 5.0];
    shovel.heading = [0.0, 1.0];
    shovel.ai.thrown = true;
    shovel.ai.flightTime = 0.4;
    shovel.ai.redirect([40.0, 5.0]);
    return {
        error: error,
        maxTime: shovel.ai.maxTime,
        flight: shovel.ai.flightTime,
        speed: shovel.ai.speed,
        redirected: shovel.ai.redirected,
        rotation: shovel.rotation_angle,
        heading: [shovel.heading[0], shovel.heading[1]],
        ignore: shovel.ai.ignore_list.slice(),
    };
}

function case_gun_multi(): any {
    random.seed(514);
    const world = new FakeWorld();
    const barrels = [];
    for (let i = 0; i < 3; i++) {
        const barrel = world_builder.spawn_object(world, [0.0, 0.0], "1911", false);
        attach(barrel, world, grid([]));
        barrels.push(barrel);
    }
    const mount_obj = new WorldObject(world, ["mg34"], AIGunMulti);
    mount_obj.name = "drilling_test";
    mount_obj.world_builder_identity = "1911";
    mount_obj.rotation_angle = 20.0;
    attach(mount_obj, world, grid([]));
    mount_obj.ai.adopt_barrels(barrels);
    mount_obj.ai.fire_mode = "sequential";
    mount_obj.ai.rate_of_fire = 0.5;
    mount_obj.ai.calculated_range = 300;
    const equipper = { name: "gunner", world_coords: [3.0, 4.0], grid_square: grid([]), is_human: false };
    mount_obj.ai.equipper = equipper;
    const counts = [];
    for (const second of [10.0, 11.0, 12.0]) {
        world.world_seconds = second;
        mount_obj.ai.fire();
        counts.push(barrels.map((barrel: any) => barrel.ai.magazine.ai.projectiles.length));
    }
    mount_obj.ai.fire_mode = "simultaneous";
    world.world_seconds = 13.0;
    mount_obj.ai.fire();
    counts.push(barrels.map((barrel: any) => barrel.ai.magazine.ai.projectiles.length));
    mount_obj.ai.fire_mode = "burst";
    world.world_seconds = 14.0;
    mount_obj.ai.fire();
    world.world_seconds = 15.0;
    mount_obj.ai.fire();
    counts.push(barrels.map((barrel: any) => barrel.ai.magazine.ai.projectiles.length));
    return {
        counts: counts,
        rounds_fired: mount_obj.ai.rounds_fired,
        next_barrel: mount_obj.ai.next_barrel,
        warned: mount_obj.ai._fire_mode_warned,
        spawned: world.add_queue.length,
        weapon_use: Object.assign({}, world.weapon_use),
    };
}

function case_reload_all(): any {
    random.seed(515);
    const world = new FakeWorld();
    const barrel_a = world_builder.spawn_object(world, [0, 0], "1911", false);
    const barrel_b = world_builder.spawn_object(world, [0, 0], "1911", false);
    const spare = world_builder.spawn_object(world, [1, 1], "1911_magazine", false);
    const holder: any = { name: "holder", is_vehicle: false, world_coords: [9.0, 8.0] };
    holder.ai = { inventory: [spare], ammo_rack: [] };
    holder.ai.event_add_inventory = (item: any) => { holder.ai.inventory.push(item); };
    holder.ai.event_remove_inventory = (item: any) => {
        const index = holder.ai.inventory.indexOf(item);
        holder.ai.inventory.splice(index, 1);
    };
    barrel_b.ai.magazine.ai.projectiles = [];
    const mount = new WorldObject(world, ["mg34"], AIGunMulti);
    mount.world_builder_identity = "1911";
    mount.name = "mount";
    mount.ai.adopt_barrels([barrel_a, barrel_b]);
    const loaded = mount.ai.reload_all(holder, null);
    return {
        loaded: loaded,
        counts: [
            barrel_a.ai.magazine.ai.projectiles.length,
            barrel_b.ai.magazine.ai.projectiles.length,
        ],
        inventory: holder.ai.inventory.length,
        spare_type: barrel_b.ai.magazine.ai.projectiles.length ? barrel_b.ai.magazine.ai.projectiles[0].ai.projectile_type : null,
    };
}

function case_turret_rotation(): any {
    random.seed(516);
    const world = new FakeWorld();
    world.time_passed_seconds = 2.0;
    const owner: any = {
        world: world,
        world_coords: [0.0, 0.0],
        rotation_angle: 0.0,
        collision_radius: 20,
        bounding_circles: [],
        name: "turret",
        reset_image: false,
    };
    const turret = new AITurret(owner);
    owner.ai = turret;
    turret.rotation_change = 1;
    turret.update();
    const clamped = {
        turret_rotation: turret.turret_rotation,
        rotation_change: turret.rotation_change,
        owner_rotation: owner.rotation_angle,
    };
    world.time_passed_seconds = 1.0;
    turret.rotation_range = [-360, 360];
    turret.turret_rotation = 350;
    turret.rotation_change = 1;
    const child_calls = { n: 0 };
    const vehicle: any = {
        world_coords: [100.0, 50.0],
        rotation_angle: 15.0,
        ai: {
            update_child_position_rotation: () => { child_calls.n += 1; },
            current_speed: 0,
        },
    };
    turret.vehicle = vehicle;
    turret.position_offset = [4.0, -2.0];
    turret.last_vehicle_position = [100.0, 50.0];
    turret.last_vehicle_rotation = 15.0;
    turret.update();
    const spinning = {
        turret_rotation: turret.turret_rotation,
        rotation_change: turret.rotation_change,
        owner_rotation: owner.rotation_angle,
        owner_coords: [owner.world_coords[0], owner.world_coords[1]],
        reset_image: owner.reset_image,
        child_calls: child_calls.n,
    };
    turret.rotation_change = 0;
    turret.last_vehicle_position = [100.0, 50.0];
    turret.last_vehicle_rotation = 15.0;
    const before = [owner.world_coords[0], owner.world_coords[1]];
    turret.update_physics();
    const same = owner.world_coords[0] === before[0] && owner.world_coords[1] === before[1];
    return {
        clamped: clamped,
        spinning: spinning,
        unchanged: same,
        coords_after_still: [owner.world_coords[0], owner.world_coords[1]],
    };
}

function case_turret_accuracy_and_hit(): any {
    random.seed(517);
    const world = new FakeWorld();
    const owner: any = {
        world: world,
        world_coords: [0.0, 0.0],
        rotation_angle: 10.0,
        collision_radius: 30,
        bounding_circles: [],
        name: "cupola",
        reset_image: false,
    };
    const turret = new AITurret(owner);
    owner.ai = turret;
    const hits: any[] = [];
    const bounces: any[] = [];
    const hull: any[] = [];
    const human: any = { name: "loader", hits: 0 };
    human.ai = { handle_event: (_event: any, _data: any) => { human.hits += 1; } };
    const role = { role_occupied: true, turret: owner, human: human };
    const vehicle: any = {
        world_coords: [0.0, 0.0],
        rotation_angle: 0.0,
        name: "tank",
        is_vehicle: true,
        ai: {
            current_speed: 0,
            vehicle_crew: [role],
            ammo_rack: [],
            is_transport: false,
            vehicle_disabled: false,
            add_hit_data: (_projectile: any, penetration: any, side: any, distance: any, label: any, result: any, pen: any, armor: any) => {
                hits.push({
                    penetration: penetration,
                    side: side,
                    distance: distance,
                    label: label,
                    result: result,
                    pen: pen,
                    armor: armor,
                });
            },
            projectile_bounce: (projectile: any) => { bounces.push(projectile.name); },
            projectile_hit_vehicle_body: (_projectile: any, side: any, relative_angle: any, armor_override: any = null, burst_already: any = false) => {
                hull.push({
                    side: side,
                    relative_angle: relative_angle,
                    armor_override: armor_override,
                    burst_already: burst_already,
                });
            },
            roll_ammo_detonation: () => false,
            recent_noise_or_move: false,
            recent_noise_or_move_time: 0,
        },
    };
    turret.vehicle = vehicle;
    turret.primary_turret = true;
    turret.primary_weapon = {
        name: "gun",
        ai: { damaged: false, mechanical_accuracy: 2, check_if_can_fire: () => false },
    };
    const angles = [];
    vehicle.ai.current_speed = 0;
    angles.push(turret.calculate_accuracy(turret.primary_weapon));
    vehicle.ai.current_speed = 120;
    angles.push(turret.calculate_accuracy(turret.primary_weapon));

    const projectile = world_builder.spawn_object(world, [0.0, -30.0], "projectile", false);
    projectile.world_coords = [0.0, -30.0];
    projectile.ai.starting_coords = [0.0, -400.0];
    projectile.rotation_angle = 0.0;
    projectile.ai.projectile_type = "9mm_124";
    projectile.ai.shooter = { name: "enemy" };
    projectile.ai.weapon = { name: "rifle", is_gun: true };
    turret.event_collision(projectile);
    return {
        angles: angles,
        hits: hits,
        bounces: bounces,
        hull: hull,
        crew_hits: human.hits,
        jammed: turret.turret_jammed,
        gun_damaged: turret.primary_weapon.ai.damaged,
        removed: world.remove_queue.length,
        explosions: world.explosions.length,
    };
}

function case_spawn_helpers(): any {
    random.seed(518);
    const world = new FakeWorld();
    world_builder.spawn_flash(world, [10.0, 20.0], [0.0, 1.0], 2);
    world_builder.spawn_sparks(world, [10.0, 20.0], 3);
    world_builder.spawn_smoke_cloud(world, [10.0, 20.0], [1.0, 0.0], 2);
    world_builder.spawn_heat_jet(
        world, [10.0, 20.0], [40.0, 20.0], 2, "panzerfaust_60_HEAT", null, null
    );
    return { spawned: queue_snap(world) };
}

const cases: Record<string, () => any> = {
    flight_miss: case_flight_miss,
    indirect_ignores_target: case_indirect_ignores_target,
    hit_stick: case_hit_stick,
    building_passthrough: case_building_passthrough,
    heat_contact: case_heat_contact,
    timeout_dirt: case_timeout_dirt,
    timeout_explosion: case_timeout_explosion,
    unoccupied_vehicle: case_unoccupied_vehicle,
    gun_fire: case_gun_fire,
    accuracy_string: case_accuracy_string,
    grenade_fuse: case_grenade_fuse,
    grenade_distance: case_grenade_distance,
    grenade_on_vehicle: case_grenade_on_vehicle,
    rpg_contact: case_rpg_contact,
    redirect: case_redirect,
    gun_multi: case_gun_multi,
    reload_all: case_reload_all,
    turret_rotation: case_turret_rotation,
    turret_accuracy_and_hit: case_turret_accuracy_and_hit,
    spawn_helpers: case_spawn_helpers,
};

for (const item of fixture) {
    test("behavior " + item.name, () => {
        const actual = cases[item.name]();
        deepEqual(actual, item.result, item.name);
    });
}
