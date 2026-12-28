/**
 * Unfinished Soviet vehicles: SU-122, T-44, and GAZ-67.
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

test("M-30S gun, magazine, and 122 mm projectiles register", () => {
    assert.equal(typeof OBJECT_REGISTRY["122mm_m30s"], "function");
    assert.equal(typeof OBJECT_REGISTRY["122mm_m30s_magazine"], "function");

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "122mm_m30s", false);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.magazine.world_builder_identity, "122mm_m30s_magazine");
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "OF_462_122");

    const he = projectile_by_name("OF_462_122");
    const heat = projectile_by_name("BP_460A_122");
    const jet = projectile_by_name("BP_460A_122_HEAT");
    const of471 = projectile_by_name("OF-471");
    const hl38c = projectile_by_name("HL_Gr_38C_L24");
    assert.ok(he);
    assert.ok(heat);
    assert.ok(jet);
    assert.equal(he.diameter, 122);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.he_filler_grams, 3600);
    assert.equal(he.he_filler_grams, of471.he_filler_grams);
    assert.equal(he.explosion_radius, of471.explosion_radius);
    assert.equal(he.shrapnel_count, of471.shrapnel_count);
    assert.equal(he.fragment_range, of471.fragment_range);
    assert.equal(heat.diameter, 122);
    assert.equal(heat.contact_effect, "BP_460A_122_HEAT");
    assert.ok(heat.contact_effect.indexOf("HEAT") !== -1);
    assert.equal(heat["0"], 150);
    assert.ok(heat["0"] >= 140 && heat["0"] <= 160);
    assert.equal(heat.use, hl38c.use);
    assert.equal(jet["0"], 150);
    assert.equal(jet.contact_effect, "none");
});

test("SU-122 builds with casemate M-30S, ammo, and crew", () => {
    const vehicle = spawn_vehicle("soviet_su_122");
    assert.equal(vehicle.world_builder_identity, "soviet_su_122");
    assert.equal(vehicle.name, "SU-122");
    assert.equal(vehicle.weight, 30900);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 401.0);
    assert.equal(vehicle.ai.max_offroad_speed, 182.3);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "su_122_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "122mm_m30s");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 22);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "kharkiv_v2-34_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 40);
    assert.equal(vehicle.ai.ammo_rack_capacity, 40);
    const counts = rack_counts(vehicle);
    assert.equal(counts["OF_462_122"], 34);
    assert.equal(counts["BP_460A_122"], 6);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [45, 60, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [45, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [45, 45, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [45, 50, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [45, 30, 0]);
});

test("T-44 builds with turret, ZiS-S-53, ammo, and crew", () => {
    const vehicle = spawn_vehicle("soviet_t44");
    assert.equal(vehicle.world_builder_identity, "soviet_t44");
    assert.equal(vehicle.name, "T-44");
    assert.equal(vehicle.weight, 31800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 386.4);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "t44_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 20);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "85mm_zis_s_53");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "dtm");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "kharkiv_v2-34_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 58);
    assert.equal(vehicle.ai.ammo_rack_capacity, 58);
    const counts = rack_counts(vehicle);
    assert.equal(counts["BR-365"], 22);
    assert.equal(counts["O365k"], 32);
    assert.equal(counts["BR-365P"], 4);
    assert.equal(mag_count(vehicle, "dtm_magazine"), 10);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [90, 60, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [75, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [45, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [120, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [90, 20, 0]);
});

test("GAZ-67 builds as an unarmed open 4x4 with four visible seats", () => {
    const vehicle = spawn_vehicle("soviet_gaz_67");
    assert.equal(vehicle.world_builder_identity, "soviet_gaz_67");
    assert.equal(vehicle.name, "GAZ-67");
    assert.equal(vehicle.weight, 1320);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x4");
    assert.equal(vehicle.ai.max_speed, 656.2);
    assert.equal(vehicle.ai.max_offroad_speed, 233.3);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gaz_11_engine");
    for (let i = 0; i < vehicle.ai.vehicle_crew.length; i++) {
        assert.equal(vehicle.ai.vehicle_crew[i].seat_visible, true);
    }
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [0, 0, 0]);
});

test("SU-122, T-44, and GAZ-67 placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_su_122/images/su_122_chassis.png", 180],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_su_122/images/su_122_gun.png", 160],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_t44/images/t44_chassis.png", 190],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_t44/images/t44_turret.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_gaz_67/images/gaz_67_chassis.png", 110],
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
    const gaz = png_opaque_bbox(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_gaz_67/images/gaz_67_chassis.png",
    ));
    assert.equal(gaz.w, 44);
    assert.equal(gaz.h, 88);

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
        "code/engine/object_defs/vehicles/0_not_finished/soviet_su_122/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_t44/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_gaz_67/notes.txt",
    )), true);
});

test("SU-122, T-44, and GAZ-67 stay out of squads", () => {
    const blocked = [
        "soviet_su_122",
        "soviet_t44",
        "soviet_gaz_67",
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
