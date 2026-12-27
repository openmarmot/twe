/**
 * Low-risk client rendering cleanups: unclipped blit save/restore skip,
 * bounded sprite LRU cache, zoom-dependent angle quantization, and
 * sub-pixel decorative decal culling.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIAnimatedSprite } from "../code/ai/ai_animated_sprite.js";
import {
    Graphics_2D_Pygame,
    MAX_IMAGE_CACHE_SIZE,
    quantize_render_angle,
    should_cull_tiny_decal,
} from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function mock_canvas_surface(width: number, height: number): {
    surf: pygame.Surface;
    calls: string[];
} {
    const surf = new pygame.Surface([width, height]);
    const calls: string[] = [];
    const ctx = {
        save(): void {
            calls.push("save");
        },
        restore(): void {
            calls.push("restore");
        },
        beginPath(): void {
            calls.push("beginPath");
        },
        rect(): void {
            calls.push("rect");
        },
        clip(): void {
            calls.push("clip");
        },
        drawImage(): void {
            calls.push("drawImage");
        },
        fillRect(): void {
            calls.push("fillRect");
        },
    };
    surf.canvas = { width: width, height: height };
    surf._ctx = ctx;
    return { surf: surf, calls: calls };
}

function cache_engine(scale: number): any {
    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.image_cache = new Map();
    engine.images = {};
    engine.world = { scale: scale };
    engine.screen = {
        blits: [] as any[],
        blit(image: any, dest: any): void {
            this.blits.push([image, dest]);
        },
    };
    return engine;
}

function cache_object(name: string, angle: number): any {
    return {
        image_list: [name],
        image_index: 0,
        rotation_angle: angle,
        scale_modifier: 0,
        reset_image: true,
        image: null,
        image_size: null,
        image_center: null,
        image_blit_offset: null,
        image_rotation_offset: [0, 0],
        screen_coords: [10, 10],
    };
}

function dummy_images(engine: any, names: string[], size: number[]): void {
    for (const name of names) {
        engine.images[name] = new pygame.Surface(size);
    }
}

test("Surface.blit skips save/restore when unclipped and clips when a clip rect is set", () => {
    const dest = mock_canvas_surface(32, 32);
    const source = mock_canvas_surface(8, 8);

    dest.surf.blit(source.surf, [2, 3]);
    assert.deepEqual(dest.calls, ["drawImage"]);

    dest.calls.length = 0;
    dest.surf.set_clip(new pygame.Rect(0, 0, 32, 32));
    dest.surf.blit(source.surf, [2, 3]);
    assert.deepEqual(dest.calls, ["drawImage"]);

    dest.calls.length = 0;
    dest.surf.set_clip(new pygame.Rect(4, 4, 10, 10));
    dest.surf.blit(source.surf, [2, 3]);
    assert.deepEqual(dest.calls, ["save", "beginPath", "rect", "clip", "drawImage", "restore"]);

    dest.calls.length = 0;
    dest.surf.set_clip(null);
    dest.surf.fill([255, 0, 0]);
    assert.ok(dest.calls.includes("save"));
    assert.ok(dest.calls.includes("restore"));
});

test("quantize_render_angle uses fine steps zoomed in and coarser steps zoomed out", () => {
    assert.equal(quantize_render_angle(12.24, 1.0), 12.0);
    assert.equal(quantize_render_angle(12.26, 1.0), 12.5);
    assert.equal(quantize_render_angle(12.24, 2.5), 12.0);
    assert.equal(quantize_render_angle(12.4, 0.5), 12.0);
    assert.equal(quantize_render_angle(12.6, 0.5), 13.0);
    assert.equal(quantize_render_angle(12.4, 0.1), 12.0);
    assert.equal(quantize_render_angle(13.6, 0.1), 15.0);
    assert.equal(quantize_render_angle(12.4, 0.01), 10.0);
    assert.equal(quantize_render_angle(13.0, 0.01), 15.0);
    assert.notEqual(
        quantize_render_angle(12.24, 1.0),
        quantize_render_angle(12.24, 0.01)
    );
});

test("image_cache LRU stays bounded and keeps recently used entries", () => {
    const engine = cache_engine(1.0);
    dummy_images(engine, ["sprite"], [8, 8]);

    const first = cache_object("sprite", 0);
    engine.reset_pygame_image(first);
    const first_key = engine.image_cache.keys().next().value;
    assert.equal(engine.image_cache.size, 1);

    for (let i = 1; i <= MAX_IMAGE_CACHE_SIZE; i++) {
        const wo = cache_object("sprite", i * 0.5);
        engine.reset_pygame_image(wo);
        assert.ok(engine.image_cache.size <= MAX_IMAGE_CACHE_SIZE);
    }
    assert.equal(engine.image_cache.size, MAX_IMAGE_CACHE_SIZE);
    assert.equal(engine.image_cache.has(first_key), false);

    const survivor_key = Array.from(engine.image_cache.keys())[0];
    const survivor_angle = 1 * 0.5;
    const survivor = cache_object("sprite", survivor_angle);
    engine.reset_pygame_image(survivor);
    assert.equal(engine.image_cache.has(survivor_key), true);

    const extra = cache_object("sprite", (MAX_IMAGE_CACHE_SIZE + 1) * 0.5);
    engine.reset_pygame_image(extra);
    assert.equal(engine.image_cache.size, MAX_IMAGE_CACHE_SIZE);
    assert.equal(engine.image_cache.has(survivor_key), true);
    assert.equal(Array.from(engine.image_cache.keys())[0] === survivor_key, false);
});

test("tiny decorative decals cull at far zoom while gameplay objects still blit", () => {
    const world = new World();
    world.scale = 0.01;
    const engine = cache_engine(0.01);
    engine.world = world;

    const decorative_ids = ["tank_tracks", "dirt", "blood_splatter", "brass", "small_smoke", "light_smoke"];
    const kept_ids = [
        "civilian_man",
        "german_panzer_iv_ausf_g",
        "barn",
        "terrain_green",
        "picea_abies",
        "hit_marker",
        "small_explosion",
    ];

    const spawned: any[] = [];
    for (const id of decorative_ids.concat(kept_ids)) {
        const obj = world_builder.spawn_object(world, [0, 0], id, false);
        spawned.push(obj);
        dummy_images(engine, obj.image_list, [32, 32]);
        obj.screen_coords = [20, 20];
        engine.reset_pygame_image(obj);
    }

    for (const obj of spawned) {
        const source = engine.images[obj.image_list[obj.image_index]];
        const source_size = source ? source.get_size() : null;
        if (decorative_ids.includes(obj.world_builder_identity)) {
            assert.equal(
                should_cull_tiny_decal(obj, 0.01, source_size),
                true,
                obj.world_builder_identity + " should cull at scale 0.01"
            );
        } else {
            assert.equal(
                should_cull_tiny_decal(obj, 0.01, source_size),
                false,
                obj.world_builder_identity + " should stay visible at scale 0.01"
            );
        }
        engine.blit_world_object(obj);
    }

    const decorative_count = decorative_ids.length;
    assert.equal(engine.screen.blits.length, kept_ids.length);
    assert.equal(spawned.length, decorative_count + kept_ids.length);

    const tracks = spawned[0];
    tracks.image_blit_offset = [3, 4];
    tracks.image_size = [8, 8];
    engine.world.scale = 1.0;
    engine.screen.blits = [];
    engine.blit_world_object(tracks);
    assert.equal(engine.screen.blits.length, 1);
    assert.deepEqual(engine.screen.blits[0][1], [17, 16]);
});

test("zoomed-out decorative decals still expire through AIAnimatedSprite", () => {
    const world = new World();
    world.scale = 0.01;
    world.fps = 60;
    world.minimum_fps = 20;
    world.remove_queue = [];
    const tracks = world_builder.spawn_object(world, [0, 0], "tank_tracks", false);
    tracks.world = world;
    tracks.grid_square = { visible: true };
    tracks.ai.self_delete_when_not_visible = true;
    tracks.ai.update();
    assert.equal(world.remove_queue.includes(tracks), true);

    const hidden = world_builder.spawn_object(world, [0, 0], "dirt", false);
    hidden.world = world;
    hidden.grid_square = { visible: false };
    hidden.ai.self_delete_when_not_visible = true;
    hidden.ai.update();
    assert.equal(world.remove_queue.includes(hidden), true);

    const sprite = new AIAnimatedSprite({
        world: world,
        grid_square: { visible: false },
        wo_stop(): void {
            world.remove_queue.push(this);
        },
        minimum_visible_scale: 0.4,
    });
    sprite.self_delete_when_not_visible = true;
    sprite.update();
    assert.equal(world.remove_queue.length >= 3, true);
});
