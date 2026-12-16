/**
 * graphics_2d_pygame camera, culling, cache keys, and text queues.
 * test/generate_chunk_5c_graphics.py runs the Python methods with a fake
 * pygame and writes test/fixtures/chunk_5c_graphics.json.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";
import { py_mark_float } from "../code/ts_compat/py_runtime.js";
import { parse_screen_size } from "../code/twe.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_5c_graphics.json", "utf8"));

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    return Math.abs(actual - expected) <= 1e-6;
}

class MetricFont {
    size: number;
    drawn: any[];

    constructor(size: number) {
        this.size = size;
        this.drawn = [];
    }

    get_rect(text: string): any {
        const value = text == null ? "" : String(text);
        return new pygame.Rect(0, 0, value.length * this.size, this.size + 3);
    }

    render_to(_surf: any, dest: number[], text: string, color: any): void {
        this.drawn.push({
            text: text,
            x: dest[0],
            y: dest[1],
            color: color,
        });
    }
}

function bare(): any {
    const engine = Object.create(Graphics_2D_Pygame.prototype);
    engine.screen_size = [800, 600];
    engine.screen_center = [400, 300];
    engine.view_buffer = 100;
    engine.render_level_count = 10;
    engine.renderlists = [];
    for (let i = 0; i < 10; i++) {
        engine.renderlists.push([]);
    }
    engine.render_count = 0;
    engine.image_cache = new Map();
    engine.images = {};
    engine.small_font = new MetricFont(14);
    engine.medium_font = new MetricFont(18);
    engine.large_font = new MetricFont(30);
    engine.menu_color = "#ffffff";
    engine.color_black = "#000000";
    engine.draw_collision = false;
    engine.double_buffering = true;
    engine.screen = new pygame.Surface([800, 600]);
    engine.background = new pygame.Surface([800, 600]);
    engine.mode = 1;
    engine.vsync_enabled = true;
    engine.max_fps = 60;
    engine.debug_text_frame_counter = 0;
    engine.debug_text_update_interval = 30;
    engine.key_press_actions = new Map();
    engine.key_down_translations = new Map();
    engine.quit = false;
    engine.saved_scale = null;
    engine.last_aar_screenshot_time = 0;
    engine.aar_screenshot_interval = 10;
    return engine;
}

function square(name: string, top_left: number[], bottom_right: number[], objects: any[]): any {
    return {
        name: name,
        top_left: top_left,
        bottom_right: bottom_right,
        wo_objects: objects,
        visible: false,
        switch_to_visible() {
            this.visible = true;
        },
    };
}

function wo(name: string, fields: any): any {
    return Object.assign({
        name: name,
        render: true,
        scale_modifier: 0,
        minimum_visible_scale: 0,
        render_level: 2,
        is_player: false,
        is_turret: false,
        world_coords: [0, 0],
        screen_coords: [0, 0],
        ai: null,
    }, fields);
}

test("camera translation", () => {
    for (const row of fixture.translation) {
        const engine = bare();
        engine.screen_center = row.center.slice();
        const player = { world_coords: row.coords.slice(), screen_coords: [0, 0] };
        engine.world = { scale: row.scale, player: player };
        const translation = engine.get_translation();
        assert.deepEqual(translation, row.translation);
        assert.deepEqual(player.screen_coords, row.player_screen);
    }
});

test("grid culling and screen coordinates", () => {
    const engine = bare();
    engine.screen_size = [800, 600];
    engine.screen_center = [400, 300];
    const player = { world_coords: [0, 0], screen_coords: [0, 0] };
    const vehicle = { world_coords: [10, 20] };
    const turret = wo("turret", {
        is_turret: true,
        world_coords: [14, 23],
        render_level: 4,
        ai: { vehicle: vehicle },
    });
    const hidden = wo("hidden", { render: false, world_coords: [5, 5] });
    const tiny = wo("tiny", { world_coords: [6, 6], minimum_visible_scale: 5, scale_modifier: 0 });
    const near = wo("near", { world_coords: [10.5, -0.5], render_level: 3 });
    const edge = wo("edge", { world_coords: [490, 0], render_level: 1 });
    const far = wo("far", { world_coords: [10000, 10000], render_level: 2 });
    const player_wo = wo("player", { is_player: true, world_coords: player.world_coords, render_level: 5 });
    const squares = [
        square("near", [-100, -100], [100, 100], [near, hidden, tiny, turret, player_wo]),
        square("edge", [490, -10], [800, 10], [edge]),
        square("far", [10000, 10000], [11000, 11000], [far]),
    ];
    const index = new Map();
    for (const item of squares) {
        index.set(item.name, item);
    }
    engine.world = { scale: 1, player: player, grid_manager: { index_map: index } };
    engine.update_render_info();
    const rendered = [];
    for (let level = 0; level < engine.renderlists.length; level++) {
        for (const item of engine.renderlists[level]) {
            rendered.push({ name: item.name, level: level, screen: item.screen_coords.slice() });
        }
    }
    const visible: any = {};
    for (const item of squares) {
        visible[item.name] = item.visible;
    }
    assert.equal(engine.render_count, fixture.cull[0].render_count);
    assert.deepEqual(visible, fixture.cull[0].visible);
    assert.deepEqual(rendered, fixture.cull[0].rendered);
    assert.deepEqual(player.screen_coords, fixture.cull[0].player_screen);

    const engine2 = bare();
    engine2.screen_size = [640, 480];
    engine2.screen_center = [320, 240];
    const player2 = { world_coords: [1.5, -2.5], screen_coords: [0, 0] };
    const body = wo("body", { world_coords: [1.25, 0.25], render_level: 3 });
    const other = wo("other", {
        world_coords: [-80, 40],
        render_level: 2,
        scale_modifier: 0.25,
        minimum_visible_scale: 2,
    });
    const gone = wo("gone", { world_coords: [5000, 5000] });
    const squares2 = [
        square("a", [-50, -50], [50, 50], [body, other]),
        square("b", [5000, 5000], [5100, 5100], [gone]),
    ];
    const index2 = new Map();
    for (const item of squares2) {
        index2.set(item.name, item);
    }
    engine2.world = { scale: 2, player: player2, grid_manager: { index_map: index2 } };
    engine2.update_render_info();
    const rendered2 = [];
    for (let level = 0; level < engine2.renderlists.length; level++) {
        for (const item of engine2.renderlists[level]) {
            rendered2.push({ name: item.name, level: level, screen: item.screen_coords.slice() });
        }
    }
    assert.deepEqual(rendered2, fixture.cull[1].rendered);
    assert.equal(engine2.render_count, fixture.cull[1].render_count);
    assert.deepEqual(player2.screen_coords, fixture.cull[1].player_screen);
});

test("image cache keys and blit offsets", () => {
    const original = pygame.transform.rotozoom;
    pygame.transform.rotozoom = (surf: any, angle: number, scale: number) => {
        return new pygame.Surface(surf.get_size());
    };
    try {
        for (const row of fixture.cache) {
            if (row.null_center) {
                const engine = bare();
                const blank: any = { image_center: null, rotation_angle: 0 };
                engine.update_image_blit_offset(blank, 1);
                assert.equal(blank.image_blit_offset, null);
                continue;
            }
            const engine = bare();
            engine.world = { scale: row.world_scale };
            const base = new pygame.Surface(row.size);
            const image_list = row.index === 1 ? ["other", row.image] : [row.image, "other"];
            engine.images = {};
            engine.images[row.image] = base;
            if (row.index === 1) {
                engine.images["other"] = base;
            }
            let calls = 0;
            pygame.transform.rotozoom = () => {
                calls += 1;
                return new pygame.Surface(row.size);
            };
            const sprite: any = {
                reset_image: true,
                image_list: image_list,
                image_index: row.index,
                rotation_angle: row.angle,
                scale_modifier: row.modifier,
                image_center: null,
                image_rotation_offset: row.rotation_offset,
            };
            engine.reset_pygame_image(sprite);
            const after_first = calls;
            const scale_cache = engine.image_cache.get(row.world_scale);
            const keys = Object.keys(scale_cache);
            assert.deepEqual(keys, [row.key]);
            assert.deepEqual(sprite.image_center, row.center);
            assert.equal(sprite.image_blit_offset.length, row.blit_offset.length);
            for (let i = 0; i < row.blit_offset.length; i++) {
                assert.ok(
                    near(sprite.image_blit_offset[i], row.blit_offset[i]),
                    row.key + " offset " + sprite.image_blit_offset[i] + " vs " + row.blit_offset[i]
                );
            }
            const first_image = sprite.image;
            engine.reset_pygame_image(sprite);
            assert.equal(after_first, row.calls_after_first);
            assert.equal(calls, row.calls_after_second);
            assert.equal(sprite.image, first_image);
        }
    } finally {
        pygame.transform.rotozoom = original;
    }
});

test("text queue slice and overlay order", () => {
    const engine = bare();
    const player = { world_coords: [0, 0], screen_coords: [0, 0] };
    engine.world = {
        scale: 1,
        player: player,
        grid_manager: { index_map: new Map() },
        text_queue: ["alpha", "bravo", "charlie", "delta"],
        text_queue_display_size: 2,
        world_menu: { text_queue: ["menu-1", "menu-2"] },
        debug_mode: true,
        debug_text_queue: ["dbg"],
        display_vehicle_text: true,
        vehicle_text_queue: ["veh"],
        display_weapon_range: false,
    };
    engine.render_mode_1();
    assert.equal(engine.render_count, fixture.text.render_count);
    assert.deepEqual(engine.small_font.drawn, fixture.text.lines);
});

test("debug text queue inserts every frame until the 30th rebuilds", () => {
    const engine = bare();
    engine.render_count = 4;
    const updates: any[] = [];
    engine.world = {
        update(seconds: number, fps: number) {
            updates.push([seconds, fps]);
        },
        debug_mode: true,
        is_paused: false,
        debug_text_queue: [] as string[],
        update_debug_info() {
            engine.world.debug_text_queue = ["World scale: 1"];
        },
        aar_mode_enabled: false,
        exit_world: false,
        vehicle_diagnostics: false,
    };
    engine.clock = {
        tick(_framerate: number) {
            return 16;
        },
        get_fps() {
            return 60.4;
        },
    };
    pygame.event._reset();
    const snapshots = [];
    for (let i = 0; i < 30; i++) {
        engine.update();
        if (i === 0 || i === 28 || i === 29) {
            snapshots.push({
                frame: i + 1,
                queue: engine.world.debug_text_queue.slice(),
                counter: engine.debug_text_frame_counter,
            });
        }
    }
    assert.deepEqual(snapshots, fixture.debug_queue.snapshots);
    assert.deepEqual(updates[0], fixture.debug_queue.first_update);
    assert.equal(updates.length, fixture.debug_queue.update_count);
});

test("briefing layout and fit_menu_line", () => {
    const engine = bare();
    engine.screen_size = [800, 600];
    const banner = {
        kicker: "QUICK BATTLE",
        title: "A very long battle title that should be shortened for the column",
        page: "2 / 4",
        facts: ["German 1944", "Soviet", "Winter", "Points 5000", "Map north"],
    };
    const footer = ["[Enter] start", "[Esc] back", "[Left] page", "[Right] page", "edit counts with numbers"];
    const layout = engine.briefing_layout(banner, footer);
    assert.deepEqual(layout, fixture.briefing.wide);
    const narrow = bare();
    narrow.screen_size = [320, 240];
    const narrow_layout = narrow.briefing_layout({ facts: ["one", "two", "three", "four"] }, ["hold"]);
    assert.deepEqual(narrow_layout, fixture.briefing.narrow);
    const fit = [
        engine.fit_menu_line("short", 200),
        engine.fit_menu_line("abcdefghijklmnopqrstuvwxyz", 14 * 8),
        engine.fit_menu_line(null, 100),
        engine.fit_menu_line("", 100),
        engine.fit_menu_line("abcdef", 10),
        engine.fit_menu_line("hello world", 14 * 6, engine.medium_font),
    ];
    assert.deepEqual(fit, fixture.briefing.fit);
});

test("parse_screen_size", () => {
    for (const row of fixture.screen_size) {
        const size = parse_screen_size(row.text);
        if (row.size === null) {
            assert.equal(size, null, String(row.text));
        } else {
            assert.deepEqual(size, row.size, String(row.text));
        }
    }
});

test("load_all_images skips non-png and __pycache__, overwrite flag", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "twe-img-"));
    fs.mkdirSync(path.join(root, "a"));
    fs.mkdirSync(path.join(root, "b"));
    fs.mkdirSync(path.join(root, "a", "__pycache__"));
    fs.writeFileSync(path.join(root, "a", "solo.png"), "");
    fs.writeFileSync(path.join(root, "a", "notes.txt"), "");
    fs.writeFileSync(path.join(root, "a", "__pycache__", "hidden.png"), "");
    fs.writeFileSync(path.join(root, "a", "dup.png"), "");
    fs.writeFileSync(path.join(root, "b", "dup.png"), "");
    fs.writeFileSync(path.join(root, "b", "extra.PNG"), "");
    const seen: string[] = [];
    const original = pygame.image.load;
    pygame.image.load = ((filepath: string) => {
        seen.push(filepath);
        return new pygame.Surface([1, 1]);
    }) as any;
    try {
        const engine = bare();
        engine.load_all_images(root, true);
        assert.ok(engine.images["solo"]);
        assert.ok(engine.images["dup"]);
        assert.ok(engine.images["extra"]);
        assert.equal(engine.images["hidden"], undefined);
        assert.equal(engine.images["notes"], undefined);
        const dup_loads = seen.filter((item) => item.endsWith("dup.png"));
        assert.equal(dup_loads.length, 2);
        engine.load_all_images(root, false);
        assert.equal(seen.filter((item) => item.endsWith("dup.png")).length, 2);
        assert.equal(seen.filter((item) => item.indexOf("__pycache__") !== -1).length, 0);
        assert.equal(seen.filter((item) => item.endsWith(".txt")).length, 0);
    } finally {
        pygame.image.load = original;
        fs.rmSync(root, { recursive: true, force: true });
    }
});

test("screenshot name matches str(round(world_seconds, 2))", () => {
    const engine = bare();
    engine.screenshot_folder = "shots";
    engine.world = { world_seconds: 0 };
    const paths: string[] = [];
    const original = pygame.image.save;
    pygame.image.save = ((_surf: any, filepath: string) => {
        paths.push(filepath);
    }) as any;
    try {
        engine.create_screenshot();
        py_mark_float(engine.world, "world_seconds");
        engine.world.world_seconds = 1;
        engine.create_screenshot();
        engine.world.world_seconds = 1.25;
        engine.create_screenshot();
    } finally {
        pygame.image.save = original;
    }
    assert.deepEqual(paths, [
        "shots/twe-0.png",
        "shots/twe-1.0.png",
        "shots/twe-1.25.png",
    ]);
});
