/**
 * Unfinished Soviet artillery tractors: Komintern, Voroshilovets,
 * and Ya-12. They build from object defs and stay out of squads.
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

test("Komintern, Voroshilovets, Ya-12, and tractor engines register", () => {
    const ids = [
        "kin_131hp_engine",
        "v2v_diesel_engine",
        "gmc_4_71_diesel_engine",
        "soviet_komintern",
        "komintern_wheel",
        "soviet_voroshilovets",
        "voroshilovets_wheel",
        "soviet_ya_12",
        "ya_12_wheel",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_komintern"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_voroshilovets"));
    assert.ok(NOT_FINISHED_VEHICLES.includes("soviet_ya_12"));

    const world = new World();
    const kin = world_builder.spawn_object(world, [0, 0], "kin_131hp_engine", false);
    assert.equal(kin.world_builder_identity, "kin_131hp_engine");
    assert.equal(kin.ai.fuel_type[0], "gas_80_octane");
    assert.equal(kin.ai.max_engine_force, 132456.542);
    assert.equal(kin.weight, 550);

    const v2v = world_builder.spawn_object(world, [0, 0], "v2v_diesel_engine", false);
    assert.equal(v2v.ai.fuel_type[0], "diesel");
    assert.equal(v2v.ai.max_engine_force, 379169.492);
    assert.equal(v2v.weight, 750);

    const gmc = world_builder.spawn_object(world, [0, 0], "gmc_4_71_diesel_engine", false);
    assert.equal(gmc.ai.fuel_type[0], "diesel");
    assert.equal(gmc.ai.max_engine_force, 111223.729);
    assert.equal(gmc.weight, 700);
});

test("Komintern builds as an unarmed tracked tractor with cab and cargo seats", () => {
    const vehicle = spawn_vehicle("soviet_komintern");
    assert.equal(vehicle.world_builder_identity, "soviet_komintern");
    assert.equal(vehicle.name, "Komintern");
    assert.equal(vehicle.weight, 10500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 222.4);
    assert.equal(vehicle.ai.max_offroad_speed, 102.1);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 14);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_passenger, true);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "kin_131hp_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 550);
    assert.equal(vehicle.ai.engine_at_front, true);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "komintern_chassis");
});

test("Voroshilovets builds as an unarmed heavy tracked tractor", () => {
    const vehicle = spawn_vehicle("soviet_voroshilovets");
    assert.equal(vehicle.world_builder_identity, "soviet_voroshilovets");
    assert.equal(vehicle.name, "Voroshilovets");
    assert.equal(vehicle.weight, 15500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 263.9);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 19);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "v2v_diesel_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 550);
    assert.equal(vehicle.ai.engine_at_front, true);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "voroshilovets_chassis");
});

test("Ya-12 builds as an unarmed light high-speed tracked tractor", () => {
    const vehicle = spawn_vehicle("soviet_ya_12");
    assert.equal(vehicle.world_builder_identity, "soviet_ya_12");
    assert.equal(vehicle.name, "Ya-12");
    assert.equal(vehicle.weight, 6550);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 273.4);
    assert.equal(vehicle.ai.max_offroad_speed, 116.7);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 11);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gmc_4_71_diesel_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 275);
    assert.equal(vehicle.ai.engine_at_front, true);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "ya_12_chassis");
});

test("Komintern, Voroshilovets, and Ya-12 placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_komintern/images/komintern_chassis.png", 170, 58, 151],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_voroshilovets/images/voroshilovets_chassis.png", 180, 62, 163],
        ["code/engine/object_defs/vehicles/0_not_finished/soviet_ya_12/images/ya_12_chassis.png", 150, 64, 128],
    ];
    const names = new Set<string>();
    for (let i = 0; i < sprites.length; i++) {
        const file = path.join(ROOT, sprites[i][0]);
        const info = png_info(file);
        assert.equal(info.w, sprites[i][1], sprites[i][0]);
        assert.equal(info.h, sprites[i][1], sprites[i][0]);
        assert.equal(info.color, 6, sprites[i][0] + " RGBA");
        const box = png_opaque_bbox(file);
        assert.equal(box.w, sprites[i][2], sprites[i][0] + " width");
        assert.equal(box.h, sprites[i][3], sprites[i][0] + " length");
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
        "code/engine/object_defs/vehicles/0_not_finished/soviet_komintern/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_voroshilovets/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/soviet_ya_12/notes.txt",
    )), true);
});

test("Komintern, Voroshilovets, and Ya-12 stay out of squads", () => {
    const blocked = [
        "soviet_komintern",
        "soviet_voroshilovets",
        "soviet_ya_12",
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
