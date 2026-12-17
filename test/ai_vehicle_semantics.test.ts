/**
 * Edges in ai_vehicle that the Python helpers used to paper over:
 * distance buckets, Python modulo, empty wheel lists, fuel-name
 * substrings, short-circuit rolls, and the rate-of-climb float mark.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIVehicle } from "../code/ai/ai_vehicle.js";
import { py_is_float_field } from "../code/ts_compat/py_runtime.js";
import * as random from "../code/ts_compat/random.js";

function owner(): any {
    return {
        altitude: 0,
        rotation_angle: 0,
        heading: [0, -1],
        world_coords: [0, 0],
        reset_image: false,
        drag_coefficient: 0.8,
        frontal_area: 2,
        weight: 1000,
        world: {
            time_passed_seconds: 1,
            world_seconds: 0,
            air_density: 1.225,
            add_queue: [],
            remove_queue: [],
        },
    };
}

function vehicle(): AIVehicle {
    const ai = new AIVehicle(owner());
    ai.first_update = false;
    ai.max_dynamic_speed = 50;
    return ai;
}

function arm_primary(ai: AIVehicle, projectile_type: string): void {
    ai.turrets = [{
        ai: {
            primary_turret: true,
            primary_weapon: {
                ai: {
                    magazine: {
                        ai: {
                            projectiles: [
                                { ai: { projectile_type: "9mm_124" } },
                                { ai: { projectile_type: projectile_type } },
                            ],
                        },
                    },
                },
            },
        },
    }];
}

test("primary gun penetration uses the last round and 500 m buckets", () => {
    const ai = vehicle();
    assert.equal(ai.get_primary_gun_penetration(0), 0);

    arm_primary(ai, "9mm_115");
    // 9mm_115 table: 0 m → 3, 500 m → 1, 1000 m → 1, 5000 m → 0.
    assert.equal(ai.get_primary_gun_penetration(0), 3);
    assert.equal(ai.get_primary_gun_penetration(250), 2);
    assert.equal(ai.get_primary_gun_penetration(500), 1);
    assert.equal(ai.get_primary_gun_penetration(5000), 0);
    assert.equal(ai.get_primary_gun_penetration(8000), 0);

    ai.turrets[0].ai.primary_weapon.ai.magazine.ai.projectiles = [];
    assert.equal(ai.get_primary_gun_penetration(0), 0);
    ai.turrets[0].ai.primary_weapon.ai.magazine.ai.projectiles = [
        { ai: { projectile_type: "not_a_real_round" } },
    ];
    assert.equal(ai.get_primary_gun_penetration(100), 0);
});

test("fuel gauge counts gas and diesel substrings only", () => {
    const ai = vehicle();
    ai.fuel_tanks = [
        { volume: 100, ai: { inventory: [{ name: "gas_80_octane", volume: 40 }] } },
        { volume: 50, ai: { inventory: [{ name: "diesel", volume: 10 }] } },
        { volume: 20, ai: { inventory: [{ name: "water", volume: 20 }] } },
        { volume: 5, ai: { inventory: [] } },
    ];
    assert.deepEqual(ai.read_fuel_gauge(), [50, 175]);
});

test("inventory removal matches by identity and ignores a missing item", () => {
    const ai = vehicle();
    const radio = { is_radio: true, world_coords: [1, 1] };
    const other = { is_radio: false, world_coords: [2, 2] };
    ai.inventory = [other, radio];
    ai.radio = radio;
    ai.owner.world_coords = [9, 8];

    ai.event_remove_inventory(radio);
    assert.deepEqual(ai.inventory, [other]);
    assert.equal(ai.radio, null);
    assert.deepEqual(radio.world_coords, [9, 8]);

    ai.event_remove_inventory(radio);
    assert.deepEqual(ai.inventory, [other]);
});

test("bounce modulo keeps a negative angle in [0, 360)", () => {
    const ai = vehicle();
    let seed = 0;
    let jitter = 0;
    for (; seed < 40; seed++) {
        random.seed(seed);
        if (random.randint(0, 3) !== 3) {
            continue;
        }
        random.uniform(0.2, 0.5);
        jitter = random.randint(-30, 30);
        break;
    }
    assert.ok(seed < 40);

    const projectile: any = {
        ai: { flightTime: 0, maxTime: 10, ignore_list: null },
        rotation_angle: -190,
        heading: null,
        reset_image: false,
        stopped: false,
        wo_stop() {
            this.stopped = true;
        },
    };
    random.seed(seed);
    ai.projectile_bounce(projectile);
    assert.equal(projectile.stopped, false);
    // (-190 + 180) mod 360 is 350, then the same jitter the bounce adds.
    assert.equal(projectile.rotation_angle, 350 + jitter);
});

test("low-speed rotation needs steering plus throttle or brake", () => {
    function step(setup: (ai: AIVehicle) => void): number {
        const ai = vehicle();
        ai.rotation_speed = 10;
        ai.wheel_steering = 0.1;
        ai.throttle = 0;
        ai.brake_power = 0;
        ai.current_speed = 0;
        setup(ai);
        const before = ai.owner.rotation_angle;
        ai.update_physics();
        return ai.owner.rotation_angle - before;
    }

    assert.equal(step(() => {}), 0);
    assert.notEqual(step((ai) => {
        ai.current_speed = 1;
    }), 0);
    assert.notEqual(step((ai) => {
        ai.wheel_steering = 0.3;
        ai.throttle = 0.1;
    }), 0);
    assert.notEqual(step((ai) => {
        ai.wheel_steering = 0.3;
        ai.brake_power = 0.4;
    }), 0);
    assert.equal(step((ai) => {
        ai.wheel_steering = 0.3;
    }), 0);
    // Throttle and brake without enough steering still do not pivot.
    assert.equal(step((ai) => {
        ai.throttle = 0.2;
        ai.brake_power = 0.5;
    }), 0);
});

test("starting engines skips a dead battery only for combustion engines", () => {
    const ai = vehicle();
    ai.engines = [];
    ai.handle_start_engines();

    ai.engines = [{
        ai: {
            internal_combustion: true,
            engine_on: false,
            damaged: false,
            exhaust_position_offset: [0, 0],
        },
    }];
    ai.electrical_system_functioning = false;
    ai.handle_start_engines();
    assert.equal(ai.engines[0].ai.engine_on, false);

    ai.engines = [{
        ai: {
            internal_combustion: false,
            engine_on: false,
            damaged: false,
            exhaust_position_offset: [0, 0],
        },
    }];
    ai.electrical_system_functioning = false;
    ai.handle_start_engines();
    assert.equal(ai.engines[0].ai.engine_on, true);

    ai.engines = [{
        ai: {
            internal_combustion: true,
            engine_on: false,
            damaged: false,
            exhaust_position_offset: [0, 0],
        },
    }];
    ai.electrical_system_functioning = true;
    ai.handle_start_engines();
    assert.equal(ai.engines[0].ai.engine_on, true);
    assert.ok(ai.owner.world.add_queue.length > 0);
});

test("a fuel leak roll does not draw random when there is no leak", () => {
    const ai = vehicle();
    ai.fuel_leak = false;
    ai.on_fire = false;
    ai.vehicle_crew = [];
    random.seed(1);
    const before = random.randint(0, 100000);
    random.seed(1);
    ai.handle_component_damage("random_crew_fire", null);
    assert.equal(ai.on_fire, false);
    assert.equal(random.randint(0, 100000), before);
});

test("hull machinery is only on the end where the engine is mounted", () => {
    const ai = vehicle();
    ai.engines = [{ ai: { internal_combustion: false, damaged: false } }];
    ai.fuel_tanks = [];
    ai.engine_at_front = false;
    assert.equal(ai.hull_machinery_hit("front", null), "");
    assert.equal(ai.hull_machinery_hit("left", null), "");

    ai.engine_at_front = true;
    let saw_engine = false;
    for (let seed = 0; seed < 30; seed++) {
        ai.engines[0].ai.damaged = false;
        ai.vehicle_disabled = false;
        random.seed(seed);
        const phrase = ai.hull_machinery_hit("front", null);
        if (phrase === "engine") {
            saw_engine = true;
            assert.equal(ai.engines[0].ai.damaged, true);
            break;
        }
        assert.equal(phrase, "");
    }
    assert.equal(saw_engine, true);
});

test("empty wheel lists are not a hit", () => {
    const ai = vehicle();
    ai.front_left_wheels = [];
    ai.rear_left_wheels = [];
    ai.front_right_wheels = [];
    ai.rear_right_wheels = [];
    for (const side of ["left", "right", "front", "rear", "top", "bottom"]) {
        ai.vehicle_armor[side] = [80, 0, 0];
    }
    const projectile: any = {
        ai: {
            projectile_type: "9mm_115",
            starting_coords: [0, 0],
            flightTime: 0,
            maxTime: 1,
            ignore_list: null,
            shooter: null,
            weapon: null,
        },
        world_coords: [10, 0],
        rotation_angle: 0,
        heading: null,
        reset_image: false,
        stopped: false,
        wo_stop() {
            this.stopped = true;
        },
    };
    // A truthy empty array would make random.choice throw before the hull.
    ai.projectile_hit_wheel(projectile, "left", 0);
    assert.ok(projectile.stopped || projectile.ai.ignore_list !== null || ai.collision_log.length > 0);
});

test("rate of climb keeps the float mark the HUD reads", () => {
    const climbing = vehicle();
    climbing.max_rate_of_climb = 5;
    climbing.current_speed = 10;
    climbing.stall_speed = 1;
    climbing.throttle = 1;
    climbing.elevator = 0;
    climbing.update_rate_of_climb_calculation();
    assert.equal(climbing.rate_of_climb, 9.8);
    assert.equal(py_is_float_field(climbing, "rate_of_climb"), true);

    const stalled = vehicle();
    stalled.max_rate_of_climb = 5;
    stalled.current_speed = 0;
    stalled.stall_speed = 1;
    stalled.update_rate_of_climb_calculation();
    assert.equal(py_is_float_field(stalled, "rate_of_climb"), false);
});
