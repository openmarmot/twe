/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : debug menu overlay state, catalog discovery, and spawn/actions.
 * Opened with ~ from the world menu. Drawing stays in debug_menu_render.ts.
 */

import * as random from "../ts_compat/random.js";
import { py_print, py_str } from "../ts_compat/py_runtime.js";

import * as world_builder from "./world_builder.js";
import * as math_2d from "./math_2d.js";
import * as log from "./log.js";
import * as self_debug_world from "./self_debug_world.js";
import { OBJECT_REGISTRY } from "./object_registry.js";
import { NOT_FINISHED_VEHICLES } from "./object_defs/vehicles/register_vehicles.js";
import {
    ACTION_CARDS,
    BUILDING_SECTIONS,
    DEBUG_TABS,
    MISC_SPAWNS,
    WEAPON_SPAWNS,
    box_intersects_viewport,
    clamp_debug_scroll,
    clip_box_to_viewport,
    filter_vehicle_catalog,
    hit_test_targets,
    is_base_hull,
    is_wip_vehicle,
    layout_card_grid,
    layout_debug_menu,
    layout_filter_pills,
    layout_sectioned_cards,
    nation_from_identity,
    scrolled_box,
    vehicle_spawn_dx,
} from "./debug_menu_ui.js";
import { default_pill_width } from "./tactical_ui.js";

let cached_vehicle_catalog: any[] = null;

export function reset_vehicle_catalog_cache() {
    cached_vehicle_catalog = null;
}

function catalog_stub_world(): any {
    // Turrets spawned by vehicle builders call wo_start(), which only
    // needs add_queue. A full World would pull world_menu into this module.
    return {
        add_queue: [],
        remove_queue: [],
        world_seconds: 0,
        hit_markers: false,
        player: null,
        grid_manager: null,
    };
}

export function discover_vehicle_catalog(force: boolean = false): any[] {
    if (!force && cached_vehicle_catalog !== null) {
        return cached_vehicle_catalog;
    }
    const stub = catalog_stub_world();
    const identities = Object.keys(OBJECT_REGISTRY).sort();
    const catalog = [];
    for (const identity of identities) {
        let spawned = null;
        try {
            spawned = world_builder.spawn_object(stub, [0, 0], identity, false);
        } catch (_err) {
            spawned = null;
        }
        if (spawned == null || spawned.is_vehicle !== true) {
            continue;
        }
        catalog.push({
            identity: identity,
            name: spawned.name ? String(spawned.name) : identity,
            nation: nation_from_identity(identity),
            wip: is_wip_vehicle(identity, NOT_FINISHED_VEHICLES),
            is_base: is_base_hull(identity),
        });
    }
    catalog.sort((a, b) => {
        if (a.nation !== b.nation) {
            return a.nation < b.nation ? -1 : 1;
        }
        if (a.name !== b.name) {
            return a.name < b.name ? -1 : 1;
        }
        return a.identity < b.identity ? -1 : 1;
    });
    cached_vehicle_catalog = catalog;
    return catalog;
}

export class DebugMenu {
    world: any;
    current_tab: string;
    vehicle_filter: string;
    show_bases: boolean;
    scroll: number;
    content_height: number;
    viewport_height: number;
    screen_size: number[];
    toast: string;
    toast_seconds: number;
    hit_targets: any[];
    measure: any;

    constructor(world: any) {
        this.world = world;
        this.current_tab = "actions";
        this.vehicle_filter = "all";
        this.show_bases = false;
        this.scroll = 0;
        this.content_height = 0;
        this.viewport_height = 0;
        this.screen_size = [1280, 720];
        this.toast = "";
        this.toast_seconds = 0;
        this.hit_targets = [];
        this.measure = default_pill_width;
    }

    open() {
        this.scroll = 0;
        this.toast = "";
        this.toast_seconds = 0;
        this.rebuild_hits();
    }

    set_screen_size(width: any, height: any) {
        this.screen_size = [
            Math.max(640, Number(width) || 1280),
            Math.max(480, Number(height) || 720),
        ];
    }

    set_measure(measure: any) {
        if (typeof measure === "function") {
            this.measure = measure;
        }
    }

