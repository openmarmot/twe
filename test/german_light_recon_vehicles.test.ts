/**
 * Unfinished German light / recon vehicles: Sd.Kfz. 250/1, Sd.Kfz. 250/9,
 * and Panzer II Ausf. L Luchs. They build from object defs and stay out of squads.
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

test("Sd.Kfz. 250/1, Sd.Kfz. 250/9, and Panzer II Luchs register", () => {
    assert.equal(typeof OBJECT_REGISTRY["german_sd_kfz_250"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sd_kfz_250_mg34_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_sd_kfz_250_9"], "function");
    assert.equal(typeof OBJECT_REGISTRY["sd_kfz_250_9_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["german_panzer_ii_luchs"], "function");
    assert.equal(typeof OBJECT_REGISTRY["panzer_ii_luchs_turret"], "function");
    assert.equal(typeof OBJECT_REGISTRY["maybach_hl66p_engine"], "function");
});

test("Sd.Kfz. 250/1 builds with pintle MG 34, half-track speeds, and 6 seats", () => {
    const vehicle = spawn_vehicle("german_sd_kfz_250");
    assert.equal(vehicle.world_builder_identity, "german_sd_kfz_250");
    assert.equal(vehicle.weight, 5380);
    assert.equal(vehicle.ai.drivetrain, "half_track");
    assert.equal(vehicle.ai.max_speed, 473.9);
    assert.equal(vehicle.ai.max_offroad_speed, 182.3);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.is_transport, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[1].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[2].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[5].seat_visible, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "sd_kfz_250_mg34_turret");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl42_engine");
    assert.equal(belt_count(vehicle), 8);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [14.5, 30, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [8, 35, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.right, [8, 35, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [10, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [0, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.bottom, [6, 0, 0]);
});

test("Sd.Kfz. 250/9 builds with KwK 38 turret, 100 rounds, and 3 crew", () => {
    const vehicle = spawn_vehicle("german_sd_kfz_250_9");
    assert.equal(vehicle.world_builder_identity, "german_sd_kfz_250_9");
    assert.equal(vehicle.weight, 6100);
    assert.equal(vehicle.ai.drivetrain, "half_track");
    assert.equal(vehicle.ai.max_speed, 473.9);
    assert.equal(vehicle.ai.max_offroad_speed, 182.3);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.vehicle_crew.length, 3);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[2].seat_visible, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "sd_kfz_250_9_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 18);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "2cm_kwk38_l55");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl42_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 10);
    assert.equal(vehicle.ai.ammo_rack_capacity, 10);
    const counts = rack_counts(vehicle);
    assert.equal(counts["20x138_API-T"], 5);
    assert.equal(counts["20x138_HE"], 5);
    assert.equal(belt_count(vehicle), 4);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [14.5, 30, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [8, 35, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [0, 0, 0]);
});

test("Panzer II Luchs builds with KwK 38 turret, 320 rounds, tracked speeds, and 4 crew", () => {
    const vehicle = spawn_vehicle("german_panzer_ii_luchs");
    assert.equal(vehicle.world_builder_identity, "german_panzer_ii_luchs");
    assert.equal(vehicle.weight, 13000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 437.5);
    assert.equal(vehicle.ai.max_offroad_speed, 306.2);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.vehicle_crew[0].is_driver, true);
    assert.equal(vehicle.ai.vehicle_crew[1].is_radio_operator, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_gunner, true);
    assert.equal(vehicle.ai.vehicle_crew[2].is_commander, true);
    assert.equal(vehicle.ai.vehicle_crew[3].is_assistant_gunner, true);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "panzer_ii_luchs_turret");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-360, 360]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 18);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "2cm_kwk38_l55");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl66p_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 32);
    assert.equal(vehicle.ai.ammo_rack_capacity, 32);
    const counts = rack_counts(vehicle);
    assert.equal(counts["20x138_API-T"], 16);
    assert.equal(counts["20x138_HE"], 16);
    assert.equal(belt_count(vehicle), 9);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [30, 10, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [20, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.rear, [20, 28, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.top, [10, 0, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [30, 10, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.left, [20, 21, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.top, [10, 0, 0]);
});

test("light recon placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_sd_kfz_250/images/sd_kfz_250_chassis.png", 140],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sd_kfz_250_9/images/sd_kfz_250_9_chassis.png", 140],
        ["code/engine/object_defs/vehicles/0_not_finished/german_sd_kfz_250_9/images/sd_kfz_250_9_turret.png", 100],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panzer_ii_luchs/images/panzer_ii_luchs_chassis.png", 140],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panzer_ii_luchs/images/panzer_ii_luchs_turret.png", 110],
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
        "code/engine/object_defs/vehicles/0_not_finished/german_sd_kfz_250/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_sd_kfz_250_9/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_panzer_ii_luchs/notes.txt",
    )), true);
});

test("German light recon vehicles stay out of squads", () => {
    const blocked = [
        "german_sd_kfz_250",
        "german_sd_kfz_250_9",
        "german_panzer_ii_luchs",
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
