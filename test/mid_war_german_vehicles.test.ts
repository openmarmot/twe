/**
 * Unfinished mid-war German vehicles: Marder III Ausf. M, StuG IV,
 * and Panzer III Ausf. N. They build from object defs and stay out of squads.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { squad_data } from "../code/data/game_data.js";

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

test("Marder III Ausf. M, StuG IV, and Panzer III Ausf. N register", () => {
    assert.equal(typeof OBJECT_REGISTRY["german_marder_iii_m"], "function");
    assert.equal(typeof OBJECT_REGISTRY["marder_iii_m_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_stug_iv"], "function");
    assert.equal(typeof OBJECT_REGISTRY["stug_iv_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_panzer_iii_ausf_n"], "function");
    assert.equal(typeof OBJECT_REGISTRY["panzer_iii_n_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["panzer_iii_n_hull_mg"], "function");
});

test("Marder III Ausf. M builds with PaK 40, ammo, and open-top crew", () => {
    const vehicle = spawn_vehicle("german_marder_iii_m");
    assert.equal(vehicle.world_builder_identity, "german_marder_iii_m");
    assert.equal(vehicle.weight, 10500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 306.2);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[0].seat_visible, false);
    assert.equal(vehicle.ai.vehicle_crew[1].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[2].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[3].seat_visible, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "marder_iii_m_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-21, 21]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 12);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_pak40");
    assert.equal(vehicle.ai.turrets[0].ai.gun_sight.world_builder_identity, "optic_sfl_zf_1a");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "praga_ac_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 27);
    assert.equal(vehicle.ai.ammo_rack_capacity, 27);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_75_PAK40"], 20);
    assert.equal(counts["Sprgr_34_75_L48"], 7);
    assert.equal(belt_count(vehicle), 0);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [15, 20, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [15, 25, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
});

test("StuG IV builds with casemate KwK 40, remote roof MG 34, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_stug_iv");
    assert.equal(vehicle.world_builder_identity, "german_stug_iv");
    assert.equal(vehicle.weight, 23000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 109.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "stug_iv_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 10);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_kwk40_l48");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon, null);
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "remote_mg34_turret");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.turrets[1].ai.remote_operated, true);
    assert.equal(vehicle.ai.vehicle_crew[2].turret, vehicle.ai.turrets[1]);
    assert.equal(vehicle.ai.vehicle_crew[2].is_radio_operator, true);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl120_trm_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 63);
    assert.equal(vehicle.ai.ammo_rack_capacity, 63);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_75_L48"], 32);
    assert.equal(counts["Sprgr_34_75_L48"], 31);
    assert.equal(belt_count(vehicle), 3);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 12, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [80, 10, 0]);
});

test("Panzer III Ausf. N builds with KwK 37 turret, hull MG, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_panzer_iii_ausf_n");
    assert.equal(vehicle.world_builder_identity, "german_panzer_iii_ausf_n");
    assert.equal(vehicle.weight, 23000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 291.6);
    assert.equal(vehicle.ai.max_offroad_speed, 109.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "panzer_iii_n_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 12);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_kwk37_l24");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.turrets[1].world_builder_identity, "panzer_iii_n_hull_mg");
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl120_trm_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 64);
    assert.equal(vehicle.ai.ammo_rack_capacity, 64);
    const counts = rack_counts(vehicle);
    assert.equal(counts["Sprgr_34_75_L24"], 42);
    assert.equal(counts["HL_Gr_38C_L24"], 18);
    assert.equal(counts["KGr_rot_Pz_L24"], 4);
    assert.equal(belt_count(vehicle), 15);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [50, 9, 20]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [50, 15, 0]);
});

test("mid-war placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_marder_iii_m/images/marder_iii_m_chassis.png", 150],
        ["code/engine/object_defs/vehicles/0_not_finished/german_marder_iii_m/images/marder_iii_m_gun.png", 140],
        ["code/engine/object_defs/vehicles/0_not_finished/german_stug_iv/images/stug_iv_chassis.png", 180],
        ["code/engine/object_defs/vehicles/0_not_finished/german_stug_iv/images/stug_iv_gun.png", 150],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panzer_iii_ausf_n/images/panzer_iii_n_chassis.png", 170],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panzer_iii_ausf_n/images/panzer_iii_n_turret.png", 150],
    ];
    const names = new Set<string>();
    for (let i = 0; i < sprites.length; i++) {
        const file = path.join(ROOT, sprites[i][0]);
        const info = png_info(file);
        assert.equal(info.w, sprites[i][1], sprites[i][0]);
        assert.equal(info.h, sprites[i][1], sprites[i][0]);
        assert.equal(info.color, 6, sprites[i][0] + " RGBA");
        const key = path.basename(file, ".png");
        assert.equal(names.has(key), false, key);
        names.add(key);
    }

    const all_pngs: string[] = [];
    walk_pngs(path.join(ROOT, "code/engine/object_defs"), all_pngs);
    const seen: Record<string, string> = {};
    for (let i = 0; i < all_pngs.length; i++) {
        const key = path.basename(all_pngs[i], ".png");
        if (names.has(key)) {
            assert.equal(
                seen[key],
                undefined,
                "duplicate image name " + key + " at " + all_pngs[i],
            );
            seen[key] = all_pngs[i];
        }
    }
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_marder_iii_m/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_stug_iv/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_panzer_iii_ausf_n/notes.txt",
    )), true);
});

test("mid-war German vehicles stay out of squads", () => {
    const blocked = [
        "german_marder_iii_m",
        "german_stug_iv",
        "german_panzer_iii_ausf_n",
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
