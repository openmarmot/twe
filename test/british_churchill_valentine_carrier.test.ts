/**
 * Unfinished British infantry tanks and carrier: Churchill Mk IV,
 * Valentine Mk III, and Universal Carrier. They build from object defs
 * and stay out of squads.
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

test("British 6-pdr, 2-pdr, Bren, engines, and projectiles register", () => {
    const ids = [
        "bedford_twin_six_engine",
        "aec_a190_diesel_engine",
        "ford_flathead_v8_engine",
        "churchill_iv_wheel",
        "valentine_iii_wheel",
        "universal_carrier_wheel",
        "besa_792mm",
        "besa_792mm_belt",
        "bren_303",
        "bren_303_magazine",
        "57mm_6pdr",
        "57mm_6pdr_magazine",
        "40mm_2pdr",
        "40mm_2pdr_magazine",
        "british_churchill_iv",
        "churchill_iv_turret",
        "churchill_iv_hull_mg",
        "british_valentine_iii",
        "valentine_iii_turret",
        "british_universal_carrier",
        "universal_carrier_bren",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }

    const world = new World();
    const gun6 = world_builder.spawn_object(world, [0, 0], "57mm_6pdr", false);
    assert.equal(gun6.ai.magazine.world_builder_identity, "57mm_6pdr_magazine");
    assert.equal(gun6.ai.magazine.ai.projectiles[0].ai.projectile_type, "APCBC_57_6pdr");
    assert.equal(gun6.ai.reload_speed, 5);

    const gun2 = world_builder.spawn_object(world, [0, 0], "40mm_2pdr", false);
    assert.equal(gun2.ai.magazine.world_builder_identity, "40mm_2pdr_magazine");
    assert.equal(gun2.ai.magazine.ai.projectiles[0].ai.projectile_type, "APCBC_40_2pdr");
    assert.equal(gun2.ai.reload_speed, 4);

    const bren = world_builder.spawn_object(world, [0, 0], "bren_303", false);
    assert.equal(bren.ai.magazine.world_builder_identity, "bren_303_magazine");
    assert.equal(bren.ai.magazine.ai.projectiles[0].ai.projectile_type, ".303_british");
    assert.equal(bren.ai.magazine.ai.capacity, 30);

    const bedford = world_builder.spawn_object(world, [0, 0], "bedford_twin_six_engine", false);
    const aec = world_builder.spawn_object(world, [0, 0], "aec_a190_diesel_engine", false);
    const ford = world_builder.spawn_object(world, [0, 0], "ford_flathead_v8_engine", false);
    assert.equal(bedford.ai.max_engine_force, 353891.525);
    assert.equal(aec.ai.max_engine_force, 132449.247);
    assert.equal(ford.ai.max_engine_force, 85944.068);
    assert.deepEqual(aec.ai.fuel_type, ["diesel"]);

    const apcbc6 = projectile_by_name("APCBC_57_6pdr");
    const apds6 = projectile_by_name("APDS_57_6pdr");
    const he6 = projectile_by_name("HE_57_6pdr");
    const apcbc2 = projectile_by_name("APCBC_40_2pdr");
    const he2 = projectile_by_name("HE_40_2pdr");
    const ball = projectile_by_name(".303_british");
    assert.equal(apcbc6["0"], 115);
    assert.equal(apcbc6["1000"], 102);
    assert.equal(apcbc6["2000"], 86);
    assert.equal(apcbc6.velocity, 2723);
    assert.equal(apcbc6.he_filler_grams, 0);
    assert.equal(apds6["0"], 170);
    assert.equal(apds6["1000"], 154);
    assert.equal(apds6["2000"], 138);
    assert.equal(apds6.projectile_material, "tungsten");
    assert.equal(he6.he_filler_grams, 270);
    assert.equal(he6.velocity, 2690);
    assert.equal(apcbc2["0"], 74);
    assert.equal(apcbc2["1000"], 67);
    assert.equal(apcbc2["2000"], 55);
    assert.equal(he2.he_filler_grams, 85);
    assert.equal(ball.diameter, 7.7);
});

test("Churchill Mk IV builds with 6-pdr, Besa MGs, ammo, and crew", () => {
    const vehicle = spawn_vehicle("british_churchill_iv");
    assert.equal(vehicle.world_builder_identity, "british_churchill_iv");
    assert.equal(vehicle.name, "Churchill Mk IV");
    assert.equal(vehicle.weight, 39600);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 182.3);
    assert.equal(vehicle.ai.max_offroad_speed, 94.8);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "churchill_iv_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "57mm_6pdr");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "churchill_iv_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "bedford_twin_six_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 84);
    assert.equal(vehicle.ai.ammo_rack_capacity, 84);
    const counts = rack_counts(vehicle);
    assert.equal(counts["APCBC_57_6pdr"], 50);
    assert.equal(counts["HE_57_6pdr"], 26);
    assert.equal(counts["APDS_57_6pdr"], 8);
    assert.equal(mag_count(vehicle, "besa_792mm_belt"), 42);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [102, 4, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [76, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [51, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [89, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [89, 0, 0]);
});

test("Valentine Mk III builds with 2-pdr, coaxial Besa, ammo, and crew", () => {
    const vehicle = spawn_vehicle("british_valentine_iii");
    assert.equal(vehicle.world_builder_identity, "british_valentine_iii");
    assert.equal(vehicle.name, "Valentine Mk III");
    assert.equal(vehicle.weight, 17000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 175.0);
    assert.equal(vehicle.ai.max_offroad_speed, 116.7);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "valentine_iii_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 18);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "40mm_2pdr");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "aec_a190_diesel_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 60);
    assert.equal(vehicle.ai.ammo_rack_capacity, 60);
    const counts = rack_counts(vehicle);
    assert.equal(counts["APCBC_40_2pdr"], 48);
    assert.equal(counts["HE_40_2pdr"], 12);
    assert.equal(mag_count(vehicle, "besa_792mm_belt"), 14);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [60, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [60, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [60, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [65, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [60, 0, 0]);
});

test("Universal Carrier builds with Bren, open top, and 4 seats", () => {
    const vehicle = spawn_vehicle("british_universal_carrier");
    assert.equal(vehicle.world_builder_identity, "british_universal_carrier");
    assert.equal(vehicle.name, "Universal Carrier");
    assert.equal(vehicle.weight, 4000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 350.0);
    assert.equal(vehicle.ai.max_offroad_speed, 182.3);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_passenger, true);
    assert.equal(vehicle.ai.vehicle_crew[3].is_passenger, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "universal_carrier_bren");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "bren_303");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "ford_flathead_v8_engine");
    assert.equal(mag_count(vehicle, "bren_303_magazine"), 25);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [11, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [8, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [8, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [7, 0, 0]);
});

test("British infantry tank and carrier placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/british_churchill_iv/images/churchill_iv_chassis.png", 220, 85],
        ["code/engine/object_defs/vehicles/0_not_finished/british_churchill_iv/images/churchill_iv_turret.png", 200, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_valentine_iii/images/valentine_iii_chassis.png", 180, 69],
        ["code/engine/object_defs/vehicles/0_not_finished/british_valentine_iii/images/valentine_iii_turret.png", 160, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_universal_carrier/images/universal_carrier_chassis.png", 120, 54],
        ["code/engine/object_defs/vehicles/0_not_finished/british_universal_carrier/images/universal_carrier_bren.png", 36, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/british_churchill_iv/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_valentine_iii/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_universal_carrier/notes.txt",
    )), true);
});

test("British infantry tanks and carrier stay out of squads and on the WIP list", () => {
    const blocked = [
        "british_churchill_iv",
        "british_valentine_iii",
        "british_universal_carrier",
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
