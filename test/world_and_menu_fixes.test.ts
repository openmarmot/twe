/**
 * Fixes for world_menu (#264) and world (#268).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIHuman } from "../code/ai/ai_human.js";
import { AINone } from "../code/ai/ai_none.js";
import { handle_world_exit } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import { VehicleRole } from "../code/engine/vehicle_role.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { WorldObject } from "../code/engine/world_object.js";
import { World_Menu } from "../code/engine/world_menu.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function bare_world(): any {
    return {
        player: null,
        map_square_name: null,
        exit_world: false,
        return_to_main_menu: false,
        vehicle_diagnostics: false,
        vehicle_diagnostics_vehicle: null,
        debug_mode: false,
        text_queue: [],
        display_vehicle_text: false,
    };
}

test("coffee grinder key 4 closes the menu", () => {
    const world = bare_world();
    world.player = {
        ai: {
            inventory: [{ name: "coffee_beans", volume: 2, weight: 1 }],
        },
    };
    const menu = new World_Menu(world);
    menu.active_menu = "coffee_grinder";
    menu.selected_object = {
        name: "coffee_grinder",
        ai: { grind: () => null },
    };

    assert.doesNotThrow(() => {
        menu.coffee_grinder_menu("4");
    });
    assert.equal(menu.active_menu, "none");
    assert.equal(menu.selected_object, null);
    assert.deepEqual(menu.text_queue, []);
});

test("hit marker key 1 closes the menu and opens diagnostics", () => {
    const world = bare_world();
    const vehicle = { name: "panzer" };
    const menu = new World_Menu(world);
    menu.active_menu = "hit_marker";
    menu.selected_object = {
        ai: {
            hit_object: vehicle,
            hit_data: {
                hit_object_name: "panzer",
                projectile_name: "ap",
                penetrated: true,
                hit_side: "front",
                hit_compartment: "hull",
                distance: 40,
                result: "bounce",
            },
        },
    };

    menu.hit_marker_menu("1");

    assert.equal(menu.active_menu, "none");
    assert.equal(world.vehicle_diagnostics, true);
    assert.equal(world.vehicle_diagnostics_vehicle, vehicle);
});

test("human menu labels an upper-body wearable as Upper Body", () => {
    const player = { world_coords: [0, 0] };
    const soldier: any = {
        name: "Hans",
        world_coords: [200, 0],
        ai: {
            squad: {
                faction: "german",
                squad_leader: null,
                command_squad: null,
                members: [],
            },
            memory: {},
            is_medic: false,
            is_afv_trained: false,
            is_expert_marksman: false,
            is_field_commander: false,
            blood_pressure: 100,
            hunger: 0,
            thirst: 0,
            fatigue: 0,
            confirmed_kills: 0,
            probable_kills: 0,
            wearable_head: { name: "stahlhelm" },
            wearable_upper_body: { name: "field_blouse" },
            primary_weapon: null,
            throwable: null,
            antitank: null,
            wallet: {},
        },
    };
    const world = bare_world();
    world.player = player;
    const menu = new World_Menu(world);
    menu.selected_object = soldier;

    menu.human_menu(null);

    assert.ok(menu.text_queue.includes("Head: stahlhelm"));
    assert.ok(menu.text_queue.includes("Upper Body: field_blouse"));
    assert.equal(menu.text_queue.includes("Head: field_blouse"), false);
});

test("internal vehicle menu tolerates a missing role", () => {
    const world = bare_world();
    world.player = {
        world_coords: [0, 0],
        ai: {
            blood_pressure: 90,
            memory: {
                task_vehicle_crew: { vehicle_role: null },
            },
        },
    };
    const menu = new World_Menu(world);
    menu.menu_state = "internal";
    menu.selected_object = vehicle_stub();

    assert.doesNotThrow(() => {
        menu.vehicle_menu(null);
    });
    assert.ok(menu.text_queue.includes("Current Vehicle Role: none"));

    world.player.ai.memory["task_vehicle_crew"]["vehicle_role"] = "none";
    assert.doesNotThrow(() => {
        menu.vehicle_menu(null);
    });
    assert.ok(menu.text_queue.includes("Current Vehicle Role: none"));

    world.player.ai.memory["task_vehicle_crew"]["vehicle_role"] = {
        role_name: "driver",
    };
    menu.vehicle_menu(null);
    assert.ok(menu.text_queue.includes("Current Vehicle Role: driver"));
});

test("quick battle exit returns to the main menu", () => {
    const world = bare_world();
    world.player = { world_coords: [12.5, -4] };
    world.map_square_name = null;
    const menu = new World_Menu(world);
    menu.active_menu = "exit_world";

    assert.doesNotThrow(() => {
        menu.exit_world_menu(null);
    });
    assert.equal(world.return_to_main_menu, true);
    assert.equal(world.exit_world, false);
    assert.equal(menu.active_menu, "none");

    let mode = -1;
    let menu_name = "";
    let unloaded = false;
    handle_world_exit({
        world: world,
        game_menu: {
            change_menu(name: string) {
                menu_name = name;
            },
        },
        strategic_map: {
            unload_world() {
                unloaded = true;
            },
        },
        switch_mode(next: number) {
            mode = next;
        },
    });
    assert.equal(mode, 0);
    assert.equal(menu_name, "start");
    assert.equal(unloaded, false);
    assert.equal(world.return_to_main_menu, false);

    // a named map square still leaves for the strategic map
    const campaign = bare_world();
    campaign.map_square_name = "crossroads";
    campaign.player = { world_coords: [1, 1] };
    const campaign_menu = new World_Menu(campaign);
    campaign_menu.exit_world_menu("1");
    assert.equal(campaign.exit_world, true);
    assert.equal(campaign.return_to_main_menu, false);

    let strategic_mode = -1;
    let strategic_unloaded = false;
    handle_world_exit({
        world: campaign,
        game_menu: { change_menu() { throw new Error("campaign exit is not the main menu"); } },
        strategic_map: {
            unload_world() {
                strategic_unloaded = true;
            },
        },
        switch_mode(next: number) {
            strategic_mode = next;
        },
    });
    assert.equal(strategic_mode, 2);
    assert.equal(strategic_unloaded, true);
});

test("spawn_player stores task_player_control in memory", () => {
    const world = new World();
    world.player_spawn_faction = "german";
    const human = new WorldObject(world, ["soldier"], AIHuman);
    human.name = "Hans";
    human.is_human = true;
    const squad = { members: [human], faction: "german" };
    human.ai.squad = squad;
    world.tactical_ai["german"].squads = [squad];

    assert.equal(world.spawn_player(), true);
    assert.equal(human.is_player, true);
    assert.equal(human.ai.memory["current_task"], "task_player_control");
    assert.equal(
        Object.prototype.hasOwnProperty.call(human.ai.memory, "task_player_control"),
        true,
    );
    assert.deepEqual(human.ai.memory["task_player_control"], {});
});

test("check_map_bounds queues a wood_log and skips shots and terrain", () => {
    const world = new World();
    world.map_size = 1000;

    const wood = world_builder.spawn_object(world, [5000, 0], "wood_log", false);
    world.add_object(wood);

    const truck = new WorldObject(world, ["truck"], AINone);
    truck.name = "truck";
    truck.is_vehicle = true;
    truck.world_coords = [5000, 10];
    world.add_object(truck);

    const shot = world_builder.spawn_object(world, [5000, 20], "projectile", false);
    world.add_object(shot);

    const tree = world_builder.spawn_object(world, [-5000, 0], "pinus_sylvestris", false);
    world.add_object(tree);

    const home_log = world_builder.spawn_object(world, [10, 10], "wood_log", false);
    world.add_object(home_log);

    world.check_map_bounds();

    assert.ok(world.exit_queue.includes(wood));
    assert.ok(world.exit_queue.includes(truck));
    assert.equal(world.exit_queue.includes(shot), false);
    assert.equal(world.exit_queue.includes(tree), false);
    assert.equal(world.exit_queue.includes(home_log), false);
});

test("process_exit_queue dismounts vehicle passengers", () => {
    const world = new World();
    world.player = { world_coords: [0, 0], name: "player" };

    const vehicle: any = {
        name: "kubelwagen",
        is_human: false,
        is_vehicle: true,
        ai: {
            turrets: [{ name: "mg" }],
            vehicle_crew: [],
            brake_power: 0,
            vehicle_disabled: false,
        },
    };
    const passenger = new WorldObject(world, ["soldier"], AIHuman);
    passenger.name = "Fritz";
    passenger.is_human = true;
    passenger.is_player = false;
    passenger.world_coords = [10, 10];
    passenger.render = false;

    const seat = new VehicleRole("passenger", vehicle);
    seat.is_passenger = true;
    seat.role_occupied = true;
    seat.human = passenger;
    vehicle.ai.vehicle_crew.push(seat);
    passenger.ai.memory["current_task"] = "task_vehicle_crew";
    passenger.ai.memory["task_vehicle_crew"] = { vehicle_role: seat };

    const empty = new VehicleRole("driver", vehicle);
    vehicle.ai.vehicle_crew.push(empty);

    world.exit_queue.push(vehicle);
    world.process_exit_queue();

    assert.equal(seat.role_occupied, false);
    assert.equal(seat.human, null);
    assert.equal(passenger.ai.in_vehicle(), false);
    assert.equal(passenger.ai.memory["task_vehicle_crew"], undefined);
    assert.equal(passenger.render, true);
    assert.equal(empty.role_occupied, false);
    assert.equal(empty.human, null);
    assert.ok(world.remove_queue.includes(vehicle));
    assert.ok(world.remove_queue.includes(vehicle.ai.turrets[0]));
    assert.deepEqual(world.exit_queue, []);
});

function vehicle_stub(): any {
    return {
        name: "kubelwagen",
        world_coords: [0, 0],
        ai: {
            radio: null,
            vehicle_crew: [
                { role_name: "driver", role_occupied: false },
            ],
            collision_log: [],
            towed_object: null,
        },
    };
}
