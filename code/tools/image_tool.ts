/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * A special tool for working with images.
 *
 * Load an object definition and place its sprites using the currently
 * defined offsets (image_rotation_offset, turret/rotor position_offset,
 * visible seat_offset, bounding_circles).
 *
 * A turret gun with cannon smoke gets a small_smoke sprite on
 * smoke_offset, parented to that turret. A vehicle that leaves tracks
 * gets a tank_tracks sprite on tracks_left_offset and tracks_right_offset.
 *
 * Browser: play.html?tool=image_tool&object=... opens the side-by-side studio.
 * Node: press 1 to print the TypeScript lines to paste into the object def.
 *
 * Usage (from code/tools, code/, or the repo root):
 *     node ts_build/code/tools/image_tool.js german_stug_iii_ausf_g
 *     node ts_build/code/tools/image_tool.js path/to/object_def.ts
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as math from "../ts_compat/math.js";
import { py_floordiv, py_int, py_mod } from "../ts_compat/python_semantics.js";
import { py_bool, py_getattr, py_hasattr, py_in, py_min_key, py_round, py_sorted } from "../ts_compat/py_runtime.js";
import { pygame, pump_frames } from "../ts_compat/tools_pygame.js";
import { OBJECT_REGISTRY } from "../engine/object_registry.js";
import { NOT_FINISHED_VEHICLES } from "../engine/object_defs/vehicles/register_vehicles.js";
// Python imports world_builder inside load_object_def and main. The binding
// is only read from those functions. Loading it registers the object defs.
import * as world_builder from "../engine/world_builder.js";
import {
    PartState,
    PendingChange,
    clone_pair,
    collect_pending_changes,
    generate_snippet,
    revert_all_parts,
    ts_number,
    ts_pair,
} from "./image_tool_patcher.js";

const REGISTER_RE = "(?:@)?register_object\\(\\s*[\"']([^\"']+)[\"']\\s*\\)";

// kinds whose image_rotation_offset is a real def value
export const PIVOT_KINDS = ["base", "turret", "rotor"];
// kinds whose rotation_angle is stored (crew) or used as a preview spin
export const ROTATE_KINDS = ["base", "turret", "rotor", "crew"];

function re_findall(source: string, text: string): string[] {
    const re = new RegExp(source, "g");
    const found = [];
    let match = re.exec(text);
    while (match !== null) {
        found.push(match.length > 1 ? match[1] : match[0]);
        if (match[0].length === 0) {
            re.lastIndex += 1;
        }
        match = re.exec(text);
    }
    return found;
}

// str() of a Python float. Whole values keep the trailing ".0".
function py_float_text(value: number): string {
    if (Object.is(value, -0)) {
        return "-0.0";
    }
    if (Number.isInteger(value)) {
        return value.toString() + ".0";
    }
    return String(value);
}

// str(round(x, ndigits)). round(int, n) returns an int. round(float, n)
// returns a float, including when the result is a whole number.
function round_text(value: number, ndigits: number): string {
    const rounded = py_round(value, ndigits);
    if (Number.isInteger(value)) {
        return String(py_int(rounded));
    }
    return py_float_text(rounded);
}

function* os_walk(folder: string): Generator<[string, string[], string[]]> {
    const handle = fs.opendirSync(folder);
    const dirs: string[] = [];
    const files: string[] = [];
    let entry = handle.readSync();
    while (entry !== null) {
        if (entry.isDirectory()) {
            dirs.push(entry.name);
        } else if (entry.isFile()) {
            files.push(entry.name);
        }
        entry = handle.readSync();
    }
    handle.closeSync();
    yield [folder, dirs, files];
    // sliced after the caller returns, so dirs[:] = ... prunes the descent
    const children = dirs.slice();
    for (let i = 0; i < children.length; i++) {
        yield* os_walk(path.join(folder, children[i]));
    }
}

// tsc writes this file under ts_build/. Python __file__ is code/tools.
function code_directory(): string {
    let dir = path.dirname(fileURLToPath(import.meta.url));
    for (let i = 0; i < 8; i++) {
        if (fs.existsSync(path.join(dir, "data", "game_data.ts")) && fs.existsSync(path.join(dir, "engine"))) {
            return dir;
        }
        if (fs.existsSync(path.join(dir, "code", "data", "game_data.ts")) && fs.existsSync(path.join(dir, "code", "engine"))) {
            return path.join(dir, "code");
        }
        const parent = path.dirname(dir);
        if (parent === dir) {
            break;
        }
        dir = parent;
    }
    return path.dirname(path.dirname(fileURLToPath(import.meta.url)));
}

function tools_directory(): string {
    return path.join(code_directory(), "tools");
}

export class DummyWorld {
    // minimal world so object_def create() can spawn nested objects

    add_queue: any[];
    remove_queue: any[];
    world_seconds: number;
    time_passed_seconds: number;

    constructor() {
        this.add_queue = [];
        this.remove_queue = [];
        this.world_seconds = 0;
        this.time_passed_seconds = 0;
    }
}

export class ImageTool {
    // 2D Graphics Engine using PyGame

    image_objects: any[];
    selected_object: any;
    selection_index: number;
    base_object: any;
    object_type: string;
    object_name: string;
    images: any;
    image_errors: Set<string>;
    screen_size: any;
    double_buffering: boolean;
    screen: any;
    background_color: any;
    background: any;
    clock: any;
    time_passed: any;
    time_passed_seconds: any;
    elapsed: number;
    nudge_next: any;
    small_font: any;
    ui_font: any;
    color_text: any;
    color_dim: any;
    color_accent: any;
    color_warn: any;
    color_ok: any;
    hud_lines: any[];
    draw_collision: boolean;
    collision_radius: number;
    guide_mode: string;
    pivot_set_mode: boolean;
    show_bound_circles: boolean;
    show_tracks: boolean;
    show_smoke: boolean;
    drag_object: any;
    drag_grab: number[];
    notice: string;
    notice_until: number;
    show_help: boolean;
    colors: any[];
    quit: boolean;
    max_fps: number;
    zoom_levels: number[];
    scale_limit: number[];
    scale: number;
    view_adjust_minimum: number;
    view_adjust: number;
    view_adjustment: number;
    studio_mode: boolean;
    pan: number[];
    pan_drag: any;
    space_held: boolean;
    show_grid: boolean;
    show_crew: boolean;
    baseline: PartState[];
    activity_log: string[];
    studio_host: any;
    spin_playing: boolean;
    spin_speed: number;
    loaded_world: any;
    last_error: string;
    last_error_logged: string;
    _unfinished_ids: Set<string> | null;

