/**
 * Unfinished Hungarian armored vehicles: Toldi IIa, Turán II, and
 * Zrínyi II. They build from object defs and stay out of squads.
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

test("Hungarian guns, magazines, engines, and projectiles register", () => {
    const ids = [
        "bussing_nag_l8v_engine",
        "manfred_weiss_zv8h4_engine",
        "toldi_iia_wheel",
        "turan_ii_wheel",
        "zrinyi_ii_wheel",
        "gebauer_34_40am",
        "gebauer_34_40am_belt",
        "40mm_37_42m",
        "40mm_37_42m_magazine",
        "75mm_41m",
        "75mm_41m_magazine",
        "105mm_40_43m",
        "105mm_40_43m_magazine",
        "hungarian_toldi_iia",
        "toldi_iia_turret",
        "hungarian_turan_ii",
        "turan_ii_turret",
        "turan_ii_hull_mg",
        "hungarian_zrinyi_ii",
        "zrinyi_ii_turret",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }

    const world = new World();
    const gun40 = world_builder.spawn_object(world, [0, 0], "40mm_37_42m", false);
    assert.equal(gun40.ai.magazine.world_builder_identity, "40mm_37_42m_magazine");
    assert.equal(gun40.ai.magazine.ai.projectiles[0].ai.projectile_type, "36M_40_APHEBC");

    const gun75 = world_builder.spawn_object(world, [0, 0], "75mm_41m", false);
    assert.equal(gun75.ai.magazine.world_builder_identity, "75mm_41m_magazine");
    assert.equal(gun75.ai.magazine.ai.projectiles[0].ai.projectile_type, "42_36M_75_APHEBC");

    const gun105 = world_builder.spawn_object(world, [0, 0], "105mm_40_43m", false);
    assert.equal(gun105.ai.magazine.world_builder_identity, "105mm_40_43m_magazine");
    assert.equal(gun105.ai.magazine.ai.projectiles[0].ai.projectile_type, "38_33M_105_HE");

    const gebauer = world_builder.spawn_object(world, [0, 0], "gebauer_34_40am", false);
    assert.equal(gebauer.ai.magazine.world_builder_identity, "gebauer_34_40am_belt");
    assert.equal(gebauer.ai.magazine.ai.projectiles[0].ai.projectile_type, "7.92x57_SME");

    const l8v = world_builder.spawn_object(world, [0, 0], "bussing_nag_l8v_engine", false);
    const zv8 = world_builder.spawn_object(world, [0, 0], "manfred_weiss_zv8h4_engine", false);
    assert.equal(l8v.ai.max_engine_force, 156723.390);
    assert.equal(zv8.ai.max_engine_force, 262890.847);

    const ap40 = projectile_by_name("36M_40_APHEBC");
    const he40 = projectile_by_name("39M_40_HE");
    const ap75 = projectile_by_name("42_36M_75_APHEBC");
    const heat75 = projectile_by_name("42M_75_HEAT");
    const jet75 = projectile_by_name("42M_75_HEAT_HEAT");
    const he75 = projectile_by_name("42_38M_75_HE");
    const he105 = projectile_by_name("38_33M_105_HE");
    const heat105 = projectile_by_name("42M_105_HEAT");
    const jet105 = projectile_by_name("42M_105_HEAT_HEAT");
    assert.equal(ap40["0"], 60);
    assert.equal(ap40["1000"], 51);
    assert.equal(ap40["2000"], 42);
    assert.equal(ap40.velocity, 2625);
    assert.equal(ap40.contact_effect, "internal_burst");
    assert.equal(he40.he_filler_grams, 63);
    assert.equal(he40.contact_effect, "explosion");
    assert.equal(ap75["0"], 70);
    assert.equal(ap75["1000"], 61);
    assert.equal(ap75["2000"], 51);
    assert.equal(ap75.velocity, 1755);
    assert.equal(heat75["0"], 90);
    assert.equal(heat75.contact_effect, "42M_75_HEAT_HEAT");
    assert.ok(heat75.contact_effect.indexOf("HEAT") !== -1);
    assert.equal(jet75["0"], 90);
    assert.equal(jet75.contact_effect, "none");
    assert.equal(he75.he_filler_grams, 400);
    assert.equal(he105.he_filler_grams, 2200);
    assert.equal(heat105["0"], 115);
    assert.equal(heat105.contact_effect, "42M_105_HEAT_HEAT");
    assert.equal(jet105["0"], 115);
    assert.equal(jet105.contact_effect, "none");
});

test("Toldi IIa builds with 40 mm 37/42M, 3 crew, and Gebauer coaxial", () => {
    const vehicle = spawn_vehicle("hungarian_toldi_iia");
    assert.equal(vehicle.world_builder_identity, "hungarian_toldi_iia");
    assert.equal(vehicle.name, "Toldi IIa");
    assert.equal(vehicle.weight, 9350);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 342.7);
    assert.equal(vehicle.ai.max_offroad_speed, 182.3);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "toldi_iia_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 14);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "40mm_37_42m");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "gebauer_34_40am");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 5);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "bussing_nag_l8v_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 253);
    assert.equal(vehicle.ai.ammo_rack.length, 55);
    assert.equal(vehicle.ai.ammo_rack_capacity, 55);
    const counts = rack_counts(vehicle);
    assert.equal(counts["36M_40_APHEBC"], 35);
    assert.equal(counts["39M_40_HE"], 20);
    assert.equal(mag_count(vehicle, "gebauer_34_40am_belt"), 32);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [23, 25, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [13, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [10, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [8, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [6, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [33, 12, 33]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [13, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [13, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [6, 0, 0]);
});

test("Turán II builds with 75 mm 41M, 5 crew, and two Gebauer MGs", () => {
    const vehicle = spawn_vehicle("hungarian_turan_ii");
    assert.equal(vehicle.world_builder_identity, "hungarian_turan_ii");
    assert.equal(vehicle.name, "Turán II");
    assert.equal(vehicle.weight, 19200);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 313.5);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "turan_ii_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 13);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_41m");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "gebauer_34_40am");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 6);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "turan_ii_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "gebauer_34_40am");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "manfred_weiss_zv8h4_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 265);
    assert.equal(vehicle.ai.ammo_rack.length, 56);
    assert.equal(vehicle.ai.ammo_rack_capacity, 56);
    const counts = rack_counts(vehicle);
    assert.equal(counts["42_36M_75_APHEBC"], 20);
    assert.equal(counts["42_38M_75_HE"], 24);
    assert.equal(counts["42M_75_HEAT"], 12);
    assert.equal(mag_count(vehicle, "gebauer_34_40am_belt"), 24);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [25, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [14, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [14, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [50, 10, 60]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [25, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [25, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [13, 0, 0]);
});

test("Zrínyi II builds with casemate 105 mm 40/43M, 4 crew, and no MG", () => {
    const vehicle = spawn_vehicle("hungarian_zrinyi_ii");
    assert.equal(vehicle.world_builder_identity, "hungarian_zrinyi_ii");
    assert.equal(vehicle.name, "Zrínyi II");
    assert.equal(vehicle.weight, 21600);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 313.5);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "zrinyi_ii_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-11, 11]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "105mm_40_43m");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 9);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "manfred_weiss_zv8h4_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 445);
    assert.equal(vehicle.ai.ammo_rack.length, 52);
    assert.equal(vehicle.ai.ammo_rack_capacity, 52);
    const counts = rack_counts(vehicle);
    assert.equal(counts["38_33M_105_HE"], 38);
    assert.equal(counts["42M_105_HEAT"], 14);
    assert.equal(mag_count(vehicle, "gebauer_34_40am_belt"), 0);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50, 20, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [25, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [25, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [13, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [13, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [75, 15, 75]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [75, 15, 75]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [25, 10, 0]);
});

test("Hungarian placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/hungarian_toldi_iia/images/toldi_iia_chassis.png", 160, 56],
        ["code/engine/object_defs/vehicles/0_not_finished/hungarian_toldi_iia/images/toldi_iia_turret.png", 140, null],
        ["code/engine/object_defs/vehicles/0_not_finished/hungarian_turan_ii/images/turan_ii_chassis.png", 180, 64],
        ["code/engine/object_defs/vehicles/0_not_finished/hungarian_turan_ii/images/turan_ii_turret.png", 160, null],
        ["code/engine/object_defs/vehicles/0_not_finished/hungarian_zrinyi_ii/images/zrinyi_ii_chassis.png", 190, 78],
        ["code/engine/object_defs/vehicles/0_not_finished/hungarian_zrinyi_ii/images/zrinyi_ii_gun.png", 170, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/hungarian_toldi_iia/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/hungarian_turan_ii/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/hungarian_zrinyi_ii/notes.txt",
    )), true);
});

test("Hungarian armored vehicles stay out of squads and on the WIP list", () => {
    const blocked = [
        "hungarian_toldi_iia",
        "hungarian_turan_ii",
        "hungarian_zrinyi_ii",
    ];
    for (let i = 0; i < blocked.length; i++) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(blocked[i]), true, blocked[i]);
    }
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
