/**
 * Unfinished late-war German vehicles: Panther Ausf. G, Tiger II,
 * and Jagdpanther. They build from object defs and stay out of squads.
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

test("KwK 42 L/70 gun, magazine, and projectiles register", () => {
    assert.equal(typeof OBJECT_REGISTRY["75mm_kwk42_l70"], "function");
    assert.equal(typeof OBJECT_REGISTRY["75mm_kwk42_l70_magazine"], "function");

    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "75mm_kwk42_l70", false);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.magazine.world_builder_identity, "75mm_kwk42_l70_magazine");
    assert.equal(gun.ai.magazine.ai.projectiles[0].ai.projectile_type, "PzGr39_75_L70");

    const ap = projectile_by_name("PzGr39_75_L70");
    const he = projectile_by_name("Sprgr_42_75_L70");
    const l48 = projectile_by_name("PzGr39_75_L48");
    const l71 = projectile_by_name("PzGr39_88_L71");
    assert.ok(ap);
    assert.ok(he);
    assert.equal(ap.diameter, 75);
    assert.equal(ap.use, "at");
    assert.ok(ap["0"] > l48["0"]);
    assert.ok(ap["0"] < l71["0"]);
    assert.equal(he.contact_effect, "explosion");
    assert.equal(he.he_filler_grams, 650);
});

test("Panther Ausf. G builds with turret, KwK 42, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_panther_ausf_g");
    assert.equal(vehicle.world_builder_identity, "german_panther_ausf_g");
    assert.equal(vehicle.weight, 45500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.open_top, false);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets.length, 2);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "panther_g_turret");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "75mm_kwk42_l70");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 14);
    assert.equal(vehicle.ai.turrets[1].ai.primary_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.engines[0].world_builder_identity, "maybach_hl230_p45_engine");
    assert.equal(vehicle.ai.ammo_rack.length, 82);
    assert.equal(vehicle.ai.ammo_rack_capacity, 82);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_75_L70"], 41);
    assert.equal(counts["Sprgr_42_75_L70"], 41);
    assert.equal(belt_count(vehicle), 20);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [80, 55, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [100, 12, 0]);
});

test("Tiger II builds with Henschel turret, PaK 43, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_tiger_ii");
    assert.equal(vehicle.world_builder_identity, "german_tiger_ii");
    assert.equal(vehicle.weight, 69800);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 255.2);
    assert.equal(vehicle.ai.max_offroad_speed, 109.4);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "tiger_ii_turret");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "8.8cm_pak43_l71");
    assert.equal(vehicle.ai.turrets[0].ai.coaxial_weapon.world_builder_identity, "mg34");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 20);
    assert.equal(vehicle.ai.ammo_rack.length, 86);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_88_L71"], 43);
    assert.equal(counts["Sprgr_34_88_L71"], 43);
    assert.equal(belt_count(vehicle), 24);
    assert.deepEqual(vehicle.ai.vehicle_armor.front, [150, 50, 0]);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [180, 10, 0]);
});

test("Jagdpanther builds with casemate PaK 43, ammo, and crew", () => {
    const vehicle = spawn_vehicle("german_jagdpanther");
    assert.equal(vehicle.world_builder_identity, "german_jagdpanther");
    assert.equal(vehicle.weight, 45500);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 335.4);
    assert.equal(vehicle.ai.max_offroad_speed, 145.8);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(vehicle.ai.turrets[0].world_builder_identity, "jagdpanther_turret");
    assert.equal(vehicle.ai.turrets[0].ai.vehicle_mount_side, "front");
    assert.deepEqual(vehicle.ai.turrets[0].ai.rotation_range, [-11, 11]);
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon.world_builder_identity, "8.8cm_pak43_l71");
    assert.equal(vehicle.ai.turrets[0].ai.gun_sight.world_builder_identity, "optic_sfl_zf_1a");
    assert.equal(vehicle.ai.turrets[0].ai.primary_weapon_reload_speed, 20);
    assert.equal(vehicle.ai.ammo_rack.length, 57);
    const counts = rack_counts(vehicle);
    assert.equal(counts["PzGr39_88_L71"], 38);
    assert.equal(counts["Sprgr_34_88_L71"], 19);
    assert.equal(belt_count(vehicle), 4);
    assert.deepEqual(vehicle.ai.turrets[0].ai.turret_armor.front, [100, 0, 0]);
});

test("late-war placeholder sprites are unique square RGBA images", () => {
    const sprites: [string, number][] = [
        ["code/engine/object_defs/vehicles/0_not_finished/german_panther_ausf_g/images/panther_g_chassis.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/german_panther_ausf_g/images/panther_g_turret.png", 220],
        ["code/engine/object_defs/vehicles/0_not_finished/german_tiger_ii/images/tiger_ii_chassis.png", 220],
        ["code/engine/object_defs/vehicles/0_not_finished/german_tiger_ii/images/tiger_ii_turret.png", 260],
        ["code/engine/object_defs/vehicles/0_not_finished/german_jagdpanther/images/jagdpanther_chassis.png", 200],
        ["code/engine/object_defs/vehicles/0_not_finished/german_jagdpanther/images/jagdpanther_gun.png", 240],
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
    assert.equal(fs.existsSync(path.join(
        ROOT,
        "code/engine/object_defs/vehicles/0_not_finished/german_jagdpanther/gimp/jagdpanther.png",
    )), true);
});

test("late-war German vehicles stay out of squads", () => {
    const blocked = [
        "german_panther_ausf_g",
        "german_tiger_ii",
        "german_jagdpanther",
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
