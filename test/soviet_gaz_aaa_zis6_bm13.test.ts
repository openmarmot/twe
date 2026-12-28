/**
 * Unfinished Soviet trucks: GAZ-AAA, ZiS-6 BZ-35, and BM-13N Katyusha
 * on ZiS-151. They build from object defs and stay out of squads.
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

test("GAZ-AAA, ZiS-6 BZ-35, BM-13N, launcher, and M-13 rocket register", () => {
    const ids = [
        "soviet_gaz_aaa",
        "soviet_zis_6_bz35",
        "soviet_bm_13n_zis_151",
        "bm_13n_zis_151_turret",
        "132mm_bm13n",
        "132mm_bm13n_magazine",
        "gaz_mm_engine",
        "zis_5_engine",
        "zis_121_engine",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_gaz_aaa"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_zis_6_bz35"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_bm_13n_zis_151"));

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "132mm_bm13n", false);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.magazine.world_builder_identity, "132mm_bm13n_magazine");
    assert.equal(gun.ai.magazine.ai.capacity, 16);
    assert.equal(gun.ai.magazine.ai.projectiles.length, 16);
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "M13_132");
    assert.equal(gun.ai.rate_of_fire, 0.55);
    assert.equal(gun.ai.reload_speed, 90);

    const rocket = projectile_by_name("M13_132");
    assert.ok(rocket);
    assert.equal(rocket.diameter, 132);
    assert.equal(rocket.contact_effect, "explosion");
    assert.equal(rocket.he_filler_grams, 4900);
    assert.equal(rocket.grain_weight, 655875);
    assert.equal(rocket.velocity, 1165);
    assert.equal(rocket.use, "ap");

    const engine = world_builder.spawn_object(world, [0, 0], "zis_121_engine", false);
    assert.equal(engine.ai.fuel_type[0], "gas_80_octane");
    assert.equal(engine.ai.max_engine_force, 93022.915);

    const gaz_engine = world_builder.spawn_object(world, [0, 0], "gaz_mm_engine", false);
    assert.equal(gaz_engine.ai.max_engine_force, 50555.932);
    const zis_engine = world_builder.spawn_object(world, [0, 0], "zis_5_engine", false);
    assert.equal(zis_engine.ai.max_engine_force, 73811.661);
});

test("GAZ-AAA builds as an unarmed closed 6x4 cargo truck", () => {
    const vehicle = spawn_vehicle("soviet_gaz_aaa");
    assert.equal(vehicle.world_builder_identity, "soviet_gaz_aaa");
    assert.equal(vehicle.name, "GAZ-AAA");
    assert.equal(vehicle.weight, 4475);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x2");
    assert.equal(vehicle.ai.max_speed, 473.9);
    assert.equal(vehicle.ai.max_offroad_speed, 196.9);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 2);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_passenger, true);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gaz_mm_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 100);
    assert.equal(vehicle.ai.engine_at_front, true);
    assert.equal(vehicle.ai.max_wheels, 6);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "gaz_aaa_chassis");
});

test("ZiS-6 BZ-35 builds as an unarmed closed fuel tanker", () => {
    const vehicle = spawn_vehicle("soviet_zis_6_bz35");
    assert.equal(vehicle.world_builder_identity, "soviet_zis_6_bz35");
    assert.equal(vehicle.name, "ZiS-6 BZ-35");
    assert.equal(vehicle.weight, 7770);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x2");
    assert.equal(vehicle.ai.max_speed, 379.1);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 2);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_passenger, true);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "zis_5_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 60);
    assert.equal(vehicle.ai.max_wheels, 6);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "zis_6_bz35_chassis");
});

test("BM-13N builds with 16-rail launcher, M-13 rockets, and 6 crew", () => {
    const vehicle = spawn_vehicle("soviet_bm_13n_zis_151");
    assert.equal(vehicle.world_builder_identity, "soviet_bm_13n_zis_151");
    assert.equal(vehicle.name, "BM-13N Katyusha");
    assert.equal(vehicle.weight, 7890);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x4");
    assert.equal(vehicle.ai.max_speed, 364.6);
    assert.equal(vehicle.ai.max_offroad_speed, 196.9);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "bm_13n_zis_151_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "132mm_bm13n");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 90);
    assert.equal(
        vehicle.ai.turrets[0].ai.primary_weapon.ai.magazine.ai.projectiles.length,
        16,
    );
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "zis_121_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 300);
    assert.equal(vehicle.ai.ammo_rack.length, 1);
    assert.equal(vehicle.ai.ammo_rack_capacity, 1);
    assert.equal(vehicle.ai.ammo_rack[0].world_builder_identity, "132mm_bm13n_magazine");
    assert.equal(vehicle.ai.ammo_rack[0].ai.projectiles[0].ai.projectile_type, "M13_132");
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "bm_13n_zis_151_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "bm_13n_launcher_rack");
});

test("GAZ-AAA, ZiS-6 BZ-35, and BM-13N placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_gaz_aaa/images/gaz_aaa_chassis.png", 160, 54, 140],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_zis_6_bz35/images/zis_6_bz35_chassis.png", 180, 58, 165],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_bm_13n_zis_151/images/bm_13n_zis_151_chassis.png", 210, 60, 189],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_bm_13n_zis_151/images/bm_13n_launcher_rack.png", 200, null, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/soviet_gaz_aaa/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_zis_6_bz35/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_bm_13n_zis_151/notes.txt",
    )), true);
});

test("GAZ-AAA, ZiS-6 BZ-35, and BM-13N stay out of squads", () => {
    const blocked = [
        "soviet_gaz_aaa",
        "soviet_zis_6_bz35",
        "soviet_bm_13n_zis_151",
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
