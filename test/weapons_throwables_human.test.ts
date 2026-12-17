/**
 * Weapons, throwables, and human inventory fixes.
 *
 * #256 redirect uses max_flight_time, including shovel flight time.
 * #257 heat-jet aim, null gun equipper, magazine load, one turret crew strike,
 * and the turret collision log.
 * #266 re-adding the primary weapon logs and then drops it.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import * as world_builder from "../code/engine/world_builder.js";
import { AIGun } from "../code/ai/ai_gun.js";
import { AIHuman } from "../code/ai/ai_human.js";
import { AIThrowable } from "../code/ai/ai_throwable.js";
import { AITurret } from "../code/ai/ai_turret.js";
import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { WorldObject } from "../code/engine/world_object.js";
import { create as create_field_shovel } from "../code/engine/object_defs/terrain/german_field_shovel.js";
import { create as create_folding_shovel } from "../code/engine/object_defs/terrain/german_folding_shovel.js";
import { create as create_model24 } from "../code/engine/object_defs/weapons/throwables/model24.js";
import * as random from "../code/ts_compat/random.js";

function fresh_log(): number {
    return log.data_log.length;
}

function new_logs(before: number): any[] {
    return log.data_log.slice(before);
}

function stub_world(): any {
    return {
        add_queue: [],
        remove_queue: [],
        time_passed_seconds: 0,
        world_seconds: 10,
    };
}

test("redirect uses max_flight_time for a grenade and a shovel", () => {
    const world = stub_world();

    const grenade = create_model24(world, [0, 0]);
    assert.equal(Object.prototype.hasOwnProperty.call(grenade.ai, "maxTime"), false);
    grenade.ai.thrown = true;
    grenade.ai.flightTime = 0.4;
    const grenade_flight = grenade.ai.max_flight_time;
    grenade.ai.redirect([80, 0]);
    assert.equal(grenade.ai.max_flight_time, grenade_flight - 0.4 - 0.5);
    assert.equal(grenade.ai.flightTime, 0);
    assert.equal(grenade.ai.redirected, true);
    assert.equal(Number.isNaN(grenade.ai.max_flight_time), false);

    const bare = new WorldObject(world, ["model24"], AIThrowable);
    bare.world_coords = [0, 0];
    bare.ai.thrown = true;
    bare.ai.flightTime = 0.4;
    bare.ai.redirect([40, 10]);
    assert.equal(bare.ai.max_flight_time, 3 - 0.4 - 0.5);

    for (const create of [create_field_shovel, create_folding_shovel]) {
        const shovel = create(world, [0, 0]);
        assert.equal(shovel.ai.max_flight_time, 2);
        assert.equal(Object.prototype.hasOwnProperty.call(shovel.ai, "maxTime"), false);
        shovel.ai.throw();
        shovel.world.time_passed_seconds = 2.1;
        shovel.ai.update();
        assert.equal(shovel.ai.thrown, false);

        const thrown = create(world, [0, 0]);
        thrown.ai.thrown = true;
        thrown.ai.flightTime = 0.4;
        thrown.ai.redirect([30, 5]);
        assert.equal(thrown.ai.max_flight_time, 2 - 0.4 - 0.5);
        assert.equal(thrown.ai.flightTime, 0);
    }
});

test("spawn_heat_jet offsets every fragment from the original target", () => {
    const amount = 24;
    const origin = [0, 0];
    const target = [1000, 0];
    random.seed(7);
    const offsets: number[][] = [];
    for (let i = 0; i < amount; i++) {
        offsets.push([
            Number(random.randint(-5, 5)),
            Number(random.randint(-5, 5)),
        ]);
        random.uniform(0.1, 0.3);
    }

    const world = stub_world();
    random.seed(7);
    world_builder.spawn_heat_jet(world, origin, target, amount, "heat", null, null);
    assert.equal(world.add_queue.length, amount);

    let diverged = false;
    let walked_x = target[0];
    let walked_y = target[1];
    for (let i = 0; i < amount; i++) {
        const aim = [target[0] + offsets[i][0], target[1] + offsets[i][1]];
        walked_x += offsets[i][0];
        walked_y += offsets[i][1];
        if (walked_x !== aim[0] || walked_y !== aim[1]) {
            diverged = true;
        }
        const expected = math_2d.get_heading_vector(origin, aim);
        assert.deepEqual(world.add_queue[i].heading, expected);
        assert.ok(Math.abs(aim[0] - target[0]) <= 5);
        assert.ok(Math.abs(aim[1] - target[1]) <= 5);
    }
    assert.equal(diverged, true);
    assert.deepEqual(target, [1000, 0]);
});

test("AIGun.fire returns when equipper is null", () => {
    const owner = {
        name: "kar98k",
        rotation_angle: 0,
        world: {
            world_seconds: 5,
            add_queue: [],
            weapon_use: {},
            generate_ignore_list: () => [],
        },
    };
    const projectile = { ai: { projectile_type: "9mm_124", speed: 400 } };
    const gun = new AIGun(owner);
    gun.magazine = { ai: { projectiles: [projectile] } };
    gun.rate_of_fire = 0;
    gun.equipper = null;

    const before = fresh_log();
    assert.doesNotThrow(() => gun.fire());
    assert.equal(gun.rounds_fired, 0);
    assert.equal(gun.magazine.ai.projectiles.length, 1);
    assert.equal(gun.magazine.ai.projectiles[0], projectile);
    const rows = new_logs(before);
    assert.ok(rows.some((row) => String(row.data).indexOf("equipper is none") !== -1));

    gun.equipper = undefined;
    assert.doesNotThrow(() => gun.fire());
    assert.equal(gun.rounds_fired, 0);
    assert.equal(gun.magazine.ai.projectiles.length, 1);
});

test("load_magazine rejects an incompatible projectile without throwing", () => {
    const magazine: any = {
        ai: {
            projectiles: [{ name: "old" }],
            compatible_projectiles: ["9mm_124"],
            capacity: 8,
            use_antitank: true,
            use_antipersonnel: true,
        },
    };
    const before = fresh_log();
    assert.doesNotThrow(() => {
        world_builder.load_magazine({}, magazine, "not_a_real_projectile");
    });
    assert.equal(magazine.ai.projectiles.length, 0);
    assert.equal(magazine.ai.use_antitank, false);
    assert.equal(magazine.ai.use_antipersonnel, false);
    const rows = new_logs(before);
    assert.ok(rows.some((row) => String(row.data).indexOf("incompatible projectile type") !== -1));

    const missing: any = {
        ai: {
            projectiles: [],
            compatible_projectiles: ["missing_row_round"],
            capacity: 3,
            use_antitank: true,
            use_antipersonnel: false,
        },
    };
    assert.doesNotThrow(() => {
        world_builder.load_magazine({}, missing, "missing_row_round");
    });
    assert.equal(missing.ai.projectiles.length, 0);
    assert.equal(missing.ai.use_antitank, false);

    const loaded: any = {
        ai: {
            projectiles: [],
            compatible_projectiles: ["9mm_124"],
            capacity: 2,
            use_antitank: false,
            use_antipersonnel: false,
        },
    };
    world_builder.load_magazine({}, loaded, "9mm_124");
    assert.equal(loaded.ai.projectiles.length, 2);
    assert.equal(loaded.ai.use_antipersonnel, true);
    assert.equal(loaded.ai.projectiles[0].ai.projectile_type, "9mm_124");
});

test("an internal burst strikes turret crew once", () => {
    const turret = new AITurret({
        name: "test turret",
        world_coords: [0, 0],
        rotation_angle: 0,
        world: stub_world(),
    });
    turret.turret_armor["front"] = [0, 0, 0];
    turret.remote_operated = false;
    turret.vehicle = {
        ai: {
            vehicle_crew: [],
            ammo_rack: [],
            is_transport: false,
            roll_ammo_detonation: () => false,
        },
    };
    let calls = 0;
    turret.strike_turret_crew = () => {
        calls += 1;
        return true;
    };
    const projectile = { ai: { projectile_type: "Sprgr_34_75_L48" } };
    const handled = turret.handle_penetration(projectile, "front", 120, 10, "");
    assert.equal(calls, 1);
    assert.equal(handled[0].indexOf("internal burst") !== -1, true);

    const before = fresh_log();
    turret.handle_event("collision", {
        is_projectile: false,
        is_grenade: false,
        name: "crate",
    });
    const rows = new_logs(before);
    assert.ok(rows.some((row) => String(row.data).indexOf("ai_turret event_collision") !== -1));
    assert.equal(rows.some((row) => String(row.data).indexOf("ai_vehicle event_collision") !== -1), false);
});

test("event_add_inventory re-adds the primary weapon and drops it", () => {
    const world = stub_world();
    const owner: any = {
        world: world,
        world_coords: [12, 4],
        is_player: false,
        name: "rifleman",
    };
    const human = new AIHuman(owner);
    owner.ai = human;
    const gun: any = {
        name: "kar98k",
        is_gun: true,
        is_large_human_pickup: false,
        is_grenade: false,
        is_throwable: false,
        is_handheld_antitank: false,
        is_wearable: false,
        world_coords: [0, 0],
        reset_image: false,
        ai: { equipper: owner },
    };
    human.primary_weapon = gun;

    const before = fresh_log();
    assert.doesNotThrow(() => human.event_add_inventory(gun));
    assert.equal(world.add_queue.indexOf(gun) !== -1, true);
    assert.equal(human.primary_weapon, gun);
    assert.equal(gun.ai.equipper, owner);
    assert.ok(human.journal.some((entry: string) => entry.indexOf("Dropped: kar98k") !== -1));
    const rows = new_logs(before);
    assert.ok(rows.some((row) => String(row.data).indexOf("is already primary_weapon") !== -1));
});
