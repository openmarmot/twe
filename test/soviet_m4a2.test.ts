/**
 * Finished Soviet Lend-Lease M4A2 Sherman.
 * Andrew's chassis and turret art stay, the roof .50 is omitted,
 * and the 5-crew squad spawns with the Soviet tankers.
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
import { squad_data } from "../code/data/game_data.js";
import { NOT_FINISHED_VEHICLES } from "../code/engine/object_defs/vehicles/register_vehicles.js";
import { nation_from_identity } from "../code/engine/debug_menu_ui.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const VEHICLE_DIR = "code/engine/object_defs/vehicles/soviet/soviet_m4a2";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function spawn_vehicle(kind: string): any {
    const world = new World();
    return world_builder.spawn_object(world, [0, 0], kind, false);
}

function rack_counts(vehicle: any): Record<string, number> {
    const counts: Record<string, number> = {};
    for (let i = 0; i < vehicle.ai.ammo_rack.length; i++) {
        const mag = vehicle.ai.ammo_rack[i];
        const shot = mag.ai.projectiles[0];
        const name = shot.ai.projectile_type;
        counts[name] = (counts[name] || 0) + 1;
    }
    return counts;
}

function mag_count(vehicle: any, identity: string): number {
    let count = 0;
    for (let i = 0; i < vehicle.ai.inventory.length; i++) {
        if (vehicle.ai.inventory[i].world_builder_identity === identity) {
            count += 1;
        }
    }
    return count;
}

function squad_by_name(name: string): any {
    for (let i = 0; i < squad_data.length; i++) {
        if (squad_data[i].name === name) {
            return squad_data[i];
        }
    }
    return null;
}

function png_info(file: string): { w: number, h: number, color: number } {
    const buf = fs.readFileSync(file);
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    return {
        w: buf.readUInt32BE(16),
        h: buf.readUInt32BE(20),
        color: buf[25],
    };
}

test("soviet_m4a2 registers as a finished Soviet vehicle without the roof .50", () => {
    const ids = [
        "soviet_m4a2",
        "m4a2_turret",
        "m4a2_hull_mg",
        "m4a2_wheel",
        "gm_6046_diesel_engine",
        "75mm_m3",
        "m1919a4",
        "soviet_afv_crew_tt33",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    assert.equal(typeof OBJECT_REGISTRY["american_m4a2"], "undefined");
    assert.equal(typeof OBJECT_REGISTRY["m4a2_aa_mg"], "undefined");
    assert.equal(NOT_FINISHED_VEHICLES.includes("soviet_m4a2"), false);
    assert.equal(NOT_FINISHED_VEHICLES.includes("american_m4a2"), false);
    assert.equal(nation_from_identity("soviet_m4a2"), "soviet");
});

test("soviet_m4a2 builds with 75 mm gun, coaxial and bow M1919A4, and Andrew's offsets", () => {
    const vehicle = spawn_vehicle("soviet_m4a2");
    assert.equal(vehicle.world_builder_identity, "soviet_m4a2");
    assert.equal(vehicle.name, "M4A2 Sherman");
    assert.equal(vehicle.weight, 31800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 189.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m4a2_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.position_offset, [-0.2, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].image_rotation_offset, [0, 23.2]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.primary_weapon.ai.smoke_offset, [-89.2, 1.0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_m3");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m4a2_hull_mg");
    assert.deepEqual(vehicle.ai.turrets[1].ai.position_offset, [-53.4, 13]);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m1919a4");
    for (let i = 0; i < vehicle.ai.turrets.length; i++) {
        const turret = vehicle.ai.turrets[i];
        assert.notEqual(turret.world_builder_identity, "m4a2_aa_mg");
        if (turret.ai.primary_weapon !== null) {
            assert.notEqual(turret.ai.primary_weapon.world_builder_identity, "m2_browning");
        }
    }
    const roles = vehicle.ai.vehicle_crew.map((role: any) => role.role_name);
    assert.deepEqual(roles, [
        "driver",
        "gunner",
        "radio_operator",
        "commander",
        "assistant_gunner",
    ]);
    assert.equal(vehicle.ai.vehicle_crew[1].turret, vehicle.ai.turrets[0]);
    assert.equal(vehicle.ai.vehicle_crew[2].turret, vehicle.ai.turrets[1]);
    assert.equal(vehicle.ai.vehicle_crew[3].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[3].turret, null);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gm_6046_diesel_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 560);
    assert.equal(vehicle.ai.ammo_rack.length, 97);
    assert.equal(vehicle.ai.ammo_rack_capacity, 97);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M61_75"], 44);
    assert.equal(counts["M48_75"], 53);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 19);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 0);
    assert.equal(vehicle.ai.front_left_wheels[0].world_builder_identity, "m4a2_wheel");
    assert.deepEqual(vehicle.ai.front_left_wheels[0].ai.compatible_vehicles, ["soviet_m4a2"]);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [63.5, 47, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [38, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [38, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [89, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [51, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [51, 0, 0]);
    assert.equal(vehicle.image_list[0], "m4a2_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m4a2_turret");
});

test("Soviet M4A2 Sherman squad spawns with five Soviet tank crew", () => {
    const squad = squad_by_name("Soviet M4A2 Sherman");
    assert.ok(squad, "Soviet M4A2 Sherman");
    assert.equal(squad.faction, "soviet");
    assert.equal(squad.type, "tank");
    const members = String(squad.members).split(",");
    assert.equal(members.length, 6);
    assert.equal(members[5], "soviet_m4a2");
    let crew = 0;
    const world = new World();
    const spawned: any[] = [];
    for (let i = 0; i < members.length; i++) {
        const identity = members[i].trim();
        if (identity.indexOf("afv_crew") !== -1) {
            crew += 1;
            assert.equal(identity, "soviet_afv_crew_tt33");
        }
        const obj = world_builder.spawn_object(world, [0, 0], identity, false);
        assert.equal(obj.world_builder_identity, identity);
        spawned.push(obj);
    }
    assert.equal(crew, 5);
    const vehicle = spawned[5];
    assert.equal(vehicle.world_builder_identity, "soviet_m4a2");
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    for (let i = 0; i < 5; i++) {
        assert.equal(spawned[i].is_human, true);
        assert.equal(spawned[i].ai.is_afv_trained, true);
        spawned[i].ai.switch_task_vehicle_crew(vehicle, null);
    }
    let occupied = 0;
    for (let i = 0; i < vehicle.ai.vehicle_crew.length; i++) {
        if (vehicle.ai.vehicle_crew[i].role_occupied) {
            occupied += 1;
        }
    }
    assert.equal(occupied, 5);
    assert.equal(world_builder.squad_data["Soviet M4A2 Sherman"].faction, "soviet");
});

test("Andrew's M4A2 art, GIMP sources, and notes stay with the finished vehicle", () => {
    const chassis = path.join(ROOT, VEHICLE_DIR, "images/m4a2_chassis.png");
    const turret = path.join(ROOT, VEHICLE_DIR, "images/m4a2_turret.png");
    const chassis_info = png_info(chassis);
    const turret_info = png_info(turret);
    assert.equal(chassis_info.w, 69);
    assert.equal(chassis_info.h, 159);
    assert.equal(chassis_info.color, 6);
    assert.equal(turret_info.w, 54);
    assert.equal(turret_info.h, 103);
    assert.equal(turret_info.color, 6);
    assert.equal(fs.existsSync(path.join(ROOT, VEHICLE_DIR, "gimp/m4a2_chassis.xcf")), true);
    assert.equal(fs.existsSync(path.join(ROOT, VEHICLE_DIR, "gimp/m4a2_turret.xcf")), true);
    assert.equal(fs.existsSync(path.join(ROOT, VEHICLE_DIR, "notes.txt")), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m4a2",
    )), false);
});
