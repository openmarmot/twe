/**
 * Camo-named squads field the matching camo vehicle.
 *
 * A squad whose name ends in " camo" or " camo" plus digits is a skin of
 * the base squad. Its vehicle member should be the camo identity, not the
 * unpainted hull.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { get_camo_base_name } from "../code/engine/battlegroup_generator.js";
import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as squad_builder from "../code/engine/squad_builder.js";
import { squad_data } from "../code/data/game_data.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function camo_token(squad_name: string): string | null {
    const base = get_camo_base_name(squad_name);
    if (base === null) {
        return null;
    }
    return squad_name.slice(base.length).trim().toLowerCase();
}

function spawn_member(kind: string): any {
    const world = new World();
    return world_builder.spawn_object(world, [0, 0], kind, false);
}

function vehicle_members(members: string): string[] {
    const parts = String(members).split(",");
    const vehicles: string[] = [];
    for (let i = 0; i < parts.length; i++) {
        const identity = parts[i].trim();
        const spawned = spawn_member(identity);
        if (spawned !== null && spawned.is_vehicle) {
            vehicles.push(identity);
        }
    }
    return vehicles;
}

test("camo-named squads use the matching camo vehicle", () => {
    let camo_squads = 0;
    for (let i = 0; i < squad_data.length; i++) {
        const squad = squad_data[i];
        const token = camo_token(squad.name);
        if (token === null) {
            continue;
        }
        camo_squads += 1;
        const vehicles = vehicle_members(squad.members);
        assert.ok(vehicles.length > 0, squad.name + " has no vehicle");
        for (let v = 0; v < vehicles.length; v++) {
            const identity = vehicles[v].toLowerCase();
            assert.ok(
                identity.indexOf(token) !== -1,
                squad.name + " uses " + vehicles[v] + ", expected a " + token + " vehicle"
            );
        }
    }
    assert.ok(camo_squads > 0);
});

test("German Panzer VI Ausf E camo1 squad spawns the camo Tiger with its crew", () => {
    world_builder.load_sqlite_squad_data();

    let squad: any = null;
    for (let i = 0; i < squad_data.length; i++) {
        if (squad_data[i].name === "German Panzer VI Ausf E camo1") {
            squad = squad_data[i];
            break;
        }
    }
    assert.ok(squad);
    assert.equal(
        squad.members,
        "german_afv_crew_mp40,german_afv_crew_mp40,german_afv_crew_expert,german_afv_crew_expert,german_afv_crew_expert,german_panzer_vi_ausf_e_camo1"
    );

    const world = new World();
    const map_objects = world_builder.get_squad_map_objects(squad.name);
    world_builder.convert_map_objects_to_world_objects(world, map_objects);

    const spawned = world.grid_manager.get_objects_from_all_grid_squares(true, true);
    const vehicles: any[] = [];
    const crew: any[] = [];
    for (let i = 0; i < spawned.length; i++) {
        const obj = spawned[i];
        if (obj.is_vehicle) {
            vehicles.push(obj);
        } else if (obj.is_human) {
            crew.push(obj);
        }
    }

    assert.equal(vehicles.length, 1);
    const vehicle = vehicles[0];
    assert.equal(vehicle.world_builder_identity, "german_panzer_vi_ausf_e_camo1");
    assert.deepEqual(vehicle.image_list, ["panzer_vi_ausf_e_chassis_camo1"]);
    assert.deepEqual(vehicle.ai.turrets[0].image_list, ["panzer_vi_ausf_e_turret_camo1"]);
    assert.equal(vehicle.ai.vehicle_crew.length, 5);
    assert.equal(crew.length, 5);

    const formed = squad_builder.create_squads(vehicles.concat(crew));
    assert.equal(formed.length, 1);
    assert.equal(formed[0].length, 6);

    for (let i = 0; i < crew.length; i++) {
        crew[i].ai.squad = { faction: "german" };
        crew[i].world_coords = vehicle.world_coords.slice();
        crew[i].ai.switch_task_enter_vehicle(vehicle, null);
        crew[i].ai.update_task_enter_vehicle();
    }

    let occupied = 0;
    const roles: string[] = [];
    for (let i = 0; i < vehicle.ai.vehicle_crew.length; i++) {
        const role = vehicle.ai.vehicle_crew[i];
        assert.equal(role.role_occupied, true, role.role_name);
        assert.ok(role.human);
        assert.equal(role.human.ai.memory["current_task"], "task_vehicle_crew");
        occupied += 1;
        roles.push(role.role_name);
    }
    assert.equal(occupied, 5);
    assert.deepEqual(roles, [
        "driver",
        "gunner",
        "radio_operator",
        "commander",
        "assistant_gunner",
    ]);
});
