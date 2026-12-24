/**
 * Turret hit zones use a 2D ray against each mount's position_offset
 * and collision_radius. Follow-through from a traversed turret uses the
 * hull frame for hit_side and relative_angle.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AITurret } from "../code/ai/ai_turret.js";
import { AIVehicle } from "../code/ai/ai_vehicle.js";
import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function local_to_world(vehicle_angle: number, lx: number, ly: number): [number, number] {
    // inverse of the game's get_vector_rotation mapping
    const angle_rad = (vehicle_angle * Math.PI) / 180;
    const cos_a = Math.cos(angle_rad);
    const sin_a = Math.sin(angle_rad);
    const wx = lx * sin_a + ly * cos_a;
    const wy = lx * cos_a - ly * sin_a;
    return [wx, wy];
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

test("ray_circle_entry_t hits, misses, and orders by entry", () => {
    assert.equal(math_2d.ray_circle_entry_t(0, 0, 1, 0, 10, 0, 3), 7);
    assert.equal(math_2d.ray_circle_entry_t(0, 0, 1, 0, 10, 5, 3), Infinity);
    assert.equal(math_2d.ray_circle_entry_t(10, 0, 1, 0, 10, 0, 3), 0);
    assert.equal(math_2d.ray_circle_entry_t(0, 4, 1, 0, 10, 0, 3), Infinity);

    const near = math_2d.ray_circle_entry_t(-20, 0, 1, 0, -8, 0, 4);
    const far = math_2d.ray_circle_entry_t(-20, 0, 1, 0, 6, 0, 5);
    assert.ok(near < far);
    assert.ok(near > 0);
});

test("rear engine-deck shot misses a mid-hull top turret; centered shot hits it", () => {
    const vehicle = make_vehicle("german_panzer_iv_ausf_h");
    const turret = turret_named(vehicle, "Panzer IV Ausf. H Turret");
    assert.ok(turret);
    assert.equal(turret.collision_radius, 36);
    assert.deepEqual(turret.ai.position_offset, [-15, 0]);

    // local +x is rear. a shot along y=50 stays outside the 36-radius turret.
    const rear_miss = vehicle.ai.find_turret_along_ray(80, 50, -1, 0, "rear", "high");
    assert.equal(rear_miss[0], null);

    const centered = vehicle.ai.find_turret_along_ray(-80, 0, 1, 0, "front", "high");
    assert.equal(centered[0], turret);

    // low hull shots do not jump up into a top turret even on the centerline
    const low_center = vehicle.ai.find_turret_along_ray(-80, 0, 1, 0, "front", "low");
    assert.equal(low_center[0], null);
});

test("front hull MG is hit only when the ray lines up with the ball mount", () => {
    const vehicle = make_vehicle("german_panzerjager_tiger_p_elefant");
    const mg = turret_named(vehicle, "Panzer VI Ausf E Hull MG");
    const gun = turret_named(vehicle, "Elefant Turret");
    assert.ok(mg);
    assert.ok(gun);
    assert.deepEqual(mg.ai.position_offset, [-67, 17]);
    assert.equal(mg.collision_radius, 5);

    const aligned = vehicle.ai.find_turret_along_ray(-90, 17, 1, 0, "front", "high");
    assert.equal(aligned[0], mg);

    const center = vehicle.ai.find_turret_along_ray(-90, 0, 1, 0, "front", "high");
    assert.equal(center[0], gun);

    const far_left = vehicle.ai.find_turret_along_ray(-90, -30, 1, 0, "front", "high");
    assert.equal(far_left[0], null);

    const low_aligned = vehicle.ai.find_turret_along_ray(-90, 17, 1, 0, "front", "low");
    assert.equal(low_aligned[0], null);
    assert.equal(low_aligned[1], true);
});

test("nearest turret wins when a ray crosses two circles", () => {
    const owner: any = {
        world_coords: [0, 0],
        rotation_angle: 0,
        collision_radius: 100,
        bounding_circles: [],
        world: { add_queue: [], remove_queue: [] },
    };
    const ai = new AIVehicle(owner);
    const near = {
        name: "near",
        collision_radius: 4,
        ai: { vehicle_mount_side: "top", position_offset: [-8, 0], small: false },
    };
    const far = {
        name: "far",
        collision_radius: 5,
        ai: { vehicle_mount_side: "top", position_offset: [6, 0], small: false },
    };
    ai.turrets = [far, near];

    const hit = ai.find_turret_along_ray(-20, 0, 1, 0, "front", "high");
    assert.equal(hit[0], near);
});

test("center-mounted turrets stay unhittable", () => {
    const vehicle = make_vehicle("german_panzer_vi_ausf_e");
    const mortar = turret_named(vehicle, "Nahverteidigungswaffe Turret");
    assert.ok(mortar);
    assert.equal(mortar.ai.vehicle_mount_side, "center");

    const hit = vehicle.ai.find_turret_along_ray(-80, 0, 1, 0, "front", "high");
    assert.notEqual(hit[0], mortar);
});

test("projectile_collision uses the local ray instead of a random turret roll", () => {
    const vehicle = make_vehicle("german_panzerjager_tiger_p_elefant");
    const mg = turret_named(vehicle, "Panzer VI Ausf E Hull MG");
    const gun = turret_named(vehicle, "Elefant Turret");
    const hits: string[] = [];

    mg.ai.handle_event = () => {
        hits.push("mg");
    };
    gun.ai.handle_event = () => {
        hits.push("gun");
    };
    vehicle.ai.projectile_hit_passenger_compartment = () => {
        hits.push("passenger");
    };
    vehicle.ai.projectile_hit_vehicle_body = () => {
        hits.push("body");
    };
    vehicle.ai.projectile_hit_wheel = () => {
        hits.push("wheels");
    };

    const impact = local_to_world(0, -90, 17);
    const projectile: any = {
        world_coords: impact,
        rotation_angle: 180,
        is_projectile: true,
        ai: { starting_coords: [impact[0], impact[1] - 40] },
    };

    let saw_mg = false;
    let saw_gun = false;
    for (let seed = 1; seed <= 40; seed++) {
        hits.length = 0;
        random.seed(seed);
        vehicle.ai.projectile_collision(projectile);
        if (hits.indexOf("mg") !== -1) {
            saw_mg = true;
        }
        if (hits.indexOf("gun") !== -1) {
            saw_gun = true;
        }
    }
    assert.equal(saw_mg, true);
    assert.equal(saw_gun, false);

    const center_impact = local_to_world(0, -90, 0);
    const center_shot: any = {
        world_coords: center_impact,
        rotation_angle: 180,
        is_projectile: true,
        ai: { starting_coords: [center_impact[0], center_impact[1] - 40] },
    };
    for (let seed = 1; seed <= 20; seed++) {
        hits.length = 0;
        random.seed(seed);
        vehicle.ai.projectile_collision(center_shot);
        assert.equal(hits.indexOf("mg"), -1);
        if (hits.indexOf("gun") !== -1) {
            saw_gun = true;
        }
    }
    assert.equal(saw_gun, true);
});

test("turret follow-through recomputes hull hit_side and relative_angle", () => {
    const vehicle_owner: any = {
        name: "hull",
        world_coords: [0, 0],
        rotation_angle: 0,
        collision_radius: 40,
        bounding_circles: [],
        world: { add_queue: [], remove_queue: [], world_seconds: 0 },
    };
    const vehicle_ai = new AIVehicle(vehicle_owner);
    vehicle_owner.ai = vehicle_ai;
    let hull_side: any = null;
    let hull_angle: any = null;
    vehicle_ai.add_hit_data = () => {};
    vehicle_ai.projectile_hit_vehicle_body = (
        _projectile: any, side: any, relative_angle: any
    ) => {
        hull_side = side;
        hull_angle = relative_angle;
    };

    const turret_owner: any = {
        name: "test turret",
        world_coords: [0, 0],
        rotation_angle: 90,
        collision_radius: 20,
        bounding_circles: [],
        world: vehicle_owner.world,
    };
    const turret = new AITurret(turret_owner);
    turret_owner.ai = turret;
    turret.vehicle = vehicle_owner;
    turret.turret_armor["front"] = [10, 0, 0];
    turret.turret_armor["left"] = [10, 0, 0];
    turret.turret_armor["right"] = [10, 0, 0];
    turret.turret_armor["rear"] = [10, 0, 0];
    turret.handle_penetration = () => ["continued into hull", true, false];

    const projectile: any = {
        is_projectile: true,
        rotation_angle: 180,
        world_coords: [0, -30],
        ai: {
            starting_coords: [0, -80],
            projectile_type: "PzGr39_75_L48",
        },
        wo_stop: () => {},
    };

    const turret_hit = math_2d.calculate_hit_side(
        turret_owner.rotation_angle,
        projectile.rotation_angle,
        turret_owner.world_coords,
        projectile.world_coords,
        20,
        20,
    );
    const hull_hit = math_2d.calculate_hit_side(
        vehicle_owner.rotation_angle,
        projectile.rotation_angle,
        vehicle_owner.world_coords,
        projectile.world_coords,
        40,
        40,
    );
    assert.notEqual(turret_hit[0], hull_hit[0]);
    assert.notEqual(turret_hit[1], hull_hit[1]);

    turret.event_collision(projectile);
    assert.equal(hull_side, hull_hit[0]);
    assert.equal(hull_angle, hull_hit[1]);
});
