/**
 * Vehicle AI fixes for issues #260, #261, and #262.
 *
 * Throttle must reach the engine, engines_on must follow the engines,
 * a sub-centiliter fuel burn must leave the tank, and an empty engine
 * list must not throw.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import * as math_2d from "../code/engine/math_2d.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const DT = 0.05;

class TestWorld {
    time_passed_seconds: number;
    world_seconds: number;
    air_density: number;
    hit_markers: boolean;
    add_queue: any[];
    remove_queue: any[];
    fires: any[];
    explosions: any[];

    constructor() {
        this.time_passed_seconds = DT;
        this.world_seconds = 0;
        this.air_density = 1.225;
        this.hit_markers = false;
        this.add_queue = [];
        this.remove_queue = [];
        this.fires = [];
        this.explosions = [];
    }
}

class Grid {
    visible: boolean;

    constructor() {
        this.visible = true;
    }

    get_terrain_type(): number {
        return 0;
    }
}

function make_t34(): any {
    random.seed(1);
    const world = new TestWorld();
    const vehicle = world_builder.spawn_object(world, [0, 0], "soviet_t34_76_model_1943", false);
    vehicle.grid_square = new Grid();
    return vehicle;
}

function tank_volume(vehicle: any): number {
    return vehicle.ai.fuel_tanks[0].ai.inventory[0].volume;
}

function step(vehicle: any): void {
    vehicle.world.world_seconds += vehicle.world.time_passed_seconds;
    vehicle.ai.update();
}

test("T-34 throttle is copied onto engine.ai.throttle_control", () => {
    const vehicle = make_t34();
    vehicle.ai.electrical_system_functioning = true;
    vehicle.ai.handle_start_engines();
    vehicle.ai.throttle = 0.85;
    vehicle.ai.throttle_zero = false;
    const start = tank_volume(vehicle);
    step(vehicle);

    assert.ok(vehicle.ai.engines.length > 0);
    const engine = vehicle.ai.engines[0];
    assert.equal(engine.ai.throttle_control, 0.85);
    assert.equal(vehicle.ai.throttle, 0.85);
    // fuel and force read engine.ai.throttle_control, so a partial pedal
    // must burn less than wide open.
    const expected = engine.ai.fuel_consumption_rate * 0.85 * DT;
    const burned = start - tank_volume(vehicle);
    assert.ok(Math.abs(burned - expected) < 1e-9, "burned " + burned + " expected " + expected);
    assert.ok(engine.ai.fuel_consumed < 1e-9);
});

test("stopping the engines clears engines_on and stops alternator charging", () => {
    const vehicle = make_t34();
    vehicle.ai.electrical_system_functioning = true;
    vehicle.ai.handle_start_engines();
    const battery = vehicle.ai.batteries[0];
    battery.ai.state_of_charge = 10;
    step(vehicle);

    assert.equal(vehicle.ai.engines_on, true);
    assert.equal(vehicle.ai.engines[0].ai.engine_on, true);
    assert.ok(battery.ai.state_of_charge > 10);
    const charged = battery.ai.state_of_charge;

    vehicle.ai.handle_stop_engines();
    assert.equal(vehicle.ai.engines_on, false);
    assert.equal(vehicle.ai.engines[0].ai.engine_on, false);

    step(vehicle);
    assert.equal(vehicle.ai.engines_on, false);
    assert.equal(vehicle.ai.engines[0].ai.engine_on, false);
    assert.equal(battery.ai.state_of_charge, charged);
});

test("engines_on follows engines that stop without handle_stop_engines", () => {
    const vehicle = make_t34();
    vehicle.ai.electrical_system_functioning = true;
    vehicle.ai.handle_start_engines();
    const battery = vehicle.ai.batteries[0];
    battery.ai.state_of_charge = 10;
    step(vehicle);
    assert.equal(vehicle.ai.engines_on, true);
    const charged = battery.ai.state_of_charge;

    vehicle.ai.engines[0].ai.engine_on = false;
    step(vehicle);
    assert.equal(vehicle.ai.engines_on, false);
    assert.equal(battery.ai.state_of_charge, charged);
});

test("four small fuel burns reduce the T-34 tank volume", () => {
    const vehicle = make_t34();
    vehicle.ai.electrical_system_functioning = true;
    vehicle.ai.handle_start_engines();
    vehicle.ai.throttle = 1;
    vehicle.ai.throttle_zero = false;
    const engine = vehicle.ai.engines[0];
    const start = tank_volume(vehicle);
    assert.equal(start, 114);
    for (let i = 0; i < 4; i++) {
        step(vehicle);
    }
    const burned = start - tank_volume(vehicle);
    const expected = engine.ai.fuel_consumption_rate * 1 * DT * 4;
    assert.ok(burned > 0);
    assert.ok(Math.abs(burned - expected) < 1e-9, "burned " + burned + " expected " + expected);
    // the burn was taken from the tank, not left sitting on the engine
    assert.ok(engine.ai.fuel_consumed < 1e-9);
    assert.equal(engine.ai.engine_on, true);
});

test("get_transfer_results keeps a sub-centiliter transfer and still caps a pour", () => {
    const burn = 0.000165;
    const [source, destination] = math_2d.get_transfer_results(114, 0, burn);
    assert.ok(Math.abs(source - (114 - burn)) < 1e-12);
    assert.ok(Math.abs(destination - burn) < 1e-12);

    let tank = 114;
    for (let i = 0; i < 4; i++) {
        const moved = math_2d.get_transfer_results(tank, 0, burn);
        tank = moved[0];
    }
    assert.ok(Math.abs(tank - (114 - burn * 4)) < 1e-12);

    const [left, filled] = math_2d.get_transfer_results(5, 0, 2);
    assert.equal(left, 3);
    assert.equal(filled, 2);
});

test("handle_start_engines ignores an empty engine list", () => {
    const vehicle = make_t34();
    vehicle.ai.engines = [];
    vehicle.ai.electrical_system_functioning = false;
    vehicle.ai.handle_start_engines();
    assert.equal(vehicle.ai.engines_on, false);

    vehicle.ai.electrical_system_functioning = true;
    vehicle.ai.handle_start_engines();
    assert.equal(vehicle.ai.engines_on, false);
    assert.equal(vehicle.ai.engines.length, 0);
});

test("an internal combustion engine still needs electrics to start", () => {
    const vehicle = make_t34();
    vehicle.ai.electrical_system_functioning = false;
    vehicle.ai.handle_start_engines();
    assert.equal(vehicle.ai.engines[0].ai.engine_on, false);
    assert.equal(vehicle.ai.engines_on, false);
});

test("throttle_up with the default throttle_zero does not warn", () => {
    const vehicle = make_t34();
    assert.equal(vehicle.ai.throttle_zero, true);
    vehicle.world.time_passed_seconds = 0.25;
    const lines: string[] = [];
    const original = console.log;
    console.log = (...args: unknown[]) => {
        lines.push(args.map((arg) => String(arg)).join(" "));
    };
    try {
        vehicle.ai.handle_throttle_up();
        vehicle.ai.handle_throttle_down();
    } finally {
        console.log = original;
    }
    assert.equal(lines.some((line) => line.includes("throttle_zero")), false);
    assert.equal(vehicle.ai.throttle_zero, true);
    // up by 0.25 then down by 0.25, and the pedal still returns to idle
    assert.equal(vehicle.ai.throttle, 0);
    vehicle.ai.throttle = 0.4;
    vehicle.ai.neutral_controls();
    assert.ok(vehicle.ai.throttle < 0.4);
});