    constructor(screen_size: any) {
        // called by World.__init__

        this.image_objects = [];
        this.selected_object = null;
        this.selection_index = 0;
        this.base_object = null;

        this.object_type = "";
        this.object_name = "";

        this.images = {};
        this.image_errors = new Set();

        this.screen_size = screen_size;
        pygame.init();
        // hold-to-repeat is handled for nudge keys only. a global key
        // repeat would spin rotation and reprint offsets.
        pygame.key.set_repeat(0);

        // this seems to significantly improve visual quality when on
        this.double_buffering = true;
        if (this.double_buffering) {
            this.screen = pygame.display.set_mode(this.screen_size, pygame.DOUBLEBUF, 32);
        } else {
            this.screen = pygame.display.set_mode(this.screen_size, 0, 32);
        }

        // mid gray so dark track marks and pale smoke both read
        this.background_color = [78, 80, 84];
        this.background = pygame.surface.Surface(this.screen_size).convert();
        this.background.fill(this.background_color);

        // time stuff
        this.clock = pygame.time.Clock();
        this.time_passed = null;
        this.time_passed_seconds = null;
        this.elapsed = 0;
        this.nudge_next = null;

        // text stuff
        this.small_font = pygame.freetype.SysFont(pygame.font.get_default_font(), 13);
        this.ui_font = pygame.freetype.SysFont(pygame.font.get_default_font(), 16);

        this.color_text = [236, 236, 232];
        this.color_dim = [186, 190, 196];
        this.color_accent = [255, 198, 72];
        this.color_warn = [255, 126, 96];
        this.color_ok = [150, 214, 150];
        this.hud_lines = [];

        // hitbox overlay. off by default so the hull art stays readable
        this.draw_collision = false;
        this.collision_radius = 50;

        // guides: 'selected', 'all', or 'off'
        this.guide_mode = "selected";

        // click sets image_rotation_offset instead of moving the object
        this.pivot_set_mode = false;

        // layers that can be hidden without dropping them from the list.
        // tracks and smoke sprites stay on; their handles draw only when
        // that part is selected. bounding circles start hidden.
        this.show_bound_circles = false;
        this.show_tracks = true;
        this.show_smoke = true;

        this.drag_object = null;
        this.drag_grab = [0, 0];

        this.notice = "";
        this.notice_until = 0;
        this.show_help = false;

        // colors for different images
        this.colors = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 165, 0], [128, 0, 128], [0, 255, 255], [255, 0, 255], [255, 255, 0]];

        // will cause everything to exit
        this.quit = false;

        // max_fps max frames for every second.
        this.max_fps = 60;

        // Same steps as the game through 2.5. The extra steps are for
        // placing muzzle smoke and track marks, which are only a few pixels.
        this.zoom_levels = [
            0.01, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.075,
            0.1, 0.125, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5,
            0.6, 0.75, 0.8, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5,
            3.0, 4.0, 5.0, 6.0, 8.0,
        ];
        this.scale_limit = [this.zoom_levels[0], this.zoom_levels[this.zoom_levels.length - 1]];

        // open on the old maximum. wheel and [ ] still reach 8.
        this.scale = 2.5;

        // adjustment to viewing area. > == more visible
        // 100 seems to be about the minimum where there is no popping in and out of objects
        this.view_adjust_minimum = 100;
        this.view_adjust = this.view_adjust_minimum;
        this.view_adjustment = 400;

        this.studio_mode = typeof (globalThis as any).document !== "undefined";
        this.pan = [0, 0];
        this.pan_drag = null;
        this.space_held = false;
        this.show_grid = true;
        this.show_crew = true;
        this.baseline = [];
        this.activity_log = [];
        this.studio_host = null;
        this.spin_playing = false;
        this.spin_speed = 45;
        this.loaded_world = null;
        this.last_error = "";
        this.last_error_logged = "";
        this._unfinished_ids = null;

        // load all images. object_defs is the source of truth (typically
        // an images/ folder next to each object). code/images is a
        // fallback for sprites that have not been moved yet.
        const code_dir = code_directory();
        this.load_all_images(path.join(code_dir, "engine", "object_defs"));
        this.load_all_images(path.join(code_dir, "images"), false);
    }

    add_image_object(image_list: any, kind: string, label: string, world_coords: number[], rotation_angle: number = 0,
            image_rotation_offset: any = null, offset_parent: any = null, bound_radius: any = null,
            role_name: any = null, def_position_offset: any = null, local_offset: any = null,
            config_attr: any = null): any {
        // create an ImageObject, append it, and return it
        const obj = new ImageObject(image_list, rotation_angle);
        obj.kind = kind;
        obj.label = label;
        obj.world_coords = [world_coords[0], world_coords[1]];
        if (image_rotation_offset !== null && image_rotation_offset !== undefined) {
            obj.image_rotation_offset = [image_rotation_offset[0], image_rotation_offset[1]];
        }
        obj.offset_parent = offset_parent;
        obj.bound_radius = bound_radius;
        obj.role_name = role_name;
        obj.config_attr = config_attr;
        obj.part_id = kind + ":" + label;
        if (def_position_offset !== null && def_position_offset !== undefined) {
            obj.def_position_offset = [def_position_offset[0], def_position_offset[1]];
        }
        if (local_offset !== null && local_offset !== undefined) {
            obj.local_offset = [local_offset[0], local_offset[1]];
        } else if (offset_parent !== null && offset_parent !== undefined && def_position_offset !== null && def_position_offset !== undefined) {
            obj.local_offset = [def_position_offset[0], def_position_offset[1]];
        }
        this.image_objects.push(obj);
        return obj;
    }

    add_turret_smoke(turret: any, parent: any, used_labels: Set<string>): void {
        // small_smoke at each cannon smoke_offset, parented to the turret
        for (const yielded of this.iter_cannon_smoke(turret)) {
            const offset = yielded[0];
            const config_attr = yielded[1];
            const label = yielded[2];
            const name = this.unique_label(label, used_labels);
            const img = this.add_image_object(
                ["small_smoke"],
                "smoke",
                name,
                this.offset_to_world(parent, offset),
                0,
                null,
                parent,
                null,
                null,
                null,
                offset,
                config_attr,
            );
            img.identity = turret.world_builder_identity || parent.identity || "";
            img.part_id = "smoke:" + img.identity + ":" + name;
            this.warn_missing_images(img);
        }
    }

    add_tracks(vehicle: any, parent: any, used_labels: Set<string>): void {
        // tank_tracks sprites for a vehicle that leaves them
        if (this.vehicle_leaves_tracks(vehicle) === false) {
            return;
        }
        const sides: any[] = [
            ["left", vehicle.ai.tracks_left_offset, "z.ai.tracks_left_offset"],
            ["right", vehicle.ai.tracks_right_offset, "z.ai.tracks_right_offset"],
        ];
        for (let i = 0; i < sides.length; i++) {
            const side = sides[i][0];
            const offset = sides[i][1];
            const config_attr = sides[i][2];
            const label = this.unique_label(side + " track", used_labels);
            const img = this.add_image_object(
                ["tank_tracks"],
                "track",
                label,
                this.offset_to_world(parent, offset),
                0,
                null,
                parent,
                null,
                side,
                null,
                offset,
                config_attr,
            );
            img.identity = vehicle.world_builder_identity || this.object_type;
            img.part_id = "track:" + side;
            this.warn_missing_images(img);
        }
    }

    apply_held_nudge(): void {
        // repeat wasd / arrows after a short hold, without repeating every key
        const vector = this.held_nudge_vector();
        if (vector === null) {
            this.nudge_next = null;
            return;
        }
        if (this.nudge_next === null) {
            // the key-down event already stepped once
            this.nudge_next = this.elapsed + 0.26;
            return;
        }
        if (this.elapsed < this.nudge_next) {
            return;
        }
        this.nudge_next = this.elapsed + 0.045;
        this.nudge_selected(vector[0], vector[1]);
    }

    build_hud(): void {
        // corner panel: the selected part and the line 1 will print
        const lines = [];
        const title = this.object_name || "image tool";
        lines.push([title, this.color_text]);
        const sel = this.selected_object;
        if (sel === null) {
            lines.push(["nothing selected", this.color_dim]);
        } else {
            const index = this.selection_index + 1;
            const count = this.image_objects.length;
            const sprite = sel.image_list[sel.image_index];
            lines.push([
                "[" + sel.kind + "] " + sel.label + "   " + String(index) + "/" + String(count),
                this.color_accent,
            ]);
            lines.push([sprite, this.color_dim]);
            const config = this.config_lines(sel);
            for (let i = 0; i < config.length; i++) {
                lines.push([config[i], this.color_text]);
            }
            lines.push([
                "rotation " + round_text(sel.rotation_angle, 1) + "    zoom " + py_float_text(this.scale),
                this.color_dim,
            ]);
            const stacked = this.stacked_smoke_note(sel);
            if (py_bool(stacked)) {
                lines.push([stacked, this.color_warn]);
            }
        }
        if (this.pivot_set_mode) {
            lines.push(["pivot set: click the rotation origin. rotation must be 0", this.color_warn]);
        }
        if (py_bool(this.notice) && this.elapsed < this.notice_until) {
            lines.push([this.notice, this.color_ok]);
        }
        lines.push(["drag move    wasd nudge    shift x5    r +90    shift-r -90", this.color_dim]);
        lines.push(["q/e select    wheel zoom    1 print    h help", this.color_dim]);
        if (this.show_help) {
            lines.push(["click a part to select it. drag moves that part.", this.color_dim]);
            lines.push(["parts follow the hull or turret they are attached to", this.color_dim]);
            lines.push(["c pivot mode    x reset pivot    i next sprite", this.color_dim]);
            lines.push(["b bounds    t tracks    m muzzle smoke", this.color_dim]);
            lines.push(["l guides (selected / all / off)    f collision circle", this.color_dim]);
            lines.push(["smoke rings and L/R marks are the muzzle and the track marks", this.color_dim]);
            lines.push(["esc quits", this.color_dim]);
        }
        this.hud_lines = lines;
    }

    cannon_smoke(weapon: any): boolean {
        // true when this gun spawns muzzle smoke from smoke_offset
        const ai = py_getattr(weapon, "ai", null, true);
        if (ai === null) {
            return false;
        }
        // a multi-barrel mount fires the barrels. the mount itself has no puff
        if (py_getattr(ai, "multi_barrel", false, true)) {
            return false;
        }
        if (py_getattr(ai, "smoke_on_fire", false, true) === false) {
            return false;
        }
        return py_getattr(ai, "smoke_type", "", true) === "cannon";
    }

    capture_child_offsets(parent: any): void {
        // keep children where they are and store the new relative offsets.
        //
        // used when the pivot moves under a sprite that stays visually put.
        // children stay on the art. their def offsets change with the origin.
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            if (obj.offset_parent !== parent || obj.local_offset === null) {
                continue;
            }
            obj.local_offset = this.world_to_offset(obj);
            this.capture_child_offsets(obj);
        }
    }

    config_lines(obj: any): string[] {
        // the def lines for the selected part, as TypeScript
        const lines = [];
        if (py_bool(obj.config_attr) && obj.local_offset !== null) {
            lines.push(obj.config_attr + " = " + ts_pair(obj.local_offset) + ";");
            return lines;
        }
        if ((obj.kind === "turret" || obj.kind === "rotor") && obj.local_offset !== null) {
            lines.push("z.ai.position_offset = " + ts_pair(obj.local_offset) + ";");
        }
        if (obj.kind === "crew" && obj.local_offset !== null) {
            lines.push("role.seat_offset = " + ts_pair(obj.local_offset) + ";");
            lines.push("role.seat_rotation = " + ts_number(obj.rotation_angle) + ";");
            return lines;
        }
        if (obj.kind === "bound_circle" && obj.local_offset !== null) {
            const radius = obj.bound_radius;
            lines.push(
                "z.bounding_circles.push([" + ts_pair(obj.local_offset) + ", " + ts_number(radius) + "]);"
            );
            return lines;
        }
        if (py_in(PIVOT_KINDS, obj.kind)) {
            lines.push("z.image_rotation_offset = " + ts_pair(obj.image_rotation_offset) + ";");
        }
        if (obj.kind === "base" && obj.def_position_offset !== null && obj === this.base_object) {
            lines.push("z.ai.position_offset = " + ts_pair(obj.def_position_offset) + ";");
        }
        return lines;
    }

    cycle_guides(): void {
        const order = ["selected", "all", "off"];
        const index = order.indexOf(this.guide_mode);
        this.guide_mode = order[py_mod(index + 1, order.length)];
        this.notify("guides: " + this.guide_mode);
    }

    cycle_selected_image(): void {
        // cycle image_index for buildings / humans with multiple sprites
        const obj = this.selected_object;
        if (obj === null || obj.image_list.length < 2) {
            return;
        }
        obj.image_index = py_mod(obj.image_index + 1, obj.image_list.length);
        const name = obj.image_list[obj.image_index];
        console.log("image", name);
        this.notify("image " + name);
    }

    crew_image_name(object_type: string): string {
        // soldier sprite used as a visible-seat marker
        let name = "german_soldier";
        if (object_type.startsWith("soviet") || py_in(object_type, "_soviet")) {
            name = "soviet_soldier";
        } else if (object_type.startsWith("civilian") || py_in(object_type, "civilian")) {
            name = "civilian_man";
        }
        if (!py_in(this.images, name)) {
            if (py_in(this.images, "german_soldier")) {
                return "german_soldier";
            }
        }
        return name;
    }

    drawable_objects(): any[] {
        // hull and fittings first, then tracks, then muzzle smoke on top
        const hull = [];
        const tracks = [];
        const smoke = [];
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            if (this.layer_visible(obj) === false) {
                continue;
            }
            if (obj.kind === "track") {
                tracks.push(obj);
            } else if (obj.kind === "smoke") {
                smoke.push(obj);
            } else {
                hull.push(obj);
            }
        }
        return hull.concat(tracks, smoke);
    }

    draw_guides(obj: any, color: any): void {
        // cross and box through the rotation origin
        const origin = this.image_top_left(obj);
        if (origin === null || obj.image_size === null) {
            return;
        }
        const blit_x = origin[0];
        const blit_y = origin[1];
        const pivot_x = obj.screen_coords[0];
        const pivot_y = obj.screen_coords[1];
        pygame.draw.line(this.screen, color, [pivot_x, blit_y], [pivot_x, blit_y + obj.image_size[1]], 1);
        pygame.draw.line(this.screen, color, [blit_x, pivot_y], [blit_x + obj.image_size[0], pivot_y], 1);
        pygame.draw.rect(this.screen, color, [blit_x, blit_y, obj.image_size[0], obj.image_size[1]], 1);
        pygame.draw.circle(this.screen, color, [py_int(pivot_x), py_int(pivot_y)], 4, 1);
        // many sprites are square canvases with transparent padding. the box
        // is the full image, not the opaque pixels.
        this.small_font.render_to(this.screen, [blit_x + 4, blit_y + 4], "image bounds", color);
    }

    draw_marker(obj: any): void {
        // screen-space handle. smoke and track art is only a few pixels
        if (obj.kind !== "smoke" && obj.kind !== "track") {
            return;
        }
        let style = this.marker_style(obj);
        let color = style[0];
        let tag = style[1];
        const x = py_int(obj.screen_coords[0]);
        const y = py_int(obj.screen_coords[1]);
        // the art is only a few pixels. keep the center clear so the
        // sprite stays visible, and put the ring just outside it.
        let sprite_r = 0;
        if (obj.image_size !== null) {
            let max_dim = obj.image_size[0];
            for (let i = 1; i < obj.image_size.length; i++) {
                if (obj.image_size[i] > max_dim) {
                    max_dim = obj.image_size[i];
                }
            }
            sprite_r = py_int(max_dim * 0.5);
        }
        const radius = Math.max(11, sprite_r + 3);
        const gap = Math.max(6, sprite_r + 1);
        const reach = radius + 4;
        let width = 1;
        if (obj === this.selected_object) {
            color = this.color_accent;
            width = 2;
            tag = obj.label;
        }
        const parent = obj.offset_parent;
        if (parent !== null) {
            const px = py_int(parent.screen_coords[0]);
            const py = py_int(parent.screen_coords[1]);
            const end = this.point_toward([px, py], [x, y], radius);
            pygame.draw.line(this.screen, color, [px, py], end, 1);
        }
        pygame.draw.circle(this.screen, color, [x, y], radius, width);
        pygame.draw.line(this.screen, color, [x - reach, y], [x - gap, y], width);
        pygame.draw.line(this.screen, color, [x + gap, y], [x + reach, y], width);
        pygame.draw.line(this.screen, color, [x, y - reach], [x, y - gap], width);
        pygame.draw.line(this.screen, color, [x, y + gap], [x, y + reach], width);
        this.small_font.render_to(this.screen, [x + radius + 2, y - 16], tag, color);
    }

    draw_origin(): void {
        // faint cross at world 0,0
        const center = this.get_translation();
        const color = [62, 64, 68];
        const x = py_int(center[0]);
        const y = py_int(center[1]);
        pygame.draw.line(this.screen, color, [x, 0], [x, this.screen_size[1]], 1);
        pygame.draw.line(this.screen, color, [0, y], [this.screen_size[0], y], 1);
    }

    ensure_bound_circle_image(radius: number): string {
        // return an image key for a bounding circle of this radius
        radius = py_int(radius);
        const name = "bound_circle_r" + String(radius);
        if (py_in(this.images, name)) {
            return name;
        }
        let size = Math.max(py_int(radius * 2) + 4, 8);
        if (py_mod(size, 2) === 1) {
            size += 1;
        }
        const surf = pygame.Surface([size, size], pygame.SRCALPHA);
        pygame.draw.circle(surf, [220, 20, 60, 220], [py_floordiv(size, 2), py_floordiv(size, 2)], radius, 1);
        this.images[name] = surf;
        return name;
    }

    facing(obj: any): number {
        // world rotation this part is drawn at, including parent preview spins
        if (obj === null) {
            return 0;
        }
        let angle = obj.rotation_angle + (obj.preview_spin || 0);
        let parent = obj.offset_parent;
        while (parent !== null) {
            angle += parent.rotation_angle + (parent.preview_spin || 0);
            parent = parent.offset_parent;
        }
        return py_mod(angle, 360);
    }

    format_pair(pair: number[]): string {
        return "[" + round_text(pair[0], 1) + ", " + round_text(pair[1], 1) + "]";
    }

    typing_in_field(): boolean {
        const doc = (globalThis as any).document;
        if (!doc || !doc.activeElement) {
            return false;
        }
        const tag = String(doc.activeElement.tagName || "").toLowerCase();
        return tag === "input" || tag === "textarea" || tag === "select";
    }

    pointer_on_canvas(pos: number[]): boolean {
        if (!pos) {
            return false;
        }
        return pos[0] >= 0 && pos[1] >= 0 && pos[0] < this.screen_size[0] && pos[1] < this.screen_size[1];
    }

    handle_key(event: any): void {
        if (this.typing_in_field()) {
            return;
        }
        const key = event.key;
        if (key === pygame.K_ESCAPE) {
            if (this.studio_mode) {
                this.pivot_set_mode = false;
                this.spin_playing = false;
                return;
            }
            this.quit = true;
            return;
        }
        if (key === pygame.K_SPACE) {
            this.space_held = true;
            return;
        }
        if (key === pygame.K_w || key === pygame.K_UP) {
            this.nudge_selected(0, -1);
        } else if (key === pygame.K_s || key === pygame.K_DOWN) {
            this.nudge_selected(0, 1);
        } else if (key === pygame.K_a || key === pygame.K_LEFT) {
            this.nudge_selected(-1, 0);
        } else if (key === pygame.K_d || key === pygame.K_RIGHT) {
            this.nudge_selected(1, 0);
        } else if (key === pygame.K_r) {
            const direction = (event.mod & pygame.KMOD_SHIFT) ? -1 : 1;
            this.rotate_selected(90 * direction);
        } else if (key === pygame.K_q) {
            this.select_adjacent(-1);
        } else if (key === pygame.K_e) {
            this.select_adjacent(1);
        } else if (key === pygame.K_1) {
            this.print_offsets();
        } else if (key === pygame.K_c) {
            this.pivot_set_mode = !this.pivot_set_mode;
            if (this.pivot_set_mode) {
                this.notify("pivot set on. click the rotation origin");
            } else {
                this.notify("pivot set off");
            }
        } else if (key === pygame.K_x) {
            this.reset_selected_pivot();
        } else if (key === pygame.K_i) {
            this.cycle_selected_image();
        } else if (key === pygame.K_b) {
            this.show_bound_circles = !this.show_bound_circles;
            this.notify("bounds " + (this.show_bound_circles ? "on" : "off"));
            this.skip_hidden_selection();
        } else if (key === pygame.K_t) {
            this.show_tracks = !this.show_tracks;
            this.notify("tracks " + (this.show_tracks ? "on" : "off"));
            this.skip_hidden_selection();
        } else if (key === pygame.K_m) {
            this.show_smoke = !this.show_smoke;
            this.notify("muzzle smoke " + (this.show_smoke ? "on" : "off"));
            this.skip_hidden_selection();
        } else if (key === pygame.K_l) {
            this.cycle_guides();
        } else if (key === pygame.K_f) {
            this.draw_collision = !this.draw_collision;
            this.notify("collision circle " + (this.draw_collision ? "on" : "off"));
        } else if (key === pygame.K_h) {
            this.show_help = !this.show_help;
        } else if (key === pygame.K_LEFTBRACKET) {
            this.zoom_out();
        } else if (key === pygame.K_RIGHTBRACKET) {
            this.zoom_in();
        }
    }

    handle_mouse_down(event: any): void {
        if (!this.pointer_on_canvas(event.pos)) {
            return;
        }
        if (event.button === 2 || (event.button === 1 && this.space_held)) {
            this.pan_drag = {
                x: event.pos[0],
                y: event.pos[1],
                pan: [this.pan[0], this.pan[1]],
            };
            return;
        }
        if (event.button === 1) {
            if (this.pivot_set_mode) {
                this.set_selected_pivot(this.get_mouse_world_coords());
                return;
            }
            const picked = this.pick_object(event.pos);
            if (picked === null) {
                return;
            }
            this.selected_object = picked;
            this.selection_index = this.image_objects.indexOf(picked);
            this.clear_tool_error();
            const world = this.get_mouse_world_coords();
            this.drag_object = picked;
            this.drag_grab = [
                picked.world_coords[0] - world[0],
                picked.world_coords[1] - world[1],
            ];
        } else if (event.button === 3 && this.pivot_set_mode) {
            this.pivot_set_mode = false;
            this.notify("pivot set off");
        }
    }

    handle_mouse_up(event: any): void {
        if (event.button === 1 || event.button === 2) {
            this.drag_object = null;
            this.pan_drag = null;
        }
    }

    handle_mouse_motion(): void {
        if (this.pan_drag !== null) {
            const mouse = pygame.mouse.get_pos();
            this.pan = [
                this.pan_drag.pan[0] + (mouse[0] - this.pan_drag.x),
                this.pan_drag.pan[1] + (mouse[1] - this.pan_drag.y),
            ];
            return;
        }
        if (this.drag_object === null || this.pivot_set_mode) {
            return;
        }
        const world = this.get_mouse_world_coords();
        this.place_object(this.drag_object, [
            world[0] + this.drag_grab[0],
            world[1] + this.drag_grab[1],
        ]);
    }

    handleInput(): void {
        // single presses. hold-to-repeat for nudge keys is apply_held_nudge
        const events = pygame.event.get();
        for (let i = 0; i < events.length; i++) {
            const event = events[i];
            try {
                if (event.type === pygame.QUIT) {
                    this.quit = true;
                } else if (event.type === pygame.KEYDOWN) {
                    this.handle_key(event);
                } else if (event.type === pygame.MOUSEBUTTONDOWN) {
                    this.handle_mouse_down(event);
                } else if (event.type === pygame.MOUSEBUTTONUP) {
                    this.handle_mouse_up(event);
                } else if (event.type === pygame.MOUSEMOTION) {
                    this.handle_mouse_motion();
                } else if (event.type === pygame.MOUSEWHEEL) {
                    if (!this.pointer_on_canvas(event.pos || pygame.mouse.get_pos())) {
                        continue;
                    }
                    if (event.y > 0) {
                        this.zoom_in();
                    } else if (event.y < 0) {
                        this.zoom_out();
                    }
                }
            } catch (err) {
                this.report_tool_error(err);
            }
        }
    }

    held_nudge_vector(): any {
        const keys = pygame.key.get_pressed();
        let dx = 0;
        let dy = 0;
        if (keys[pygame.K_a] || keys[pygame.K_LEFT]) {
            dx -= 1;
        }
        if (keys[pygame.K_d] || keys[pygame.K_RIGHT]) {
            dx += 1;
        }
        if (keys[pygame.K_w] || keys[pygame.K_UP]) {
            dy -= 1;
        }
        if (keys[pygame.K_s] || keys[pygame.K_DOWN]) {
            dy += 1;
        }
        if (dx === 0 && dy === 0) {
            return null;
        }
        return [dx, dy];
    }

    image_top_left(obj: any): any {
        if (obj.image_size === null) {
            return null;
        }
        let blit = obj.image_blit_offset;
        if (blit === null) {
            blit = obj.image_center;
        }
        if (blit === null) {
            return null;
        }
        return [
            obj.screen_coords[0] - blit[0],
            obj.screen_coords[1] - blit[1],
        ];
    }

    *iter_cannon_smoke(turret: any): Generator<any[]> {
        // yield (offset, config assignment, label) for turret muzzle smoke
        const ai = py_getattr(turret, "ai", null, true);
        if (ai === null) {
            return;
        }
        const weapon = py_getattr(ai, "primary_weapon", null, true);
        if (weapon !== null) {
            const weapon_ai = weapon.ai;
            if (py_getattr(weapon_ai, "multi_barrel", false, true)) {
                const barrels = py_getattr(weapon_ai, "barrels", [], true);
                for (let index = 0; index < barrels.length; index++) {
                    const barrel = barrels[index];
                    if (this.cannon_smoke(barrel) === false) {
                        continue;
                    }
                    const attr = "z.ai.primary_weapon.ai.barrels[" + String(index) + "].ai.smoke_offset";
                    yield [barrel.ai.smoke_offset.slice(), attr, "barrel " + String(index) + " smoke"];
                }
            } else if (this.cannon_smoke(weapon)) {
                yield [
                    weapon_ai.smoke_offset.slice(),
                    "z.ai.primary_weapon.ai.smoke_offset",
                    "muzzle smoke",
                ];
            }
        }
        const coax = py_getattr(ai, "coaxial_weapon", null, true);
        if (coax !== null && this.cannon_smoke(coax)) {
            yield [
                coax.ai.smoke_offset.slice(),
                "z.ai.coaxial_weapon.ai.smoke_offset",
                "coax smoke",
            ];
        }
    }

    layer_visible(obj: any): boolean {
        if (obj.kind === "bound_circle" && this.show_bound_circles === false) {
            return false;
        }
        if (obj.kind === "track" && this.show_tracks === false) {
            return false;
        }
        if (obj.kind === "smoke" && this.show_smoke === false) {
            return false;
        }
        if (obj.kind === "crew" && this.show_crew === false) {
            return false;
        }
        return true;
    }

    load_all_images(folder_path: string, overwrite: boolean = true): void {
        // Recursively load PNG images from folder_path into pygame.
        //
        // Images are keyed by filename without extension so existing
        // image_list entries keep working. Skip __pycache__.
        // overwrite=False leaves the first loaded image in place.
        folder_path = path.resolve(folder_path);
        if (!(fs.existsSync(folder_path) && fs.statSync(folder_path).isDirectory())) {
            console.log("error", "Image folder does not exist: " + folder_path);
            return;
        }

        let loaded = 0;
        const skip_dirs = new Set(["__pycache__", "gimp", "paint_net", "diagrams"]);
        for (const walked of os_walk(folder_path)) {
            const root = walked[0];
            const dirs = walked[1];
            const files = walked[2];
            const kept = [];
            for (let i = 0; i < dirs.length; i++) {
                if (!skip_dirs.has(dirs[i])) {
                    kept.push(dirs[i]);
                }
            }
            dirs.length = 0;
            for (let i = 0; i < kept.length; i++) {
                dirs.push(kept[i]);
            }
            for (let f = 0; f < files.length; f++) {
                const filename = files[f];
                const ext = path.extname(filename);
                const name = filename.slice(0, filename.length - ext.length);
                if (ext.toLowerCase() !== ".png") {
                    continue;
                }
                if (py_in(this.images, name) && !overwrite) {
                    continue;
                }
                const image_path = path.join(root, filename);
                if (py_in(this.images, name)) {
                    console.log("warn", "Duplicate image name " + name + ", replacing with " + image_path);
                }
                const image = pygame.image.load(image_path).convert_alpha();
                const size = image.get_size();
                const w = size[0];
                const h = size[1];
                this.images[name] = image;
                loaded += 1;
            }
        }

        console.log("Image loading complete: " + String(loaded) + " from " + folder_path);
    }

    load_object_def(object_type: string): boolean {
        // spawn an object_def and place its images using current values
        this.image_objects = [];
        this.selected_object = null;
        this.base_object = null;
        this.selection_index = 0;

        const world = new DummyWorld();
        const wo = world_builder.spawn_object(world, [0.0, 0.0], object_type, false);
        if (wo === null) {
            console.log("error", "spawn_object returned None for " + object_type);
            return false;
        }

        // defs often randomize facing. alignment work is done at rotation 0
        wo.rotation_angle = 0;

        this.object_type = object_type;
        this.object_name = wo.name || object_type;
        this.collision_radius = wo.collision_radius;
        this.loaded_world = wo;
        pygame.display.set_caption("TWE Image Tool - " + this.object_name);

        const used_labels = new Set<string>();

        const base = this.add_image_object(
            wo.image_list.slice(),
            "base",
            this.unique_label(this.object_name, used_labels),
            [0.0, 0.0],
            0,
            wo.image_rotation_offset,
            null,
            null,
            null,
            py_getattr(wo.ai, "position_offset", null, true),
        );
        base.identity = wo.world_builder_identity || object_type;
        base.part_id = "base:" + base.identity;
        base.part_index = 0;
        base.spawn_index = 0;
        this.base_object = base;
        this.warn_missing_images(base);
        this.add_tracks(wo, base, used_labels);

        const turret_map = new Map();
        const turret_spawn_counts: Record<string, number> = {};
        if (py_hasattr(wo.ai, "turrets")) {
            for (let i = 0; i < wo.ai.turrets.length; i++) {
                const turret = wo.ai.turrets[i];
                const offset = py_getattr(turret.ai, "position_offset", [0, 0], true);
                const label = this.unique_label(turret.name || turret.image_list[0], used_labels);
                const img = this.add_image_object(
                    turret.image_list.slice(),
                    "turret",
                    label,
                    this.offset_to_world(base, offset),
                    0,
                    turret.image_rotation_offset,
                    base,
                    null,
                    null,
                    offset,
                );
                img.identity = turret.world_builder_identity || label;
                img.part_id = "turret:" + img.identity + ":" + String(i);
                img.part_index = i;
                img.spawn_index = turret_spawn_counts[img.identity] || 0;
                turret_spawn_counts[img.identity] = img.spawn_index + 1;
                turret_map.set(turret, img);
                this.warn_missing_images(img);
                this.add_turret_smoke(turret, img, used_labels);
            }
        }

        // the loaded object is the turret itself (opened the turret def)
        if (py_getattr(wo, "is_turret", false, true)) {
            this.add_turret_smoke(wo, base, used_labels);
        }

        const rotor_spawn_counts: Record<string, number> = {};
        if (py_hasattr(wo.ai, "rotors")) {
            for (let i = 0; i < wo.ai.rotors.length; i++) {
                const rotor = wo.ai.rotors[i];
                const offset = py_getattr(rotor.ai, "position_offset", [0, 0], true);
                const label = this.unique_label(rotor.name || rotor.image_list[0], used_labels);
                const img = this.add_image_object(
                    rotor.image_list.slice(),
                    "rotor",
                    label,
                    this.offset_to_world(base, offset),
                    0,
                    rotor.image_rotation_offset,
                    base,
                    null,
                    null,
                    offset,
                );
                img.identity = rotor.world_builder_identity || label;
                img.part_id = "rotor:" + img.identity + ":" + String(i);
                img.part_index = i;
                img.spawn_index = rotor_spawn_counts[img.identity] || 0;
                rotor_spawn_counts[img.identity] = img.spawn_index + 1;
                this.warn_missing_images(img);
            }
        }

        if (py_hasattr(wo.ai, "vehicle_crew")) {
            const crew_image = this.crew_image_name(object_type);
            const role_counts: Record<string, number> = {};
            for (let i = 0; i < wo.ai.vehicle_crew.length; i++) {
                const role = wo.ai.vehicle_crew[i];
                const role_name = String(role.role_name || "");
                const role_index = role_counts[role_name] || 0;
                role_counts[role_name] = role_index + 1;
                if (!py_bool(role.seat_visible)) {
                    continue;
                }
                let parent = base;
                if (role.seat_rotates_with_turret && role.turret !== null) {
                    parent = turret_map.has(role.turret) ? turret_map.get(role.turret) : base;
                }
                const label = this.unique_label("crew " + role.role_name, used_labels);
                const crew = this.add_image_object(
                    [crew_image],
                    "crew",
                    label,
                    this.offset_to_world(parent, role.seat_offset),
                    role.seat_rotation,
                    null,
                    parent,
                    null,
                    role.role_name,
                    null,
                    role.seat_offset,
                );
                crew.identity = wo.world_builder_identity || object_type;
                crew.part_id = "crew:" + role.role_name + ":" + String(i);
                crew.role_index = role_index;
            }
        }

        for (let i = 0; i < wo.bounding_circles.length; i++) {
            const circle = wo.bounding_circles[i];
            // Defs store engine-local offsets. offset_to_world applies the
            // same x/y swap as calculate_relative_position, so building wall
            // circles land on the sprite after the sprite_to_local conversion.
            const offset = circle[0];
            const radius = circle[1];
            const image_name = this.ensure_bound_circle_image(radius);
            const label = this.unique_label("bound #" + String(i + 1) + " r" + String(py_int(radius)), used_labels);
            const circle_obj = this.add_image_object(
                [image_name],
                "bound_circle",
                label,
                this.offset_to_world(base, offset),
                0,
                null,
                base,
                radius,
                null,
                null,
                offset,
            );
            circle_obj.identity = wo.world_builder_identity || object_type;
            circle_obj.bound_index = i;
            circle_obj.part_id = "bound:" + String(i);
        }

        if (py_bool(this.image_objects)) {
            this.selection_index = 0;
            this.selected_object = this.image_objects[0];
        }

        for (let i = 0; i < this.image_objects.length; i++) {
            this.image_objects[i].preview_spin = 0;
        }
        this.spin_playing = false;
        this.capture_baseline();
        this.log_activity("loaded " + object_type + " · " + String(this.image_objects.length) + " parts");
        return true;
    }

    marker_style(obj: any): any[] {
        if (obj.kind === "smoke") {
            let tag = "smoke";
            if (obj.label.startsWith("barrel")) {
                const parts = obj.label.split(" ");
                if (parts.length > 1) {
                    tag = "b" + parts[1];
                }
            } else if (obj.label.startsWith("coax")) {
                tag = "coax";
            }
            return [[236, 232, 214], tag];
        }
        if (obj.role_name === "left") {
            return [[255, 168, 64], "L"];
        }
        return [[110, 198, 255], "R"];
    }

    notify(text: string): void {
        this.notice = text;
        this.notice_until = this.elapsed + 2.4;
        if (this.studio_mode) {
            this.activity_log.push(text);
            if (this.activity_log.length > 40) {
                this.activity_log.shift();
            }
        }
    }

    nudge_selected(dx: number, dy: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        const step = (pygame.key.get_mods() & pygame.KMOD_SHIFT) ? 0.1 : 1;
        this.nudge_selected_by(dx * step, dy * step);
    }

    nudge_selected_by(dx: number, dy: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        this.place_object(obj, [
            obj.world_coords[0] + dx,
            obj.world_coords[1] + dy,
        ]);
    }

    nudge_selected_offset(dx: number, dy: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        if (obj.kind === "base") {
            if (obj.def_position_offset !== null) {
                obj.def_position_offset = [
                    obj.def_position_offset[0] + dx,
                    obj.def_position_offset[1] + dy,
                ];
            }
            return;
        }
        if (obj.local_offset === null) {
            return;
        }
        this.set_selected_pair("offset", obj.local_offset[0] + dx, obj.local_offset[1] + dy);
    }

    offset_to_world(parent: any, offset: number[]): number[] {
        // world coords for a def-space offset.
        //
        // matches engine.math_2d.calculate_relative_position, including the
        // x/y swap that get_vector_rotation applies at rotation 0. that is
        // why a StuG position_offset of [-60.4, 2.8] appears at the front
        // of the hull in game, not to its left.
        //
        // parent facing includes a preview spin, so a muzzle puff stays on
        // the barrel while the turret is rotated.
        let parent_coords = [0.0, 0.0];
        let parent_rot = 0;
        if (parent !== null && parent !== undefined) {
            parent_coords = parent.world_coords;
            parent_rot = this.facing(parent);
        }
        const rotated = this.get_vector_rotation(offset, parent_rot);
        return [parent_coords[0] + rotated[0], parent_coords[1] + rotated[1]];
    }

    world_to_offset(obj: any): number[] {
        // def-space offset of obj relative to its parent (or the base).
        //
        // inverse of offset_to_world: get_vector_rotation is an involution,
        // so applying it again converts visual world delta back to the
        // values stored on the object_def.
        let parent = obj.offset_parent;
        if (parent === null) {
            parent = this.base_object;
        }
        if (parent === null || parent === obj) {
            return [obj.world_coords[0], obj.world_coords[1]];
        }
        const delta = [
            obj.world_coords[0] - parent.world_coords[0],
            obj.world_coords[1] - parent.world_coords[1],
        ];
        return this.get_vector_rotation(delta, this.facing(parent));
    }

    pick_object(screen_pos: number[]): any {
        // marker first, then the sprite under the cursor, then a nearby pivot
        let best = null;
        let best_dist = 22;
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            if (this.layer_visible(obj) === false) {
                continue;
            }
            if (!py_in(["smoke", "track", "crew", "bound_circle"], obj.kind)) {
                continue;
            }
            const dist = this.get_distance(screen_pos, obj.screen_coords);
            if (dist < best_dist) {
                best_dist = dist;
                best = obj;
            }
        }
        if (best !== null) {
            return best;
        }

        let hit = null;
        const drawable = this.drawable_objects();
        for (let i = 0; i < drawable.length; i++) {
            const obj = drawable[i];
            const origin = this.image_top_left(obj);
            if (origin === null || obj.image_size === null) {
                continue;
            }
            const rect = pygame.Rect(origin[0], origin[1], obj.image_size[0], obj.image_size[1]);
            if (rect.collidepoint(screen_pos)) {
                hit = obj;
            }
        }
        if (hit !== null) {
            return hit;
        }

        best_dist = 36;
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            if (this.layer_visible(obj) === false) {
                continue;
            }
            const dist = this.get_distance(screen_pos, obj.screen_coords);
            if (dist < best_dist) {
                best_dist = dist;
                best = obj;
            }
        }
        return best;
    }

    point_toward(start: number[], end: number[], stop_radius: number): number[] {
        // point on the segment from start to end, stop_radius short of end
        const dx = start[0] - end[0];
        const dy = start[1] - end[1];
        const dist = math.sqrt(dx * dx + dy * dy);
        if (dist <= stop_radius || dist === 0) {
            return [py_int(end[0]), py_int(end[1])];
        }
        const scale = stop_radius / dist;
        return [py_int(end[0] + dx * scale), py_int(end[1] + dy * scale)];
    }

    place_object(obj: any, coords: number[]): void {
        // move one part. attached parts keep their offsets and follow on sync
        obj.world_coords = [coords[0], coords[1]];
        if (obj.offset_parent !== null) {
            obj.local_offset = this.world_to_offset(obj);
        }
    }

    preview_rotated(): boolean {
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            if (py_in(ROTATE_KINDS, obj.kind) && obj.rotation_angle !== 0) {
                return true;
            }
        }
        return false;
    }

    current_snippet(): string {
        return generate_snippet(this.object_type, this.object_name, this.part_states());
    }

    print_offsets(): void {
        if (this.selected_object === null && !py_bool(this.image_objects)) {
            return;
        }
        const snippet = this.current_snippet();
        if (!this.studio_mode) {
            console.log(snippet);
        }
        if (this.preview_rotated()) {
            this.log_activity("warning: set rotation to 0 before copying image_rotation_offset", "warn");
        }
        this.notify("offsets ready to copy");
        this.log_activity("snippet updated");
    }

    render(): void {
        this.update_render_info();
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            obj.render_rotation = this.facing(obj);
        }

        this.screen.blit(this.background, [0, 0]);
        if (this.show_grid) {
            this.draw_grid();
        }
        this.draw_origin();

        if (this.draw_collision && this.base_object !== null) {
            const coords = this.base_object.screen_coords;
            const radius = Math.max(1, py_int(this.collision_radius * this.scale));
            pygame.draw.circle(this.screen, [236, 64, 122], coords, radius, 1);
        }

        const drawn = this.drawable_objects();
        for (let i = 0; i < drawn.length; i++) {
            const obj = drawn[i];
            this.reset_pygame_image(obj);
            if (obj.image === null || obj.image_center === null) {
                continue;
            }
            const origin = this.image_top_left(obj);
            if (origin === null) {
                continue;
            }
            this.screen.blit(obj.image, [origin[0], origin[1]]);
        }

        if (this.guide_mode !== "off") {
            for (let index = 0; index < this.image_objects.length; index++) {
                const obj = this.image_objects[index];
                if (this.layer_visible(obj) === false) {
                    continue;
                }
                if (!py_in(PIVOT_KINDS, obj.kind)) {
                    continue;
                }
                const selected = obj === this.selected_object;
                if (this.guide_mode === "selected" && selected === false) {
                    continue;
                }
                const color = selected ? this.color_accent : this.colors[index % this.colors.length];
                this.draw_guides(obj, color);
            }
        }

        // handles for smoke and tracks only on the selected part. the
        // sprites themselves stay visible when those layers are on.
        if (this.selected_object !== null
            && (this.selected_object.kind === "smoke" || this.selected_object.kind === "track")
            && this.layer_visible(this.selected_object)) {
            this.draw_marker(this.selected_object);
        }

        if (this.selected_object !== null && this.selected_object.kind !== "smoke" && this.selected_object.kind !== "track") {
            const pivot = this.selected_object.screen_coords;
            pygame.draw.circle(this.screen, this.color_accent, [py_int(pivot[0]), py_int(pivot[1])], 6, 2);
            this.small_font.render_to(
                this.screen, [pivot[0] + 10, pivot[1] - 18],
                this.selected_object.label, this.color_accent,
            );
        }

        if (!this.studio_mode) {
            this.render_hud();
        }

        if (this.double_buffering) {
            pygame.display.flip();
        } else {
            pygame.display.update();
        }
    }

    render_hud(): void {
        if (!py_bool(this.hud_lines)) {
            return;
        }
        const pad_x = 12;
        const pad_y = 8;
        const line_h = 20;
        let width = 320;
        for (let i = 0; i < this.hud_lines.length; i++) {
            const text = this.hud_lines[i][0];
            const rect = this.ui_font.get_rect(text);
            width = Math.max(width, rect.width + pad_x * 2);
        }
        width = Math.min(width, 640);
        const height = pad_y * 2 + line_h * this.hud_lines.length;
        const panel = pygame.Surface([width, height], pygame.SRCALPHA);
        panel.fill([18, 20, 24, 214]);
        pygame.draw.rect(panel, [255, 255, 255, 28], panel.get_rect(), 1);
        this.screen.blit(panel, [14, 14]);
        let y = 14 + pad_y;
        for (let i = 0; i < this.hud_lines.length; i++) {
            const text = this.hud_lines[i][0];
            const color = this.hud_lines[i][1];
            this.ui_font.render_to(this.screen, [14 + pad_x, y], text, color);
            y += line_h;
        }
    }

    reset_pygame_image(wo: any): void {
        // reset the image for a world object
        const name = wo.image_list[wo.image_index];
        const image = py_in(this.images, name) ? this.images[name] : null;
        if (image === null) {
            wo.image = null;
            if (!this.image_errors.has(name)) {
                this.image_errors.add(name);
                console.log("error", "missing image " + name);
            }
            return;
        }

        const obj_scale = this.scale + wo.scale_modifier;
        const angle = wo.render_rotation;
        try {
            wo.image = pygame.transform.rotozoom(image, angle, obj_scale);
        } catch (err) {
            const pygame_error = pygame.error;
            if (typeof pygame_error !== "function" || !(err instanceof pygame_error)) {
                throw err;
            }
            wo.image = null;
            if (!this.image_errors.has(name)) {
                this.image_errors.add(name);
                console.log("error", "image transform failed for " + name);
            }
            return;
        }
        wo.image_size = wo.image.get_size();
        wo.image_center = [py_round(wo.image_size[0] * 0.5, 1), py_round(wo.image_size[1] * 0.5, 1)];
        this.update_image_blit_offset(wo, obj_scale, angle);
    }

    reset_selected_pivot(): void {
        // move rotation origin back to the source image center
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        if (!py_in(PIVOT_KINDS, obj.kind)) {
            this.notify("pivot is for the hull, turret, or rotor");
            return;
        }
        if (this.facing(obj) !== 0) {
            this.notify("set rotation to 0 first");
            return;
        }
        const new_world = [
            obj.world_coords[0] - obj.image_rotation_offset[0],
            obj.world_coords[1] - obj.image_rotation_offset[1],
        ];
        obj.image_rotation_offset = [0, 0];
        obj.world_coords = new_world;
        if (obj.offset_parent !== null) {
            obj.local_offset = this.world_to_offset(obj);
        }
        // the art stays put. children stay on the art, so their offsets change
        this.capture_child_offsets(obj);
        this.notify("pivot reset to image center");
    }

    rotate_selected(degrees: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        if (!py_in(ROTATE_KINDS, obj.kind)) {
            this.notify("this part has no rotation to set");
            return;
        }
        obj.rotation_angle = py_mod(obj.rotation_angle + degrees, 360);
    }

    select_adjacent(direction: number): void {
        // q/e selection, skipping hidden layers
        this.drag_object = null;
        if (!py_bool(this.image_objects)) {
            this.selected_object = null;
            return;
        }
        const count = this.image_objects.length;
        for (let n = 0; n < count; n++) {
            this.selection_index = py_mod(this.selection_index + direction, count);
            const obj = this.image_objects[this.selection_index];
            if (this.layer_visible(obj) === false) {
                continue;
            }
            this.selected_object = obj;
            return;
        }
        this.selected_object = this.image_objects[this.selection_index];
    }

    set_selected_pivot(click_world: number[]): void {
        // set rotation origin to the clicked point. rotation must be 0
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        if (!py_in(PIVOT_KINDS, obj.kind)) {
            this.notify("pivot is for the hull, turret, or rotor");
            return;
        }
        if (this.facing(obj) !== 0) {
            this.notify("set rotation to 0 first");
            return;
        }
        const old = obj.image_rotation_offset;
        obj.image_rotation_offset = [
            click_world[0] - obj.world_coords[0] + old[0],
            click_world[1] - obj.world_coords[1] + old[1],
        ];
        obj.world_coords = [click_world[0], click_world[1]];
        if (obj.offset_parent !== null) {
            obj.local_offset = this.world_to_offset(obj);
        }
        this.capture_child_offsets(obj);
        console.log("pivot set image_rotation_offset=" + this.format_pair(obj.image_rotation_offset));
        this.notify("pivot " + this.format_pair(obj.image_rotation_offset));
    }

    skip_hidden_selection(): void {
        if (this.selected_object !== null && this.layer_visible(this.selected_object) === false) {
            this.select_adjacent(1);
        }
    }

    stacked_smoke_note(obj: any): any {
        if (obj.kind !== "smoke") {
            return null;
        }
        for (let i = 0; i < this.image_objects.length; i++) {
            const other = this.image_objects[i];
            if (other === obj || other.kind !== "smoke") {
                continue;
            }
            if (this.get_distance(obj.world_coords, other.world_coords) < 1) {
                return "stacked on another muzzle. q/e switches which one";
            }
        }
        return null;
    }

    sync_attached(): void {
        // place attached parts from their stored offsets.
        //
        // repeated so a muzzle puff follows a turret that follows the hull.
        // the part being dragged keeps the pointer position.
        for (let pass = 0; pass < 3; pass++) {
            for (let i = 0; i < this.image_objects.length; i++) {
                const obj = this.image_objects[i];
                if (obj === this.drag_object) {
                    continue;
                }
                if (obj.offset_parent === null || obj.local_offset === null) {
                    continue;
                }
                obj.world_coords = this.offset_to_world(obj.offset_parent, obj.local_offset);
            }
        }
    }

    unique_label(base: string, used: Set<string>): string {
        if (!used.has(base)) {
            used.add(base);
            return base;
        }
        let i = 2;
        while (true) {
            const label = base + " #" + String(i);
            if (!used.has(label)) {
                used.add(label);
                return label;
            }
            i += 1;
        }
    }

    report_tool_error(err: any): void {
        const message = err && err.message ? String(err.message) : String(err);
        this.last_error = message;
        if (message === this.last_error_logged) {
            return;
        }
        this.last_error_logged = message;
        this.log_activity("error: " + message, "warn");
        console.log("image tool error", err);
    }

    clear_tool_error(): void {
        this.last_error = "";
        this.last_error_logged = "";
    }

    update(): void {
        // any misc updating that needs to be done
        try {
            this.time_passed = this.clock.tick(this.max_fps);
            this.time_passed_seconds = this.time_passed / 1000.0;
            this.elapsed += this.time_passed_seconds;

            this.handleInput();
            const keys = pygame.key.get_pressed();
            this.space_held = !!keys[pygame.K_SPACE];
            this.apply_held_nudge();
            this.apply_spin_preview();
            this.sync_attached();
            if (!this.studio_mode) {
                this.build_hud();
            }
            if (this.studio_host && typeof this.studio_host.refresh === "function") {
                this.studio_host.refresh();
            }
        } catch (err) {
            this.report_tool_error(err);
            if (this.studio_host && typeof this.studio_host.refresh === "function") {
                try {
                    this.studio_host.refresh();
                } catch (_refresh_err) {
                    // keep the frame loop alive even if the panel refresh fails
                }
            }
        }
    }

    update_image_blit_offset(wo: any, obj_scale: number, angle: number): void {
        // set blit offset so image_rotation_offset stays on screen_coords
        const center = wo.image_center;
        const offset = wo.image_rotation_offset;
        if (center === null || (offset[0] === 0 && offset[1] === 0)) {
            wo.image_blit_offset = center !== null ? [center[0], center[1]] : null;
            return;
        }
        const scaled = new pygame.math.Vector2(offset[0] * obj_scale, offset[1] * obj_scale);
        const rotated = scaled.rotate(-angle);
        wo.image_blit_offset = [center[0] + rotated.x, center[1] + rotated.y];
    }

    update_render_info(): void {
        // -checks if world objects are within the viewable
        //  screen area, and if so, translates their world coordinates
        //  to screen coordinates
        const translation = this.get_translation();

        for (let i = 0; i < this.image_objects.length; i++) {
            const b = this.image_objects[i];
            b.screen_coords[0] = (b.world_coords[0] * this.scale + translation[0]);
            b.screen_coords[1] = (b.world_coords[1] * this.scale + translation[1]);
        }
    }

    vehicle_leaves_tracks(wo: any): boolean {
        // same gate as ai_vehicle.update: heavy enough, and it has wheels
        if (py_getattr(wo, "is_vehicle", false, true) === false) {
            return false;
        }
        const ai = py_getattr(wo, "ai", null, true);
        if (ai === null) {
            return false;
        }
        if (py_getattr(ai, "max_wheels", 0, true) <= 0) {
            return false;
        }
        if (py_getattr(wo, "weight", 0, true) <= 500) {
            return false;
        }
        if (py_hasattr(ai, "tracks_left_offset") === false) {
            return false;
        }
        return true;
    }

    warn_missing_images(obj: any): void {
        for (let i = 0; i < obj.image_list.length; i++) {
            const name = obj.image_list[i];
            if (!py_in(this.images, name)) {
                console.log("warn", "missing image " + name + " for " + obj.label);
            }
        }
    }

    get_distance(coords1: number[], coords2: number[], round_number: boolean = false): number {
        const x = coords1[0] - coords2[0];
        const y = coords1[1] - coords2[1];
        const distance = math.sqrt(x * x + y * y);
        if (round_number) {
            return py_round(distance, 1);
        } else {
            return distance;
        }
    }

    get_mouse_world_coords(): number[] {
        // return world coords of mouse
        const mouse = pygame.mouse.get_pos();
        const x = mouse[0];
        const y = mouse[1];
        const translation = this.get_translation();
        const world_x = (x - translation[0]) / this.scale;
        const world_y = (y - translation[1]) / this.scale;
        return [world_x, world_y];
    }

    get_translation(): number[] {
        // returns the translation for world to screen coords
        const center_x = this.screen_size[0] / 2;
        const center_y = this.screen_size[1] / 2;
        const player_x = 0 * this.scale;
        const player_y = 0 * this.scale;

        const translate = [center_x - player_x + this.pan[0], center_y - player_y + this.pan[1]];
        return translate;
    }

    get_vector_rotation(vector: number[], angle_degrees: number): number[] {
        // note this is adjusted to match how in game coordinates work
        // in the original code x and y were flipped
        // Convert angle to radians
        const angle_rad = math.radians(angle_degrees);

        // Rotation matrix applied to vector
        const y = vector[0] * math.cos(angle_rad) - vector[1] * math.sin(angle_rad);
        const x = vector[0] * math.sin(angle_rad) + vector[1] * math.cos(angle_rad);

        return [x, y];
    }

    zoom_level_index(): number {
        const rounded = py_round(this.scale, 3);
        const found = this.zoom_levels.indexOf(rounded);
        if (found !== -1) {
            return found;
        }
        const indexes = [];
        for (let i = 0; i < this.zoom_levels.length; i++) {
            indexes.push(i);
        }
        return py_min_key(indexes, (i: number) => Math.abs(this.zoom_levels[i] - this.scale));
    }

    zoom_out(): void {
        // zoom out
        const idx = this.zoom_level_index();
        if (idx > 0) {
            this.scale = this.zoom_levels[idx - 1];
            this.view_adjust += this.view_adjustment;
        }
    }

    zoom_in(): void {
        const idx = this.zoom_level_index();
        if (idx < this.zoom_levels.length - 1) {
            this.scale = this.zoom_levels[idx + 1];
            this.view_adjust -= this.view_adjustment;
            // otherwise stuff starts getting clipped when its <0
            if (this.view_adjust < this.view_adjust_minimum) {
                this.view_adjust = this.view_adjust_minimum;
            }
        }
    }

    log_activity(text: string, tone: string = "ok"): void {
        const line = text;
        this.activity_log.push(line);
        if (this.activity_log.length > 40) {
            this.activity_log.shift();
        }
        if (tone === "warn") {
            this.notice = text;
            this.notice_until = this.elapsed + 2.4;
        }
        if (!this.studio_mode) {
            console.log(text);
        }
    }

    draw_grid(): void {
        const translation = this.get_translation();
        const step = Math.max(8, 16 * this.scale);
        const color = [62, 68, 74];
        const start_x = py_mod(translation[0], step);
        const start_y = py_mod(translation[1], step);
        for (let x = start_x; x < this.screen_size[0]; x += step) {
            pygame.draw.line(this.screen, color, [x, 0], [x, this.screen_size[1]], 1);
        }
        for (let y = start_y; y < this.screen_size[1]; y += step) {
            pygame.draw.line(this.screen, color, [0, y], [this.screen_size[0], y], 1);
        }
    }

    part_states(): PartState[] {
        const out: PartState[] = [];
        for (let i = 0; i < this.image_objects.length; i++) {
            out.push(this.part_state_of(this.image_objects[i]));
        }
        return out;
    }

    part_state_of(obj: any): PartState {
        return {
            id: obj.part_id || (obj.kind + ":" + obj.label),
            kind: obj.kind,
            label: obj.label,
            identity: obj.identity || this.object_type,
            role_name: obj.role_name,
            role_index: obj.role_index,
            part_index: obj.part_index,
            spawn_index: obj.spawn_index,
            bound_index: obj.bound_index,
            image_rotation_offset: clone_pair(obj.image_rotation_offset),
            position_offset: clone_pair(obj.def_position_offset),
            local_offset: clone_pair(obj.local_offset),
            rotation_angle: obj.rotation_angle,
            bound_radius: obj.bound_radius,
            config_attr: obj.config_attr,
        };
    }

    capture_baseline(): void {
        this.baseline = this.part_states();
    }

    pending_changes(): PendingChange[] {
        return collect_pending_changes(this.baseline, this.part_states());
    }

    find_part(part_id: string): any {
        for (let i = 0; i < this.image_objects.length; i++) {
            if (this.image_objects[i].part_id === part_id) {
                return this.image_objects[i];
            }
        }
        return null;
    }

    select_part(part_id: string): void {
        const obj = this.find_part(part_id);
        if (obj === null) {
            return;
        }
        this.selected_object = obj;
        this.selection_index = this.image_objects.indexOf(obj);
        if (obj.kind === "bound_circle") {
            this.show_bound_circles = true;
        } else if (obj.kind === "track") {
            this.show_tracks = true;
        } else if (obj.kind === "smoke") {
            this.show_smoke = true;
        } else if (obj.kind === "crew") {
            this.show_crew = true;
        }
    }

    apply_part_state(state: PartState): void {
        const obj = this.find_part(state.id);
        if (obj === null) {
            return;
        }
        if (state.image_rotation_offset) {
            obj.image_rotation_offset = [state.image_rotation_offset[0], state.image_rotation_offset[1]];
        }
        if (state.position_offset && obj.kind === "base") {
            obj.def_position_offset = [state.position_offset[0], state.position_offset[1]];
        }
        if (state.local_offset) {
            obj.local_offset = [state.local_offset[0], state.local_offset[1]];
            if (obj.offset_parent !== null) {
                obj.world_coords = this.offset_to_world(obj.offset_parent, obj.local_offset);
            }
        }
        if (state.rotation_angle != null) {
            obj.rotation_angle = state.rotation_angle;
        }
        if (state.bound_radius != null && obj.kind === "bound_circle") {
            obj.bound_radius = state.bound_radius;
            const image_name = this.ensure_bound_circle_image(state.bound_radius);
            obj.image_list = [image_name];
        }
        this.sync_attached();
    }

    undo_change(change_id: string): void {
        const changes = this.pending_changes();
        let change: PendingChange | null = null;
        for (let i = 0; i < changes.length; i++) {
            if (changes[i].id === change_id) {
                change = changes[i];
                break;
            }
        }
        if (change === null) {
            return;
        }
        let baseline_part: PartState | null = null;
        for (let i = 0; i < this.baseline.length; i++) {
            if (this.baseline[i].id === change.part_id) {
                baseline_part = this.baseline[i];
                break;
            }
        }
        const obj = this.find_part(change.part_id);
        if (obj === null || baseline_part === null) {
            return;
        }
        if (change.field === "image_rotation_offset" && baseline_part.image_rotation_offset) {
            const old = obj.image_rotation_offset;
            const next = baseline_part.image_rotation_offset;
            obj.world_coords = [
                obj.world_coords[0] - old[0] + next[0],
                obj.world_coords[1] - old[1] + next[1],
            ];
            obj.image_rotation_offset = [next[0], next[1]];
            if (obj.offset_parent !== null) {
                obj.local_offset = this.world_to_offset(obj);
            }
            this.capture_child_offsets(obj);
        } else if (change.field === "position_offset") {
            if (obj.kind === "base" && baseline_part.position_offset) {
                obj.def_position_offset = [baseline_part.position_offset[0], baseline_part.position_offset[1]];
            } else if (baseline_part.local_offset) {
                obj.local_offset = [baseline_part.local_offset[0], baseline_part.local_offset[1]];
            }
        } else if (change.field === "seat_offset" || change.field === "offset") {
            if (baseline_part.local_offset) {
                obj.local_offset = [baseline_part.local_offset[0], baseline_part.local_offset[1]];
            }
        } else if (change.field === "seat_rotation") {
            obj.rotation_angle = baseline_part.rotation_angle == null ? 0 : baseline_part.rotation_angle;
        } else if (change.field === "radius") {
            obj.bound_radius = baseline_part.bound_radius;
            obj.image_list = [this.ensure_bound_circle_image(obj.bound_radius)];
        }
        this.sync_attached();
        this.log_activity("undid " + change.summary);
    }

    undo_all(): void {
        const restored = revert_all_parts(this.baseline);
        for (let i = 0; i < restored.length; i++) {
            this.apply_part_state(restored[i]);
        }
        this.sync_attached();
        this.log_activity("reverted every pending change");
    }

    reset_selected_part(): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        const changes = this.pending_changes();
        for (let i = 0; i < changes.length; i++) {
            if (changes[i].part_id === obj.part_id) {
                this.undo_change(changes[i].id);
            }
        }
    }

    set_selected_pair(field: string, x: number, y: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        if (field === "image_rotation_offset") {
            this.set_selected_pivot_values(x, y);
            return;
        }
        if (obj.kind === "base" && field === "position_offset") {
            obj.def_position_offset = [x, y];
            return;
        }
        if (obj.offset_parent !== null) {
            obj.local_offset = [x, y];
            obj.world_coords = this.offset_to_world(obj.offset_parent, obj.local_offset);
            this.sync_attached();
        }
    }

    set_selected_pivot_values(x: number, y: number): void {
        const obj = this.selected_object;
        if (obj === null || !py_in(PIVOT_KINDS, obj.kind)) {
            this.notify("pivot is for the hull, turret, or rotor");
            return;
        }
        if (this.facing(obj) !== 0) {
            this.notify("set rotation to 0 first");
            return;
        }
        const old = obj.image_rotation_offset;
        obj.image_rotation_offset = [x, y];
        obj.world_coords = [
            obj.world_coords[0] - old[0] + x,
            obj.world_coords[1] - old[1] + y,
        ];
        if (obj.offset_parent !== null) {
            obj.local_offset = this.world_to_offset(obj);
        }
        this.capture_child_offsets(obj);
        this.notify("pivot " + ts_pair(obj.image_rotation_offset));
    }

    set_selected_rotation(angle: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        obj.rotation_angle = py_mod(angle, 360);
    }

    set_selected_radius(radius: number): void {
        const obj = this.selected_object;
        if (obj === null || obj.kind !== "bound_circle") {
            return;
        }
        obj.bound_radius = radius;
        obj.image_list = [this.ensure_bound_circle_image(radius)];
    }

    apply_spin_preview(): void {
        if (!this.spin_playing || this.selected_object === null) {
            return;
        }
        if (!py_in(ROTATE_KINDS, this.selected_object.kind)) {
            return;
        }
        // Crew seat_rotation is a saved def value. Spin preview stays visual.
        if (this.selected_object.kind === "crew") {
            this.selected_object.preview_spin = py_mod(
                (this.selected_object.preview_spin || 0) + this.spin_speed * this.time_passed_seconds,
                360,
            );
            return;
        }
        this.selected_object.rotation_angle = py_mod(
            this.selected_object.rotation_angle + this.spin_speed * this.time_passed_seconds,
            360,
        );
    }

    set_preview_spin(angle: number): void {
        const obj = this.selected_object;
        if (obj === null) {
            return;
        }
        if (obj.kind === "crew") {
            obj.preview_spin = py_mod(angle, 360);
            return;
        }
        this.set_selected_rotation(angle);
    }

    commit_saved_changes(saved_ids: string[]): void {
        const saved = new Set(saved_ids);
        const current = this.part_states();
        const next: PartState[] = [];
        for (let i = 0; i < this.baseline.length; i++) {
            const was = this.baseline[i];
            let now: PartState | null = null;
            for (let c = 0; c < current.length; c++) {
                if (current[c].id === was.id) {
                    now = current[c];
                    break;
                }
            }
            if (now === null) {
                next.push(was);
                continue;
            }
            const merged = {
                id: was.id,
                kind: was.kind,
                label: was.label,
                identity: was.identity,
                role_name: was.role_name,
                role_index: was.role_index,
                part_index: was.part_index,
                spawn_index: was.spawn_index,
                bound_index: was.bound_index,
                image_rotation_offset: clone_pair(was.image_rotation_offset),
                position_offset: clone_pair(was.position_offset),
                local_offset: clone_pair(was.local_offset),
                rotation_angle: was.rotation_angle,
                bound_radius: was.bound_radius,
                config_attr: was.config_attr,
            };
            if (saved.has(was.id + ".image_rotation_offset")) {
                merged.image_rotation_offset = clone_pair(now.image_rotation_offset);
            }
            if (saved.has(was.id + ".position_offset")) {
                merged.position_offset = clone_pair(now.position_offset);
                merged.local_offset = clone_pair(now.local_offset);
            }
            if (saved.has(was.id + ".seat_offset") || saved.has(was.id + ".offset")) {
                merged.local_offset = clone_pair(now.local_offset);
            }
            if (saved.has(was.id + ".seat_rotation")) {
                merged.rotation_angle = now.rotation_angle;
            }
            if (saved.has(was.id + ".radius")) {
                merged.bound_radius = now.bound_radius;
            }
            next.push(merged);
        }
        this.baseline = next;
    }

    apply_saved_states(states: PartState[]): void {
        for (let i = 0; i < states.length; i++) {
            this.apply_part_state(states[i]);
        }
        this.sync_attached();
        this.capture_baseline();
    }

    fit_view(): void {
        if (!py_bool(this.image_objects)) {
            return;
        }
        let min_x = this.image_objects[0].world_coords[0];
        let max_x = min_x;
        let min_y = this.image_objects[0].world_coords[1];
        let max_y = min_y;
        for (let i = 0; i < this.image_objects.length; i++) {
            const obj = this.image_objects[i];
            min_x = Math.min(min_x, obj.world_coords[0] - 40);
            max_x = Math.max(max_x, obj.world_coords[0] + 40);
            min_y = Math.min(min_y, obj.world_coords[1] - 40);
            max_y = Math.max(max_y, obj.world_coords[1] + 40);
        }
        const span_x = Math.max(40, max_x - min_x);
        const span_y = Math.max(40, max_y - min_y);
        const scale_x = (this.screen_size[0] * 0.82) / span_x;
        const scale_y = (this.screen_size[1] * 0.82) / span_y;
        this.scale = Math.max(this.scale_limit[0], Math.min(this.scale_limit[1], Math.min(scale_x, scale_y)));
        this.pan = [0, 0];
    }

    reset_view(): void {
        this.scale = 2.5;
        this.pan = [0, 0];
    }

    resize_screen(width: number, height: number): void {
        const w = Math.max(320, py_int(width));
        const h = Math.max(240, py_int(height));
        if (w === this.screen_size[0] && h === this.screen_size[1]) {
            return;
        }
        this.screen_size = [w, h];
        this.screen = pygame.display.set_mode(this.screen_size, pygame.DOUBLEBUF, 32);
        this.background = pygame.surface.Surface(this.screen_size).convert();
        this.background.fill(this.background_color);
    }

    identity_is_wip(identity: string): boolean {
        if (NOT_FINISHED_VEHICLES.indexOf(identity) !== -1) {
            return true;
        }
        return this.unfinished_identities().has(identity);
    }

    unfinished_identities(): Set<string> {
        if (this._unfinished_ids) {
            return this._unfinished_ids;
        }
        const found = new Set<string>();
        for (let i = 0; i < NOT_FINISHED_VEHICLES.length; i++) {
            found.add(NOT_FINISHED_VEHICLES[i]);
        }
        const files: string[] = [];
        const listed = (globalThis as any).__TWE_FILES;
        if (Array.isArray(listed)) {
            for (let i = 0; i < listed.length; i++) {
                files.push(String(listed[i]).replace(/\\/g, "/"));
            }
        } else {
            this.collect_def_files(path.join(code_directory(), "engine", "object_defs"), files);
        }
        for (let i = 0; i < files.length; i++) {
            const rel = files[i].replace(/\\/g, "/");
            if (rel.indexOf("0_not_finished/") === -1 || !rel.endsWith(".ts")) {
                continue;
            }
            try {
                const text = fs.readFileSync(files[i], "utf8");
                const re = /register_object\(\s*["']([^"']+)["']\s*\)/g;
                let match = re.exec(text);
                while (match !== null) {
                    found.add(match[1]);
                    match = re.exec(text);
                }
            } catch (_err) {
                continue;
            }
        }
        this._unfinished_ids = found;
        return found;
    }

    collect_def_files(folder: string, out: string[]): void {
        if (!(fs.existsSync(folder) && fs.statSync(folder).isDirectory())) {
            return;
        }
        const handle = fs.opendirSync(folder);
        let entry = handle.readSync();
        while (entry !== null) {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) {
                this.collect_def_files(full, out);
            } else if (entry.isFile() && entry.name.endsWith(".ts")) {
                out.push(full);
            }
            entry = handle.readSync();
        }
        handle.closeSync();
    }

    vehicle_catalog(): any[] {
        const identities = py_sorted(Object.keys(OBJECT_REGISTRY));
        const catalog = [];
        const world = new DummyWorld();
        for (let i = 0; i < identities.length; i++) {
            const identity = identities[i];
            let spawned = null;
            try {
                spawned = world_builder.spawn_object(world, [0, 0], identity, false);
            } catch (_err) {
                spawned = null;
            }
            if (spawned == null) {
                continue;
            }
            if (spawned.is_vehicle !== true && spawned.is_turret !== true && spawned.is_rotor !== true) {
                continue;
            }
            catalog.push({
                identity: identity,
                name: spawned.name ? String(spawned.name) : identity,
                wip: this.identity_is_wip(identity),
                is_vehicle: spawned.is_vehicle === true,
            });
        }
        return catalog;
    }
}

