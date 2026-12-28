/**
 * Unfinished US light / recon vehicles: M5A1 Stuart, M8 Greyhound,
 * and Willys MB. They build from object defs and stay out of squads.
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

test("Stuart, Greyhound, and Willys guns, engines, magazines, and projectiles register", () => {
    const ids = [
        "cadillac_twin_44t24_engine",
        "hercules_jxd_engine",
        "willys_l134_engine",
        "sherman_wheel",
        "m1919a4",
        "m1919a4_belt",
        "m2_browning",
        "m2_browning_belt",
        "37mm_m6",
        "37mm_m6_magazine",
        "american_m5a1_stuart",
        "m5a1_stuart_turret",
        "m5a1_stuart_hull_mg",
        "m5a1_stuart_aa_mg",
        "american_m8_greyhound",
        "m8_greyhound_turret",
        "m8_greyhound_aa_mg",
        "american_willys_mb",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "american_m5a1_stuart",
        "american_m8_greyhound",
        "american_willys_mb",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "37mm_m6", false);
    assert.equal(gun.ai.magazine.world_builder_identity, "37mm_m6_magazine");
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "M51B1_37");
    assert.equal(gun.ai.reload_speed, 12);
    const m1919 = world_builder.spawn_object(world, [0, 0], "m1919a4", false);
    assert.equal(m1919.ai.magazine.world_builder_identity, "m1919a4_belt");
    const m2 = world_builder.spawn_object(world, [0, 0], "m2_browning", false);
    assert.equal(m2.ai.magazine.world_builder_identity, "m2_browning_belt");

    const hercules = world_builder.spawn_object(world, [0, 0], "hercules_jxd_engine", false);
    const willys = world_builder.spawn_object(world, [0, 0], "willys_l134_engine", false);
    const cadillac = world_builder.spawn_object(world, [0, 0], "cadillac_twin_44t24_engine", false);
    assert.equal(hercules.ai.max_engine_force, 111223.051);
    assert.equal(willys.ai.max_engine_force, 60667.119);
    assert.equal(cadillac.ai.max_engine_force, 299280.949);

    const ap = projectile_by_name("M51B1_37");
    const he = projectile_by_name("M63_37");
    assert.equal(ap["0"], 75);
    assert.equal(ap["1000"], 65);
    assert.equal(ap["2000"], 53);
    assert.equal(ap.diameter, 37);
    assert.equal(ap.he_filler_grams, 0);
    assert.equal(ap.velocity, 2900);
    assert.equal(he.he_filler_grams, 39);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.velocity, 2598);
});

test("M5A1 Stuart builds with enclosed turret, 37 mm M6, three .30s, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m5a1_stuart");
    assert.equal(vehicle.world_builder_identity, "american_m5a1_stuart");
    assert.equal(vehicle.name, "M5A1 Stuart");
    assert.equal(vehicle.weight, 15200);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 422.9);
    assert.equal(vehicle.ai.max_offroad_speed, 255.2);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m5a1_stuart_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "37mm_m6");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 12);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m5a1_stuart_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[2].world_builder_identity, "m5a1_stuart_aa_mg");
    assert.equal(vehicle.ai.turrets[2].ai.primary_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "cadillac_twin_44t24_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 405);
    assert.equal(vehicle.ai.ammo_rack.length, 147);
    assert.equal(vehicle.ai.ammo_rack_capacity, 147);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M51B1_37"], 88);
    assert.equal(counts["M63_37"], 59);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 27);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 0);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [44, 15, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [29, 48, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [29, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [51, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [13, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [32, 0, 0]);
    assert.equal(vehicle.image_list[0], "m5a1_stuart_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m5a1_stuart_turret");
});

test("M8 Greyhound builds with open turret, 37 mm M6, coax .30, .50 ring, ammo, and crew", () => {
    const vehicle = spawn_vehicle("american_m8_greyhound");
    assert.equal(vehicle.world_builder_identity, "american_m8_greyhound");
    assert.equal(vehicle.name, "M8 Greyhound");
    assert.equal(vehicle.weight, 7890);
    assert.equal(vehicle.ai.drivetrain, "wheeled_8x8");
    assert.equal(vehicle.ai.max_speed, 648.9);
    assert.equal(vehicle.ai.max_offroad_speed, 364.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "m8_greyhound_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 12);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "37mm_m6");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "m1919a4");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "m8_greyhound_aa_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m2_browning");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "hercules_jxd_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 200);
    assert.equal(vehicle.ai.ammo_rack.length, 80);
    assert.equal(vehicle.ai.ammo_rack_capacity, 80);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M51B1_37"], 48);
    assert.equal(counts["M63_37"], 32);
    assert.equal(mag_count(vehicle, "m1919a4_belt"), 6);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 4);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [16, 30, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [19, 45, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [9.5, 22, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [9.5, 22, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [25, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [19, 18, 0]);
    assert.equal(vehicle.image_list[0], "m8_greyhound_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "m8_greyhound_turret");
});

test("Willys MB builds as an unarmed open 4x4 with four visible seats", () => {
    const vehicle = spawn_vehicle("american_willys_mb");
    assert.equal(vehicle.world_builder_identity, "american_willys_mb");
    assert.equal(vehicle.name, "Willys MB");
    assert.equal(vehicle.weight, 1475);
    assert.equal(vehicle.ai.drivetrain, "wheeled_4x4");
    assert.equal(vehicle.ai.max_speed, 765.6);
    assert.equal(vehicle.ai.max_offroad_speed, 328.1);
    assert.equal(vehicle.ai.requires_afv_training, false);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 0);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "willys_l134_engine");
    assert.equal(vehicle.ai.fuel_tanks[0].volume, 57);
    for (let i = 0; i < vehicle.ai.vehicle_crew.length; i++) {
        assert.equal(vehicle.ai.vehicle_crew[i].seat_visible, true);
    }
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [0, 0, 0]);
    assert.equal(vehicle.image_list[0], "willys_mb_chassis");
});

test("Stuart, Greyhound, and Willys placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/american_m5a1_stuart/images/m5a1_stuart_chassis.png", 150, 60],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m5a1_stuart/images/m5a1_stuart_turret.png", 120, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m8_greyhound/images/m8_greyhound_chassis.png", 160, 66],
        ["code/engine/object_defs/vehicles/0_not_finished/american_m8_greyhound/images/m8_greyhound_turret.png", 130, null],
        ["code/engine/object_defs/vehicles/0_not_finished/american_willys_mb/images/willys_mb_chassis.png", 110, 41],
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
        "code/engine/object_defs/vehicles/0_not_finished/american_m5a1_stuart/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_m8_greyhound/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/american_willys_mb/notes.txt",
    )), true);
});

test("Stuart, Greyhound, and Willys stay out of squads", () => {
    const blocked = [
        "american_m5a1_stuart",
        "american_m8_greyhound",
        "american_willys_mb",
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