    tick(dt: any) {
        if (this.toast_seconds > 0) {
            this.toast_seconds -= Number(dt) || 0;
            if (this.toast_seconds <= 0) {
                this.toast = "";
                this.toast_seconds = 0;
            }
        }
    }

    show_toast(message: string) {
        this.toast = String(message || "");
        this.toast_seconds = 2.4;
    }

    player_in_vehicle(): boolean {
        const player = this.world && this.world.player;
        if (player == null || player.ai == null || typeof player.ai.in_vehicle !== "function") {
            return false;
        }
        return !!player.ai.in_vehicle();
    }

    collect_status(): any {
        return {
            debug: !!(this.world && this.world.debug_mode),
            hits: !!(this.world && this.world.hit_markers),
            aar: !!(this.world && this.world.aar_mode_enabled),
            in_vehicle: this.player_in_vehicle(),
            tab: this.current_tab,
            filter: this.vehicle_filter,
            show_bases: this.show_bases,
            toast: this.toast_seconds > 0 ? this.toast : "",
        };
    }

    visible_vehicles(): any[] {
        return filter_vehicle_catalog(
            discover_vehicle_catalog(),
            this.vehicle_filter,
            this.show_bases
        );
    }

    layout(): any {
        return layout_debug_menu(this.screen_size[0], this.screen_size[1], this.measure);
    }

    content_view(layout: any): any {
        const content = layout.content;
        if (this.current_tab === "vehicles") {
            const filters = layout_filter_pills(content, this.measure);
            const viewport = {
                x: content.x,
                y: content.y + 32,
                w: content.w,
                h: Math.max(80, content.h - 40),
            };
            const vehicles = this.visible_vehicles().map((entry) => {
                return {
                    id: entry.identity,
                    title: entry.name,
                    detail: entry.identity,
                    identity: entry.identity,
                    nation: entry.nation,
                    wip: entry.wip,
                    is_base: entry.is_base,
                    kind: "vehicle",
                };
            });
            const grid = layout_card_grid(vehicles, viewport, 78, 8);
            return {
                filters: filters,
                viewport: viewport,
                cards: grid.cards,
                headers: [],
                content_height: grid.content_height + 12,
            };
        }
        if (this.current_tab === "buildings") {
            const viewport = {
                x: content.x,
                y: content.y,
                w: content.w,
                h: Math.max(80, content.h - 8),
            };
            const sectioned = layout_sectioned_cards(BUILDING_SECTIONS, viewport, 64, 8);
            return {
                filters: [],
                viewport: viewport,
                cards: sectioned.cards,
                headers: sectioned.headers,
                content_height: sectioned.content_height + 12,
            };
        }
        let items: any[] = ACTION_CARDS;
        let card_h = 84;
        if (this.current_tab === "weapons") {
            items = WEAPON_SPAWNS;
            card_h = 72;
        } else if (this.current_tab === "misc") {
            items = MISC_SPAWNS;
            card_h = 72;
        }
        const viewport = {
            x: content.x,
            y: content.y,
            w: content.w,
            h: Math.max(80, content.h - 8),
        };
        const grid = layout_card_grid(items, viewport, card_h, 8);
        return {
            filters: [],
            viewport: viewport,
            cards: grid.cards,
            headers: [],
            content_height: grid.content_height + 12,
        };
    }

    rebuild_hits() {
        const layout = this.layout();
        const view = this.content_view(layout);
        this.viewport_height = view.viewport.h;
        this.content_height = view.content_height;
        this.scroll = clamp_debug_scroll(this.scroll, this.content_height, this.viewport_height);
        const targets = [];
        targets.push({
            kind: "close",
            id: "close",
            ...layout.close,
        });
        for (const tab of layout.tabs) {
            targets.push({
                kind: "tab",
                id: tab.id,
                x: tab.x,
                y: tab.y,
                w: tab.w,
                h: tab.h,
            });
        }
        for (const pill of view.filters) {
            targets.push({
                kind: pill.id === "show_bases" ? "show_bases" : "filter",
                id: pill.id,
                x: pill.x,
                y: pill.y,
                w: pill.w,
                h: pill.h,
            });
        }
        for (const card of view.cards) {
            const drawn = scrolled_box(card, this.scroll);
            if (!box_intersects_viewport(drawn, view.viewport)) {
                continue;
            }
            const hit = clip_box_to_viewport(drawn, view.viewport);
            if (hit == null || hit.w <= 0 || hit.h <= 0) {
                continue;
            }
            targets.push({
                kind: this.current_tab === "actions" ? "action" : "spawn",
                id: card.item.id,
                item: card.item,
                x: hit.x,
                y: hit.y,
                w: hit.w,
                h: hit.h,
            });
        }
        this.hit_targets = targets;
        return { layout: layout, view: view };
    }