export class ImageObject {
    image_list: any;
    image_index: number;
    image: any;
    image_size: any;
    image_center: any;
    image_rotation_offset: number[];
    image_blit_offset: any;
    world_coords: number[];
    screen_coords: number[];
    rotation_angle: number;
    render_rotation: number;
    scale_modifier: number;
    kind: string;
    label: string;
    offset_parent: any;
    bound_radius: any;
    role_name: any;
    def_position_offset: any;
    local_offset: any;
    config_attr: any;
    part_id: string;
    identity: string;
    bound_index: any;
    role_index: any;
    part_index: any;
    spawn_index: any;
    preview_spin: number;

    constructor(image_list: any, rotation_angle: number) {
        this.image_list = image_list;
        this.image_index = 0;
        this.image = null;
        this.image_size = null;
        this.image_center = null;
        this.image_rotation_offset = [0, 0];
        this.image_blit_offset = null;
        this.world_coords = [0, 0];
        this.screen_coords = [0, 0];
        this.rotation_angle = rotation_angle;
        this.render_rotation = rotation_angle;
        this.scale_modifier = 0;
        this.kind = "base";
        this.label = "";
        this.offset_parent = null;
        this.bound_radius = null;
        this.role_name = null;
        this.def_position_offset = null;
        // def-space offset from offset_parent. source of truth for print
        this.local_offset = null;
        // assignment printed by 1, for smoke and tracks
        this.config_attr = null;
        this.part_id = "";
        this.identity = "";
        this.bound_index = null;
        this.role_index = null;
        this.part_index = null;
        this.spawn_index = null;
        this.preview_spin = 0;
    }
}

