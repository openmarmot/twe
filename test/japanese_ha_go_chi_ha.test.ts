/**
 * Unfinished Japanese tanks: Type 95 Ha-Go, Type 97 Chi-Ha, and
 * Type 97 Shinhoto Chi-Ha. They build from object defs and stay
 * out of squads.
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
    const vehicle = world_builder.spawn_object(world, [0, 0], kind, false);
    vehicle.world_coords = [0, 0];
    vehicle.rotation_angle = 0;
    for (const turret of vehicle.ai.turrets) {
        turret.ai.sync_to_vehicle();
    }
    return vehicle;
}

function make_gunner(): any {
    return new AIHumanVehicleGunner({
        ai: { memory: { task_vehicle_crew: {} } },
        world: { world_seconds: 0 },
    });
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

test("Japanese guns, magazines, engines, and projectiles register", () => {
    const ids = [
        "mitsubishi_a6120vde_engine",
        "mitsubishi_sa12200vd_engine",
        "ha_go_wheel",
        "chi_ha_wheel",
        "37mm_type94",
        "37mm_type94_magazine",
        "57mm_type97",
        "57mm_type97_magazine",
        "47mm_type1",
        "47mm_type1_magazine",
        "type97_77mm_mg",
        "type97_77mm_mg_magazine",
        "japanese_type_95_ha_go",
        "ha_go_turret",
        "ha_go_hull_mg",
        "ha_go_rear_mg",
        "japanese_type_97_chi_ha",
        "chi_ha_turret",
        "chi_ha_hull_mg",
        "chi_ha_rear_mg",
        "japanese_type_97_shinhoto_chi_ha",
        "shinhoto_chi_ha_turret",
        "shinhoto_chi_ha_hull_mg",
        "shinhoto_chi_ha_rear_mg",
    ];
    for (let i = 0; i < ids.length; i++) {
        assert.equal(typeof OBJECT_REGISTRY[ids[i]], "function", ids[i]);
    }
    for (const identity of [
        "japanese_type_95_ha_go",
        "japanese_type_97_chi_ha",
        "japanese_type_97_shinhoto_chi_ha",
    ]) {
        assert.equal(NOT_FINISHED_VEHICLES.includes(identity), true, identity);
    }

    const world = new World();
    const gun37 = world_builder.spawn_object(world, [0, 0], "37mm_type94", false);
    assert.equal(gun37.ai.magazine.world_builder_identity, "37mm_type94_magazine");
    assert.equal(gun37.ai.magazine.ai.projectiles[0].ai.projectile_type, "Type94_37_APHE");

    const gun57 = world_builder.spawn_object(world, [0, 0], "57mm_type97", false);
    assert.equal(gun57.ai.magazine.world_builder_identity, "57mm_type97_magazine");
    assert.equal(gun57.ai.magazine.ai.projectiles[0].ai.projectile_type, "Type90_57_HE");

    const gun47 = world_builder.spawn_object(world, [0, 0], "47mm_type1", false);
    assert.equal(gun47.ai.magazine.world_builder_identity, "47mm_type1_magazine");
    assert.equal(gun47.ai.magazine.ai.projectiles[0].ai.projectile_type, "Type1_47_APHE");

    const mg = world_builder.spawn_object(world, [0, 0], "type97_77mm_mg", false);
    assert.equal(mg.ai.magazine.world_builder_identity, "type97_77mm_mg_magazine");
    assert.equal(mg.ai.magazine.ai.projectiles[0].ai.projectile_type, "77x58_type97");

    const ha_go_engine = world_builder.spawn_object(world, [0, 0], "mitsubishi_a6120vde_engine", false);
    const chi_ha_engine = world_builder.spawn_object(world, [0, 0], "mitsubishi_sa12200vd_engine", false);
    assert.equal(ha_go_engine.ai.max_engine_force, 121342.237);
    assert.equal(chi_ha_engine.ai.max_engine_force, 171901.502);
    assert.deepEqual(ha_go_engine.ai.fuel_type, ["diesel"]);
    assert.deepEqual(chi_ha_engine.ai.fuel_type, ["diesel"]);

    const aphe37 = projectile_by_name("Type94_37_APHE");
    const he37 = projectile_by_name("Type94_37_HE");
    const aphe57 = projectile_by_name("Type92_57_APHE");
    const he57 = projectile_by_name("Type90_57_HE");
    const aphe47 = projectile_by_name("Type1_47_APHE");
    const he47 = projectile_by_name("Type1_47_HE");
    const ball = projectile_by_name("77x58_type97");
    assert.equal(aphe37["0"], 35);
    assert.equal(aphe37["1000"], 25);
    assert.equal(aphe37["2000"], 18);
    assert.equal(aphe37.velocity, 1969);
    assert.equal(he37.he_filler_grams, 58);
    assert.equal(aphe57["0"], 29);
    assert.equal(aphe57["1000"], 20);
    assert.equal(aphe57["2000"], 14);
    assert.equal(he57.he_filler_grams, 250);
    assert.equal(aphe47["0"], 72);
    assert.equal(aphe47["1000"], 60);
    assert.equal(aphe47["2000"], 42);
    assert.equal(he47.he_filler_grams, 88);
    assert.equal(ball.diameter, 7.7);
});

test("Type 95 Ha-Go builds with 37 mm Type 94, 3 crew, and twin Type 97 MGs", () => {
    const vehicle = spawn_vehicle("japanese_type_95_ha_go");
    assert.equal(vehicle.world_builder_identity, "japanese_type_95_ha_go");
    assert.equal(vehicle.name, "Type 95 Ha-Go");
    assert.equal(vehicle.weight, 7400);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 328.1);
    assert.equal(vehicle.ai.max_offroad_speed, 189.6);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.turrets.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "ha_go_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "top");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 11);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "37mm_type94");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "ha_go_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "type97_77mm_mg");
    assert.equal(vehicle.ai.turrets[2].world_builder_identity, "ha_go_rear_mg");
    assert.equal(vehicle.ai.turrets[2].ai.primary_weapon.world_builder_identity, "type97_77mm_mg");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "mitsubishi_a6120vde_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 120);
    assert.equal(vehicle.ai.ammo_rack_capacity, 120);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Type94_37_APHE"], 70);
    assert.equal(counts["Type94_37_HE"], 50);
    assert.equal(mag_count(vehicle, "type97_77mm_mg_magazine"), 150);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [12, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [12, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [10, 26, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [12, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [12, 11, 0]);
    assert.equal(vehicle.image_list[0], "ha_go_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "ha_go_turret");
});

test("Type 97 Chi-Ha builds with 57 mm Type 97, 4 crew, and twin Type 97 MGs", () => {
    const vehicle = spawn_vehicle("japanese_type_97_chi_ha");
    assert.equal(vehicle.world_builder_identity, "japanese_type_97_chi_ha");
    assert.equal(vehicle.name, "Type 97 Chi-Ha");
    assert.equal(vehicle.weight, 15000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "chi_ha_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 11);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "57mm_type97");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "chi_ha_hull_mg");
    assert.equal(vehicle.ai.turrets[2].world_builder_identity, "chi_ha_rear_mg");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "mitsubishi_sa12200vd_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 120);
    assert.equal(vehicle.ai.ammo_rack_capacity, 120);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Type90_57_HE"], 80);
    assert.equal(counts["Type92_57_APHE"], 40);
    assert.equal(mag_count(vehicle, "type97_77mm_mg_magazine"), 150);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [25, 11, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [26, 25, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [33, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [26, 11, 0]);
    assert.equal(vehicle.image_list[0], "chi_ha_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "chi_ha_turret");
});

test("Type 97 Shinhoto Chi-Ha builds with 47 mm Type 1, 5 crew, and twin Type 97 MGs", () => {
    const vehicle = spawn_vehicle("japanese_type_97_shinhoto_chi_ha");
    assert.equal(vehicle.world_builder_identity, "japanese_type_97_shinhoto_chi_ha");
    assert.equal(vehicle.name, "Type 97 Shinhoto Chi-Ha");
    assert.equal(vehicle.weight, 15800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 160.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 3);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "shinhoto_chi_ha_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 13);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "47mm_type1");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "shinhoto_chi_ha_hull_mg");
    assert.equal(vehicle.ai.turrets[2].world_builder_identity, "shinhoto_chi_ha_rear_mg");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "mitsubishi_sa12200vd_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 104);
    assert.equal(vehicle.ai.ammo_rack_capacity, 104);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Type1_47_APHE"], 66);
    assert.equal(counts["Type1_47_HE"], 38);
    assert.equal(mag_count(vehicle, "type97_77mm_mg_magazine"), 150);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [25, 11, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [26, 25, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [33, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [26, 11, 0]);
    assert.equal(vehicle.image_list[0], "shinhoto_chi_ha_chassis");
    assert.equal(vehicle.ai.turrets[0].image_list[0], "shinhoto_chi_ha_turret");
});

test("Japanese placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number, number | null][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_95_ha_go/images/ha_go_chassis.png", 160, 54],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_95_ha_go/images/ha_go_turret.png", 120, null],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_97_chi_ha/images/chi_ha_chassis.png", 190, 61],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_97_chi_ha/images/chi_ha_turret.png", 150, null],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_97_shinhoto_chi_ha/images/shinhoto_chi_ha_chassis.png", 190, 61],
        ["code/engine/object_defs/vehicles/0_not_finished/japanese_type_97_shinhoto_chi_ha/images/shinhoto_chi_ha_turret.png", 210, null],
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
        "code/engine/object_defs/vehicles/0_not_finished/japanese_type_95_ha_go/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/japanese_type_97_chi_ha/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/japanese_type_97_shinhoto_chi_ha/notes.txt",
    )), true);
});

test("Japanese turret-rear MGs face aft and cover the rear arc", () => {
    const cases: [string, string][] = [
        ["japanese_type_95_ha_go", "ha_go_rear_mg"],
        ["japanese_type_97_chi_ha", "chi_ha_rear_mg"],
        ["japanese_type_97_shinhoto_chi_ha", "shinhoto_chi_ha_rear_mg"],
    ];
    const gunner = make_gunner();
    for (let i = 0; i < cases.length; i++) {
        const vehicle = spawn_vehicle(cases[i][0]);
        const turret = vehicle.ai.turrets[2];
        assert.equal(turret.world_builder_identity, cases[i][1], cases[i][0]);
        assert.equal(turret.ai.heading_offset, 180, cases[i][0]);
        assert.deepEqual(turret.ai.rotation_range, [-30, 30], cases[i][0]);
        const rear = vehicle.rotation_angle + 180;
        assert.equal(
            gunner.check_vehicle_turret_rotation_real_angle(rear, turret),
            true,
            cases[i][0] + " rear",
        );
        assert.equal(
            gunner.check_vehicle_turret_rotation_real_angle(rear - 25, turret),
            true,
            cases[i][0] + " rear-25",
        );
        assert.equal(
            gunner.check_vehicle_turret_rotation_real_angle(rear + 25, turret),
            true,
            cases[i][0] + " rear+25",
        );
        assert.equal(
            gunner.check_vehicle_turret_rotation_real_angle(vehicle.rotation_angle, turret),
            false,
            cases[i][0] + " front",
        );
    }
});

test("Japanese tanks stay out of squads", () => {
    const blocked = [
        "japanese_type_95_ha_go",
        "japanese_type_97_chi_ha",
        "japanese_type_97_shinhoto_chi_ha",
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
