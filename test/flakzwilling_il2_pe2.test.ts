/**
 * Unfinished Flakzwilling 43, Il-2M3, and Pe-2. They build from object
 * defs and stay out of squads.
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

function inventory_count(vehicle: any, identity: string): number {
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

function projectile_by_name(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

test("Flakzwilling 43, Il-2, Pe-2, guns, engines, and bombs register", () => {
    const ids = [
        "german_flakzwilling_43",
        "flakzwilling_43_turret",
        "flakzwilling_43_wheel",
        "37mm_flakzwilling43",
        "37mm_flak43_zwilling",
        "37mm_flakzwilling43_magazine",
        "soviet_il_2",
        "il2_nose_guns",
        "il2_rear_gun",
        "soviet_pe_2",
        "pe2_nose_guns",
        "pe2_dorsal_gun",
        "pe2_ventral_gun",
        "pe2_waist_gun",
        "mikulin_am38f_engine",
        "klimov_m105pf_engine",
        "23mm_vya23",
        "23mm_vya23_twin",
        "23mm_vya23_belt",
        "127mm_berezin_ub",
        "127mm_berezin_ub_belt",
        "127mm_berezin_ubt_belt",
        "762mm_shkas",
        "762mm_shkas_twin",
        "762mm_shkas_belt",
        "762mm_shkas_belt_450",
        "762mm_shkas_belt_225",
        "bomb_fab100",
        "bomb_fab250",
        "bomb_fab500",
        "rocket_rs82",
        "rocket_rs132",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_flakzwilling_43"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_il_2"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_pe_2"));
});

test("Flakzwilling 43 and aircraft guns, magazines, and projectiles", () => {
    const world = new World();
    const twin = world_builder.spawn_object(world, [0, 0], "37mm_flakzwilling43", false);
    assert.equal(twin.ai.multi_barrel, true);
    assert.equal(twin.ai.fire_mode, "simultaneous");
    assert.equal(twin.ai.barrels.length, 2);
    assert.equal(twin.ai.barrels[0].world_builder_identity, "37mm_flak43_zwilling");
    assert.equal(twin.ai.rate_of_fire, 0.24);
    assert.equal(twin.ai.barrels[0].ai.magazine.ai.capacity, 8);
    assert.equal(twin.ai.barrels[0].ai.magazine.ai.projectiles[0].ai.projectile_type, "Pzgr18_37_Flak43");

    const vya = world_builder.spawn_object(world, [0, 0], "23mm_vya23", false);
    assert.equal(vya.ai.rate_of_fire, 0.10);
    assert.equal(vya.ai.magazine.ai.capacity, 150);
    assert.equal(vya.ai.magazine.ai.projectiles[0].ai.projectile_type, "BZ_23_VYa23");

    const ub = world_builder.spawn_object(world, [0, 0], "127mm_berezin_ub", false);
    assert.equal(ub.ai.magazine.ai.capacity, 150);
    assert.equal(ub.ai.magazine.ai.projectiles[0].ai.projectile_type, "B32_127_UB");

    const shkas = world_builder.spawn_object(world, [0, 0], "762mm_shkas", false);
    assert.equal(shkas.ai.magazine.ai.capacity, 750);
    assert.equal(shkas.ai.magazine.ai.projectiles[0].ai.projectile_type, "7.62x54_D");

    const ap37 = projectile_by_name("Pzgr18_37_Flak43");
    assert.equal(ap37.diameter, 37);
    const he37 = projectile_by_name("Sprgr18_37_Flak43");
    assert.equal(he37.he_filler_grams, 46);
    const apcr37 = projectile_by_name("Pzgr40_37_Flak43");
    assert.equal(apcr37.projectile_material, "tungsten");

    const bz = projectile_by_name("BZ_23_VYa23");
    assert.equal(bz.diameter, 23);
    assert.equal(bz.velocity, 2969);
    assert.equal(bz["0"], 34);
    const oz = projectile_by_name("OZ_23_VYa23");
    assert.equal(oz.he_filler_grams, 15);
    assert.equal(oz.contact_effect, "explosion");
    const b32 = projectile_by_name("B32_127_UB");
    assert.equal(b32.diameter, 12.7);
    assert.equal(b32["1000"], 15);
    const ball = projectile_by_name("7.62x54_D");
    assert.equal(ball.diameter, 7.62);

    const am38 = world_builder.spawn_object(world, [0, 0], "mikulin_am38f_engine", false);
    assert.equal(am38.ai.max_engine_force, 1739123.525);
    const m105 = world_builder.spawn_object(world, [0, 0], "klimov_m105pf_engine", false);
    assert.equal(m105.ai.max_engine_force, 1223447.186);
});

test("Flakzwilling 43 builds as a towed twin AA gun with 96 ready rounds and 6 crew", () => {
    const vehicle = spawn_vehicle("german_flakzwilling_43");
    assert.equal(vehicle.world_builder_identity, "german_flakzwilling_43");
    assert.equal(vehicle.weight, 2780);
    assert.equal(vehicle.is_towable, true);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "flakzwilling_43_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "37mm_flakzwilling43");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.ai.barrels.length, 2);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "bicycle_pedals");
    assert.equal(vehicle.ai.ammo_rack.length, 12);
    assert.equal(vehicle.ai.ammo_rack_capacity, 12);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Pzgr18_37_Flak43"], 3);
    assert.equal(counts["Sprgr18_37_Flak43"], 8);
    assert.equal(counts["Pzgr40_37_Flak43"], 1);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [10, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [10, 15, 0]);
});

test("Il-2M3 builds as a flyable airplane with VYa-23, ShKAS, rear UBT, and bombs", () => {
    const vehicle = spawn_vehicle("soviet_il_2");
    assert.equal(vehicle.world_builder_identity, "soviet_il_2");
    assert.equal(vehicle.is_airplane, true);
    assert.equal(vehicle.is_vehicle, true);
    assert.equal(vehicle.weight, 6260);
    assert.equal(vehicle.ai.max_speed, 4172);
    assert.equal(vehicle.ai.stall_speed, 100);
    assert.equal(vehicle.ai.max_rate_of_climb, 3);
    assert.equal(vehicle.ai.vehicle_crew.length, 2);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[0].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[0].turret.world_builder_identity, "il2_nose_guns");
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[1].turret.world_builder_identity, "il2_rear_gun");
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "il2_nose_guns");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "23mm_vya23_twin");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "762mm_shkas_twin");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "il2_rear_gun");
    assert.equal(vehicle.ai.turrets[1].ai.heading_offset, 180);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "127mm_berezin_ub");
    assert.equal(vehicle.ai.engines.length, 1);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "mikulin_am38f_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 370);
    assert.equal(vehicle.ai.fuel_tanks[1].volume, 370);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [6, 0, 64]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [12, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [6, 0, 0]);
    assert.equal(inventory_count(vehicle, "bomb_fab100"), 4);
    assert.equal(inventory_count(vehicle, "rocket_rs82"), 4);
    const counts = rack_counts(vehicle);
    assert.equal(counts["BZ_23_VYa23"], 2);
    assert.equal(counts["OZ_23_VYa23"], 1);
    assert.equal(counts["7.62x54_D"], 2);
    assert.equal(counts["B32_127_UB"], 1);
});

test("Pe-2 builds as a flyable twin-engine bomber with UB, ShKAS, and FAB-250s", () => {
    const vehicle = spawn_vehicle("soviet_pe_2");
    assert.equal(vehicle.world_builder_identity, "soviet_pe_2");
    assert.equal(vehicle.is_airplane, true);
    assert.equal(vehicle.weight, 7536);
    assert.equal(vehicle.ai.max_speed, 5441);
    assert.equal(vehicle.ai.stall_speed, 100);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[0].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[0].turret.world_builder_identity, "pe2_nose_guns");
    assert.equal(vehicle.ai.vehicle_crew[1].turret.world_builder_identity, "pe2_dorsal_gun");
    assert.equal(vehicle.ai.vehicle_crew[2].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[2].turret.world_builder_identity, "pe2_ventral_gun");
    assert.equal(vehicle.ai.vehicle_crew[3].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[3].turret.world_builder_identity, "pe2_waist_gun");
    assert.equal(vehicle.ai.turrets.length, 4);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "127mm_berezin_ub");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "762mm_shkas");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.ai.magazine.ai.capacity, 450);
    assert.equal(vehicle.ai.turrets[1].ai.heading_offset, 180);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.ai.magazine.ai.capacity, 200);
    assert.equal(vehicle.ai.turrets[2].ai.heading_offset, 180);
    assert.equal(vehicle.ai.turrets[3].ai.heading_offset, 180);
    assert.equal(vehicle.ai.turrets[3].ai.primary_weapon.ai.magazine.ai.capacity, 225);
    assert.equal(vehicle.ai.engines.length, 2);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "klimov_m105pf_engine");
    assert.equal(vehicle.ai.fuel_tanks.length, 4);
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 375);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [13, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [9, 0, 0]);
    assert.equal(inventory_count(vehicle, "bomb_fab250"), 4);
});

test("Il-2 and Pe-2 turrets each have an assigned gunner", () => {
    for (const kind of ["soviet_il_2", "soviet_pe_2"]) {
        const vehicle = spawn_vehicle(kind);
        const manned = new Set<string>();
        for (let i = 0; i < vehicle.ai.vehicle_crew.length; i++) {
            const role = vehicle.ai.vehicle_crew[i];
            if (role.is_gunner && role.turret) {
                manned.add(role.turret.world_builder_identity);
            }
        }
        for (let i = 0; i < vehicle.ai.turrets.length; i++) {
            const identity = vehicle.ai.turrets[i].world_builder_identity;
            assert.equal(manned.has(identity), true, kind + " unmanned " + identity);
        }
    }
});

test("Flakzwilling, Il-2, and Pe-2 placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_flakzwilling_43/images/flakzwilling_43_carriage.png", 140, 60, 118],
        ["code/engine/object_defs/vehicles/0_not_finished/german_flakzwilling_43/images/flakzwilling_43_turret.png", 140, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_il_2/images/soviet_il2_airframe.png", 420, 383, 304],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_il_2/images/il2_rear_gun.png", 48, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_il_2/images/il2_nose_guns.png", 64, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_pe_2/images/soviet_pe2_airframe.png", 480, 450, 332],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_pe_2/images/pe2_dorsal_gun.png", 48, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_pe_2/images/pe2_ventral_gun.png", 48, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_pe_2/images/pe2_waist_gun.png", 40, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_pe_2/images/pe2_nose_guns.png", 56, null, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/soviet_il_2/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_pe_2/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_flakzwilling_43/gimp",
    )), true);
});

test("Flakzwilling 43, Il-2, and Pe-2 stay out of squads", () => {
    const blocked = [
        "german_flakzwilling_43",
        "soviet_il_2",
        "soviet_pe_2",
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