// startup code

export function setup_code_path(): string[] {
    // put code/ on sys.path and chdir there so engine asset paths resolve
    const code_dir = code_directory();
    const tools_dir = tools_directory();
    if (typeof process !== "undefined" && typeof process.chdir === "function") {
        process.chdir(code_dir);
    }
    return [tools_dir, code_dir];
}

export function resolve_object_type(arg: string): string | null {
    // registry key from a file path or an object_type string
    if (py_in(OBJECT_REGISTRY, arg)) {
        return arg;
    }

    const file_path = path.resolve(arg);
    if (fs.existsSync(file_path) && fs.statSync(file_path).isFile() && file_path.endsWith(".ts")) {
        const text = fs.readFileSync(file_path, "utf8");
        const names = re_findall(REGISTER_RE, text);
        if (!py_bool(names)) {
            console.log("error", "no register_object() in " + file_path);
            return null;
        }
        const stem = path.basename(file_path, path.extname(file_path));
        if (py_in(names, stem)) {
            return stem;
        }
        return names[0];
    }

    console.log("error", "unknown object type or file: " + arg);
    const matches = [];
    const keys = py_sorted(Object.keys(OBJECT_REGISTRY));
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (py_in(key.toLowerCase(), arg.toLowerCase())) {
            matches.push(key);
            if (matches.length >= 12) {
                break;
            }
        }
    }
    if (py_bool(matches)) {
        console.log("similar:");
        for (let i = 0; i < matches.length; i++) {
            console.log("  " + matches[i]);
        }
    }
    return null;
}

