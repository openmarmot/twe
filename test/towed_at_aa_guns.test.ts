/**
 * Unfinished towed guns: US 37 mm M3, 40 mm Bofors M1, and
 * Soviet 152 mm ML-20. They build from object defs and stay out of squads.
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

test("37 mm M3, 40 mm Bofors, and ML-20 guns, magazines, and projectiles register", () => {
    const ids = [
        "37mm_m3",
        "37mm_m3_magazine",
        "40mm_bofors_m1",
        "40mm_bofors_m1_magazine",
        "152mm_ml20",
        "152mm_ml20_magazine",
        "american_37mm_m3",
        "american_37mm_m3_turret",
        "american_37mm_m3_wheel",
        "american_bofors_40mm",
        "american_bofors_40mm_turret",
        "american_bofors_40mm_wheel",
        "soviet_ml_20",
        "soviet_ml_20_turret",
        "soviet_ml_20_wheel",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "american_37mm_m3",
        "american_bofors_40mm",
        "soviet_ml_20",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const gun37 = world_builder.spawn_object(world, [0, 0], "37mm_m3", false);
    assert.equal(gun37.ai.magazine.world_builder_identity, "37mm_m3_magazine");
    assert.equal(gun37.ai.magazine.ai.projectiles[0].ai.projectile_type, "M51B1_37");
    assert.equal(gun37.ai.reload_speed, 3);
    assert.deepEqual(gun37.ai.magazine.ai.compatible_projectiles, ["M51B1_37", "M63_37"]);

    const gun40 = world_builder.spawn_object(world, [0, 0], "40mm_bofors_m1", false);
    assert.equal(gun40.ai.type, "automatic cannon");
    assert.equal(gun40.ai.rate_of_fire, 0.5);
    assert.equal(gun40.ai.magazine.world_builder_identity, "40mm_bofors_m1_magazine");
    assert.equal(gun40.ai.magazine.ai.capacity, 4);
    assert.equal(gun40.ai.magazine.ai.projectiles[0].ai.projectile_type, "MkII_40_Bofors");

    const gun152 = world_builder.spawn_object(world, [0, 0], "152mm_ml20", false);
    assert.equal(gun152.ai.magazine.world_builder_identity, "152mm_ml20_magazine");
    assert.equal(gun152.ai.magazine.ai.projectiles[0].ai.projectile_type, "OF_540_152");
    assert.equal(gun152.ai.reload_speed, 17);
    assert.equal(gun152.ai.indirect_fire, true);
    assert.deepEqual(gun152.ai.magazine.ai.compatible_projectiles, ["OF_540_152", "BR_540_152"]);

    const ap37 = projectile_by_name("M51B1_37");
    const he37 = projectile_by_name("M63_37");
    assert.equal(ap37.diameter, 37);
    assert.equal(ap37.velocity, 2900);
    assert.equal(ap37["0"], 75);
    assert.equal(he37.he_filler_grams, 39);

    const he40 = projectile_by_name("MkII_40_Bofors");
    const ap40 = projectile_by_name("M81A1_40");
    assert.equal(he40.diameter, 40);
    assert.equal(he40.grain_weight, 13889);
    assert.equal(he40.velocity, 2890);
    assert.equal(he40.he_filler_grams, 68);
    assert.equal(he40.contact_effect, "explosion");
    assert.equal(ap40.diameter, 40);
    assert.equal(ap40.grain_weight, 13735);
    assert.equal(ap40.velocity, 2871);
    assert.equal(ap40["0"], 69);
    assert.equal(ap40["1000"], 49);
    assert.equal(ap40["2000"], 42);
    assert.equal(ap40.he_filler_grams, 0);

    const he152 = projectile_by_name("OF_540_152");
    const ap152 = projectile_by_name("BR_540_152");
    assert.equal(he152.diameter, 152);
    assert.equal(he152.he_filler_grams, 6000);
    assert.equal(ap152["0"], 124);
    assert.equal(ap152.use, "at");

    let mkii = 0;
    let m81 = 0;
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === "MkII_40_Bofors") {
            mkii += 1;
        }
        if (projectile_data[i].name === "M81A1_40") {
            m81 += 1;
        }
    }
    assert.equal(mkii, 1);
    assert.equal(m81, 1);
});

test("37 mm Gun M3 builds as a towed AT gun with shield, 72 rounds, and 3 crew", () => {
    const vehicle = spawn_vehicle("american_37mm_m3");
    assert.equal(vehicle.world_builder_identity, "american_37mm_m3");
    assert.equal(vehicle.name, "37 mm Gun M3");
    assert.equal(vehicle.weight, 414);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.is_towable, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.max_speed, 94);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_assistant_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "american_37mm_m3_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-30, 30]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "37mm_m3");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 3);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "bicycle_pedals");
    assert.equal(vehicle.ai.ammo_rack.length, 72);
    assert.equal(vehicle.ai.ammo_rack_capacity, 72);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M51B1_37"], 48);
    assert.equal(counts["M63_37"], 24);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [6.4, 28, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [6.4, 28, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "american_37mm_m3_carriage");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "american_37mm_m3_turret");
});

test("40 mm Bofors M1 builds as a towed AA gun with 160 rounds and 360 traverse", () => {
    const vehicle = spawn_vehicle("american_bofors_40mm");
    assert.equal(vehicle.world_builder_identity, "american_bofors_40mm");
    assert.equal(vehicle.name, "40 mm Gun M1 Bofors");
    assert.equal(vehicle.weight, 2680);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.max_speed, 58);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "american_bofors_40mm_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 20);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "40mm_bofors_m1");
    assert.equal(vehicle.ai.ammo_rack.length, 40);
    assert.equal(vehicle.ai.ammo_rack_capacity, 40);
    const counts = rack_counts(vehicle);
    assert.equal(counts["MkII_40_Bofors"], 32);
    assert.equal(counts["M81A1_40"], 8);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "american_bofors_40mm_carriage");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "american_bofors_40mm_turret");
});

test("152 mm ML-20 builds as a towed gun-howitzer with shield, 45 rounds, and indirect fire", () => {
    const vehicle = spawn_vehicle("soviet_ml_20");
    assert.equal(vehicle.world_builder_identity, "soviet_ml_20");
    assert.equal(vehicle.name, "152 mm Gun-Howitzer ML-20");
    assert.equal(vehicle.weight, 7270);
    assert.equal(vehicle.ai.is_towed_gun, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.max_speed, 42);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "soviet_ml_20_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-29, 29]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "152mm_ml20");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.ai.indirect_fire, true);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 17);
    assert.equal(vehicle.ai.ammo_rack.length, 45);
    assert.equal(vehicle.ai.ammo_rack_capacity, 45);
    const counts = rack_counts(vehicle);
    assert.equal(counts["OF_540_152"], 32);
    assert.equal(counts["BR_540_152"], 13);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [7, 12, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [7, 12, 0]);
    assert.equal(vehicle.image_list[0], "soviet_ml_20_carriage");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "soviet_ml_20_turret");
});

test("Towed AT/AA placeholder sprites match width scale and stay unique", () => {
    const sprites: [string, number, number | null, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/american_37mm_m3/images/american_37mm_m3_carriage.png", 120, 42, 104],
        ["code/engine/object_defs/vehicles/0_not_finished/american_37mm_m3/images/american_37mm_m3_turret.png", 90, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_bofors_40mm/images/american_bofors_40mm_carriage.png", 160, 48, 145],
        ["code/engine/object_defs/vehicles/0_not_finished/american_bofors_40mm/images/american_bofors_40mm_turret.png", 110, null, null],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_ml_20/images/soviet_ml_20_carriage.png", 210, 62, 191],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_ml_20/images/soviet_ml_20_turret.png", 170, null, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/american_37mm_m3/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_bofors_40mm/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_ml_20/notes.txt",
    )), true);
});

test("Towed AT/AA guns stay out of squads", () => {
    const blocked = [
        "american_37mm_m3",
        "american_bofors_40mm",
        "soviet_ml_20",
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
