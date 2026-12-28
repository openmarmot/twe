/**
 * Unfinished late-war German vehicles: Jagdtiger, Panther Ausf. A,
 * and Panzer IV/70(A). They build from object defs and stay out of squads.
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
import { projectile_data, squad_data } from "../code/data/game_data.js";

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

test("PaK 44 L/55 gun, magazine, and projectiles register", () => {
    assert.equal(typeof OBJECT_REGISTRY["128mm_pak44_l55"], "function");
    assert.equal(typeof OBJECT_REGISTRY["128mm_pak44_l55_magazine"], "function");

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "128mm_pak44_l55", false);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.magazine.world_builder_identity, "128mm_pak44_l55_magazine");
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "PzGr43_128_L55");

    const ap = projectile_by_name("PzGr43_128_L55");
    const he = projectile_by_name("Sprgr_128_L55");
    const l71 = projectile_by_name("PzGr39_88_L71");
    const of471 = projectile_by_name("OF-471");
    assert.ok(ap);
    assert.ok(he);
    assert.equal(ap.diameter, 128);
    assert.equal(ap.use, "at");
    assert.equal(ap.velocity, 3018);
    assert.equal(ap.grain_weight, 436736);
    assert.equal(ap["0"], 272);
    assert.equal(ap["1000"], 250);
    assert.equal(ap["2000"], 230);
    assert.equal(ap["3000"], 210);
    assert.equal(ap["4000"], 192);
    assert.ok(ap["0"] > l71["0"]);
    assert.ok(ap["1000"] > l71["1000"]);
    assert.ok(ap["2000"] > l71["2000"]);
    assert.ok(ap["4000"] > l71["4000"]);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.he_filler_grams, 3600);
    assert.equal(he.he_filler_grams, of471.he_filler_grams);
    assert.equal(he.explosion_radius, of471.explosion_radius);
});

test("Jagdtiger builds with casemate PaK 44, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_jagdtiger");
    assert.equal(vehicle.world_builder_identity, "german_jagdtiger");
    assert.equal(vehicle.weight, 71700);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 255.2);
    assert.equal(vehicle.ai.max_offroad_speed, 109.4);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 6);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "jagdtiger_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 5);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "128mm_pak44_l55");
    assert.equal(vehicle.ai.turrets[0].ai.gun_sight.world_builder_identity, "optic_sfl_zf_1a");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 24);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl230_p45_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 40);
    assert.equal(vehicle.ai.ammo_rack_capacity, 40);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr43_128_L55"], 20);
    assert.equal(counts["Sprgr_128_L55"], 20);
    assert.equal(belt_count(vehicle), 6);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [150, 50, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [250, 15, 0]);
});

test("Panther Ausf. A builds with turret, KwK 42, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_panther_ausf_a");
    assert.equal(vehicle.world_builder_identity, "german_panther_ausf_a");
    assert.equal(vehicle.weight, 44800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 175.0);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "panther_a_turret");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_kwk42_l70");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 20);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 14);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl230_p45_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 79);
    assert.equal(vehicle.ai.ammo_rack_capacity, 79);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_75_L70"], 40);
    assert.equal(counts["Sprgr_42_75_L70"], 39);
    assert.equal(belt_count(vehicle), 17);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 55, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor.left, [40, 40, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [100, 12, 0]);
});

test("Panzer IV/70(A) builds with casemate KwK 42, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_panzer_iv_70_a");
    assert.equal(vehicle.world_builder_identity, "german_panzer_iv_70_a");
    assert.equal(vehicle.weight, 28000);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 277.1);
    assert.equal(vehicle.ai.max_offroad_speed, 116.7);
    assert.equal(vehicle.ai.vehicle_crew.length, 4);
    assert.equal(vehicle.ai.turrets.length, 1);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "panzer_iv_70_a_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-10, 10]);
    assert.equal(vehicle.ai.turrets[0].ai.rotation_speed, 7);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_kwk42_l70");
    assert.equal(vehicle.ai.turrets[0].ai.gun_sight.world_builder_identity, "optic_sfl_zf_1a");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 15);
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl120_trm_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 60);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_75_L70"], 36);
    assert.equal(counts["Sprgr_42_75_L70"], 24);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 14, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [80, 50, 0]);
});

test("Jagdtiger, Panther A, and IV/70(A) placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_jagdtiger/images/jagdtiger_chassis.png", 220],
        ["code/engine/object_defs/vehicles/0_not_finished/german_jagdtiger/images/jagdtiger_gun.png", 260],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panther_ausf_a/images/panther_a_chassis.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panther_ausf_a/images/panther_a_turret.png", 220],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panzer_iv_70_a/images/panzer_iv_70_a_chassis.png", 180],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panzer_iv_70_a/images/panzer_iv_70_a_gun.png", 210],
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
        "code/engine/object_defs/vehicles/0_not_finished/german_jagdtiger/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_panther_ausf_a/notes.txt",
    )), true);
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_panzer_iv_70_a/notes.txt",
    )), true);
});

test("Jagdtiger, Panther Ausf. A, and Panzer IV/70(A) stay out of squads", () => {
    const blocked = [
        "german_jagdtiger",
        "german_panther_ausf_a",
        "german_panzer_iv_70_a",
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
