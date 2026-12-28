/**
 * Unfinished Axis vehicles: L6/40, Semovente 90/53, and Type 1 Ho-Ni I.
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

test("L6/40, Semovente 90/53, and Ho-Ni I guns, engines, magazines, and projectiles register", () => {
    const ids = [
        "fiat_spa_18d_engine",
        "fiat_spa_15t_m41_engine",
        "mitsubishi_sa12200vd_engine",
        "l6_40_wheel",
        "semovente_90_53_wheel",
        "ho_ni_wheel",
        "20mm_breda_m35",
        "20mm_breda_m35_magazine",
        "breda_38_8mm",
        "breda_38_8mm_magazine",
        "90mm_90_53",
        "90mm_90_53_magazine",
        "75mm_type90",
        "75mm_type90_magazine",
        "italian_l6_40",
        "l6_40_turret",
        "italian_semovente_90_53",
        "semovente_90_53_turret",
        "japanese_type_1_ho_ni",
        "ho_ni_turret",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "italian_l6_40",
        "italian_semovente_90_53",
        "japanese_type_1_ho_ni",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const gun20 = world_builder.spawn_object(world, [0, 0], "20mm_breda_m35", false);
    assert.equal(gun20.ai.magazine.world_builder_identity, "20mm_breda_m35_magazine");
    assert.equal(gun20.ai.magazine.ai.projectiles[0].ai.projectile_type, "Breda_20_API");
    assert.equal(gun20.ai.magazine.ai.capacity, 8);

    const mg = world_builder.spawn_object(world, [0, 0], "breda_38_8mm", false);
    assert.equal(mg.ai.magazine.world_builder_identity, "breda_38_8mm_magazine");
    assert.equal(mg.ai.magazine.ai.projectiles[0].ai.projectile_type, "8x59_breda");

    const gun90 = world_builder.spawn_object(world, [0, 0], "90mm_90_53", false);
    assert.equal(gun90.ai.magazine.world_builder_identity, "90mm_90_53_magazine");
    assert.equal(gun90.ai.magazine.ai.projectiles[0].ai.projectile_type, "Granata_90_APCBC");

    const gun75 = world_builder.spawn_object(world, [0, 0], "75mm_type90", false);
    assert.equal(gun75.ai.magazine.world_builder_identity, "75mm_type90_magazine");
    assert.equal(gun75.ai.magazine.ai.projectiles[0].ai.projectile_type, "Type1_75_APHE");

    const spa18 = world_builder.spawn_object(world, [0, 0], "fiat_spa_18d_engine", false);
    const spa15 = world_builder.spawn_object(world, [0, 0], "fiat_spa_15t_m41_engine", false);
    const chi_ha_engine = world_builder.spawn_object(world, [0, 0], "mitsubishi_sa12200vd_engine", false);
    assert.equal(spa18.ai.max_engine_force, 70781.288);
    assert.equal(spa15.ai.max_engine_force, 146618.237);
    assert.equal(chi_ha_engine.ai.max_engine_force, 171901.502);
    assert.deepEqual(spa18.ai.fuel_type, ["gas_80_octane"]);
    assert.deepEqual(spa15.ai.fuel_type, ["diesel"]);
    assert.deepEqual(chi_ha_engine.ai.fuel_type, ["diesel"]);

    const api = projectile_by_name("Breda_20_API");
    const hefi = projectile_by_name("Breda_20_HEFI");
    const apcbc = projectile_by_name("Granata_90_APCBC");
    const he90 = projectile_by_name("Granata_90_HE");
    const aphe75 = projectile_by_name("Type1_75_APHE");
    const he75 = projectile_by_name("Type90_75_HE");
    const breda = projectile_by_name("8x59_breda");
    assert.equal(api["0"], 36);
    assert.equal(api["1000"], 27);
    assert.equal(api["2000"], 19);
    assert.equal(api.velocity, 2730);
    assert.equal(hefi.he_filler_grams, 3);
    assert.equal(apcbc["0"], 147);
    assert.equal(apcbc["1000"], 136);
    assert.equal(apcbc["2000"], 125);
    assert.equal(apcbc.velocity, 2510);
    assert.equal(he90.he_filler_grams, 870);
    assert.equal(aphe75["0"], 92);
    assert.equal(aphe75["1000"], 84);
    assert.equal(aphe75["2000"], 71);
    assert.equal(aphe75.velocity, 2215);
    assert.equal(he75.he_filler_grams, 685);
    assert.equal(breda.diameter, 8);
});

test("L6/40 builds with 20 mm Breda, coaxial Breda 38, 2 crew, ammo, and armor", () => {
    const vehicle = spawn_vehicle("italian_l6_40");
    assert.equal(vehicle.world_builder_identity, "italian_l6_40");
    assert.equal(vehicle.name, "Carro Armato L6/40");
    assert.equal(vehicle.weight, 6800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 306.2);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 2);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "l6_40_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 11);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "20mm_breda_m35");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "breda_38_8mm");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "fiat_spa_18d_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 38);
    assert.equal(vehicle.ai.ammo_rack_capacity, 38);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Breda_20_API"], 23);
    assert.equal(counts["Breda_20_HEFI"], 15);
    assert.equal(mag_count(vehicle, "breda_38_8mm_magazine"), 65);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [30, 5, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [15, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [15, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [40, 5, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [15, 0, 0]);
    assert.equal(vehicle.image_list[0], "l6_40_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "l6_40_turret");
});

test("Semovente 90/53 builds with open gun shield, 90/53, 4 crew, ammo, and armor", () => {
    const vehicle = spawn_vehicle("italian_semovente_90_53");
    assert.equal(vehicle.world_builder_identity, "italian_semovente_90_53");
    assert.equal(vehicle.name, "Semovente M41M da 90/53");
    assert.equal(vehicle.weight, 17000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 182.3);
    assert.equal(vehicle.ai.max_offroad_speed, 116.7);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "semovente_90_53_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-42, 42]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 8);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "90mm_90_53");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "fiat_spa_15t_m41_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 8);
    assert.equal(vehicle.ai.ammo_rack_capacity, 8);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Granata_90_APCBC"], 6);
    assert.equal(counts["Granata_90_HE"], 2);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [30, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [30, 29, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [15, 0, 0]);
    assert.equal(vehicle.image_list[0], "semovente_90_53_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "semovente_90_53_gun");
});

test("Type 1 Ho-Ni I builds with open casemate, 75 mm Type 90, 5 crew, ammo, and armor", () => {
    const vehicle = spawn_vehicle("japanese_type_1_ho_ni");
    assert.equal(vehicle.world_builder_identity, "japanese_type_1_ho_ni");
    assert.equal(vehicle.name, "Type 1 Ho-Ni I");
    assert.equal(vehicle.weight, 15400);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "ho_ni_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 6);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_type90");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "mitsubishi_sa12200vd_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 54);
    assert.equal(vehicle.ai.ammo_rack_capacity, 54);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Type1_75_APHE"], 34);
    assert.equal(counts["Type90_75_HE"], 20);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [25, 11, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [50, 12, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [50, 12, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [18, 0, 0]);
    assert.equal(vehicle.image_list[0], "ho_ni_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "ho_ni_gun");
});

test("L6/40, Semovente 90/53, and Ho-Ni I placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/italian_l6_40/images/l6_40_chassis.png", 140, 50],
        ["code/engine/object_defs/vehicles/0_not_finished/italian_l6_40/images/l6_40_turret.png", 120, null],
        ["code/engine/object_defs/vehicles/0_not_finished/italian_semovente_90_53/images/semovente_90_53_chassis.png", 180, 58],
        ["code/engine/object_defs/vehicles/0_not_finished/italian_semovente_90_53/images/semovente_90_53_gun.png", 250, null],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_1_ho_ni/images/ho_ni_chassis.png", 200, 60],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_1_ho_ni/images/ho_ni_gun.png", 230, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/italian_l6_40/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/italian_semovente_90_53/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/japanese_type_1_ho_ni/notes.txt",
    )), true);
});

test("L6/40, Semovente 90/53, and Ho-Ni I stay out of squads", () => {
    const blocked = [
        "italian_l6_40",
        "italian_semovente_90_53",
        "japanese_type_1_ho_ni",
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
