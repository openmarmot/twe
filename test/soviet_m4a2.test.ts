/**
 * Active Soviet Lend-Lease M4A2 Sherman.
 * Finished art and offsets from the american_m4a2 promotion.
 * Roof .50 is omitted. The tank is in a Soviet squad.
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

function png_info(file: string): { w: number, h: number, color: number } {
    const buf = fs.readFileSync(file);
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    return {
        w: buf.readUInt32BE(16),
        h: buf.readUInt32BE(20),
        color: buf[25],
    };
}

function squad_by_name(name: string): any {
    for (let i = 0; i < squad_data.length; i++) {
        if (squad_data[i].name === name) {
            return squad_data[i];
        }
    }
    return null;
}

test("soviet_m4a2 registers as an active Soviet vehicle", () => {
    const ids = [
        "soviet_m4a2",
        "m4a2_turret",
        "m4a2_hull_mg",
        "m4a2_wheel",
        "gm_6046_diesel_engine",
        "75mm_m3",
        "75mm_m3_magazine",
        "m1919a4",
        "m1919a4_belt",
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

test("soviet_m4a2 builds with 75 mm turret, bow MG, no roof .50, and Andrew offsets", () => {
    const vehicle = spawn_vehicle("soviet_m4a2");
    assert.equal(vehicle.world_builder_identity, "soviet_m4a2");
    assert.equal(vehicle.name, "M4A2");
    assert.equal(vehicle.weight, 31800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 189.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.vehicle_crew[0].role_name, "driver");
    assert.equal(vehicle.ai.vehicle_crew[1].role_name, "gunner");
    assert.equal(vehicle.ai.vehicle_crew[2].role_name, "radio_operator");
    assert.equal(vehicle.ai.vehicle_crew[3].role_name, "commander");
    assert.equal(vehicle.ai.vehicle_crew[4].role_name, "assistant_gunner");
    assert.equal(vehicle.ai.vehicle_crew[1].turret, vehicle.ai.turrets[0]);
    assert.equal(vehicle.ai.vehicle_crew[2].turret, vehicle.ai.turrets[1]);
    assert.equal(vehicle.ai.vehicle_crew[3].turret, null);
    assert.equal(vehicle.ai.vehicle_crew[3].is_gunner, false);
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
        if (turret.ai.primary_weapon) {
            assert.notEqual(turret.ai.primary_weapon.world_builder_identity, "m2_browning");
        }
    }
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

test("soviet_m4a2 keeps Andrew's finished sprites, gimp sources, and notes", () => {
    const chassis = path.join(
        ROOT,
        "code/engine/object_defs/vehicles/soviet/soviet_m4a2/images/m4a2_chassis.png",
    );
    const turret = path.join(
        ROOT,
        "code/engine/object_defs/vehicles/soviet/soviet_m4a2/images/m4a2_turret.png",
    );
    const chassis_info = png_info(chassis);
    const turret_info = png_info(turret);
    assert.equal(chassis_info.w, 69);
    assert.equal(chassis_info.h, 159);
    assert.equal(chassis_info.color, 6);
    assert.equal(turret_info.w, 54);
    assert.equal(turret_info.h, 103);
    assert.equal(turret_info.color, 6);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/soviet/soviet_m4a2/gimp/m4a2_chassis.xcf",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/soviet/soviet_m4a2/gimp/m4a2_turret.xcf",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/soviet/soviet_m4a2/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m4a2",
    )), false);
});

test("Soviet M4A2 squad spawns five Soviet tank crew and the Lend-Lease tank", () => {
    const squad = squad_by_name("Soviet M4A2");
    assert.ok(squad, "Soviet M4A2");
    assert.equal(squad.faction, "soviet");
    assert.equal(squad.type, "tank");
    const members = String(squad.members).split(",");
    assert.equal(members.length, 6);
    let crew = 0;
    let tanks = 0;
    for (let i = 0; i < members.length; i++) {
        const identity = members[i].trim();
        if (identity === "soviet_afv_crew_tt33") {
            crew += 1;
        }
        if (identity === "soviet_m4a2") {
            tanks += 1;
        }
        assert.equal(
            identity === "american_m4a2" || identity.indexOf("m2_browning") !== -1,
            false,
            identity,
        );
    }
    assert.equal(crew, 5);
    assert.equal(tanks, 1);

    const world = new World();
    const spawned: any[] = [];
    const map_objects = world_builder.get_squad_map_objects("Soviet M4A2");
    assert.equal(map_objects.length, 6);
    for (let i = 0; i < map_objects.length; i++) {
        spawned.push(world_builder.spawn_object(
            world,
            [0, 0],
            map_objects[i].world_builder_identity,
            false,
        ));
    }
    let spawned_crew = 0;
    let spawned_tank: any = null;
    for (let i = 0; i < spawned.length; i++) {
        const obj = spawned[i];
        assert.ok(obj, members[i]);
        if (obj.world_builder_identity === "soviet_afv_crew_tt33") {
            spawned_crew += 1;
            assert.equal(obj.ai.is_afv_trained, true);
            assert.equal(obj.image_list[0], "soviet_afv_crew");
        }
        if (obj.world_builder_identity === "soviet_m4a2") {
            spawned_tank = obj;
        }
    }
    assert.equal(spawned_crew, 5);
    assert.ok(spawned_tank);
    assert.equal(spawned_tank.ai.vehicle_crew.length, 5);
    assert.deepEqual(spawned_tank.ai.turrets[0].ai.position_offset, [-0.2, 0]);
    assert.deepEqual(spawned_tank.ai.turrets[0].image_rotation_offset, [0, 23.2]);
    assert.deepEqual(spawned_tank.ai.turrets[0].ai.primary_weapon.ai.smoke_offset, [-89.2, 1.0]);
    assert.deepEqual(spawned_tank.ai.turrets[1].ai.position_offset, [-53.4, 13]);
});
