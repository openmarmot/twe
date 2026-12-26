/**
 * Vehicle diagnostics (mode 3) must ignore mouse-wheel and keyboard zoom.
 * Tactical world view (mode 1) still zooms, including after leaving diagnostics.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import * as log from "../code/engine/log.js";
import { VehicleDiagnostics } from "../code/engine/vehicle_diagnostics.js";
import { World } from "../code/engine/world.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function zoom_engine(): any {
    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.quit = false;
    engine.mode = 1;
    engine.world = new World();
    engine.world.player = {
        ai: {
            in_vehicle(): boolean {
                return false;
            },
        },
    };
    engine.vehicle_diagnostics = new VehicleDiagnostics();
    engine.key_down_translations = new Map([
        [pygame.K_LEFTBRACKET, "["],
        [pygame.K_RIGHTBRACKET, "]"],
        [pygame.K_ESCAPE, "esc"],
    ]);
    engine.key_press_actions = new Map();
    engine.get_mouse_screen_coords = () => [0, 0];
    // World starts at the most zoomed-in level, so zoom-in would be a no-op.
    engine.world.scale = 1.0;
    return engine;
}

function post_wheel(button: number, wheel_y: number): void {
    pygame.event.post(new pygame.event.Event(pygame.MOUSEBUTTONDOWN, {
        button: button,
        pos: [0, 0],
    }));
    pygame.event.post(new pygame.event.Event(pygame.MOUSEWHEEL, {
        x: 0,
        y: wheel_y,
        pos: [0, 0],
    }));
}

function post_zoom_keys(): void {
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, {
        key: pygame.K_LEFTBRACKET,
    }));
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, {
        key: pygame.K_RIGHTBRACKET,
    }));
}

test("mouse and keyboard zoom stay off in vehicle diagnostics and work in world view", () => {
    pygame.event._reset();
    const engine = zoom_engine();
    const start_scale = engine.world.scale;

    post_wheel(4, 1);
    engine.handle_input();
    assert.ok(engine.world.scale > start_scale, "wheel up should zoom in during world view");
    const zoomed_in = engine.world.scale;

    post_wheel(5, -1);
    engine.handle_input();
    assert.ok(engine.world.scale < zoomed_in, "wheel down should zoom out during world view");

    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, {
        key: pygame.K_RIGHTBRACKET,
    }));
    engine.handle_input();
    assert.ok(engine.world.scale > start_scale, "] should zoom in during world view");
    const after_key_in = engine.world.scale;

    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, {
        key: pygame.K_LEFTBRACKET,
    }));
    engine.handle_input();
    assert.ok(engine.world.scale < after_key_in, "[ should zoom out during world view");

    engine.mode = 3;
    const diagnostics_scale = engine.world.scale;

    post_wheel(4, 1);
    post_wheel(5, -1);
    post_zoom_keys();
    engine.handle_input();
    assert.equal(
        engine.world.scale,
        diagnostics_scale,
        "zoom inputs must not change scale while vehicle diagnostics is open"
    );

    engine.mode = 1;
    post_wheel(4, 1);
    engine.handle_input();
    assert.ok(
        engine.world.scale > diagnostics_scale,
        "wheel zoom should work again after leaving vehicle diagnostics"
    );

    pygame.event._reset();
});