    set_tab(tab_id: any) {
        const next = String(tab_id || "actions");
        let found = false;
        for (const tab of DEBUG_TABS) {
            if (tab[1] === next) {
                found = true;
                break;
            }
        }
        if (!found) {
            return;
        }
        this.current_tab = next;
        this.scroll = 0;
        this.toast = "";
        this.toast_seconds = 0;
        this.rebuild_hits();
    }

    handle_keydown(key: any): boolean {
        if (key === "1") {
            this.set_tab("actions");
            return true;
        }
        if (key === "2") {
            this.set_tab("vehicles");
            return true;
        }
        if (key === "3") {
            this.set_tab("weapons");
            return true;
        }
        if (key === "4") {
            this.set_tab("buildings");
            return true;
        }
        if (key === "5") {
            this.set_tab("misc");
            return true;
        }
        if (key === "up") {
            this.scroll_by(-28);
            return true;
        }
        if (key === "down") {
            this.scroll_by(28);
            return true;
        }
        if (key === "pageup") {
            this.scroll_by(-Math.max(28, this.viewport_height));
            return true;
        }
        if (key === "pagedown") {
            this.scroll_by(Math.max(28, this.viewport_height));
            return true;
        }
        return false;
    }

    handle_wheel(direction: number) {
        if (direction > 0) {
            this.scroll_by(-36);
        } else if (direction < 0) {
            this.scroll_by(36);
        }
    }

    scroll_by(delta: number) {
        this.rebuild_hits();
        this.scroll = clamp_debug_scroll(
            this.scroll + delta,
            this.content_height,
            this.viewport_height
        );
        this.rebuild_hits();
    }

    handle_click(x: any, y: any): any {
        this.rebuild_hits();
        const hit = hit_test_targets(this.hit_targets, x, y);
        if (hit == null) {
            return { handled: true, close: false };
        }
        if (hit.kind === "close") {
            return { handled: true, close: true };
        }
        if (hit.kind === "tab") {
            this.set_tab(hit.id);
            return { handled: true, close: false };
        }
        if (hit.kind === "filter") {
            this.vehicle_filter = hit.id;
            this.scroll = 0;
            this.rebuild_hits();
            return { handled: true, close: false };
        }
        if (hit.kind === "show_bases") {
            this.show_bases = !this.show_bases;
            this.scroll = 0;
            this.rebuild_hits();
            return { handled: true, close: false };
        }
        if (hit.kind === "action") {
            this.run_action(hit.id);
            this.rebuild_hits();
            return { handled: true, close: false };
        }
        if (hit.kind === "spawn") {
            this.run_spawn(hit.item);
            this.rebuild_hits();
            return { handled: true, close: false };
        }
        return { handled: true, close: false };
    }

    spawn_at(dx: number, dy: number, kind: string): any {
        const player = this.world && this.world.player;
        const px = player && player.world_coords ? player.world_coords[0] : 0;
        const py = player && player.world_coords ? player.world_coords[1] : 0;
        return world_builder.spawn_object(
            this.world,
            [px + dx, py + dy],
            kind,
            true
        );
    }

