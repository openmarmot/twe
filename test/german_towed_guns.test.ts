/**
 * Unfinished German towed guns: 3.7 cm PaK 36, 15 cm sIG 33, and
 * 8.8 cm Flak 18. They build from object defs and stay out of squads.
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

test("PaK 36, sIG 33, and Flak 18 register", () => {
    assert.equal(typeof OBJECT_REGISTRY["german_pak_36"], "function");
    assert.equal(typeof OBJECT_REGISTRY["pak36_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_sig_33"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sig33_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_flak_18"], "function");
    assert.equal(typeof OBJECT_REGISTRY["flak18_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["37mm_pak36"], "function");
    assert.equal(typeof OBJECT_REGISTRY["37mm_pak36_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["150mm_sig33"], "function");
    assert.equal(typeof OBJECT_REGISTRY["150mm_sig33_magazine"], "function");
    assert.equal(typeof OBJECT_REGISTRY["8.8cm_flak18"], "function");
    assert.equal(typeof OBJECT_REGISTRY["8.8cm_flak18_magazine"], "function");
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_pak_36"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_sig_33"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("german_flak_18"));
});

test("PaK 36, sIG 33, and Flak 18 guns, magazines, and projectiles", () => {
    const world = new World();
    const pak = world_builder.spawn_object(world, [0, 0], "37mm_pak36", false);
    assert.equal(pak.ai.type, "cannon");
    assert.equal(pak.ai.reload_speed, 3.5);
    assert.equal(pak.ai.magazine.world_builder_identity, "37mm_pak36_magazine");
    assert.equal(pak.ai.magazine.ai.projectiles[0].ai.projectile_type, "Pzgr_37_PaK36");

    const sig = world_builder.spawn_object(world, [0, 0], "150mm_sig33", false);
    assert.equal(sig.ai.type, "cannon");
    assert.equal(sig.ai.indirect_fire, true);
    assert.equal(sig.ai.magazine.world_builder_identity, "150mm_sig33_magazine");
    assert.equal(sig.ai.magazine.ai.projectiles[0].ai.projectile_type, "Igr_38_150");

    const flak = world_builder.spawn_object(world, [0, 0], "8.8cm_flak18", false);
    assert.equal(flak.ai.type, "cannon");
    assert.equal(flak.ai.reload_speed, 4);
    assert.equal(flak.ai.magazine.world_builder_identity, "8.8cm_flak18_magazine");
    assert.equal(flak.ai.magazine.ai.projectiles[0].ai.projectile_type, "PzGr39_88_L56");
    assert.ok(flak.ai.magazine.ai.compatible_projectiles.indexOf("PzGr40_88_L56") !== -1);
    assert.ok(flak.ai.magazine.ai.compatible_projectiles.indexOf("Sprgr_34_88_L56") !== -1);

    const ap = projectile_by_name("Pzgr_37_PaK36");
    assert.equal(ap.diameter, 37);
    assert.equal(ap.grain_weight, 10571);
    assert.equal(ap.velocity, 2477);
    assert.equal(ap["0"], 49);
    assert.equal(ap["1000"], 40);
    assert.equal(ap["2000"], 30);
    assert.equal(ap.he_filler_grams, 0);
    assert.equal(ap.contact_effect, "internal_burst");
    assert.equal(ap.use, "at");

    const apcr = projectile_by_name("Pzgr40_37_PaK36");
    assert.equal(apcr.diameter, 37);
    assert.equal(apcr.grain_weight, 5679);
    assert.equal(apcr.velocity, 3363);
    assert.equal(apcr["0"], 90);
    assert.equal(apcr["1000"], 48);
    assert.equal(apcr.projectile_material, "tungsten");
    assert.equal(apcr.he_filler_grams, 0);

    const he = projectile_by_name("Sprgr18_37");
    assert.equal(he.diameter, 37);
    assert.equal(he.grain_weight, 10031);
    assert.equal(he.velocity, 2444);
    assert.equal(he.he_filler_grams, 26);
    assert.equal(he.contact_effect, "explosion");

    const igr38 = projectile_by_name("Igr_38_150");
    const igr39 = projectile_by_name("Igr_39_HlA_150");
    assert.equal(igr38.diameter, 150);
    assert.equal(igr39.contact_effect, "Igr_39_HlA_150_HEAT");

    const pz39 = projectile_by_name("PzGr39_88_L56");
    const pz40 = projectile_by_name("PzGr40_88_L56");
    const sprgr = projectile_by_name("Sprgr_34_88_L56");
    assert.equal(pz39.diameter, 88);
    assert.equal(pz40.projectile_material, "tungsten");
    assert.equal(sprgr.contact_effect, "explosion");
});

test("german_pak_36 builds as a towed 3.7 cm gun with 70 rounds and 3 crew", () => {
    const vehicle = spawn_vehicle("german_pak_36");
    assert.equal(vehicle.world_builder_identity, "german_pak_36");
    assert.equal(vehicle.name, "3.7 cm PaK 36");
    assert.equal(vehicle.weight, 327);
    assert.equal(vehicle.is_towable, true);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.max_speed, 100);
    assert.equal(vehicle.ai.max_offroad_speed, 100);
    assert.equal(vehicle.ai.rotation_speed, 40);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_assistant_gunner, true);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "bicycle_pedals");
    assert.equal(vehicle.ai.turrets.length, 1);
    const turret = vehicle.ai.turrets[0];
    assert.equal(turret.world_builder_identity, "pak36_turret");
    assert.equal(turret.ai.primary_weapon.world_builder_identity, "37mm_pak36");
    assert.equal(turret.ai.gun_sight.world_builder_identity, "optic_zf_38");
    assert.deepEqual(turret.ai.rotation_range, [-30, 30]);
    assert.equal(turret.ai.primary_weapon_reload_speed, 3.5);
    assert.deepEqual(turret.ai.turret_armor.front, [5, 28, 0]);
    assert.equal(vehicle.ai.ammo_rack_capacity, 70);
    assert.equal(vehicle.ai.ammo_rack.length, 70);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Pzgr_37_PaK36"], 42);
    assert.equal(counts["Pzgr40_37_PaK36"], 8);
    assert.equal(counts["Sprgr18_37"], 20);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [5, 28, 0]);
});

test("german_sig_33 builds as a towed 15 cm gun with reused sIG 33 rounds", () => {
    const vehicle = spawn_vehicle("german_sig_33");
    assert.equal(vehicle.world_builder_identity, "german_sig_33");
    assert.equal(vehicle.name, "15 cm sIG 33");
    assert.equal(vehicle.weight, 1750);
    assert.equal(vehicle.is_towable, true);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.max_speed, 70);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "sig33_turret");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "150mm_sig33");
    assert.equal(vehicle.ai.turrets[0].ai.gun_sight.world_builder_identity, "optic_rbl_f16");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-6, 6]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.ai.indirect_fire, true);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [5, 18, 0]);
    assert.equal(vehicle.ai.ammo_rack_capacity, 36);
    assert.equal(vehicle.ai.ammo_rack.length, 36);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Igr_38_150"], 28);
    assert.equal(counts["Igr_39_HlA_150"], 8);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [5, 18, 0]);
});

test("german_flak_18 builds as a towed 8.8 cm gun with L/56 rounds", () => {
    const vehicle = spawn_vehicle("german_flak_18");
    assert.equal(vehicle.world_builder_identity, "german_flak_18");
    assert.equal(vehicle.name, "8.8 cm Flak 18");
    assert.equal(vehicle.weight, 5050);
    assert.equal(vehicle.is_towable, true);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.max_speed, 45);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "flak18_turret");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "8.8cm_flak18");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 16);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 4);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [10, 18, 0]);
    assert.equal(vehicle.ai.ammo_rack_capacity, 72);
    assert.equal(vehicle.ai.ammo_rack.length, 72);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_88_L56"], 44);
    assert.equal(counts["PzGr40_88_L56"], 4);
    assert.equal(counts["Sprgr_34_88_L56"], 24);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [10, 18, 0]);
});

test("German towed gun placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_pak_36/images/pak36_carriage.png", 100, 43],
        ["code/engine/object_defs/vehicles/0_not_finished/german_pak_36/images/pak36_turret.png", 80, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sig_33/images/sig33_carriage.png", 130, 55],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sig_33/images/sig33_turret.png", 90, null],
        ["code/engine/object_defs/vehicles/0_not_finished/german_flak_18/images/flak18_carriage.png", 140, 115],
        ["code/engine/object_defs/vehicles/0_not_finished/german_flak_18/images/flak18_turret.png", 160, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/german_pak_36/note.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_sig_33/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_flak_18/notes.txt",
    )), true);
});

test("German towed guns stay out of squads", () => {
    const blocked = [
        "german_pak_36",
        "german_sig_33",
        "german_flak_18",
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
