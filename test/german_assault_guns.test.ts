/**
 * Unfinished German heavy assault guns: Sturmtiger, Sturmpanzer IV
 * Brummbär, and Grille Ausf. H. They build from object defs and stay
 * out of squads.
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

test("Sturmtiger, Brummbär, and Grille Ausf. H register", () => {
    assert.equal(typeof OBJECT_REGISTRY["german_sturmtiger"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sturmtiger_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sturmtiger_hull_mg"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_sturmpanzer_iv"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sturmpanzer_iv_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sturmpanzer_iv_hull_mg"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_grille_ausf_h"], "function");
    assert.equal(typeof OBJECT_REGISTRY["grille_ausf_h_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["380mm_rw61"], "function");
    assert.equal(typeof OBJECT_REGISTRY["380mm_rw61_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["150mm_stuh43"], "function");
    assert.equal(typeof OBJECT_REGISTRY["150mm_stuh43_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["150mm_sig33"], "function");
    assert.equal(typeof OBJECT_REGISTRY["150mm_sig33_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["praga_epa_engine"], "function");
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_sturmtiger"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_sturmpanzer_iv"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_grille_ausf_h"));
});

test("38 cm RW 61 and 15 cm StuH 43 / sIG 33 guns, magazines, and projectiles", () => {
    const world = new World();
    const rw61 = world_builder.spawn_object(world, [0, 0], "380mm_rw61", false);
    assert.equal(rw61.ai.type, "cannon");
    assert.equal(rw61.ai.reload_speed, 90);
    assert.equal(rw61.ai.magazine.world_builder_identity, "380mm_rw61_magazine");
    assert.equal(rw61.ai.magazine.ai.projectiles[0].ai.projectile_type, "R_Sprgr_4581_380");

    const stuh = world_builder.spawn_object(world, [0, 0], "150mm_stuh43", false);
    assert.equal(stuh.ai.type, "cannon");
    assert.equal(stuh.ai.reload_speed, 22);
    assert.equal(stuh.ai.indirect_fire, true);
    assert.equal(stuh.ai.magazine.world_builder_identity, "150mm_stuh43_magazine");
    assert.equal(stuh.ai.magazine.ai.projectiles[0].ai.projectile_type, "Igr_38_150");
    assert.ok(stuh.ai.magazine.ai.compatible_guns.indexOf("150mm_sig33") !== -1);

    const sig = world_builder.spawn_object(world, [0, 0], "150mm_sig33", false);
    assert.equal(sig.ai.type, "cannon");
    assert.equal(sig.ai.reload_speed, 22);
    assert.equal(sig.ai.magazine.world_builder_identity, "150mm_sig33_magazine");
    assert.equal(sig.ai.magazine.ai.projectiles[0].ai.projectile_type, "Igr_38_150");
    assert.ok(sig.ai.magazine.ai.compatible_guns.indexOf("150mm_stuh43") !== -1);

    const rocket = projectile_by_name("R_Sprgr_4581_380");
    const he = projectile_by_name("Igr_38_150");
    const heat = projectile_by_name("Igr_39_HlA_150");
    const jet = projectile_by_name("Igr_39_HlA_150_HEAT");
    const of540 = projectile_by_name("OF_540_152");
    assert.ok(rocket);
    assert.ok(he);
    assert.ok(heat);
    assert.ok(jet);
    assert.equal(rocket.diameter, 380);
    assert.equal(rocket.grain_weight, 5324164);
    assert.equal(rocket.velocity, 820);
    assert.equal(rocket.contact_effect, "explosion");
    assert.equal(rocket.he_filler_grams, 125000);
    assert.ok(rocket.he_filler_grams > of540.he_filler_grams);
    assert.ok(rocket.explosion_radius > of540.explosion_radius);
    assert.equal(he.diameter, 150);
    assert.equal(he.grain_weight, 586430);
    assert.equal(he.velocity, 787);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.he_filler_grams, 8500);
    assert.ok(he.he_filler_grams > of540.he_filler_grams);
    assert.equal(heat.diameter, 150);
    assert.equal(heat.grain_weight, 389667);
    assert.equal(heat.velocity, 919);
    assert.equal(heat.contact_effect, "Igr_39_HlA_150_HEAT");
    assert.equal(heat["0"], 190);
    assert.equal(heat["500"], 190);
    assert.equal(heat["4000"], 190);
    assert.equal(jet["0"], 190);
    assert.equal(jet.contact_effect, "none");
});

test("Sturmtiger builds with RW 61, bow MG 34, 14 rockets, and 5 crew", () => {
    const vehicle = spawn_vehicle("german_sturmtiger");
    assert.equal(vehicle.world_builder_identity, "german_sturmtiger");
    assert.equal(vehicle.name, "Sturmtiger");
    assert.equal(vehicle.weight, 65000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[1].turret.world_builder_identity, "sturmtiger_hull_mg");
    assert.equal(vehicle.ai.vehicle_crew[2].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_commander, true);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "sturmtiger_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "380mm_rw61");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 90);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl230_p45_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 540);
    assert.equal(vehicle.ai.ammo_rack.length, 14);
    assert.equal(vehicle.ai.ammo_rack_capacity, 14);
    const counts = rack_counts(vehicle);
    assert.equal(counts["R_Sprgr_4581_380"], 14);
    assert.equal(belt_count(vehicle), 3);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [100, 25, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [62, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [82, 9, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [150, 47, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [82, 20, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [40, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [150, 0, 0]);
});

test("Sturmpanzer IV Brummbär builds with StuH 43, casemate MG, and 5 crew", () => {
    const vehicle = spawn_vehicle("german_sturmpanzer_iv");
    assert.equal(vehicle.world_builder_identity, "german_sturmpanzer_iv");
    assert.equal(vehicle.name, "Sturmpanzer IV Brummbär");
    assert.equal(vehicle.weight, 28200);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[3].turret.world_builder_identity, "sturmpanzer_iv_hull_mg");
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "sturmpanzer_iv_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "150mm_stuh43");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 22);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl120_trm_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 470);
    assert.equal(vehicle.ai.ammo_rack.length, 38);
    assert.equal(vehicle.ai.ammo_rack_capacity, 38);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Igr_38_150"], 30);
    assert.equal(counts["Igr_39_HlA_150"], 8);
    assert.equal(belt_count(vehicle), 4);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 12, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [30, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [20, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [15, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [100, 40, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [50, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [100, 40, 0]);
});

test("Grille Ausf. H builds with sIG 33, open top, and 4 crew", () => {
    const vehicle = spawn_vehicle("german_grille_ausf_h");
    assert.equal(vehicle.world_builder_identity, "german_grille_ausf_h");
    assert.equal(vehicle.name, "Grille Ausf. H");
    assert.equal(vehicle.weight, 11500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 255.2);
    assert.equal(vehicle.ai.max_offroad_speed, 102.1);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[0].seat_visible, false);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[1].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[2].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[3].is_assistant_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[3].seat_visible, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "grille_ausf_h_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-5, 5]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "150mm_sig33");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 22);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "praga_epa_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 220);
    assert.equal(vehicle.ai.ammo_rack.length, 15);
    assert.equal(vehicle.ai.ammo_rack_capacity, 15);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Igr_38_150"], 12);
    assert.equal(counts["Igr_39_HlA_150"], 3);
    assert.equal(belt_count(vehicle), 0);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [15, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [15, 16, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [25, 12, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [25, 12, 15]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
});

test("German assault gun placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_sturmtiger/images/sturmtiger_chassis.png", 200, 94],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sturmtiger/images/sturmtiger_gun.png", 160, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sturmpanzer_iv/images/sturmpanzer_iv_chassis.png", 180, 76],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sturmpanzer_iv/images/sturmpanzer_iv_gun.png", 150, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_grille_ausf_h/images/grille_ausf_h_chassis.png", 150, 57],
        ["code/engine/object_defs/vehicles/0_not_finished/german_grille_ausf_h/images/grille_ausf_h_gun.png", 140, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/german_sturmtiger/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_sturmpanzer_iv/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_grille_ausf_h/notes.txt",
    )), true);
});

test("German assault guns stay out of squads", () => {
    const blocked = [
        "german_sturmtiger",
        "german_sturmpanzer_iv",
        "german_grille_ausf_h",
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