    run_action(action_id: any) {
        const id = String(action_id || "");
        if (id === "toggle_debug") {
            this.world.debug_mode = !this.world.debug_mode;
            this.show_toast(this.world.debug_mode ? "Debug mode on" : "Debug mode off");
            return;
        }
        if (id === "toggle_hits") {
            this.world.toggle_hit_markers();
            this.show_toast(this.world.hit_markers ? "Hit markers on" : "Hit markers off");
            return;
        }
        if (id === "toggle_aar") {
            this.world.aar_mode_enabled = !this.world.aar_mode_enabled;
            log.add_data(
                "info",
                "After Action Report mode : " + py_str(this.world.aar_mode_enabled),
                true,
            );
            this.show_toast(this.world.aar_mode_enabled ? "AAR mode on" : "AAR mode off");
            return;
        }
        if (id === "radio_comms") {
            const ais = Object.keys(this.world.tactical_ai || {});
            for (let i = 0; i < ais.length; i++) {
                this.world.tactical_ai[ais[i]].send_radio_comms_check();
            }
            log.add_data(
                "info", "comms check sent on all tactical_ai channels", true
            );
            this.show_toast("Radio comms check sent");
            return;
        }
        if (id === "self_debug") {
            self_debug_world.start(this.world);
            this.show_toast("Self-debug started");
            return;
        }
        if (id === "kill_humans") {
            this.world.kill_all_nonplayer_humans();
            this.show_toast("Killed non-player humans");
            return;
        }
        if (id === "print_squads") {
            const tacticals = Object.keys(this.world.tactical_ai || {});
            for (let t = 0; t < tacticals.length; t++) {
                const tactical = this.world.tactical_ai[tacticals[t]];
                py_print("============" + tactical.faction + "============");
                for (let s = 0; s < tactical.squads.length; s++) {
                    const squad = tactical.squads[s];
                    py_print("----Squad: " + squad.name + "----");
                    py_print("radio contact: " + py_str(squad.radio_contact));
                    py_print(
                        "radio recieve queue length: " + py_str(squad.radio_receive_queue.length)
                    );
                    py_print("radio send queue length: " + py_str(squad.radio_send_queue.length));
                    py_print("members: " + py_str(squad.members.length));
                    py_print("---------------------");
                }
            }
            this.show_toast("Printed squad info");
            return;
        }
        if (id === "empty_fuel") {
            if (!this.player_in_vehicle()) {
                this.show_toast("Enter a vehicle to empty fuel tanks");
                return;
            }
            const vehicle = this.world.player.ai.memory["task_vehicle_crew"][
                "vehicle_role"
            ].vehicle;
            for (let i = 0; i < vehicle.ai.fuel_tanks.length; i++) {
                const tank = vehicle.ai.fuel_tanks[i];
                if (tank.ai && Array.isArray(tank.ai.inventory) && tank.ai.inventory.length > 0) {
                    tank.ai.inventory = [];
                }
            }
            this.show_toast("Emptied fuel tanks");
        }
    }

    run_spawn(item: any) {
        if (item == null) {
            return;
        }
        if (item.kind === "vehicle" || item.identity) {
            const identity = item.identity || item.id;
            if (this.current_tab === "vehicles" || item.kind === "vehicle") {
                const spawned = this.spawn_at(vehicle_spawn_dx(identity), 0, identity);
                const label = spawned && spawned.name ? spawned.name : identity;
                this.show_toast("Spawned " + label);
                return;
            }
            const spawned = this.spawn_at(Number(item.dx) || 0, 0, identity);
            const label = spawned && spawned.name ? spawned.name : (item.title || identity);
            this.show_toast("Spawned " + label);
            return;
        }
        if (item.special === "runway") {
            const grasses = ["airfield_grass", "airfield_grass_b", "airfield_grass_c"];
            const tracks = [
                "airfield_worn_track", "airfield_worn_track_b", "airfield_worn_track_c",
            ];
            const origin = this.world.player.world_coords;
            for (let i = 0; i < 8; i++) {
                for (let j = 0; j < 4; j++) {
                    const identity = j === 1 || j === 2
                        ? random.choice(tracks)
                        : random.choice(grasses);
                    const temp = world_builder.spawn_object(
                        this.world,
                        [origin[0] + i * 256, origin[1] + j * 256],
                        identity,
                        true,
                    );
                    temp.rotation_angle = random.choice([0, 90, 180, 270]);
                }
            }
            this.show_toast("Spawned Airfield Strip");
            return;
        }
        const pieces = Array.isArray(item.items) ? item.items : [];
        for (const piece of pieces) {
            const spawned = this.spawn_at(Number(piece.dx) || 0, Number(piece.dy) || 0, piece.kind);
            if (spawned && piece.rotation !== undefined) {
                spawned.rotation_angle = piece.rotation;
            }
        }
        this.show_toast("Spawned " + (item.title || item.id));
    }
}
