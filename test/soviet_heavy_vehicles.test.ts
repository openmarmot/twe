/**
 * Unfinished Soviet Eastern Front heavies: ISU-152, SU-152, and KV-85.
 * They build from object defs and stay out of squads.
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
import { projectile_data, squad_data } from "../code/data/game_data.js";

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

function magazine_count(vehicle: any, identity: string): number {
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

function projectile_by_name(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

function walk_png_names(dir: string, names: Map<string, string[]>): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk_png_names(full, names);
            continue;
        }
        if (!entry.name.toLowerCase().endsWith(".png")) {
            continue;
        }
        const key = entry.name.slice(0, -4);
        const list = names.get(key) || [];
        list.push(full);
        names.set(key, list);
    }
}

test("ML-20S gun, magazine, and 152 mm projectiles register", () => {
    assert.equal(typeof OBJECT_REGISTRY["152mm_ml20s"], "function");
    assert.equal(typeof OBJECT_REGISTRY["152mm_ml20s_magazine"], "function");

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "152mm_ml20s", false);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.magazine.world_builder_identity, "152mm_ml20s_magazine");
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "BR_540_152");

    const ap = projectile_by_name("BR_540_152");
    const he = projectile_by_name("OF_540_152");
    const br_471 = projectile_by_name("BR-471");
    const of_471 = projectile_by_name("OF-471");
    assert.ok(ap);
    assert.ok(he);
    assert.equal(ap.diameter, 152);
    assert.equal(ap.use, "at");
    assert.equal(ap["500"], 124);
    assert.equal(ap["1000"], 115);
    assert.equal(ap["1500"], 105);
    assert.equal(ap["2000"], 95);
    assert.ok(ap["500"] < br_471["500"]);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.he_filler_grams, 6000);
    assert.ok(he.explosion_radius > of_471.explosion_radius);
    assert.ok(he.shrapnel_count > of_471.shrapnel_count);
    assert.ok(he.fragment_range > of_471.fragment_range);
});

test("ISU-152 builds with casemate ML-20S, ammo, speeds, and crew", () => {
    const vehicle = spawn_vehicle("soviet_isu_152");
    assert.equal(vehicle.world_builder_identity, "soviet_isu_152");
    assert.equal(vehicle.name, "ISU-152");
    assert.equal(vehicle.weight, 46000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 269.8);
    assert.equal(vehicle.ai.max_offroad_speed, 109.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "isu_152_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-3, 7]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "152mm_ml20s");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 25);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "kharkiv_v2-is_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 20);
    assert.equal(vehicle.ai.ammo_rack_capacity, 20);
    const counts = rack_counts(vehicle);
    assert.equal(counts["OF_540_152"], 13);
    assert.equal(counts["BR_540_152"], 7);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [90, 30, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [75, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [60, 45, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [90, 30, 0]);
});

test("SU-152 builds with casemate ML-20S, ammo, speeds, and crew", () => {
    const vehicle = spawn_vehicle("soviet_su_152");
    assert.equal(vehicle.world_builder_identity, "soviet_su_152");
    assert.equal(vehicle.name, "SU-152");
    assert.equal(vehicle.weight, 45500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 313.5);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "su_152_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-6, 6]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "152mm_ml20s");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 27);
    assert.equal(vehicle.ai.ammo_rack.length, 20);
    const counts = rack_counts(vehicle);
    assert.equal(counts["OF_540_152"], 13);
    assert.equal(counts["BR_540_152"], 7);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [60, 30, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [75, 30, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [60, 25, 0]);
});

test("KV-85 builds with IS-1 turret, 85 mm gun, ammo, and crew", () => {
    const vehicle = spawn_vehicle("soviet_kv_85");
    assert.equal(vehicle.world_builder_identity, "soviet_kv_85");
    assert.equal(vehicle.name, "KV-85");
    assert.equal(vehicle.weight, 46000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 291.6);
    assert.equal(vehicle.ai.max_offroad_speed, 102.1);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "kv_85_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 12);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "85mm_d_5s");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "dtm");
    assert.equal(vehicle.ai.ammo_rack.length, 70);
    assert.equal(vehicle.ai.ammo_rack_capacity, 70);
    const counts = rack_counts(vehicle);
    assert.equal(counts["BR-365"], 26);
    assert.equal(counts["O365k"], 44);
    assert.equal(magazine_count(vehicle, "dtm_magazine"), 55);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [75, 30, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [100, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [100, 15, 0]);
});

test("Soviet heavy placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_isu_152/images/isu_152_chassis.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_isu_152/images/isu_152_gun.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_su_152/images/su_152_chassis.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_su_152/images/su_152_gun.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_kv_85/images/kv_85_chassis.png", 210],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_kv_85/images/kv_85_turret.png", 220],
    ];
    const names = new Set<string>();
    for (let i = 0; i < sprites.length; i++) {
        const file = path.join(ROOT, sprites[i][0]);
        const info = png_info(file);
        assert.equal(info.w, sprites[i][1], sprites[i][0]);
        assert.equal(info.h, sprites[i][1], sprites[i][0]);
        assert.equal(info.color, 6, sprites[i][0] + " RGBA");
        const key = path.basename(file, ".png");
        assert.equal(names.has(key), false, key);
        names.add(key);
    }

    const loaded = new Map<string, string[]>();
    walk_png_names(path.join(ROOT, "code/engine/object_defs"), loaded);
    walk_png_names(path.join(ROOT, "code/images"), loaded);
    for (const key of names) {
        const hits = loaded.get(key) || [];
        assert.equal(hits.length, 1, key + " duplicate image name");
    }
});

test("Soviet heavy vehicles stay out of squads", () => {
    const blocked = [
        "soviet_isu_152",
        "soviet_su_152",
        "soviet_kv_85",
    ];
    for (let i = 0; i < squad_data.length; i++) {
        const members = String(squad_data[i].members);
        for (let j = 0; j < blocked.length; j++) {
            assert.equal(
                members.indexOf(blocked[j]),
                -1,
                squad_data[i].name + " includes " + blocked[j],
            );
        }
    }
});
