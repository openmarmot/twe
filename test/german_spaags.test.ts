/**
 * Unfinished German SPAAGs: Flakpanzer 38(t) Ausf. M, Ostwind, and
 * Kugelblitz. They build from object defs and stay out of squads.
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

function belt_count(vehicle: any): number {
    let count = 0;
    for (let i = 0; i < vehicle.ai.inventory.length; i++) {
        if (vehicle.ai.inventory[i].world_builder_identity === "mg34_belt") {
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

function walk_pngs(dir: string, out: string[]): void {
    const entries = fs.readdirSync(dir);
    for (let i = 0; i < entries.length; i++) {
        const full = path.join(dir, entries[i]);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
            if (entries[i] === "__pycache__") {
                continue;
            }
            walk_pngs(full, out);
        } else if (entries[i].toLowerCase().endsWith(".png")) {
            out.push(full);
        }
    }
}

function projectile_by_name(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

test("Flakpanzer 38(t), Ostwind, and Kugelblitz register", () => {
    assert.equal(typeof OBJECT_REGISTRY["german_flakpanzer_38t"], "function");
    assert.equal(typeof OBJECT_REGISTRY["flakpanzer_38t_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_ostwind"], "function");
    assert.equal(typeof OBJECT_REGISTRY["ostwind_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["ostwind_hull_mg"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_kugelblitz"], "function");
    assert.equal(typeof OBJECT_REGISTRY["kugelblitz_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["kugelblitz_hull_mg"], "function");
    assert.equal(typeof OBJECT_REGISTRY["2cm_flak38"], "function");
    assert.equal(typeof OBJECT_REGISTRY["2cm_flak38_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["37mm_flak43"], "function");
    assert.equal(typeof OBJECT_REGISTRY["37mm_flak43_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["30mm_mk103"], "function");
    assert.equal(typeof OBJECT_REGISTRY["30mm_mk103_twin"], "function");
    assert.equal(typeof OBJECT_REGISTRY["30mm_mk103_belt"], "function");
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_flakpanzer_38t"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_ostwind"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_kugelblitz"));
});

test("3.7 cm Flak 43 and 3 cm MK 103 guns, magazines, and projectiles", () => {
    const world = new World();
    const flak43 = world_builder.spawn_object(world, [0, 0], "37mm_flak43", false);
    assert.equal(flak43.ai.type, "automatic cannon");
    assert.equal(flak43.ai.rate_of_fire, 0.40);
    assert.equal(flak43.ai.magazine.world_builder_identity, "37mm_flak43_magazine");
    assert.equal(flak43.ai.magazine.ai.capacity, 8);
    assert.equal(flak43.ai.magazine.ai.projectiles[0].ai.projectile_type, "Pzgr18_37_Flak43");

    const mk103 = world_builder.spawn_object(world, [0, 0], "30mm_mk103", false);
    assert.equal(mk103.ai.type, "automatic cannon");
    assert.equal(mk103.ai.rate_of_fire, 0.15);
    assert.equal(mk103.ai.magazine.world_builder_identity, "30mm_mk103_belt");
    assert.equal(mk103.ai.magazine.ai.capacity, 100);
    assert.equal(mk103.ai.magazine.ai.projectiles[0].ai.projectile_type, "Pzgr40_30_MK103");

    const twin = world_builder.spawn_object(world, [0, 0], "30mm_mk103_twin", false);
    assert.equal(twin.ai.multi_barrel, true);
    assert.equal(twin.ai.fire_mode, "simultaneous");
    assert.equal(twin.ai.barrels.length, 2);
    assert.equal(twin.ai.barrels[0].world_builder_identity, "30mm_mk103");
    assert.equal(twin.ai.rate_of_fire, 0.15);

    const flak38 = world_builder.spawn_object(world, [0, 0], "2cm_flak38", false);
    assert.equal(flak38.ai.rate_of_fire, 0.30);
    assert.equal(flak38.ai.magazine.ai.capacity, 20);

    const ap37 = projectile_by_name("Pzgr18_37_Flak43");
    assert.equal(ap37.diameter, 37);
    assert.equal(ap37.grain_weight, 10648);
    assert.equal(ap37.velocity, 2559);
    assert.equal(ap37["0"], 49);
    assert.equal(ap37["1000"], 39);
    assert.equal(ap37["2000"], 29);
    assert.equal(ap37.contact_effect, "internal_burst");
    assert.equal(ap37.use, "at");

    const he37 = projectile_by_name("Sprgr18_37_Flak43");
    assert.equal(he37.grain_weight, 9722);
    assert.equal(he37.velocity, 2707);
    assert.equal(he37.he_filler_grams, 46);
    assert.equal(he37.contact_effect, "explosion");

    const ap30 = projectile_by_name("Pzgr40_30_MK103");
    assert.equal(ap30.diameter, 30);
    assert.equal(ap30.grain_weight, 5478);
    assert.equal(ap30.velocity, 3117);
    assert.equal(ap30["0"], 80);
    assert.equal(ap30["1000"], 55);
    assert.equal(ap30["2000"], 35);
    assert.equal(ap30.projectile_material, "tungsten");
    assert.equal(ap30.he_filler_grams, 0);

    const he30 = projectile_by_name("MGeschoss_30_MK103");
    assert.equal(he30.grain_weight, 5093);
    assert.equal(he30.velocity, 2822);
    assert.equal(he30.he_filler_grams, 120);
    assert.equal(he30.contact_effect, "explosion");
});

test("Flakpanzer 38(t) builds with Flak 38, 1040 rounds, open top, and 4 crew", () => {
    const vehicle = spawn_vehicle("german_flakpanzer_38t");
    assert.equal(vehicle.world_builder_identity, "german_flakpanzer_38t");
    assert.equal(vehicle.weight, 9800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 306.2);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[2].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[3].is_assistant_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "flakpanzer_38t_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 30);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "2cm_flak38");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "praga_ac_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 220);
    assert.equal(vehicle.ai.ammo_rack.length, 52);
    assert.equal(vehicle.ai.ammo_rack_capacity, 52);
    const counts = rack_counts(vehicle);
    assert.equal(counts["20x138_API-T"], 17);
    assert.equal(counts["20x138_HE"], 35);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [18, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [15, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [10, 45, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [18, 20, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [10, 25, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
});

test("Ostwind builds with Flak 43, bow MG 34, 1000 rounds, and 5 crew", () => {
    const vehicle = spawn_vehicle("german_ostwind");
    assert.equal(vehicle.world_builder_identity, "german_ostwind");
    assert.equal(vehicle.weight, 25000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[2].turret.world_builder_identity, "ostwind_hull_mg");
    assert.equal(vehicle.ai.vehicle_crew[3].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[4].is_assistant_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "ostwind_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 25);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "37mm_flak43");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl120_trm_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 470);
    assert.equal(vehicle.ai.ammo_rack.length, 125);
    assert.equal(vehicle.ai.ammo_rack_capacity, 125);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Pzgr18_37_Flak43"], 42);
    assert.equal(counts["Sprgr18_37_Flak43"], 83);
    assert.equal(belt_count(vehicle), 6);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 12, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [30, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [20, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [12, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [25, 37, 25]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [25, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
});

test("Kugelblitz builds with twin MK 103, bow MG 34, 1200 rounds, closed turret, and 5 crew", () => {
    const vehicle = spawn_vehicle("german_kugelblitz");
    assert.equal(vehicle.world_builder_identity, "german_kugelblitz");
    assert.equal(vehicle.weight, 23000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[2].turret.world_builder_identity, "kugelblitz_hull_mg");
    assert.equal(vehicle.ai.vehicle_crew[3].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[4].is_assistant_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "kugelblitz_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 23);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "30mm_mk103_twin");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.ai.barrels.length, 2);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl120_trm_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 470);
    assert.equal(vehicle.ai.ammo_rack.length, 12);
    assert.equal(vehicle.ai.ammo_rack_capacity, 12);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Pzgr40_30_MK103"], 4);
    assert.equal(counts["MGeschoss_30_MK103"], 8);
    assert.equal(belt_count(vehicle), 4);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 12, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [25, 30, 20]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [18, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [25, 20, 0]);
});

test("German SPAAG placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_flakpanzer_38t/images/flakpanzer_38t_chassis.png", 140, 56],
        ["code/engine/object_defs/vehicles/0_not_finished/german_flakpanzer_38t/images/flakpanzer_38t_turret.png", 120, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_ostwind/images/ostwind_chassis.png", 180, 77],
        ["code/engine/object_defs/vehicles/0_not_finished/german_ostwind/images/ostwind_turret.png", 140, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_kugelblitz/images/kugelblitz_chassis.png", 180, 77],
        ["code/engine/object_defs/vehicles/0_not_finished/german_kugelblitz/images/kugelblitz_turret.png", 140, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/german_flakpanzer_38t/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_ostwind/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_kugelblitz/notes.txt",
    )), true);
});

test("German SPAAGs stay out of squads", () => {
    const blocked = [
        "german_flakpanzer_38t",
        "german_ostwind",
        "german_kugelblitz",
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
