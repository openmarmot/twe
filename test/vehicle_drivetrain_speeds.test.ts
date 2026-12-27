/**
 * Drivetrain terrain profiles and historical road / off-road speeds
 * for finished motor vehicles.
 *
 * Terrain 3 is road, 0 is open, 1 is vegetation, 2 is tree.
 * Vehicles that leave drivetrain unset keep the previous default table.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIVehicle } from "../code/ai/ai_vehicle.js";
import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const ROAD = 3;
const OPEN = 0;
const VEGETATION = 1;
const TREE = 2;

const PROFILES: Record<string, {
    road: [number, number];
    open: [number, number];
    vegetation: [number, number];
    tree: [number, number];
}> = {
    tracked: {
        road: [1.0, 0.015],
        open: [1.0, 0.045],
        vegetation: [0.65, 0.08],
        tree: [0.20, 0.22],
    },
    half_track: {
        road: [1.0, 0.015],
        open: [1.0, 0.050],
        vegetation: [0.55, 0.10],
        tree: [0.15, 0.28],
    },
    wheeled_8x8: {
        road: [1.0, 0.012],
        open: [1.0, 0.055],
        vegetation: [0.50, 0.12],
        tree: [0.12, 0.32],
    },
    wheeled_4x4: {
        road: [1.0, 0.012],
        open: [1.0, 0.065],
        vegetation: [0.40, 0.15],
        tree: [0.10, 0.38],
    },
    wheeled_4x2: {
        road: [1.0, 0.012],
        open: [1.0, 0.080],
        vegetation: [0.30, 0.20],
        tree: [0.08, 0.45],
    },
};

function terrain_ai(drivetrain: string, terrain: number): AIVehicle {
    const owner = {
        world_coords: [0, 0],
        grid_square: {
            get_terrain_type: function (): number {
                return terrain;
            },
        },
    };
    const ai = new AIVehicle(owner);
    ai.drivetrain = drivetrain;
    ai.max_speed = 400;
    ai.max_offroad_speed = 200;
    ai.update_max_dynamic_speed();
    return ai;
}

function spawn_vehicle(kind: string): any {
    const world = new World();
    return world_builder.spawn_object(world, [0, 0], kind, false);
}

function assert_profile(drivetrain: string): void {
    const profile = PROFILES[drivetrain];
    const cases: [number, [number, number], number][] = [
        [ROAD, profile.road, 400],
        [OPEN, profile.open, 200],
        [VEGETATION, profile.vegetation, 200],
        [TREE, profile.tree, 200],
    ];
    for (let i = 0; i < cases.length; i++) {
        const terrain = cases[i][0];
        const row = cases[i][1];
        const base = cases[i][2];
        const ai = terrain_ai(drivetrain, terrain);
        assert.equal(ai.max_dynamic_speed, base * row[0], drivetrain + " terrain " + terrain + " speed");
        assert.equal(ai.rolling_resistance_coeff, row[1], drivetrain + " terrain " + terrain + " rr");
    }
}

test("AIVehicle defaults drivetrain to default", () => {
    const ai = new AIVehicle({});
    assert.equal(ai.drivetrain, "default");
});

test("unset and default drivetrain keep the previous terrain table", () => {
    const expected: [number, number, number][] = [
        [ROAD, 400, 0.015],
        [OPEN, 200, 0.05],
        [VEGETATION, 100, 0.1],
        [TREE, 20, 0.3],
    ];
    for (let i = 0; i < expected.length; i++) {
        const terrain = expected[i][0];
        const speed = expected[i][1];
        const rr = expected[i][2];
        const unset = terrain_ai("default", terrain);
        assert.equal(unset.max_dynamic_speed, speed);
        assert.equal(unset.rolling_resistance_coeff, rr);

        const blank = terrain_ai("", terrain);
        assert.equal(blank.max_dynamic_speed, speed);
        assert.equal(blank.rolling_resistance_coeff, rr);
    }
});

test("tracked terrain profile scales road, open, vegetation, and tree", () => {
    assert_profile("tracked");
});

test("half_track terrain profile scales road, open, vegetation, and tree", () => {
    assert_profile("half_track");
});

test("wheeled_8x8 terrain profile scales road, open, vegetation, and tree", () => {
    assert_profile("wheeled_8x8");
});

test("wheeled_4x4 terrain profile scales road, open, vegetation, and tree", () => {
    assert_profile("wheeled_4x4");
});

test("wheeled_4x2 terrain profile scales road, open, vegetation, and tree", () => {
    assert_profile("wheeled_4x2");
});

test("Elefant uses tracked historical speeds", () => {
    const vehicle = spawn_vehicle("german_panzerjager_tiger_p_elefant");
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 218.7);
    assert.equal(vehicle.ai.max_offroad_speed, 72.9);
});

test("RSO and RSO Pak use tracked historical speeds", () => {
    const rso = spawn_vehicle("german_rso");
    assert.equal(rso.ai.drivetrain, "tracked");
    assert.equal(rso.ai.max_speed, 123.9);
    assert.equal(rso.ai.max_offroad_speed, 87.5);

    const pak = spawn_vehicle("german_rso_pak");
    assert.equal(pak.ai.drivetrain, "tracked");
    assert.equal(pak.ai.max_speed, 123.9);
    assert.equal(pak.ai.max_offroad_speed, 87.5);
});

test("T-34-85 uses tracked historical speeds", () => {
    const vehicle = spawn_vehicle("soviet_t34_85");
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 401.0);
    assert.equal(vehicle.ai.max_offroad_speed, 182.3);
});

test("Sd.Kfz. 234 uses wheeled_8x8 historical speeds", () => {
    const vehicle = spawn_vehicle("german_sd_kfz_234/2");
    assert.equal(vehicle.ai.drivetrain, "wheeled_8x8");
    assert.equal(vehicle.ai.max_speed, 619.7);
    assert.equal(vehicle.ai.max_offroad_speed, 240.6);
});

test("Sd.Kfz. 251 uses half_track historical speeds", () => {
    const vehicle = spawn_vehicle("german_sd_kfz_251/1");
    assert.equal(vehicle.ai.drivetrain, "half_track");
    assert.equal(vehicle.ai.max_speed, 382.8);
    assert.equal(vehicle.ai.max_offroad_speed, 154.6);
});

test("ZiS-5 uses wheeled_4x2 historical speeds", () => {
    const vehicle = spawn_vehicle("soviet_zis_5");
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x2");
    assert.equal(vehicle.ai.max_speed, 437.5);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
});

test("towed guns and bicycles keep default drivetrain", () => {
    const pak = spawn_vehicle("german_pak40");
    assert.equal(pak.ai.drivetrain, "default");
    assert.equal(pak.ai.max_speed, 75);

    const bike = spawn_vehicle("german_military_bicycle");
    assert.equal(bike.ai.drivetrain, "default");
    assert.equal(bike.ai.max_speed, 177.6);
});
