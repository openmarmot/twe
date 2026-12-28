/**
 * Unfinished US late-war tanks: M4A3(76)W HVSS, M4A3E2 Jumbo,
 * and M26 Pershing. They build from object defs and stay out of squads.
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

test("US late-war guns, magazines, engine, wheel, and projectiles register", () => {
    const ids = [
        "ford_gaa_engine",
        "sherman_wheel",
        "m1919a4",
        "m1919a4_belt",
        "75mm_m3",
        "75mm_m3_magazine",
        "76mm_m1a2",
        "76mm_m1a2_magazine",
        "90mm_m3",
        "90mm_m3_magazine",
        "american_m4a3_76w_hvss",
        "m4a3_76w_hvss_turret",
        "m4a3_76w_hvss_hull_mg",
        "american_m4a3e2_jumbo",
        "m4a3e2_jumbo_turret",
        "m4a3e2_jumbo_hull_mg",
        "american_m26_pershing",
        "m26_pershing_turret",
        "m26_pershing_hull_mg",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }

    const world = new World();
    const gun76 = world_builder.spawn_object(world, [0, 0], "76mm_m1a2", false);
    assert.equal(gun76.ai.magazine.world_builder_identity, "76mm_m1a2_magazine");
    assert.equal(gun76.ai.magazine.ai.projectiles[0].ai.projectile_type, "M62_76");

    const m61 = projectile_by_name("M61_75");
    const m62 = projectile_by_name("M62_76");
    const m82 = projectile_by_name("M82_90");
    const m48 = projectile_by_name("M48_75");
    const m42 = projectile_by_name("M42A1_76");
    const m71 = projectile_by_name("M71_90");
    const ball = projectile_by_name("30_06_M2");
    assert.equal(m61["0"], 109);
    assert.equal(m61["1000"], 92);
    assert.equal(m61["2000"], 76);
    assert.equal(m62["0"], 149);
    assert.equal(m62["1000"], 137);
    assert.equal(m62["2000"], 125);
    assert.equal(m82["0"], 173);
    assert.equal(m82["1000"], 160);
    assert.equal(m82["2000"], 147);
    assert.equal(m48.he_filler_grams, 666);
    assert.equal(m42.he_filler_grams, 390);
    assert.equal(m71.he_filler_grams, 975);
    assert.equal(ball.diameter, 7.62);
});

test("M4A3(76)W HVSS builds with T23 turret, 76 mm gun, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m4a3_76w_hvss");
    assert.equal(vehicle.world_builder_identity, "american_m4a3_76w_hvss");
    assert.equal(vehicle.name, "M4A3(76)W HVSS");
    assert.equal(vehicle.weight, 33650);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 306.2);
    assert.equal(vehicle.ai.max_offroad_speed, 189.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m4a3_76w_hvss_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "76mm_m1a2");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m4a3_76w_hvss_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "ford_gaa_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 71);
    assert.equal(vehicle.ai.ammo_rack_capacity, 71);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M62_76"], 39);
    assert.equal(counts["M42A1_76"], 32);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 16);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [63.5, 47, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [38, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [38, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [89, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [63.5, 10, 0]);
});

test("M4A3E2 Jumbo builds with heavy turret, 75 mm gun, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m4a3e2_jumbo");
    assert.equal(vehicle.world_builder_identity, "american_m4a3e2_jumbo");
    assert.equal(vehicle.name, "M4A3E2 Jumbo");
    assert.equal(vehicle.weight, 38100);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 255.2);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m4a3e2_jumbo_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_m3");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "ford_gaa_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 104);
    assert.equal(vehicle.ai.ammo_rack_capacity, 104);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M61_75"], 38);
    assert.equal(counts["M48_75"], 66);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 16);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [101.6, 47, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [76.2, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [38.1, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [178, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [152.4, 10, 0]);
});

test("M26 Pershing builds with turret, 90 mm gun, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m26_pershing");
    assert.equal(vehicle.world_builder_identity, "american_m26_pershing");
    assert.equal(vehicle.name, "M26 Pershing");
    assert.equal(vehicle.weight, 41890);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 291.6);
    assert.equal(vehicle.ai.max_offroad_speed, 167.7);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m26_pershing_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "90mm_m3");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "ford_gaa_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 70);
    assert.equal(vehicle.ai.ammo_rack_capacity, 70);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M82_90"], 39);
    assert.equal(counts["M71_90"], 31);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 16);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [101.6, 46, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [76.2, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [50.8, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [114.3, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [76.2, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [76.2, 5, 0]);
});

test("US late-war placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a3_76w_hvss/images/m4a3_76w_hvss_chassis.png", 190, 79],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a3_76w_hvss/images/m4a3_76w_hvss_turret.png", 200, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a3e2_jumbo/images/m4a3e2_jumbo_chassis.png", 190, 77],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m4a3e2_jumbo/images/m4a3e2_jumbo_turret.png", 180, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m26_pershing/images/m26_pershing_chassis.png", 200, 92],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m26_pershing/images/m26_pershing_turret.png", 230, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/american_m4a3_76w_hvss/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m4a3e2_jumbo/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m26_pershing/notes.txt",
    )), true);
});

test("US late-war tanks stay out of squads", () => {
    const blocked = [
        "american_m4a3_76w_hvss",
        "american_m4a3e2_jumbo",
        "american_m26_pershing",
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