export function print_usage(): void {
    console.log("Usage: node ts_build/code/tools/image_tool.js <object_def.ts | object_type>");
    console.log("  node ts_build/code/tools/image_tool.js german_stug_iii_ausf_g");
    console.log("  http://127.0.0.1:8080/play.html?tool=image_tool&object=german_stug_iii_ausf_g");
}

export function main(argv?: string[]): void {
    const args = argv === undefined ? process.argv.slice(2) : argv;
    let raw_arg: string | null = null;
    if (args.length >= 1) {
        raw_arg = args[0];
        if (raw_arg === "-h" || raw_arg === "--help") {
            print_usage();
            return;
        }
        if (fs.existsSync(raw_arg)) {
            raw_arg = path.resolve(raw_arg);
        }
    }

    setup_code_path();

    if (raw_arg === null) {
        print_usage();
        return;
    }

    // world_builder import loads every object_def into the registry.
    // The static import at the top of this file already did that.
    const _world_builder = world_builder;
    void _world_builder;

    const object_type = resolve_object_type(raw_arg);
    if (object_type === null) {
        process.exit(1);
    }

    const browser = typeof (globalThis as any).document !== "undefined";
    const screen_size = browser ? [960, 800] : [1200, 900];
    const image_tool = new ImageTool(screen_size);
    if (!image_tool.load_object_def(object_type)) {
        process.exit(1);
    }

    if (browser) {
        import("./image_tool_studio.js").then((studio) => {
            studio.mount_studio(image_tool);
        });
    }

    // Node blocks here, same as the Python `while image_tool.quit is False`.
    // The browser runs that body once per frame (see pump_frames).
    pump_frames(() => {
        try {
            image_tool.update();
            image_tool.render();
        } catch (err) {
            image_tool.report_tool_error(err);
        }
        return image_tool.quit === false;
    });
}

const invoked = typeof process !== "undefined" && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
    main();
}
