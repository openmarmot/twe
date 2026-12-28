/**
 * Unfinished British vehicles: Churchill Mk VII, 17-pdr SP Achilles,
 * and Archer. They build from object defs and stay out of squads.
 * Archer's 17-pdr faces 180 degrees aft with an 11 degree traverse arc.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

import { AIHumanVehicleGunner } from "../code/ai/ai_human_vehicle_gunner.js";
import * as log from "../code/engine/log.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { NOT_FINISHED_VEHICLES } from "../code/engine/object_defs/vehicles/register_vehicles.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { squad_data } from "../code/data/game_data.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function spawn_vehicle(kind: string): any {
    const world = new World();
    const vehicle = world_builder.spawn_object(world, [0, 0], kind, false);
    vehicle.world_coords = [0, 0];
    vehicle.rotation_angle = 0;
    for (const turret of vehicle.ai.turrets) {
        turret.ai.sync_to_vehicle();
    }
    return vehicle;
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

function make_gunner(): AIHumanVehicleGunner {
    return new AIHumanVehicleGunner({ ai: { memory: {} } });
}

test("Churchill VII, Achilles, Archer, and their engines register", () => {
    const ids = [
        "bedford_twin_six_engine",
        "gm_6046_diesel_engine",
        "gmc_6_71_diesel_engine",
        "churchill_vii_wheel",
        "achilles_wheel",
        "archer_wheel",
        "75mm_oqf_mkv",
        "76mm_17pdr",
        "besa_792mm",
        "m2_browning",
        "british_churchill_vii",
        "churchill_vii_turret",
        "churchill_vii_hull_mg",
        "british_achilles",
        "achilles_turret",
        "achilles_aa_mg",
        "british_archer",
        "archer_turret",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "british_churchill_vii",
        "british_achilles",
        "british_archer",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const bedford = world_builder.spawn_object(world, [0, 0], "bedford_twin_six_engine", false);
    const gm6046 = world_builder.spawn_object(world, [0, 0], "gm_6046_diesel_engine", false);
    const gmc671 = world_builder.spawn_object(world, [0, 0], "gmc_6_71_diesel_engine", false);
    assert.equal(bedford.ai.max_engine_force, 353891.525);
    assert.equal(gm6046.ai.max_engine_force, 414558.644);
    assert.equal(gmc671.ai.max_engine_force, 194134.780);
    assert.deepEqual(bedford.ai.fuel_type, ["gas_80_octane"]);
    assert.deepEqual(gm6046.ai.fuel_type, ["diesel"]);
    assert.deepEqual(gmc671.ai.fuel_type, ["diesel"]);
});

test("Churchill Mk VII builds with OQF 75 mm, Besa MGs, ammo, and crew", () => {
    const vehicle = spawn_vehicle("british_churchill_vii");
    assert.equal(vehicle.world_builder_identity, "british_churchill_vii");
    assert.equal(vehicle.name, "Churchill Mk VII");
    assert.equal(vehicle.weight, 40600);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 153.1);
    assert.equal(vehicle.ai.max_offroad_speed, 94.8);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "churchill_vii_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 24);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_oqf_mkv");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 6);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "churchill_vii_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "besa_792mm");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "bedford_twin_six_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 84);
    assert.equal(vehicle.ai.ammo_rack_capacity, 84);
    const counts = rack_counts(vehicle);
    assert.equal(counts["M61_75"], 34);
    assert.equal(counts["M48_75"], 50);
    assert.equal(mag_count(vehicle, "besa_792mm_belt"), 32);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [152, 4, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [95, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [51, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [152, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [95, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.rear, [95, 0, 0]);
});

test("17-pdr SP Achilles builds with 17-pdr, open turret, pintle .50, and 5 crew", () => {
    const vehicle = spawn_vehicle("british_achilles");
    assert.equal(vehicle.world_builder_identity, "british_achilles");
    assert.equal(vehicle.name, "17-pdr SP Achilles");
    assert.equal(vehicle.weight, 29600);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 350.0);
    assert.equal(vehicle.ai.max_offroad_speed, 196.9);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "achilles_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 7);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "76mm_17pdr");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 8);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "achilles_aa_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "m2_browning");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gm_6046_diesel_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 50);
    assert.equal(vehicle.ai.ammo_rack_capacity, 50);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Shot_Mk8_17pdr"], 28);
    assert.equal(counts["Shell_Mk1T_17pdr"], 17);
    assert.equal(counts["Shot_Mk1_APDS_17pdr"], 5);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 5);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50.8, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.front, [38.1, 55, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor.left, [19.1, 38, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [57, 45, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [25.4, 15, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
});

test("Archer builds with a rear-facing 17-pdr, 4 crew, and no MG", () => {
    const vehicle = spawn_vehicle("british_archer");
    assert.equal(vehicle.world_builder_identity, "british_archer");
    assert.equal(vehicle.name, "Archer");
    assert.equal(vehicle.weight, 16300);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 233.3);
    assert.equal(vehicle.ai.max_offroad_speed, 102.1);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    const turret = vehicle.ai.turrets[0];
    assert.equal(turret.world_builder_identity, "archer_turret");
    assert.equal(turret.ai.vehicle_mount_side, "rear");
    assert.equal(turret.ai.heading_offset, 180);
    assert.deepEqual(turret.ai.rotation_range, [-11, 11]);
    assert.equal(turret.ai.rotation_speed, 5);
    assert.equal(turret.ai.primary_weapon.world_builder_identity, "76mm_17pdr");
    assert.equal(turret.ai.coaxial_weapon, null);
    assert.equal(turret.ai.primary_weapon_reload_speed, 8);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "gmc_6_71_diesel_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 39);
    assert.equal(vehicle.ai.ammo_rack_capacity, 39);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Shot_Mk8_17pdr"], 23);
    assert.equal(counts["Shell_Mk1T_17pdr"], 12);
    assert.equal(counts["Shot_Mk1_APDS_17pdr"], 4);
    assert.equal(mag_count(vehicle, "besa_792mm_belt"), 0);
    assert.equal(mag_count(vehicle, "m2_browning_belt"), 0);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [20, 20, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [14, 60, 0]);
    assert.deepEqual(turret.ai.turret_armor.front, [20, 23, 0]);
    assert.deepEqual(turret.ai.turret_armor.left, [20, 12, 0]);
    assert.deepEqual(turret.ai.turret_armor.rear, [20, 15, 0]);
    assert.deepEqual(turret.ai.turret_armor.top, [0, 0, 0]);
});

test("Archer 17-pdr faces 180 degrees aft with an 11 degree traverse arc", () => {
    const vehicle = spawn_vehicle("british_archer");
    const turret = vehicle.ai.turrets[0];
    const gunner = make_gunner();
    assert.equal(vehicle.rotation_angle, 0);
    assert.equal(turret.ai.heading_offset, 180);
    assert.equal(turret.ai.turret_rotation, 0);
    assert.equal(turret.rotation_angle, 180);

    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(180, turret), true);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(169, turret), true);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(191, turret), true);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(168, turret), false);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(192, turret), false);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(0, turret), false);
    assert.equal(gunner.check_vehicle_turret_rotation_real_angle(90, turret), false);

    turret.ai.turret_rotation = 11;
    turret.ai.sync_to_vehicle();
    assert.equal(turret.rotation_angle, 191);
    turret.ai.turret_rotation = -11;
    turret.ai.sync_to_vehicle();
    assert.equal(turret.rotation_angle, 169);
});

test("Archer gunner aligns the idle gun to hull heading plus heading_offset", () => {
    const vehicle = spawn_vehicle("british_archer");
    const turret = vehicle.ai.turrets[0];
    turret.ai.turret_rotation = 11;
    turret.ai.sync_to_vehicle();
    assert.equal(turret.rotation_angle, 191);

    const crew = {
        vehicle_role: { turret: turret, vehicle: vehicle },
        calculated_turret_angle: null,
    };
    const gunner = new AIHumanVehicleGunner({
        ai: { memory: { task_vehicle_crew: crew } },
    });
    gunner.action_align_turret_forward();
    assert.equal(crew.calculated_turret_angle, 180);
    assert.equal(turret.ai.aim_rotation, 0);
});

test("Churchill VII, Achilles, and Archer placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/british_churchill_vii/images/churchill_vii_chassis.png", 220, 85],
        ["code/engine/object_defs/vehicles/0_not_finished/british_churchill_vii/images/churchill_vii_turret.png", 200, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_achilles/images/achilles_chassis.png", 220, 80],
        ["code/engine/object_defs/vehicles/0_not_finished/british_achilles/images/achilles_turret.png", 230, null],
        ["code/engine/object_defs/vehicles/0_not_finished/british_archer/images/archer_chassis.png", 200, 72],
        ["code/engine/object_defs/vehicles/0_not_finished/british_archer/images/archer_gun.png", 210, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/british_churchill_vii/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_achilles/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/british_archer/notes.txt",
    )), true);
});

test("Churchill VII, Achilles, and Archer stay out of squads", () => {
    const blocked = [
        "british_churchill_vii",
        "british_achilles",
        "british_archer",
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
