/**
 * Unfinished US vehicles: M4A1(76)W, M4A2, and M10 GMC.
 * They build from object defs and stay out of squads.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

import * as log from "../code/engine/log.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { projectile_data, squad_data } from "../code/data/game_data.js";
import { NOT_FINISHED_VEHICLES } from "../code/engine/object_defs/vehicles/register_vehicles.js";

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

function png_opaque_bbox(file: string): { w: number, h: number } {
    const buf = fs.readFileSync(file);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    let offset = 8;
    const idat: Buffer[] = [];
    while (offset < buf.length) {
        const length = buf.readUInt32BE(offset);
        const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
        const data = buf.subarray(offset + 8, offset + 8 + length);
        if (type === "IDAT") {
            idat.push(data);
        } else if (type === "IEND") {
            break;
        }
        offset += 12 + length;
    }
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = width * 4;
    let src = 0;
    let prev = Buffer.alloc(stride);
    let min_x = width;
    let min_y = height;
    let max_x = -1;
    let max_y = -1;
    for (let y = 0; y < height; y++) {
        const filter = raw[src];
        src += 1;
        const row = Buffer.from(raw.subarray(src, src + stride));
        src += stride;
        for (let x = 0; x < stride; x++) {
            const left = x >= 4 ? row[x - 4] : 0;
            const up = prev[x];
            const up_left = x >= 4 ? prev[x - 4] : 0;
            if (filter === 1) {
                row[x] = (row[x] + left) & 255;
            } else if (filter === 2) {
                row[x] = (row[x] + up) & 255;
            } else if (filter === 3) {
                row[x] = (row[x] + Math.floor((left + up) / 2)) & 255;
            } else if (filter === 4) {
                const p = left + up - up_left;
                const pa = Math.abs(p - left);
                const pb = Math.abs(p - up);
                const pc = Math.abs(p - up_left);
                let pred = up_left;
                if (pa <= pb && pa <= pc) {
                    pred = left;
                } else if (pb <= pc) {
                    pred = up;
                }
                row[x] = (row[x] + pred) & 255;
            }
        }
        for (let x = 0; x < width; x++) {
            if (row[x * 4 + 3] !== 0) {
                if (x < min_x) min_x = x;
                if (x > max_x) max_x = x;
                if (y < min_y) min_y = y;
                if (y > max_y) max_y = y;
            }
        }
        prev = row;
    }
    return { w: max_x - min_x + 1, h: max_y - min_y + 1 };
}

function projectile_by_name(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

function walk_pngs(dir: string, out: string[]): void {
    const entries = fs.readdirSync(dir);
    for (let i = 0; i < entries.length; i++) {
        const full = path.join(dir, entries[i]);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
            walk_pngs(full, out);
        } else if (entries[i].toLowerCase().endsWith(".png")) {
            out.push(full);
        }
    }
}

test("M4A1, M4A2, and M10 guns, GM 6046, magazines, and projectiles register", () => {
    const ids = [
        "gm_6046_diesel_engine",
        "continental_r975_c4_engine",
        "sherman_wheel",
        "m1919a4",
        "m1919a4_belt",
        "m2_browning",
        "m2_browning_belt",
        "75mm_m3",
        "75mm_m3_magazine",
        "76mm_m1a2",
        "76mm_m1a2_magazine",
        "76mm_m7",
        "76mm_m7_magazine",
        "american_m4a1_76w",
        "m4a1_76w_turret",
        "m4a1_76w_hull_mg",
        "m4a1_76w_aa_mg",
        "american_m4a2",
        "m4a2_turret",
        "m4a2_hull_mg",
        "m4a2_aa_mg",
        "american_m10_gmc",
        "m10_gmc_turret",
        "m10_gmc_aa_mg",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "american_m4a1_76w",
        "american_m4a2",
        "american_m10_gmc",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const engine = world_builder.spawn_object(world, [0, 0], "gm_6046_diesel_engine", false);
    assert.equal(engine.world_builder_identity, "gm_6046_diesel_engine");
    assert.equal(engine.name, "GM 6046 Diesel Engine");
    assert.deepEqual(engine.ai.fuel_type, ["diesel"]);
    assert.equal(engine.ai.max_engine_force, 414558.644);
    assert.equal(engine.weight, 2318);

    const gun76 = world_builder.spawn_object(world, [0, 0], "76mm_m1a2", false);
    assert.equal(gun76.ai.magazine.world_builder_identity, "76mm_m1a2_magazine");
    const gun_m7 = world_builder.spawn_object(world, [0, 0], "76mm_m7", false);
    assert.equal(gun_m7.ai.magazine.world_builder_identity, "76mm_m7_magazine");
    assert.equal(gun_m7.ai.magazine.ai.projectiles[0].ai.projectile_type, "M62_76");
    assert.deepEqual(gun_m7.ai.magazine.ai.compatible_projectiles, ["M62_76", "M42A1_76", "M93_76"]);
    const gun75 = world_builder.spawn_object(world, [0, 0], "75mm_m3", false);
    assert.equal(gun75.ai.magazine.world_builder_identity, "75mm_m3_magazine");

    const m62 = projectile_by_name("M62_76");
    const m42 = projectile_by_name("M42A1_76");
    const m93 = projectile_by_name("M93_76");
    const m61 = projectile_by_name("M61_75");
    const m48 = projectile_by_name("M48_75");
    assert.equal(m62["0"], 149);
    assert.equal(m42.he_filler_grams, 390);
    assert.equal(m93["0"], 221);
    assert.equal(m93.projectile_material, "tungsten");
    assert.equal(m61["0"], 109);
    assert.equal(m48.he_filler_grams, 666);

    let m62_rows = 0;
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === "M62_76") {
            m62_rows += 1;
        }
    }
    assert.equal(m62_rows, 1);
});

test("M4A1(76)W builds with T23 turret, 76 mm gun, bow MG, roof .50, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m4a1_76w");
    assert.equal(vehicle.world_builder_identity, "american_m4a1_76w");
    assert.equal(vehicle.name, "M4A1(76)W");
    assert.equal(vehicle.weight, 32000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m4a1_76w_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "76mm_m1a2");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m4a1_76w_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[2].world_builder_identity, "m4a1_76w_aa_mg");
    assert.equal(vehicle.ai.turrets[2].ai.primary_weapon.world_builder_identity, "m2_browning");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "continental_r975_c4_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 662);
    assert.equal(vehicle.ai.ammo_rack.length, 71);
    assert.equal(vehicle.ai.ammo_rack_capacity, 71);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M62_76"], 39);
    assert.equal(counts["M42A1_76"], 25);
    assert.equal(counts["M93_76"], 7);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 25);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 6);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [63.5, 47, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [38, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [38, 8, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [89, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [63.5, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [63.5, 0, 0]);
    assert.equal(vehicle.image_list[0], "m4a1_76w_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m4a1_76w_turret");
});

test("M4A2 builds with 75 mm turret, diesel GM 6046, bow MG, roof .50, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m4a2");
    assert.equal(vehicle.world_builder_identity, "american_m4a2");
    assert.equal(vehicle.name, "M4A2");
    assert.equal(vehicle.weight, 31800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 189.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m4a2_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_m3");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m4a2_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[2].world_builder_identity, "m4a2_aa_mg");
    assert.equal(vehicle.ai.turrets[2].ai.primary_weapon.world_builder_identity, "m2_browning");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gm_6046_diesel_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 560);
    assert.equal(vehicle.ai.ammo_rack.length, 97);
    assert.equal(vehicle.ai.ammo_rack_capacity, 97);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M61_75"], 44);
    assert.equal(counts["M48_75"], 53);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 19);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 3);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [63.5, 47, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [38, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [38, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [89, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [51, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [51, 0, 0]);
    assert.equal(vehicle.image_list[0], "m4a2_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m4a2_turret");
});

test("M10 GMC builds with open turret, 3-inch M7, manual traverse, .50 pintle, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m10_gmc");
    assert.equal(vehicle.world_builder_identity, "american_m10_gmc");
    assert.equal(vehicle.name, "M10 GMC");
    assert.equal(vehicle.weight, 29600);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 350.0);
    assert.equal(vehicle.ai.max_offroad_speed, 204.1);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m10_gmc_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 6);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "76mm_m7");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m10_gmc_aa_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m2_browning");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gm_6046_diesel_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 625);
    assert.equal(vehicle.ai.ammo_rack.length, 54);
    assert.equal(vehicle.ai.ammo_rack_capacity, 54);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M62_76"], 30);
    assert.equal(counts["M42A1_76"], 19);
    assert.equal(counts["M93_76"], 5);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 10);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 0);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [51, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [38, 55, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [19, 38, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.rear, [19, 38, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [57, 45, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [25, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [25, 0, 0]);
    assert.equal(vehicle.image_list[0], "m10_gmc_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m10_gmc_turret");
});

test("M4A1, M4A2, and M10 placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a1_76w/images/m4a1_76w_chassis.png", 180, 70],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a1_76w/images/m4a1_76w_turret.png", 200, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a2/images/m4a2_chassis.png", 180, 69],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a2/images/m4a2_turret.png", 180, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m10_gmc/images/m10_gmc_chassis.png", 190, 80],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m10_gmc/images/m10_gmc_turret.png", 230, null],
    ];
    const names = new Set<string>();
    for (let i = 0; i < sprites.length; i++) {
        const file = path.join(ROOT, sprites[i][0]);
        const info = png_info(file);
        assert.equal(info.w, sprites[i][1], sprites[i][0]);
        assert.equal(info.h, sprites[i][1], sprites[i][0]);
        assert.equal(info.color, 6, sprites[i][0] + " RGBA");
        if (sprites[i][2] !== null) {
            const box = png_opaque_bbox(file);
            assert.equal(box.w, sprites[i][2], sprites[i][0] + " width");
        }
        const key = path.basename(file, ".png");
        assert.equal(names.has(key), false, key);
        names.add(key);
    }

    const all_pngs: string[] = [];
    walk_pngs(path.join(ROOT, "code/engine/object_defs"), all_pngs);
    const seen: Record<string, number> = {};
    for (let i = 0; i < all_pngs.length; i++) {
        const key = path.basename(all_pngs[i], ".png");
        seen[key] = (seen[key] || 0) + 1;
    }
    for (const key of names) {
        assert.equal(seen[key], 1, "duplicate image name " + key);
    }
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m4a1_76w/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m10_gmc/notes.txt",
    )), true);
});

test("M4A1, M4A2, and M10 stay out of squads", () => {
    const blocked = [
        "american_m4a1_76w",
        "american_m4a2",
        "american_m10_gmc",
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
