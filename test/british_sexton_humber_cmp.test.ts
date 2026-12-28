/**
 * Unfinished British vehicles: Sexton, Humber Scout Car, and CMP FAT.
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

test("25-pdr, Bren, Humber engine, and projectiles register", () => {
    const ids = [
        "88mm_25pdr",
        "88mm_25pdr_magazine",
        "bren_303",
        "bren_303_magazine",
        "humber_i6_engine",
        "ford_flathead_v8_engine",
        "continental_r975_c4_engine",
        "sexton_wheel",
        "british_sexton",
        "sexton_turret",
        "sexton_aa_mg",
        "british_humber_scout_car",
        "humber_scout_bren",
        "british_cmp_fat",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "british_sexton",
        "british_humber_scout_car",
        "british_cmp_fat",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "88mm_25pdr", false);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.magazine.world_builder_identity, "88mm_25pdr_magazine");
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "HE_88_25pdr");
    assert.equal(gun.ai.reload_speed, 9);

    const bren = world_builder.spawn_object(world, [0, 0], "bren_303", false);
    assert.equal(bren.ai.magazine.world_builder_identity, "bren_303_magazine");
    assert.equal(bren.ai.magazine.ai.projectiles[0].ai.projectile_type, ".303_british");

    const humber = world_builder.spawn_object(world, [0, 0], "humber_i6_engine", false);
    const ford = world_builder.spawn_object(world, [0, 0], "ford_flathead_v8_engine", false);
    assert.equal(humber.ai.max_engine_force, 87967.322);
    assert.equal(ford.ai.max_engine_force, 85944.068);

    const he = projectile_by_name("HE_88_25pdr");
    const ap = projectile_by_name("AP_88_25pdr");
    const british = projectile_by_name(".303_british");
    assert.ok(he);
    assert.ok(ap);
    assert.ok(british);
    assert.equal(he.diameter, 87.6);
    assert.equal(he.grain_weight, 175003);
    assert.equal(he.velocity, 1722);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.he_filler_grams, 827);
    assert.equal(ap.diameter, 87.6);
    assert.equal(ap.grain_weight, 140434);
    assert.equal(ap.velocity, 1952);
    assert.equal(ap["0"], 91);
    assert.equal(ap["1000"], 80);
    assert.equal(ap["2000"], 68);
    assert.equal(ap.he_filler_grams, 0);
    assert.equal(ap.contact_effect, "none");
    assert.equal(british.diameter, 7.7);
});

test("Sexton builds with 25-pdr, Bren, 6 crew, and ammo", () => {
    const vehicle = spawn_vehicle("british_sexton");
    assert.equal(vehicle.world_builder_identity, "british_sexton");
    assert.equal(vehicle.name, "Sexton");
    assert.equal(vehicle.weight, 25500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 291.6);
    assert.equal(vehicle.ai.max_offroad_speed, 189.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "sexton_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-25, 15]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 6);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "88mm_25pdr");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 9);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "sexton_aa_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "bren_303");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "continental_r975_c4_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 105);
    assert.equal(vehicle.ai.ammo_rack_capacity, 105);
    const counts = rack_counts(vehicle);
    assert.equal(counts["HE_88_25pdr"], 87);
    assert.equal(counts["AP_88_25pdr"], 18);
    assert.equal(mag_count(vehicle, "bren_303_magazine"), 12);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [51, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [38, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [19, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [25, 30, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [13, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
});

test("Humber Scout Car builds with roof Bren, 2 crew, and armor", () => {
    const vehicle = spawn_vehicle("british_humber_scout_car");
    assert.equal(vehicle.world_builder_identity, "british_humber_scout_car");
    assert.equal(vehicle.name, "Humber Scout Car");
    assert.equal(vehicle.weight, 3417);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x4");
    assert.equal(vehicle.ai.max_speed, 729.1);
    assert.equal(vehicle.ai.max_offroad_speed, 364.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 2);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "humber_scout_bren");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "bren_303");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "humber_i6_engine");
    assert.equal(mag_count(vehicle, "bren_303_magazine"), 16);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [14, 30, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [12, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [7, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [7, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [4, 0, 0]);
});

test("CMP FAT builds as an unarmed enclosed 4x4 with six seats", () => {
    const vehicle = spawn_vehicle("british_cmp_fat");
    assert.equal(vehicle.world_builder_identity, "british_cmp_fat");
    assert.equal(vehicle.name, "CMP FAT");
    assert.equal(vehicle.weight, 5990);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x4");
    assert.equal(vehicle.ai.max_speed, 546.8);
    assert.equal(vehicle.ai.max_offroad_speed, 255.2);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "ford_flathead_v8_engine");
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    for (let i = 1; i < vehicle.ai.vehicle_crew.length; i++) {
        assert.equal(vehicle.ai.vehicle_crew[i].is_passenger, true);
    }
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [0, 0, 0]);
});

test("Sexton, Humber Scout Car, and CMP FAT placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/british_sexton/images/sexton_chassis.png", 200, 71],
        ["code/engine/object_defs/vehicles/0_not_finished/british_sexton/images/sexton_gun.png", 180, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_sexton/images/sexton_aa_mg.png", 48, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_humber_scout_car/images/humber_scout_chassis.png", 120, 49],
        ["code/engine/object_defs/vehicles/0_not_finished/british_humber_scout_car/images/humber_scout_bren.png", 40, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_cmp_fat/images/cmp_fat_chassis.png", 140, 60],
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
        "code/engine/object_defs/vehicles/0_not_finished/british_sexton/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_humber_scout_car/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_cmp_fat/notes.txt",
    )), true);
});

test("Sexton, Humber Scout Car, and CMP FAT stay out of squads", () => {
    const blocked = [
        "british_sexton",
        "british_humber_scout_car",
        "british_cmp_fat",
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
