/**
 * The diagnostics menu crashed because load_main_screen called
 * list.extend on a plain array. These tests rebuild Python's hit list
 * and then open the screen the way a quick battle does: left click,
 * External Vehicle Menu, every diagnostics key, then the other
 * external actions.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import { VehicleDiagnostics } from "../code/engine/vehicle_diagnostics.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";
import { set_virtual_ticks } from "../code/ts_compat/pygame_shim.js";

after(() => {
    set_virtual_ticks(null);
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(
    fs.readFileSync("test/fixtures/vehicle_diagnostics_fix.json", "utf8")
);

function buildVehicle(spec: any): any {
    function wheel(row: any): any {
        return { ai: { damaged: row.damaged, destroyed: row.destroyed } };
    }

    const turrets = [];
    for (const turret of spec.turrets) {
        turrets.push({
            name: turret.name,
            render: turret.render,
            image_list: turret.image_list.slice(),
            image_index: turret.image_index,
            image_rotation_offset: turret.image_rotation_offset.slice(),
            ai: {
                turret_rotation: turret.turret_rotation,
                position_offset: turret.position_offset.slice(),
                turret_jammed: turret.turret_jammed,
                primary_weapon: {
                    name: turret.weapon_name,
                    ai: { damaged: turret.weapon_damaged },
                },
            },
        });
    }

    const fuel_tanks = [];
    for (const tank of spec.fuel_tanks) {
        const inventory = [];
        for (const item of tank.inventory) {
            inventory.push({ name: item.name, volume: item.volume });
        }
        fuel_tanks.push({
            name: tank.name,
            ai: {
                punctured: tank.punctured,
                contaminated: tank.contaminated,
                inventory: inventory,
            },
        });
    }

    const wheels = spec.wheels;
    return {
        name: spec.name,
        image_list: spec.image_list.slice(),
        image_index: spec.image_index,
        image_rotation_offset: spec.image_rotation_offset.slice(),
        world_coords: spec.world_coords.slice(),
        ai: {
            vehicle_disabled: spec.vehicle_disabled,
            vehicle_armor: spec.vehicle_armor,
            passenger_compartment_armor: spec.passenger_compartment_armor,
            turrets: turrets,
            collision_log: spec.hits.map((row: any) => Object.assign({}, row)),
            front_left_wheels: wheels.front_left.map(wheel),
            front_right_wheels: wheels.front_right.map(wheel),
            rear_left_wheels: wheels.rear_left.map(wheel),
            rear_right_wheels: wheels.rear_right.map(wheel),
            engines: spec.engines.map((row: any) => ({ ai: { damaged: row.damaged } })),
            fuel_tanks: fuel_tanks,
        },
    };
}

function textLines(diag: VehicleDiagnostics): string[] {
    const lines = [];
    for (const row of diag.text_queue) {
        lines.push(row[0]);
    }
    return lines;
}

test("main screen hit list matches Python list.extend", () => {
    const center = fixture.screen_center;
    for (const row of fixture.cases) {
        const diag = new VehicleDiagnostics();
        diag.load(buildVehicle(row.spec), center);
        assert.deepEqual(textLines(diag), row.lines, row.name);
        assert.equal(diag.image_objects.length > 0, true, row.name);
    }
});

function hit(penetrated: boolean, penetrationValue: number, projectileName: string): any {
    return {
        penetrated: penetrated,
        penetration_value: penetrationValue,
        distance: 400.5,
        projectile_name: projectileName,
        armor_value: 80,
        hit_side: "front",
        hit_compartment: "hull",
        result: penetrated ? "crew" : "bounce",
        rotation_offset: 10,
        position_offset: [4, -2],
    };
}

function press(engine: any, key: string): void {
    const codes: Record<string, number> = {
        "1": pygame.K_1,
        "2": pygame.K_2,
        "3": pygame.K_3,
        "4": pygame.K_4,
        "5": pygame.K_5,
        "esc": pygame.K_ESCAPE,
        "x": pygame.K_x,
        "z": pygame.K_z,
    };
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, { key: codes[key] }));
    engine.update();
    engine.render();
}

function click(engine: any, at: number[]): void {
    pygame.mouse.set_pos(at[0], at[1]);
    pygame.event.post(new pygame.event.Event(pygame.MOUSEBUTTONDOWN, {
        button: 1,
        pos: [at[0], at[1]],
    }));
    engine.update();
    engine.render();
}

function menuText(engine: any): string[] {
    return engine.world.world_menu.text_queue.slice();
}

test("external vehicle menu opens diagnostics and its other actions", () => {
    set_virtual_ticks(0);
    const engine = new Graphics_2D_Pygame([800, 600]);
    engine.switch_mode(1);
    // Zoomed out far enough that a vehicle past max_menu_distance is
    // still inside the 75px click radius. That is the "view diagnostics"
    // line, as opposed to "vehicle diagnostics" when you are close.
    engine.world.scale = 0.5;

    const world = engine.world;
    const player = world_builder.spawn_object(world, [0, 0], "german_soldier", true);
    player.is_player = true;
    world.player = player;
    const can = world_builder.spawn_object(world, [0, 0], "german_fuel_can", false);
    player.ai.large_pickup = can;

    const tug = world_builder.spawn_object(world, [0, 0], "red_bicycle", true);
    player.ai.memory["current_task"] = "task_vehicle_crew";
    player.ai.memory["task_vehicle_crew"] = {
        "vehicle_role": { vehicle: tug, role_name: "driver" },
        "current_action": "driving",
    };

    const close = world_builder.spawn_object(
        world, [20, 0], "german_panzer_iv_ausf_g", true
    );
    close.ai.collision_log.push(hit(true, 20, "heavy AP"));
    close.ai.collision_log.push(hit(true, 5, "light AP"));
    close.ai.collision_log.push(hit(false, 8, "medium HE"));
    close.ai.collision_log.push(hit(false, 1, "small HE"));

    const far = world_builder.spawn_object(
        world, [120, 0], "german_panzer_iv_ausf_g", true
    );

    world.is_paused = false;
    engine.update();
    world.is_paused = true;
    engine.render();

    click(engine, far.screen_coords);
    assert.equal(world.world_menu.selected_object, far);
    assert.ok(menuText(engine).indexOf("1 - view diagnostics ") !== -1);

    press(engine, "1");
    assert.equal(engine.mode, 3);
    assert.equal(engine.vehicle_diagnostics.vehicle, far);
    assert.ok(textLines(engine.vehicle_diagnostics).indexOf(
        "[Esc to Exit]  [1 Main]  [2 Turrets]  [3 Crew]  [4 Engine]  [5 Wheels]"
    ) === 0);
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("Total hits - Penetrated: 0") !== -1
    ));

    press(engine, "2");
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("Turret:") === 0
    ));
    press(engine, "3");
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("crew role") !== -1
    ));
    press(engine, "4");
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("-- drivetrain --") !== -1
    ));
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("-- fuel --") !== -1
    ));
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("-- electrical --") !== -1
    ));
    press(engine, "5");
    assert.equal(textLines(engine.vehicle_diagnostics)[0].indexOf("[Esc to Exit]"), 0);
    press(engine, "1");
    assert.ok(textLines(engine.vehicle_diagnostics).some(
        (line) => line.indexOf("-- armor --") !== -1
    ));
    press(engine, "esc");
    assert.equal(engine.mode, 1);
    assert.equal(engine.vehicle_diagnostics.exit, false);
    assert.equal(world.scale, 0.5);

    engine.render();
    click(engine, close.screen_coords);
    assert.equal(world.world_menu.selected_object, close);
    const opened = menuText(engine);
    assert.ok(opened.indexOf("1 - vehicle diagnostics ") !== -1);
    assert.ok(opened.indexOf("2 - enter vehicle ") !== -1);
    assert.ok(opened.indexOf("3 - storage ") !== -1);
    assert.ok(opened.indexOf("4 - fuel ") !== -1);
    assert.ok(opened.indexOf("5 - Tow Vehicle") !== -1);

    press(engine, "1");
    assert.equal(engine.mode, 3);
    const main = textLines(engine.vehicle_diagnostics);
    assert.ok(main.some((line) => line.indexOf("[penetrated: True]") !== -1));
    assert.ok(main.some((line) => line.indexOf("[penetrated: False]") !== -1));
    assert.ok(main.some((line) => line.indexOf("heavy AP") !== -1));
    const heavy = main.findIndex((line) => line.indexOf("heavy AP") !== -1);
    const light = main.findIndex((line) => line.indexOf("light AP") !== -1);
    assert.ok(heavy !== -1 && light !== -1 && heavy < light);
    press(engine, "2");
    press(engine, "3");
    press(engine, "4");
    press(engine, "5");
    press(engine, "esc");
    assert.equal(engine.mode, 1);
    assert.equal(world.scale, 0.5);

    press(engine, "3");
    assert.equal(world.world_menu.active_menu, "storage");
    assert.ok(menuText(engine)[0].indexOf("-- Storage Menu:") === 0);
    press(engine, "1");
    assert.equal(world.world_menu.menu_state, "selected_object");
    const picked = world.world_menu.storage_menu_selection;
    press(engine, "2");
    assert.equal(world.world_menu.active_menu, "storage");
    assert.equal(close.ai.inventory.indexOf(picked), -1);
    // A fuel can is a large pickup, so it replaces what the player is
    // carrying instead of going into the small inventory.
    const held = player.ai.inventory.indexOf(picked) !== -1
        || player.ai.large_pickup === picked;
    assert.equal(held, true);

    click(engine, close.screen_coords);
    press(engine, "4");
    assert.equal(world.world_menu.active_menu, "fuel");
    assert.ok(menuText(engine)[0].indexOf("-- Fuel Menu:") === 0);
    const tank = close.ai.fuel_tanks[0];
    tank.ai.inventory[0].volume = 10;
    const carried = player.ai.large_pickup;
    const before = carried.ai.inventory[0].volume;
    press(engine, "1");
    assert.ok(carried.ai.inventory[0].volume < before);
    assert.ok(tank.ai.inventory[0].volume > 10);
    press(engine, "2");
    assert.equal(world.world_menu.active_menu, "fuel");

    click(engine, close.screen_coords);
    press(engine, "5");
    assert.equal(tug.ai.towed_object, close);
    assert.equal(close.ai.in_tow, true);
    assert.ok(world.text_queue.indexOf("[You attach the vehicle for towing]") !== -1);
    assert.equal(world.world_menu.active_menu, "none");

    click(engine, close.screen_coords);
    press(engine, "2");
    assert.equal(player.ai.memory["current_task"], "task_enter_vehicle");
    assert.equal(player.ai.memory["task_enter_vehicle"]["vehicle"], close);
    assert.ok(world.text_queue.indexOf("[ You climb into the vehicle ]") !== -1);
    assert.equal(world.world_menu.active_menu, "none");
});
