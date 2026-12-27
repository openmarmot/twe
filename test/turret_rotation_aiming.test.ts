/**
 * Turret arrival snap, limited-traverse clamp, low-fps convergence,
 * manual traverse stop, and normalized angle wrapping.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIHumanVehicleGunner } from "../code/ai/ai_human_vehicle_gunner.js";
import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function signed_angle_delta(from_angle: number, to_angle: number): number {
    const span = (to_angle - from_angle) + 180;
    return ((span % 360) + 360) % 360 - 180;
}

function make_vehicle(kind: string): any {
    const world = new World();
    const vehicle = world_builder.spawn_object(world, [0, 0], kind, false);
    vehicle.world_coords = [0, 0];
    vehicle.rotation_angle = 0;
    for (const turret of vehicle.ai.turrets) {
        turret.ai.sync_to_vehicle();
    }
    return vehicle;
}

function turret_named(vehicle: any, name: string): any {
    for (const turret of vehicle.ai.turrets) {
        if (turret.name === name) {
            return turret;
        }
    }
    return null;
}

function make_gunner(): AIHumanVehicleGunner {
    return new AIHumanVehicleGunner({ ai: { memory: {} } });
}

function set_turret_relative(turret: any, relative: number): void {
    turret.ai.turret_rotation = relative;
    turret.ai.sync_to_vehicle();
}

test("get_normalized_angle stays in [0, 360) including tiny negatives", () => {
    assert.equal(math_2d.get_normalized_angle(-0.004), 0);
    assert.equal(math_2d.get_normalized_angle(-0.004) < 360, true);
    assert.equal(math_2d.get_normalized_angle(0), 0);
    assert.equal(math_2d.get_normalized_angle(-0), 0);
    assert.equal(math_2d.get_normalized_angle(360), 0);
    assert.equal(math_2d.get_normalized_angle(-360), 0);
    assert.equal(math_2d.get_normalized_angle(359.996) < 360, true);
    assert.equal(math_2d.get_normalized_angle(720.004) < 360, true);

    const samples = [-0.004, -0.001, -1, -360, -721.25, 0, 12.345, 359.994, 359.996, 360, 720];
    for (const sample of samples) {
        const angle = math_2d.get_normalized_angle(sample);
        assert.equal(angle >= 0, true, `${sample} -> ${angle}`);
        assert.equal(angle < 360, true, `${sample} -> ${angle}`);
    }
});

test("arrival snap updates hull-relative turret_rotation and survives hull motion", () => {
    const vehicle = make_vehicle("german_panzer_iv_ausf_h");
    const turret = turret_named(vehicle, "Panzer IV Ausf. H Turret");
    const gunner = make_gunner();
    assert.ok(turret);

    set_turret_relative(turret, 1.5);
    assert.equal(gunner.rotate_turret(turret, 0), true);
    assert.equal(turret.ai.rotation_change, 0);
    assert.equal(Math.abs(signed_angle_delta(turret.ai.turret_rotation, 0)) < 0.05, true);
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, 0)) < 0.05, true);

    vehicle.world_coords = [40, -15];
    vehicle.ai.update_child_position_rotation();
    turret.ai.update();
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, 0)) < 0.05, true);
    assert.equal(Math.abs(signed_angle_delta(turret.ai.turret_rotation, 0)) < 0.05, true);

    vehicle.rotation_angle = 8;
    vehicle.ai.update_child_position_rotation();
    turret.ai.update();
    // relative traverse stayed at the snap, so the gun follows the hull
    // instead of jumping back toward the pre-snap 1.5 deg offset
    assert.equal(Math.abs(signed_angle_delta(turret.ai.turret_rotation, 0)) < 0.05, true);
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, 8)) < 0.05, true);
});

test("arrival snap keeps a world aim after the hull has already turned", () => {
    const vehicle = make_vehicle("german_panzer_iv_ausf_h");
    const turret = turret_named(vehicle, "Panzer IV Ausf. H Turret");
    const gunner = make_gunner();
    assert.ok(turret);

    vehicle.rotation_angle = 12;
    set_turret_relative(turret, 1.4);
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, 13.4)) < 0.05, true);

    assert.equal(gunner.rotate_turret(turret, 12), true);
    assert.equal(Math.abs(signed_angle_delta(turret.ai.turret_rotation, 0)) < 0.05, true);
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, 12)) < 0.05, true);

    vehicle.world_coords = [5, 9];
    vehicle.rotation_angle = 15;
    vehicle.ai.update_child_position_rotation();
    assert.equal(Math.abs(signed_angle_delta(turret.ai.turret_rotation, 0)) < 0.05, true);
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, 15)) < 0.05, true);
});

test("limited-traverse arrival clamps StuG III and hull MG to rotation_range", () => {
    const gunner = make_gunner();

    const stug = make_vehicle("german_stug_iii_ausf_g");
    const stug_gun = turret_named(stug, "StuG III Ausf. G Main Gun");
    assert.ok(stug_gun);
    assert.deepEqual(stug_gun.ai.rotation_range, [-10, 10]);
    set_turret_relative(stug_gun, 9);
    assert.equal(gunner.rotate_turret(stug_gun, 10.5), true);
    assert.equal(stug_gun.ai.turret_rotation, 10);
    assert.equal(Math.abs(signed_angle_delta(stug_gun.rotation_angle, 10)) < 0.05, true);
    stug.world_coords = [3, 4];
    stug.rotation_angle = 6;
    stug.ai.update_child_position_rotation();
    assert.equal(stug_gun.ai.turret_rotation, 10);
    assert.equal(Math.abs(signed_angle_delta(stug_gun.rotation_angle, 16)) < 0.05, true);

    const panzer = make_vehicle("german_panzer_iv_ausf_h");
    const hull_mg = turret_named(panzer, "Panzer IV Hull MG");
    assert.ok(hull_mg);
    assert.deepEqual(hull_mg.ai.rotation_range, [-30, 30]);
    set_turret_relative(hull_mg, 29);
    assert.equal(gunner.rotate_turret(hull_mg, 30.8), true);
    assert.equal(hull_mg.ai.turret_rotation, 30);
    panzer.rotation_angle = -4;
    panzer.ai.update_child_position_rotation();
    assert.equal(hull_mg.ai.turret_rotation, 30);
    assert.equal(Math.abs(signed_angle_delta(hull_mg.rotation_angle, 26)) < 0.05, true);
});

function converge_fast_turret(dt: number, target: number): void {
    const vehicle = make_vehicle("german_sd_kfz_251/21");
    const turret = vehicle.ai.turrets[0];
    const gunner = make_gunner();
    const world = vehicle.world;
    world.time_passed_seconds = dt;

    assert.equal(turret.ai.rotation_speed, 40);
    set_turret_relative(turret, 0);

    let arrived = false;
    let previous = turret.rotation_angle;
    for (let i = 0; i < 80; i++) {
        arrived = gunner.rotate_turret(turret, target);
        turret.ai.update();
        const step = Math.abs(signed_angle_delta(previous, turret.rotation_angle));
        // a clamped step cannot jump past the aim by more than the 2 deg snap window
        const remaining_before = Math.abs(signed_angle_delta(previous, target));
        if (remaining_before > 2) {
            assert.equal(step <= remaining_before + 0.05, true, `dt=${dt} overshoot at frame ${i}: ${previous} -> ${turret.rotation_angle}`);
        }
        previous = turret.rotation_angle;
        if (arrived) {
            break;
        }
    }

    assert.equal(arrived, true, `dt=${dt} never arrived`);
    assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, target)) <= 2.05, true);

    for (let i = 0; i < 12; i++) {
        const still_there = gunner.rotate_turret(turret, target);
        turret.ai.update();
        assert.equal(still_there, true);
        assert.equal(Math.abs(signed_angle_delta(turret.rotation_angle, target)) <= 2.05, true);
    }
}

test("40 deg/s turret converges at dt 0.15 and 0.2 without oscillating", () => {
    // 40 deg/s * 0.2 s = 8 deg, which straddles a 4 deg arrival window
    // around 21 deg if the step is not clamped (16 <-> 24).
    converge_fast_turret(0.2, 21);
    converge_fast_turret(0.15, 21);
    converge_fast_turret(0.2, 10);
});

test("fast turret still traverses at full speed when far from the target", () => {
    const vehicle = make_vehicle("german_sd_kfz_251/21");
    const turret = vehicle.ai.turrets[0];
    const gunner = make_gunner();
    vehicle.world.time_passed_seconds = 0.2;
    set_turret_relative(turret, 0);

    assert.equal(gunner.rotate_turret(turret, 90), false);
    turret.ai.update();
    assert.equal(Math.abs(turret.ai.turret_rotation - 8) < 0.05, true);
});

test("manual traverse stops immediately when the key is released", () => {
    const vehicle = make_vehicle("german_sd_kfz_251/21");
    const turret = vehicle.ai.turrets[0];
    vehicle.world.time_passed_seconds = 0.05;
    set_turret_relative(turret, 0);

    turret.ai.handle_rotate_left();
    turret.ai.update();
    const after_hold = turret.ai.turret_rotation;
    assert.equal(after_hold > 0, true);
    assert.equal(turret.ai.rotation_change, 0);

    turret.ai.neutral_controls();
    assert.equal(turret.ai.rotation_change, 0);

    for (let i = 0; i < 20; i++) {
        turret.ai.update();
    }
    assert.equal(turret.ai.turret_rotation, after_hold);
    assert.equal(turret.ai.rotation_change, 0);
});
