/**
 * Unfinished German specialty vehicles: Maus, Bergepanther, and
 * Opel Blitz ambulance. They build from object defs and stay out of squads.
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
import { squad_data } from "../code/data/game_data.js";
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

test("Maus, Bergepanther, ambulance, and MB 517 engine register", () => {
    const ids = [
        "daimler_benz_mb517_engine",
        "opel_blitz_engine",
        "german_maus",
        "maus_turret",
        "maus_hull_mg",
        "german_bergepanther",
        "bergepanther_hull_mg",
        "german_opel_blitz_ambulance",
        "128mm_pak44_l55",
        "75mm_kwk37_l24",
        "mg34",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_maus"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_bergepanther"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_opel_blitz_ambulance"));

    const world = new World();
    const engine = world_builder.spawn_object(world, [0, 0], "daimler_benz_mb517_engine", false);
    assert.equal(engine.world_builder_identity, "daimler_benz_mb517_engine");
    assert.equal(engine.ai.fuel_type[0], "diesel");
    assert.equal(engine.ai.max_engine_force, 1213422.373);
    assert.equal(engine.weight, 1800);

    const blitz = world_builder.spawn_object(world, [0, 0], "opel_blitz_engine", false);
    assert.equal(blitz.ai.fuel_type[0], "gas_80_octane");
    assert.equal(blitz.ai.max_engine_force, 68755.661);
});

test("Maus builds with 12.8 cm KwK, coaxial 7.5 cm, MG 34, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_maus");
    assert.equal(vehicle.world_builder_identity, "german_maus");
    assert.equal(vehicle.name, "Panzerkampfwagen VIII Maus");
    assert.equal(vehicle.weight, 188000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 145.8);
    assert.equal(vehicle.ai.max_offroad_speed, 72.9);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "maus_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 6);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "128mm_pak44_l55");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "75mm_kwk37_l24");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 18);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "maus_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "daimler_benz_mb517_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 2700);
    assert.equal(vehicle.ai.ammo_rack.length, 168);
    assert.equal(vehicle.ai.ammo_rack_capacity, 168);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr43_128_L55"], 36);
    assert.equal(counts["Sprgr_128_L55"], 32);
    assert.equal(counts["Sprgr_34_75_L24"], 60);
    assert.equal(counts["HL_Gr_38C_L24"], 40);
    assert.equal(mag_count(vehicle, "mg34_belt"), 4);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [200, 55, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [180, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [160, 35, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [80, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [220, 0, 250]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [200, 30, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [200, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [60, 0, 0]);
});

test("Bergepanther builds with hull MG 34, open recovery compartment, and 5 crew", () => {
    const vehicle = spawn_vehicle("german_bergepanther");
    assert.equal(vehicle.world_builder_identity, "german_bergepanther");
    assert.equal(vehicle.name, "Bergepanther");
    assert.equal(vehicle.weight, 43000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 175.0);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "bergepanther_hull_mg");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "mg34");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-30, 30]);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl230_p45_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 730);
    assert.equal(mag_count(vehicle, "mg34_belt"), 8);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 55, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [40, 30, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [40, 30, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [16, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
});

test("Opel Blitz ambulance builds unarmed with driver, medic, and patient seats", () => {
    const vehicle = spawn_vehicle("german_opel_blitz_ambulance");
    assert.equal(vehicle.world_builder_identity, "german_opel_blitz_ambulance");
    assert.equal(vehicle.name, "Opel Blitz Ambulance");
    assert.equal(vehicle.weight, 4800);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x2");
    assert.equal(vehicle.ai.max_speed, 583.3);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 8);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_passenger, true);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "opel_blitz_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 82);
    assert.equal(vehicle.ai.engine_at_front, true);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
});

test("Maus, Bergepanther, and Opel Blitz ambulance placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_maus/images/maus_chassis.png", 260, 96],
        ["code/engine/object_defs/vehicles/0_not_finished/german_maus/images/maus_turret.png", 320, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_bergepanther/images/bergepanther_chassis.png", 220, 86],
        ["code/engine/object_defs/vehicles/0_not_finished/german_opel_blitz_ambulance/images/opel_blitz_ambulance_chassis.png", 180, 59],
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
        "code/engine/object_defs/vehicles/0_not_finished/german_bergepanther/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_opel_blitz_ambulance/notes.txt",
    )), true);
});

test("Maus, Bergepanther, and Opel Blitz ambulance stay out of squads", () => {
    const blocked = [
        "german_maus",
        "german_bergepanther",
        "german_opel_blitz_ambulance",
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
