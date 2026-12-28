/**
 * german_nashorn registers and builds with the Pak 43 mount, a 40-round
 * rack, tracked historical speeds, an open fighting compartment, and
 * five crew seats. The vehicle stays out of squad_data.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { squad_data } from "../code/data/game_data.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function spawn_vehicle(kind: string): any {
    const world = new World();
    return world_builder.spawn_object(world, [0, 0], kind, false);
}

function magazine_round(magazine: any): string {
    return magazine.ai.projectiles[0].ai.projectile_type;
}

test("german_nashorn and nashorn_turret register", () => {
    assert.equal(typeof OBJECT_REGISTRY["german_nashorn"], "function");
    assert.equal(typeof OBJECT_REGISTRY["nashorn_turret"], "function");
});

test("german_nashorn builds with Pak 43, 40 rounds, tracked speeds, open top, and 5 seats", () => {
    const vehicle = spawn_vehicle("german_nashorn");
    assert.equal(vehicle.world_builder_identity, "german_nashorn");
    assert.equal(vehicle.name, "Nashorn");
    assert.equal(vehicle.weight, 24000);
    assert.equal(vehicle.ai.requires_afv_training, true);
    assert.equal(vehicle.ai.passenger_compartment_ammo_racks, true);
    assert.equal(vehicle.ai.open_top, true);
    assert.equal(vehicle.ai.drivetrain, "tracked");
    assert.equal(vehicle.ai.max_speed, 306.2);
    assert.equal(vehicle.ai.max_offroad_speed, 131.2);
    assert.equal(vehicle.ai.rotation_speed, 40);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);

    const roles = vehicle.ai.vehicle_crew.map((role: any) => role.role_name);
    assert.deepEqual(roles, [
        "driver",
        "radio_operator",
        "gunner",
        "commander",
        "assistant_gunner",
    ]);
    assert.equal(vehicle.ai.vehicle_crew[0].seat_visible, false);
    assert.equal(vehicle.ai.vehicle_crew[1].seat_visible, false);
    assert.equal(vehicle.ai.vehicle_crew[2].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[3].seat_visible, true);
    assert.equal(vehicle.ai.vehicle_crew[4].seat_visible, true);

    assert.equal(vehicle.ai.turrets.length, 1);
    const turret = vehicle.ai.turrets[0];
    assert.equal(turret.world_builder_identity, "nashorn_turret");
    assert.equal(turret.ai.primary_weapon.world_builder_identity, "8.8cm_pak43_l71");
    assert.equal(turret.ai.gun_sight.world_builder_identity, "optic_sfl_zf_1a");
    assert.equal(turret.ai.vehicle_mount_side, "front");
    assert.deepEqual(turret.ai.rotation_range, [-15, 15]);
    assert.equal(turret.ai.rotation_speed, 7);
    assert.equal(turret.ai.primary_weapon_reload_speed, 18);

    assert.equal(vehicle.ai.ammo_rack_capacity, 40);
    assert.equal(vehicle.ai.ammo_rack.length, 40);
    let ap = 0;
    let he = 0;
    for (let i = 0; i < vehicle.ai.ammo_rack.length; i++) {
        const magazine = vehicle.ai.ammo_rack[i];
        assert.equal(magazine.world_builder_identity, "8.8cm_pak43_l71_magazine");
        const round = magazine_round(magazine);
        if (round === "PzGr39_88_L71") {
            ap += 1;
        } else if (round === "Sprgr_34_88_L71") {
            he += 1;
        }
    }
    assert.equal(ap, 28);
    assert.equal(he, 12);

    assert.deepEqual(vehicle.ai.vehicle_armor["front"], [30, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor["left"], [20, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor["right"], [20, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor["rear"], [20, 15, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor["top"], [10, 0, 0]);
    assert.deepEqual(vehicle.ai.vehicle_armor["bottom"], [15, 0, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor["front"], [15, 30, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor["left"], [10, 15, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor["right"], [10, 15, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor["rear"], [10, 10, 0]);
    assert.deepEqual(vehicle.ai.passenger_compartment_armor["top"], [0, 0, 0]);
});

test("german_nashorn stays out of squad_data", () => {
    for (let i = 0; i < squad_data.length; i++) {
        const members = String(squad_data[i].members);
        assert.equal(
            members.indexOf("german_nashorn"),
            -1,
            squad_data[i].name
        );
    }
});
