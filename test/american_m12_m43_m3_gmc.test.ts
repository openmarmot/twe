/**
 * Unfinished US self-propelled guns: M12 GMC, M43 HMC, and M3 75 mm GMC.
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

test("M12, M43, and M3 GMC guns, engines, magazines, and projectiles register", () => {
    const ids = [
        "continental_r975_c1_engine",
        "continental_r975_c4_engine",
        "white_160ax_engine",
        "sherman_wheel",
        "m3_halftrack_wheel",
        "155mm_m1918m1",
        "155mm_m1918m1_magazine",
        "203mm_m1",
        "203mm_m1_magazine",
        "75mm_m1897a4",
        "75mm_m1897a4_magazine",
        "american_m12_gmc",
        "m12_gmc_turret",
        "american_m43_hmc",
        "m43_hmc_turret",
        "american_m3_75mm_gmc",
        "m3_75mm_gmc_turret",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "american_m12_gmc",
        "american_m43_hmc",
        "american_m3_75mm_gmc",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const gun155 = world_builder.spawn_object(world, [0, 0], "155mm_m1918m1", false);
    assert.equal(gun155.ai.magazine.world_builder_identity, "155mm_m1918m1_magazine");
    assert.equal(gun155.ai.magazine.ai.projectiles[0].ai.projectile_type, "M101_155");
    const gun203 = world_builder.spawn_object(world, [0, 0], "203mm_m1", false);
    assert.equal(gun203.ai.magazine.world_builder_identity, "203mm_m1_magazine");
    assert.equal(gun203.ai.magazine.ai.projectiles[0].ai.projectile_type, "M106_203");
    const gun75 = world_builder.spawn_object(world, [0, 0], "75mm_m1897a4", false);
    assert.equal(gun75.ai.magazine.world_builder_identity, "75mm_m1897a4_magazine");
    assert.equal(gun75.ai.magazine.ai.projectiles[0].ai.projectile_type, "M61_75");
    assert.deepEqual(gun75.ai.magazine.ai.compatible_projectiles, ["M61_75", "M48_75"]);

    const m101 = projectile_by_name("M101_155");
    const m112 = projectile_by_name("M112_155");
    const m106 = projectile_by_name("M106_203");
    const m61 = projectile_by_name("M61_75");
    const m48 = projectile_by_name("M48_75");
    assert.equal(m101.diameter, 155);
    assert.equal(m101.he_filler_grams, 6560);
    assert.equal(m101.velocity, 2411);
    assert.equal(m112.diameter, 155);
    assert.equal(m112["2000"], 155);
    assert.equal(m112.velocity, 2313);
    assert.equal(m106.diameter, 203);
    assert.equal(m106.he_filler_grams, 16500);
    assert.equal(m106.velocity, 1936);
    assert.equal(m61.diameter, 75);
    assert.equal(m48.diameter, 75);
    assert.equal(projectile_by_name("M72_75"), null);
});

test("M12 GMC builds with 155 mm gun, 10 rounds, tracked speeds, open top, and 6 seats", () => {
    const vehicle = spawn_vehicle("american_m12_gmc");
    assert.equal(vehicle.world_builder_identity, "american_m12_gmc");
    assert.equal(vehicle.name, "M12 GMC");
    assert.equal(vehicle.weight, 27000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 284.3);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m12_gmc_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-14, 14]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 6);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "155mm_m1918m1");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 25);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "continental_r975_c1_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 757);
    assert.equal(vehicle.ai.ammo_rack.length, 10);
    assert.equal(vehicle.ai.ammo_rack_capacity, 10);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M101_155"], 7);
    assert.equal(counts["M112_155"], 3);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50.8, 30, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [25.4, 30, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [19.1, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [15.9, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [19.1, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "m12_gmc_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m12_gmc_gun");
});

test("M43 HMC builds with 8-inch howitzer, 16 rounds, tracked speeds, open top, and 8 seats", () => {
    const vehicle = spawn_vehicle("american_m43_hmc");
    assert.equal(vehicle.world_builder_identity, "american_m43_hmc");
    assert.equal(vehicle.name, "M43 HMC");
    assert.equal(vehicle.weight, 36300);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 284.3);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 8);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m43_hmc_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-18, 18]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "203mm_m1");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 60);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "continental_r975_c4_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 814);
    assert.equal(vehicle.ai.ammo_rack.length, 16);
    assert.equal(vehicle.ai.ammo_rack_capacity, 16);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M106_203"], 16);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [70, 30, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [12.7, 58, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [25.4, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [12.7, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [12.7, 45, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "m43_hmc_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m43_hmc_gun");
});

test("M3 75 mm GMC builds with M1897A4, 59 rounds, half-track speeds, open top, and 5 seats", () => {
    const vehicle = spawn_vehicle("american_m3_75mm_gmc");
    assert.equal(vehicle.world_builder_identity, "american_m3_75mm_gmc");
    assert.equal(vehicle.name, "M3 75mm GMC");
    assert.equal(vehicle.weight, 9100);
    assert.equal(vehicle.ai.drivetrain, "half_track");
    assert.equal(vehicle.ai.max_speed, 525.0);
    assert.equal(vehicle.ai.max_offroad_speed, 196.9);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m3_75mm_gmc_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-19, 21]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 8);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_m1897a4");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 8);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "white_160ax_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 227);
    assert.equal(vehicle.ai.engine_at_front, true);
    assert.equal(vehicle.ai.ammo_rack.length, 59);
    assert.equal(vehicle.ai.ammo_rack_capacity, 59);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M61_75"], 32);
    assert.equal(counts["M48_75"], 27);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [6.4, 26, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [12.7, 25, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [6.4, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [6.4, 83, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [15.9, 12, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [6.4, 0, 0]);
    assert.equal(vehicle.image_list[0], "m3_75mm_gmc_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m3_75mm_gmc_gun");
});

test("M12, M43, and M3 placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/american_m12_gmc/images/m12_gmc_chassis.png", 200, 70, 177],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m12_gmc/images/m12_gmc_gun.png", 280, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m43_hmc/images/m43_hmc_chassis.png", 210, 83, 187],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m43_hmc/images/m43_hmc_gun.png", 260, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m3_75mm_gmc/images/m3_75mm_gmc_chassis.png", 180, 58, 164],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m3_75mm_gmc/images/m3_75mm_gmc_gun.png", 160, null, null],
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
            assert.equal(box.h, sprites[i][3], sprites[i][0] + " length");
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
        "code/engine/object_defs/vehicles/0_not_finished/american_m12_gmc/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m43_hmc/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m3_75mm_gmc/notes.txt",
    )), true);
});

test("M12, M43, and M3 GMC stay out of squads", () => {
    const blocked = [
        "american_m12_gmc",
        "american_m43_hmc",
        "american_m3_75mm_gmc",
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
