/**
 * Unfinished British late-war tanks: Sherman VC Firefly, Cromwell Mk IV,
 * and Comet I. They build from object defs and stay out of squads.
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

test("British late-war guns, magazines, engines, and projectiles register", () => {
    const ids = [
        "chrysler_a57_engine",
        "rolls_royce_meteor_engine",
        "firefly_wheel",
        "cromwell_wheel",
        "comet_wheel",
        "m1919a4",
        "m2_browning",
        "m2_browning_belt",
        "besa_792mm",
        "besa_792mm_belt",
        "76mm_17pdr",
        "76mm_17pdr_magazine",
        "77mm_hv",
        "77mm_hv_magazine",
        "75mm_oqf_mkv",
        "75mm_oqf_mkv_magazine",
        "british_sherman_vc_firefly",
        "firefly_vc_turret",
        "firefly_vc_aa_mg",
        "british_cromwell_iv",
        "cromwell_iv_turret",
        "cromwell_iv_hull_mg",
        "british_comet",
        "comet_turret",
        "comet_hull_mg",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }

    const world = new World();
    const gun17 = world_builder.spawn_object(world, [0, 0], "76mm_17pdr", false);
    assert.equal(gun17.ai.magazine.world_builder_identity, "76mm_17pdr_magazine");
    assert.equal(gun17.ai.magazine.ai.projectiles[0].ai.projectile_type, "Shot_Mk8_17pdr");

    const gun77 = world_builder.spawn_object(world, [0, 0], "77mm_hv", false);
    assert.equal(gun77.ai.magazine.world_builder_identity, "77mm_hv_magazine");
    assert.equal(gun77.ai.magazine.ai.projectiles[0].ai.projectile_type, "APCBC_77HV");

    const gun75 = world_builder.spawn_object(world, [0, 0], "75mm_oqf_mkv", false);
    assert.equal(gun75.ai.magazine.world_builder_identity, "75mm_oqf_mkv_magazine");
    assert.equal(gun75.ai.magazine.ai.projectiles[0].ai.projectile_type, "M61_75");

    const a57 = world_builder.spawn_object(world, [0, 0], "chrysler_a57_engine", false);
    const meteor = world_builder.spawn_object(world, [0, 0], "rolls_royce_meteor_engine", false);
    assert.equal(a57.ai.max_engine_force, 374135.864);
    assert.equal(meteor.ai.max_engine_force, 606711.186);

    const shot8 = projectile_by_name("Shot_Mk8_17pdr");
    const apds17 = projectile_by_name("Shot_Mk1_APDS_17pdr");
    const he17 = projectile_by_name("Shell_Mk1T_17pdr");
    const apcbc77 = projectile_by_name("APCBC_77HV");
    const apds77 = projectile_by_name("APDS_77HV");
    const he77 = projectile_by_name("HE_77HV");
    const m61 = projectile_by_name("M61_75");
    const m48 = projectile_by_name("M48_75");
    const bmg = projectile_by_name("50_BMG_M2");
    assert.equal(shot8["0"], 174);
    assert.equal(shot8["1000"], 163);
    assert.equal(shot8["2000"], 150);
    assert.equal(shot8["3000"], 137);
    assert.equal(shot8["4000"], 126);
    assert.equal(shot8.velocity, 2900);
    assert.equal(apds17["0"], 275);
    assert.equal(apds17["1000"], 256);
    assert.equal(apds17["4000"], 194);
    assert.equal(apds17.projectile_material, "tungsten");
    assert.equal(he17.he_filler_grams, 580);
    assert.equal(apcbc77["0"], 147);
    assert.equal(apcbc77["1000"], 137);
    assert.equal(apcbc77["4000"], 106);
    assert.equal(apds77["0"], 220);
    assert.equal(apds77["4000"], 152);
    assert.equal(he77.he_filler_grams, 580);
    assert.equal(m61["0"], 109);
    assert.equal(m48.he_filler_grams, 666);
    assert.equal(bmg.diameter, 12.7);
});

test("Sherman VC Firefly builds with 17-pdr, 4 crew, and no bow MG", () => {
    const vehicle = spawn_vehicle("british_sherman_vc_firefly");
    assert.equal(vehicle.world_builder_identity, "british_sherman_vc_firefly");
    assert.equal(vehicle.name, "Sherman VC Firefly");
    assert.equal(vehicle.weight, 32700);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 291.6);
    assert.equal(vehicle.ai.max_offroad_speed, 175.0);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "firefly_vc_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "76mm_17pdr");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "firefly_vc_aa_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m2_browning");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "chrysler_a57_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 77);
    assert.equal(vehicle.ai.ammo_rack_capacity, 77);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Shot_Mk8_17pdr"], 42);
    assert.equal(counts["Shell_Mk1T_17pdr"], 27);
    assert.equal(counts["Shot_Mk1_APDS_17pdr"], 8);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 20);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 5);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50.8, 56, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [38, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [38, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [89, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [51, 5, 0]);
});

test("Cromwell Mk IV builds with OQF 75 mm, Besa MGs, ammo, and crew", () => {
    const vehicle = spawn_vehicle("british_cromwell_iv");
    assert.equal(vehicle.world_builder_identity, "british_cromwell_iv");
    assert.equal(vehicle.name, "Cromwell Mk IV");
    assert.equal(vehicle.weight, 28000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 379.1);
    assert.equal(vehicle.ai.max_offroad_speed, 211.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "cromwell_iv_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 22);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_oqf_mkv");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "cromwell_iv_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "rolls_royce_meteor_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 64);
    assert.equal(vehicle.ai.ammo_rack_capacity, 64);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M61_75"], 22);
    assert.equal(counts["M48_75"], 42);
    assert.equal(mag_count(vehicle, "besa_792mm_belt"), 22);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [63.5, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [32, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [32, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [76, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [63.5, 0, 0]);
});

test("Comet I builds with 77 mm HV, Besa MGs, ammo, and crew", () => {
    const vehicle = spawn_vehicle("british_comet");
    assert.equal(vehicle.world_builder_identity, "british_comet");
    assert.equal(vehicle.name, "Comet I");
    assert.equal(vehicle.weight, 33225);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 371.8);
    assert.equal(vehicle.ai.max_offroad_speed, 167.7);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "comet_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 15);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "77mm_hv");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "comet_hull_mg");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "rolls_royce_meteor_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 61);
    assert.equal(vehicle.ai.ammo_rack_capacity, 61);
    const counts = rack_counts(vehicle);
    assert.equal(counts["APCBC_77HV"], 31);
    assert.equal(counts["HE_77HV"], 24);
    assert.equal(counts["APDS_77HV"], 6);
    assert.equal(mag_count(vehicle, "besa_792mm_belt"), 23);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [76, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [32, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [102, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [63.5, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [57, 0, 0]);
});

test("British late-war placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/british_sherman_vc_firefly/images/firefly_vc_chassis.png", 200, 70],
        ["code/engine/object_defs/vehicles/0_not_finished/british_sherman_vc_firefly/images/firefly_vc_turret.png", 230, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_cromwell_iv/images/cromwell_iv_chassis.png", 200, 76],
        ["code/engine/object_defs/vehicles/0_not_finished/british_cromwell_iv/images/cromwell_iv_turret.png", 190, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_comet/images/comet_chassis.png", 210, 80],
        ["code/engine/object_defs/vehicles/0_not_finished/british_comet/images/comet_turret.png", 220, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/british_sherman_vc_firefly/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_cromwell_iv/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_comet/notes.txt",
    )), true);
});

test("British late-war tanks stay out of squads", () => {
    const blocked = [
        "british_sherman_vc_firefly",
        "british_cromwell_iv",
        "british_comet",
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
