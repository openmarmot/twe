/**
 * Debug menu overlay: tabs, vehicle catalog filters, hit-testing,
 * scrolling, and spawning every category including grain_mill and
 * ruined_factory.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import { World_Menu } from "../code/engine/world_menu.js";
import {
    AIRFIELD_SPAWNS,
    BUILDING_SPAWNS,
    FIELD_SPAWNS,
    GROUND_SPAWNS,
    MISC_SPAWNS,
    TREE_SPAWNS,
    WEAPON_SPAWNS,
    box_fully_visible,
    box_intersects_viewport,
    filter_vehicle_catalog,
    hit_test_targets,
    layout_debug_menu,
    nation_from_identity,
} from "../code/engine/debug_menu_ui.js";
import {
    DebugMenu,
    discover_vehicle_catalog,
    reset_vehicle_catalog_cache,
} from "../code/engine/debug_menu.js";
import { NOT_FINISHED_VEHICLES } from "../code/engine/object_defs/vehicles/register_vehicles.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function spawn_world(): World {
    const world = new World();
    world.player = {
        world_coords: [100, 200],
        name: "player",
        ai: {
            in_vehicle(): boolean {
                return false;
            },
        },
    };
    return world;
}

function queued_identities(world: World): string[] {
    return world.add_queue.map((obj: any) => obj.world_builder_identity);
}

function click_card(menu: DebugMenu, id: string): any {
    menu.set_screen_size(1280, 720);
    const built = menu.rebuild_hits();
    const card = built.view.cards.find((entry: any) => entry.item.id === id);
    assert.ok(card, "missing card " + id);
    menu.scroll = Math.max(0, card.y - built.view.viewport.y);
    menu.rebuild_hits();
    const x = card.x + 12;
    const y = card.y + 12 - menu.scroll;
    return menu.handle_click(x, y);
}

test("keyboard 1-5 switches debug menu tabs and resets scroll", () => {
    const world = spawn_world();
    const menu = new World_Menu(world);
    menu.handle_input("tilde");
    assert.equal(menu.active_menu, "debug");
    assert.equal(menu.debug_overlay.current_tab, "actions");

    menu.handle_input("2");
    assert.equal(menu.debug_overlay.current_tab, "vehicles");
    menu.debug_overlay.scroll = 40;
    menu.handle_input("3");
    assert.equal(menu.debug_overlay.current_tab, "weapons");
    assert.equal(menu.debug_overlay.scroll, 0);
    menu.handle_input("4");
    assert.equal(menu.debug_overlay.current_tab, "buildings");
    menu.handle_input("5");
    assert.equal(menu.debug_overlay.current_tab, "misc");
    menu.handle_input("1");
    assert.equal(menu.debug_overlay.current_tab, "actions");
    assert.equal(menu.active_menu, "debug");
});

test("tilde and escape close the debug overlay", () => {
    const world = spawn_world();
    const menu = new World_Menu(world);
    menu.handle_input("tilde");
    assert.equal(menu.active_menu, "debug");
    menu.handle_input("tilde");
    assert.equal(menu.active_menu, "none");

    menu.handle_input("tilde");
    menu.handle_input("esc");
    assert.equal(menu.active_menu, "none");
});

test("vehicle catalog discovers registered vehicles and skips wheels and turrets", () => {
    reset_vehicle_catalog_cache();
    const catalog = discover_vehicle_catalog(true);
    const identities = catalog.map((entry) => entry.identity);
    assert.ok(identities.includes("german_stug_iii_ausf_g"));
    assert.ok(identities.includes("soviet_t34_85"));
    assert.ok(identities.includes("german_smg42"));
    assert.ok(identities.includes("german_sd_kfz_251_base"));
    assert.ok(NOT_FINISHED_VEHICLES.length >= 19);
    const wip_ids = filter_vehicle_catalog(catalog, "wip").map((entry) => entry.identity).sort();
    assert.deepEqual(wip_ids, [...NOT_FINISHED_VEHICLES].sort());
    for (const identity of NOT_FINISHED_VEHICLES) {
        assert.ok(identities.includes(identity), "missing unfinished vehicle " + identity);
        const entry = catalog.find((row) => row.identity === identity);
        assert.equal(entry.wip, true);
    }
    for (const identity of [
        "american_m26_pershing",
        "american_m4a3_76w_hvss",
        "american_m4a3e2_jumbo",
        "german_nashorn",
        "german_tiger_ii",
        "soviet_t44",
    ]) {
        assert.ok(NOT_FINISHED_VEHICLES.includes(identity), "missing WIP identity " + identity);
    }
    assert.equal(identities.includes("stug_iii_wheel"), false);
    assert.equal(identities.includes("t34_85_turret"), false);
    const stug = catalog.find((entry) => entry.identity === "german_stug_iii_ausf_g");
    assert.equal(stug.nation, "german");
    assert.equal(stug.is_base, false);
    assert.equal(typeof stug.name, "string");
    assert.ok(stug.name.length > 0);
    assert.equal(nation_from_identity("red_bicycle"), "other");
    assert.equal(nation_from_identity("soviet_ba_64"), "soviet");
});

test("nation, WIP, and base filters keep the matching vehicles", () => {
    const catalog = [
        { identity: "german_stug_iii_ausf_g", name: "StuG", nation: "german", wip: false, is_base: false },
        { identity: "soviet_t34_85", name: "T-34-85", nation: "soviet", wip: false, is_base: false },
        { identity: "american_sherman", name: "Sherman", nation: "american", wip: true, is_base: false },
        { identity: "british_churchill", name: "Churchill", nation: "british", wip: false, is_base: false },
        { identity: "red_bicycle", name: "Bicycle", nation: "other", wip: false, is_base: false },
        { identity: "german_sd_kfz_251_base", name: "251 base", nation: "german", wip: false, is_base: true },
        { identity: "german_nashorn", name: "Nashorn", nation: "german", wip: true, is_base: false },
    ];
    assert.equal(filter_vehicle_catalog(catalog, "all").length, 6);
    assert.deepEqual(
        filter_vehicle_catalog(catalog, "german").map((entry) => entry.identity),
        ["german_stug_iii_ausf_g", "german_nashorn"]
    );
    assert.deepEqual(
        filter_vehicle_catalog(catalog, "soviet").map((entry) => entry.identity),
        ["soviet_t34_85"]
    );
    assert.deepEqual(
        filter_vehicle_catalog(catalog, "american").map((entry) => entry.identity),
        ["american_sherman"]
    );
    assert.deepEqual(
        filter_vehicle_catalog(catalog, "british").map((entry) => entry.identity),
        ["british_churchill"]
    );
    assert.deepEqual(
        filter_vehicle_catalog(catalog, "other").map((entry) => entry.identity),
        ["red_bicycle"]
    );
    assert.deepEqual(
        filter_vehicle_catalog(catalog, "wip").map((entry) => entry.identity).sort(),
        ["american_sherman", "german_nashorn"]
    );
    assert.equal(filter_vehicle_catalog(catalog, "all", true).length, 7);
    assert.equal(Array.isArray(NOT_FINISHED_VEHICLES), true);
});

test("header tabs, close pill, and spawn cards hit-test to the right action", () => {
    const layout = layout_debug_menu(1280, 720);
    assert.equal(layout.header.h, 62);
    assert.ok(layout.content.y + layout.content.h <= layout.toast.y);
    assert.equal(
        box_fully_visible({ x: 0, y: 10, w: 10, h: 8 }, { x: 0, y: 0, w: 20, h: 20 }),
        true
    );
    assert.equal(
        box_fully_visible({ x: 0, y: 15, w: 10, h: 10 }, { x: 0, y: 0, w: 20, h: 20 }),
        false
    );
    assert.equal(
        box_intersects_viewport({ x: 0, y: 15, w: 10, h: 10 }, { x: 0, y: 0, w: 20, h: 20 }),
        true
    );
    assert.equal(
        box_intersects_viewport({ x: 0, y: 21, w: 10, h: 10 }, { x: 0, y: 0, w: 20, h: 20 }),
        false
    );
    const world = spawn_world();
    const overlay = new DebugMenu(world);
    overlay.set_screen_size(1280, 720);
    overlay.open();
    const built = overlay.rebuild_hits();
    const vehicles_tab = built.layout.tabs.find((tab: any) => tab.id === "vehicles");
    const tab_hit = hit_test_targets(
        overlay.hit_targets,
        vehicles_tab.x + 4,
        vehicles_tab.y + 4
    );
    assert.equal(tab_hit.kind, "tab");
    assert.equal(tab_hit.id, "vehicles");
    overlay.handle_click(vehicles_tab.x + 4, vehicles_tab.y + 4);
    assert.equal(overlay.current_tab, "vehicles");

    overlay.set_tab("actions");
    overlay.world.debug_mode = false;
    click_card(overlay, "toggle_debug");
    assert.equal(world.debug_mode, true);
    assert.equal(overlay.toast, "Debug mode on");

    const close_hit = hit_test_targets(
        overlay.hit_targets,
        built.layout.close.x + 4,
        built.layout.close.y + 4
    );
    assert.equal(close_hit.kind, "close");
    const closed = overlay.handle_click(built.layout.close.x + 4, built.layout.close.y + 4);
    assert.equal(closed.close, true);
});

test("vehicle list scrolls with keys and stays inside the content range", () => {
    const world = spawn_world();
    const overlay = new DebugMenu(world);
    overlay.set_screen_size(1280, 720);
    overlay.set_tab("vehicles");
    overlay.rebuild_hits();
    assert.ok(overlay.content_height > overlay.viewport_height);
    overlay.handle_keydown("down");
    assert.ok(overlay.scroll > 0);
    const after_down = overlay.scroll;
    overlay.handle_wheel(-1);
    assert.ok(overlay.scroll > after_down);
    const max_scroll = Math.max(0, overlay.content_height - overlay.viewport_height);
    for (let i = 0; i < 20 && overlay.scroll < max_scroll; i++) {
        overlay.handle_keydown("pagedown");
    }
    assert.equal(overlay.scroll, max_scroll);
    overlay.handle_keydown("pageup");
    overlay.handle_keydown("up");
    assert.ok(overlay.scroll < overlay.content_height - overlay.viewport_height);
});

test("spawning keeps the debug menu open and covers every category", () => {
    const world = spawn_world();
    const menu = new World_Menu(world);
    menu.handle_input("tilde");
    const overlay = menu.debug_overlay;
    overlay.set_screen_size(1280, 720);

    overlay.set_tab("vehicles");
    overlay.vehicle_filter = "all";
    overlay.rebuild_hits();
    const nashorn_or_stug = overlay.visible_vehicles().find(
        (entry) => entry.identity === "german_stug_iii_ausf_g"
    );
    assert.ok(nashorn_or_stug);
    click_card(overlay, "german_stug_iii_ausf_g");
    assert.equal(menu.active_menu, "debug");
    assert.ok(queued_identities(world).includes("german_stug_iii_ausf_g"));
    const stug = world.add_queue.find(
        (obj: any) => obj.world_builder_identity === "german_stug_iii_ausf_g"
    );
    assert.equal(stug.world_coords[0], 150);
    assert.equal(stug.world_coords[1], 200);
    assert.match(overlay.toast, /Spawned/);

    overlay.set_tab("weapons");
    for (const weapon of WEAPON_SPAWNS) {
        click_card(overlay, weapon.id);
    }
    for (const weapon of WEAPON_SPAWNS) {
        for (const piece of weapon.items) {
            assert.ok(
                queued_identities(world).includes(piece.kind),
                "missing weapon spawn " + piece.kind
            );
        }
    }

    overlay.set_tab("buildings");
    overlay.scroll = 0;
    for (const building of BUILDING_SPAWNS) {
        overlay.rebuild_hits();
        const card = overlay.rebuild_hits().view.cards.find(
            (entry: any) => entry.item.id === building.id
        );
        assert.ok(card, "missing building card " + building.id);
        if (card.y + card.h > overlay.layout().content.y + overlay.viewport_height) {
            overlay.scroll = Math.max(0, card.y - overlay.layout().content.y);
        }
        click_card(overlay, building.id);
        const spawned = world.add_queue.find(
            (obj: any) => obj.world_builder_identity === building.identity
            && obj.world_coords[0] === 100 + building.dx
        );
        assert.ok(spawned, "failed to spawn " + building.identity);
        assert.equal(spawned.world_coords[1], 200);
    }
    assert.ok(BUILDING_SPAWNS.some((entry) => entry.identity === "grain_mill"));
    assert.ok(BUILDING_SPAWNS.some((entry) => entry.identity === "ruined_factory"));

    for (const tree of TREE_SPAWNS) {
        overlay.rebuild_hits();
        const card = overlay.rebuild_hits().view.cards.find(
            (entry: any) => entry.item.id === tree.id
        );
        overlay.scroll = Math.max(0, card.y - overlay.layout().content.y);
        click_card(overlay, tree.id);
        assert.ok(queued_identities(world).includes(tree.identity));
    }
    for (const field of FIELD_SPAWNS) {
        overlay.rebuild_hits();
        const card = overlay.rebuild_hits().view.cards.find(
            (entry: any) => entry.item.id === field.id
        );
        overlay.scroll = Math.max(0, card.y - overlay.layout().content.y);
        click_card(overlay, field.id);
        assert.ok(queued_identities(world).includes(field.identity));
    }
    for (const ground of GROUND_SPAWNS) {
        overlay.rebuild_hits();
        const card = overlay.rebuild_hits().view.cards.find(
            (entry: any) => entry.item.id === ground.id
        );
        overlay.scroll = Math.max(0, card.y - overlay.layout().content.y);
        click_card(overlay, ground.id);
        assert.ok(queued_identities(world).includes(ground.identity));
    }
    for (const airfield of AIRFIELD_SPAWNS) {
        overlay.rebuild_hits();
        const card = overlay.rebuild_hits().view.cards.find(
            (entry: any) => entry.item.id === airfield.id
        );
        overlay.scroll = Math.max(0, card.y - overlay.layout().content.y);
        click_card(overlay, airfield.id);
        assert.ok(queued_identities(world).includes(airfield.identity));
    }

    overlay.set_tab("misc");
    overlay.scroll = 0;
    for (const misc of MISC_SPAWNS) {
        click_card(overlay, misc.id);
    }
    assert.ok(queued_identities(world).includes("dani"));
    assert.ok(queued_identities(world).includes("radio_feldfu_b"));
    assert.ok(queued_identities(world).includes("feldfunk_battery_charger"));
    assert.ok(queued_identities(world).includes("pickle_jar"));
    assert.ok(queued_identities(world).includes("vodka"));
    assert.ok(queued_identities(world).includes("hangar"));
    const strip = world.add_queue.filter((obj: any) =>
        String(obj.world_builder_identity).startsWith("airfield_")
    );
    // Ground-tab cards already spawned one of each airfield tile, then the
    // misc strip adds an 8x4 mixed patch.
    assert.equal(strip.length, 9 + 32);
    assert.equal(
        world.add_queue.filter((obj: any) => obj.world_builder_identity === "concrete_square").length,
        0
    );
    const fuel = world.add_queue.find(
        (obj: any) => obj.world_builder_identity === "german_fuel_can"
    );
    assert.equal(fuel.rotation_angle, 0);
    const grid = world.add_queue.find(
        (obj: any) => obj.world_builder_identity === "grid_50_foot"
    );
    assert.equal(grid.world_coords[0], 100);
    assert.equal(grid.rotation_angle, 0);
    assert.equal(menu.active_menu, "debug");
});

test("mouse clicks and wheel stay inside the debug overlay", () => {
    pygame.event._reset();
    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.quit = false;
    engine.mode = 1;
    engine.screen_size = [1280, 720];
    engine.world = spawn_world();
    engine.vehicle_diagnostics = { handle_wheel() { throw new Error("diagnostics wheel"); } };
    engine.key_down_translations = new Map();
    engine.key_press_actions = new Map();
    engine.get_mouse_screen_coords = () => [40, 40];
    engine.world.scale = 1.0;
    engine.world.world_menu.handle_input("tilde");
    engine.world.world_menu.debug_overlay.set_screen_size(1280, 720);

    let selected = false;
    engine.select_closest_object_with_mouse = () => {
        selected = true;
    };

    pygame.event.post(new pygame.event.Event(pygame.MOUSEBUTTONDOWN, {
        button: 1,
        pos: [40, 40],
    }));
    engine.handle_input();
    assert.equal(selected, false);
    assert.equal(engine.world.world_menu.active_menu, "debug");

    const start_scale = engine.world.scale;
    pygame.event.post(new pygame.event.Event(pygame.MOUSEBUTTONDOWN, {
        button: 5,
        pos: [40, 200],
    }));
    engine.handle_input();
    assert.equal(engine.world.scale, start_scale);
});

test("non-debug menus still fill the text queue", () => {
    const world = spawn_world();
    world.player.ai.inventory = [{ name: "coffee_beans", volume: 2, weight: 1 }];
    const menu = new World_Menu(world);
    menu.active_menu = "coffee_grinder";
    menu.selected_object = {
        name: "coffee_grinder",
        ai: { grind: () => null },
    };
    menu.coffee_grinder_menu(null);
    assert.ok(menu.text_queue.length > 0);
    assert.equal(menu.active_menu, "coffee_grinder");
});
