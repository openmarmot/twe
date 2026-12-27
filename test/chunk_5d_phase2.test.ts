/**
 * Chunk 5D phase 2. The dev tools draw through the canvas pygame shim.
 * Browser SQL reads the bundled game_data tables; the static site test
 * covers the built pages and manifests.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { main as query_check_main } from "../code/data/query_check.js";
import * as log from "../code/engine/log.js";
import { ImageTool } from "../code/tools/image_tool.js";
import {
    ProjectileReview,
    SCREEN_W as PROJECTILE_W,
    load_projectiles,
} from "../code/tools/projectile_data_tool.js";
import {
    SCREEN_H as SQUAD_H,
    SCREEN_W as SQUAD_W,
    SquadReview,
    load_squads,
} from "../code/tools/squad_data_tool.js";
import * as shim from "../code/ts_compat/pygame_shim.js";
import { pygame } from "../code/ts_compat/tools_pygame.js";

const DB = "code/data/data.sqlite";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

test("tool pygame is the canvas shim, callable the way Python calls it", () => {
    assert.equal(pygame.display, shim.display);
    assert.equal(pygame.draw, shim.draw);
    assert.equal(pygame.freetype, shim.freetype);
    assert.equal(pygame.init, shim.init);

    const rect = pygame.Rect(10, 20, 30, 40);
    assert.ok(rect instanceof shim.Rect);
    rect.height = 80;
    assert.equal(rect.x, 10);
    assert.equal(rect.y, 20);
    assert.equal(rect.top, 20);
    assert.equal(rect.h, 80);
    assert.equal(rect.bottom, 100);

    const grown = new shim.Rect(1, 2, 3, 4);
    grown.height = 9;
    assert.equal(grown.top, 2);
    assert.equal(grown.bottom, 11);
    assert.equal(grown.w, 3);

    const surface = pygame.Surface([12, 7], pygame.SRCALPHA);
    assert.ok(surface instanceof shim.Surface);
    assert.equal(surface.get_width(), 12);
    assert.equal(surface.get_height(), 7);
    assert.equal(surface._flags, pygame.SRCALPHA);
    const background = pygame.surface.Surface([4, 5]).convert();
    assert.equal(background.get_size()[0], 4);
    assert.equal(background.get_size()[1], 5);
    assert.equal(new shim.Surface([3, 4]).get_width(), 3);

    const clock = pygame.time.Clock();
    assert.equal(typeof clock.tick, "function");
    assert.equal(typeof new shim.time.Clock().tick, "function");

    const font = pygame.freetype.SysFont(null, 14);
    const named = pygame.freetype.SysFont(pygame.font.get_default_font(), 13);
    const pair = font.render("Kar98k", [20, 20, 20]);
    assert.equal(pair.length, 2);
    assert.ok(pair[0].get_width() >= 1);
    assert.ok(pair[1].height >= 1);
    assert.equal(typeof named.get_rect("A").width, "number");
    pygame.freetype.init();

    pygame.draw.rect(surface, [214, 226, 236], rect, 0, 5);
    pygame.draw.rect(surface, [0, 0, 0], [0, 0, 4, 4], 1, 3);
    pygame.draw.lines(surface, [10, 20, 30], false, [[0, 0], [4, 2], [8, 1]], 2);

    const failed = new pygame.error("transform");
    assert.ok(failed instanceof pygame.error);
    assert.equal(pygame.display.get_driver(), "dummy");

    assert.equal(pygame.TEXTINPUT, 771);
    assert.equal(pygame.MOUSEWHEEL, 1027);
    assert.equal(pygame.MOUSEBUTTONUP, 1026);
    assert.equal(pygame.MOUSEMOTION, 1024);
    assert.equal(pygame.KMOD_SHIFT, 3);
    assert.equal(pygame.KMOD_CTRL, 192);
    assert.equal(pygame.KMOD_META, 3072);
    assert.equal(pygame.K_PAGEUP, 1073741899);
    assert.equal(pygame.K_PAGEDOWN, 1073741902);
    assert.equal(pygame.K_HOME, 1073741898);
    assert.equal(pygame.K_END, 1073741901);
    assert.equal(pygame.K_KP_ENTER, 1073741912);
    assert.equal(pygame.SRCALPHA, 65536);
    assert.equal(pygame.DOUBLEBUF, shim.DOUBLEBUF);

    const wheel = new shim.event.Event(shim.MOUSEWHEEL, { x: 0, y: -1, pos: [3, 4] });
    assert.equal(wheel.y, -1);
    assert.equal(wheel.pos[0], 3);
    const typed = new shim.event.Event(shim.TEXTINPUT, { text: "a" });
    assert.equal(typed.text, "a");
    assert.equal(typed.mod, 0);

    pygame.key.set_repeat(400, 50);
    assert.equal(pygame.key.get_mods(), 0);
    pygame.key.set_repeat(0);
    assert.equal(pygame.key.get_mods(), 0);
});

test("squad and projectile tools render one frame on the shim", () => {
    const squads = load_squads(DB);
    assert.ok(squads.length > 0);
    const squad = new SquadReview(squads, true);
    squad.render();
    assert.equal(squad.screen.get_width(), SQUAD_W);
    assert.equal(squad.screen.get_height(), SQUAD_H);
    pygame.key.set_repeat(0);

    const rounds = load_projectiles(DB);
    assert.ok(rounds.length > 0);
    const review = new ProjectileReview(rounds, true);
    review.plot_toggle(rounds[0]["name"]);
    review.render();
    assert.equal(review.screen.get_width(), PROJECTILE_W);
    pygame.key.set_repeat(0);
});

test("image tool renders one frame of a vehicle", () => {
    const tool = new ImageTool([1200, 900]);
    assert.equal(tool.load_object_def("german_stug_iii_ausf_g"), true);
    tool.render();
    assert.equal(tool.screen.get_width(), 1200);
    assert.ok(tool.image_objects.length > 0);
    pygame.key.set_repeat(0);
});

test("query_check still reads projectile_data under Node", () => {
    const data = query_check_main(DB);
    const names = Object.keys(data);
    assert.ok(names.length > 10);
    const sample = data[names[0]];
    assert.equal(typeof sample, "object");
    assert.equal(Object.prototype.hasOwnProperty.call(sample, "name"), false);
    assert.ok("velocity" in sample);
});

