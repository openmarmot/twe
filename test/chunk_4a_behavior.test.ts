/**
 * Behavior parity for AIVehicle and the vehicle-crew hit reaction.
 *
 * Fixtures come from test/generate_chunk_4a_behavior.py. The stand-in world
 * is the same shape on both sides. world.py and ai_human.py are not ported.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { AIHumanVehicle } from "../code/ai/ai_human_vehicle.js";
import { AIProjectile } from "../code/ai/ai_projectile.js";
import { VehicleRole } from "../code/engine/vehicle_role.js";
import { WorldObject } from "../code/engine/world_object.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_4a_behavior.json", "utf8"));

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

class FakeWorld {
    time_passed_seconds: number;
    world_seconds: number;
    air_density: number;
    hit_markers: boolean;
    add_queue: any[];
    remove_queue: any[];
    fires: any[];
    explosions: any[];
    friendly_fire_explosive: boolean;
    friendly_fire_explosive_squad: boolean;

    constructor() {
        this.time_passed_seconds = 0.05;
        this.world_seconds = 10.0;
        this.air_density = 1.225;
        this.hit_markers = false;
        this.add_queue = [];
        this.remove_queue = [];
        this.fires = [];
        this.explosions = [];
        this.friendly_fire_explosive = true;
        this.friendly_fire_explosive_squad = true;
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

    create_explosion(world_coords: any, explosion_radius: any, shrapnel_count: any, _originator: any, _weapon: any,
        fire_duration: any, smoke_duration: any, _fragment_range: any = null, _lethal_radius: any = null, _edge_power: number = 0): void {
        this.explosions.push({
            coords: [world_coords[0], world_coords[1]],
            radius: explosion_radius,
            shrapnel: shrapnel_count,
            fire: fire_duration,
            smoke: smoke_duration,
        });
    }
}

class Grid {
    visible: boolean;
    terrain: number;

    constructor(terrain: number) {
        this.visible = true;
        this.terrain = terrain;
    }

    get_terrain_type(_world_coords: any): number {
        return this.terrain;
    }
}

function crew_snap(vehicle: any): any[] {
    const roles = [];
    for (const role of vehicle.ai.vehicle_crew) {
        let turret = null;
        if (role.turret !== null) {
            turret = role.turret.name;
        }
        roles.push({
            role_name: role.role_name,
            is_driver: role.is_driver,
            is_gunner: role.is_gunner,
            is_assistant_gunner: role.is_assistant_gunner,
            is_commander: role.is_commander,
            is_passenger: role.is_passenger,
            is_radio_operator: role.is_radio_operator,
            seat_visible: role.seat_visible,
            seat_rotation: role.seat_rotation,
            seat_offset: [role.seat_offset[0], role.seat_offset[1]],
            turret: turret,
            occupied: role.role_occupied,
        });
    }
    return roles;
}

function engine_snap(vehicle: any): any[] {
    const rows = [];
    for (const engine of vehicle.ai.engines) {
        rows.push({
            on: engine.ai.engine_on,
            damaged: engine.ai.damaged,
            fuel_consumed: engine.ai.fuel_consumed,
            ai_throttle: engine.ai.throttle_control,
            wo_throttle: Object.prototype.hasOwnProperty.call(engine, "throttle_control") ? engine.throttle_control : null,
        });
    }
    return rows;
}

function wheel_snap(vehicle: any): any {
    const out: Record<string, any[]> = {};
    for (const name of [
        "front_left_wheels",
        "front_right_wheels",
        "rear_left_wheels",
        "rear_right_wheels",
    ]) {
        out[name] = vehicle.ai[name].map((wheel: any) => ({
            damaged: wheel.ai.damaged,
            destroyed: wheel.ai.destroyed,
        }));
    }
    return out;
}

function hit_snap(hit: any): any {
    return {
        penetrated: hit.penetrated,
        hit_side: hit.hit_side,
        hit_compartment: hit.hit_compartment,
        result: hit.result,
        penetration_value: hit.penetration_value,
        armor_value: hit.armor_value,
        projectile_name: hit.projectile_name,
        distance: hit.distance,
    };
}

function physics_snap(vehicle: any): any {
    const ai = vehicle.ai;
    const gauge = ai.read_fuel_gauge();
    return {
        speed: ai.current_speed,
        acceleration: ai.acceleration,
        throttle: ai.throttle,
        brake: ai.brake_power,
        steer: ai.wheel_steering,
        rotation: vehicle.rotation_angle,
        coords: [vehicle.world_coords[0], vehicle.world_coords[1]],
        heading: [vehicle.heading[0], vehicle.heading[1]],
        altitude: vehicle.altitude,
        engines_on: ai.engines_on,
        electrical: ai.electrical_system_functioning,
        disabled: ai.vehicle_disabled,
        on_fire: ai.on_fire,
        fuel_leak: ai.fuel_leak,
        max_dynamic_speed: ai.max_dynamic_speed,
        rolling: ai.rolling_resistance_coeff,
        fuel: [gauge[0], gauge[1]],
        engines: engine_snap(vehicle),
        human_coords: [vehicle.ai.vehicle_crew[0].human.world_coords[0], vehicle.ai.vehicle_crew[0].human.world_coords[1]],
        human_rotation: vehicle.ai.vehicle_crew[0].human.rotation_angle,
        queue: vehicle.world.add_queue.length,
        removed: vehicle.world.remove_queue.length,
        fires: vehicle.world.fires.length,
        explosions: vehicle.world.explosions.length,
    };
}

function make_projectile(world: any, vehicle: any): any {
    const projectile = new WorldObject(world, ["projectile"], AIProjectile);
    projectile.name = "shot";
    projectile.is_projectile = true;
    projectile.ai.projectile_type = "PzGr39_88_L71";
    projectile.ai.speed = 400;
    projectile.heading = [1, 0];
    projectile.rotation_angle = 90;
    projectile.world_coords = [vehicle.world_coords[0] + 4, vehicle.world_coords[1]];
    projectile.ai.starting_coords = [vehicle.world_coords[0], vehicle.world_coords[1]];
    projectile.ai.shooter = null;
    projectile.ai.weapon = null;
    return projectile;
}

function vehicle_case(): any {
    random.seed(44041);
    const world = new FakeWorld();
    const grid = new Grid(0);
    const vehicle = world_builder.spawn_object(world, [100, 200], "soviet_t34_76_model_1943", false);
    vehicle.grid_square = grid;
    const human: any = {
        name: "driver",
        altitude: 0,
        world_coords: [0, 0],
        rotation_angle: 0,
        reset_image: false,
        events: [],
    };
    human.ai = {
        handle_event: (event: any, _data: any) => {
            human.events.push(event);
        },
    };
    const driver = vehicle.ai.vehicle_crew[0];
    const before = {
        full: vehicle.ai.check_if_vehicle_is_full(),
        occupied: vehicle.ai.check_if_vehicle_is_occupied(),
        human_in: vehicle.ai.check_if_human_in_vehicle(human),
        crew: crew_snap(vehicle),
    };
    driver.role_occupied = true;
    driver.human = human;
    const after_board = {
        full: vehicle.ai.check_if_vehicle_is_full(),
        occupied: vehicle.ai.check_if_vehicle_is_occupied(),
        human_in: vehicle.ai.check_if_human_in_vehicle(human),
        other_human: vehicle.ai.check_if_human_in_vehicle({ name: "other" }),
    };
    vehicle.ai.update();
    const electrical_before_start = vehicle.ai.electrical_system_functioning;
    vehicle.ai.handle_start_engines();
    const gauge = vehicle.ai.read_fuel_gauge();
    const started = {
        electrical_before_start: electrical_before_start,
        engines_on: vehicle.ai.engines_on,
        engines: engine_snap(vehicle),
        fuel: [gauge[0], gauge[1]],
    };
    vehicle.ai.throttle = 1;
    vehicle.ai.wheel_steering = 1;
    const ticks = [];
    for (let i = 0; i < 4; i++) {
        world.world_seconds += world.time_passed_seconds;
        vehicle.ai.update();
        ticks.push(physics_snap(vehicle));
    }
    vehicle.ai.handle_steer_left();
    vehicle.ai.handle_throttle_up();
    const controls = {
        steer: vehicle.ai.wheel_steering,
        throttle: vehicle.ai.throttle,
    };
    const wheel_shot = make_projectile(world, vehicle);
    vehicle.ai.projectile_hit_wheel(wheel_shot, "left", 12);
    const wheel_hit = {
        wheels: wheel_snap(vehicle),
        disabled: vehicle.ai.vehicle_disabled,
        hits: vehicle.ai.collision_log.map(hit_snap),
        events: human.events.slice(),
        removed: world.remove_queue.length,
    };
    const body_shot = make_projectile(world, vehicle);
    vehicle.ai.projectile_hit_vehicle_body(body_shot, "rear", 8);
    const body_hit = {
        disabled: vehicle.ai.vehicle_disabled,
        on_fire: vehicle.ai.on_fire,
        fuel_leak: vehicle.ai.fuel_leak,
        hits: vehicle.ai.collision_log.map(hit_snap),
        events: human.events.slice(),
        engines: engine_snap(vehicle),
    };
    vehicle.ai.handle_stop_engines();
    world.world_seconds += world.time_passed_seconds;
    vehicle.ai.update();
    const after_stop = {
        engines_on: vehicle.ai.engines_on,
        engine_flags: vehicle.ai.engines.map((engine: any) => engine.ai.engine_on),
        electrical: vehicle.ai.electrical_system_functioning,
        ai_throttle: vehicle.ai.engines[0].ai.throttle_control,
        wo_throttle: Object.prototype.hasOwnProperty.call(vehicle.ai.engines[0], "throttle_control")
            ? vehicle.ai.engines[0].throttle_control
            : null,
    };
    grid.terrain = 2;
    vehicle.ai.update_max_dynamic_speed();
    const terrain = {
        rolling: vehicle.ai.rolling_resistance_coeff,
        max_dynamic_speed: vehicle.ai.max_dynamic_speed,
    };
    return {
        before: before,
        after_board: after_board,
        started: started,
        ticks: ticks,
        controls: controls,
        wheel_hit: wheel_hit,
        body_hit: body_hit,
        after_stop: after_stop,
        terrain: terrain,
    };
}

function make_human(name: string, world: any): any {
    const human: any = { name: name, is_player: false, world: world };
    human.ai = {
        memory: {},
        morale: 80,
        journal: [],
        speech: [],
        exited: false,
        squad: { squad_leader: human, members: [] },
        is_civilian: false,
        is_field_commander: false,
        human_targets: [],
        vehicle_targets: [],
        morale_check: () => false,
        add_journal_entry: (text: any) => {
            human.ai.journal.push(text);
        },
        speak: (text: any) => {
            human.ai.speech.push(text);
        },
        switch_task_exit_vehicle: () => {
            human.ai.exited = true;
        },
        switch_task_think: () => {
            human.ai.journal.push("think");
        },
        in_vehicle: () => true,
    };
    return human;
}

function hit_reaction(): any {
    random.seed(44042);
    const world = new FakeWorld();
    const vehicle = world_builder.spawn_object(world, [0, 0], "red_bicycle", false);
    const driver = make_human("driver", world);
    const passenger = make_human("passenger", world);
    const driver_role = vehicle.ai.vehicle_crew[0];
    driver_role.role_occupied = true;
    driver_role.human = driver;
    const passenger_role = vehicle.ai.vehicle_crew[0];
    const extra = new VehicleRole("passenger", vehicle);
    extra.is_passenger = true;
    extra.role_occupied = true;
    extra.human = passenger;
    vehicle.ai.vehicle_crew.push(extra);
    driver.ai.memory["task_vehicle_crew"] = {
        vehicle_role: driver_role,
        vehicle_hits: [],
        target: null,
        current_action: null,
        last_think_time: 0,
        think_interval: 1,
        vehicle_order: null,
    };
    const crew_ai = new AIHumanVehicle(driver);

    function Hit(compartment: string, penetrated: boolean): any {
        return {
            hit_compartment: compartment,
            penetrated: penetrated,
            projectile_shooter: null,
        };
    }

    driver.ai.memory["task_vehicle_crew"]["vehicle_hits"] = [Hit("Wheel", true), Hit("Wheel", false)];
    crew_ai.think_vehicle_hit();
    const wheel = {
        morale: driver.ai.morale,
        journal: driver.ai.journal.slice(),
        speech: driver.ai.speech.slice(),
        exited: driver.ai.exited,
        hits_left: driver.ai.memory["task_vehicle_crew"]["vehicle_hits"].length,
    };
    driver.ai.morale = 80;
    driver.ai.journal = [];
    driver.ai.speech = [];
    driver.ai.exited = false;
    passenger.ai.journal = [];
    passenger.ai.speech = [];
    passenger.ai.exited = false;
    random.seed(44043);
    driver.ai.memory["task_vehicle_crew"]["vehicle_hits"] = [Hit("Vehicle Body", true)];
    crew_ai.think_vehicle_hit();
    const hull = {
        morale: driver.ai.morale,
        journal: driver.ai.journal.slice(),
        speech: driver.ai.speech.slice(),
        exited: driver.ai.exited,
        passenger_speech: passenger.ai.speech.slice(),
        passenger_journal: passenger.ai.journal.slice(),
        passenger_exited: passenger.ai.exited,
    };
    driver_role.human = passenger;
    driver.ai.switched_think = false;
    driver.ai.switch_task_think = () => {
        driver.ai.switched_think = true;
    };
    crew_ai.update_task_vehicle_crew();
    const cleared = {
        has_task: Object.prototype.hasOwnProperty.call(driver.ai.memory, "task_vehicle_crew"),
        switched_think: driver.ai.switched_think,
        role_occupied: driver_role.role_occupied,
        role_human_cleared: driver_role.human === null,
    };
    return { wheel: wheel, hull: hull, cleared: cleared, passenger_role_unused: passenger_role.role_name };
}

test("ai_vehicle driving, fuel, wheel and armor hits", () => {
    deepEqual(vehicle_case(), fixture.vehicle, "vehicle");
});

test("ai_human_vehicle hit reaction and role clear", () => {
    deepEqual(hit_reaction(), fixture.crew_hit, "crew_hit");
});
