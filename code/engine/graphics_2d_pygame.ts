/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * This should hold as much of the pygame specifc code as possibe.
 * The idea is to keep the graphics engine seperate from the rest of the code,
 * so it is portable to different graphics engines
 *
 * The drawing calls go through code/ts_compat/pygame_shim.ts, which is an
 * HTML canvas. The image cache, culling, and draw order are the pygame ones.
 *
 * ref:
 *  # pygame.key.get_pressed() and general input theory
 *  https://stackoverflow.com/questions/17372314/is-it-me-or-is-pygame-key-get-pressed-not-working
 *
 * World and StrategicMap are constructed here. Their modules are static
 * imports, so the bindings stay live.
 *
 * Loading threads: Python starts a threading.Thread and pumps events until
 * it finishes. The shim runs the target inside start(), so the pump sees a
 * finished thread on its first check. It must not spin and must not block
 * waiting for a wakeup that already happened: that wait is the 0% CPU hang
 * that keeps drawing the menu. event.get() during the pump records QUIT and
 * the load returns without switching mode, so the main loop can exit.
 */

import * as os from "../ts_compat/os_shim.js";
import * as threading from "../ts_compat/threading.js";
import * as random from "../ts_compat/random.js";

import * as pygame from "../ts_compat/pygame_shim.js";

import * as math_2d from "./math_2d.js";
import { GameMenu } from "./game_menu.js";
import { VehicleDiagnostics } from "./vehicle_diagnostics.js";
import { render_vehicle_diagnostics } from "./vehicle_diagnostics_render.js";
import { render_debug_menu } from "./debug_menu_render.js";
import {
    armor_table_rows,
    diagram_sprite_area,
    fit_sprite_scale,
    layout_diagnostics,
    layout_turrets_tab,
    sprite_fit_extent,
    turret_armor_callouts,
} from "./vehicle_diagnostics_ui.js";
import * as world_builder from "./world_builder.js";
import { World } from "./world.js";
import {
    STEPPE_GROUND_COLOR,
    STEPPE_GROUND_IMAGE,
} from "./ground_identities.js";
import { StrategicMap } from "./strategic_map.js";
import * as log from "./log.js";
import {
    dict_get,
    dict_has,
    py_bool,
    py_floordiv,
    py_int,
    py_round,
    py_round_int,
} from "../ts_compat/python_semantics.js";
import {
    py_getattr,
    py_hasattr,
    py_is_dict,
    py_or,
    py_print,
    py_str_round,
} from "../ts_compat/py_runtime.js";

function islice(seq: any, stop: number): any[] {
    const out: any[] = [];
    if (seq == null || stop <= 0) {
        return out;
    }
    let count = 0;
    for (const item of seq) {
        if (count >= stop) {
            break;
        }
        out.push(item);
        count += 1;
    }
    return out;
}

function err_text(err: any): string {
    if (err instanceof Error) {
        return err.message;
    }
    return String(err);
}

function py_float_str(n: number): string {
    // Cache keys and screenshot names f-string a float. Python prints 1.0 as
    // "1.0". JavaScript has one number type, so a whole number is formatted
    // the same way. world.scale and rotation_angle are floats, which is the
    // path this game actually takes. An int angle would have printed "90".
    if (Object.is(n, -0)) {
        return "-0.0";
    }
    if (Number.isNaN(n)) {
        return "nan";
    }
    if (n === Infinity) {
        return "inf";
    }
    if (n === -Infinity) {
        return "-inf";
    }
    const text = String(n);
    if (text.indexOf(".") === -1 && text.indexOf("e") === -1 && text.indexOf("E") === -1) {
        return text + ".0";
    }
    return text;
}

function stamp_folder(when: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return when.getFullYear() + "_" + pad(when.getMonth() + 1) + "_" + pad(when.getDate())
        + "_" + pad(when.getHours()) + pad(when.getMinutes()) + pad(when.getSeconds());
}

function mapping_get(mapping: Map<any, any>, key: any, fallback: any): any {
    if (mapping.has(key)) {
        return mapping.get(key);
    }
    return fallback;
}

// Offscreen rotozoom canvases kept for the current session. Oldest unused
// entries drop once the map grows past this bound.
export const MAX_IMAGE_CACHE_SIZE = 2048;

export function quantize_render_angle(angle: number, scale: number): number {
    // Zoomed-in sprites keep a fine step. Farther out, 0.1° buckets are
    // invisible and only thrash the cache.
    let step = 5;
    if (scale >= 1.0) {
        step = 0.5;
    } else if (scale >= 0.25) {
        step = 1;
    } else if (scale >= 0.08) {
        step = 3;
    }
    return Math.round(angle / step) * step;
}

function is_protected_render_object(wo: any): boolean {
    // Gameplay and map objects stay visible even when they shrink below 2px.
    return !!(
        wo.is_human
        || wo.is_vehicle
        || wo.is_airplane
        || wo.is_turret
        || wo.is_gun
        || wo.is_building
        || wo.is_projectile
        || wo.is_ground_texture
        || wo.is_hit_marker
        || wo.is_map_pointer
        || wo.is_vehicle_wreck
        || wo.is_body
        || wo.is_furniture
        || wo.is_rotor
        || wo.is_towable
        || wo.is_container
        || wo.name === "small_explosion"
        || wo.world_builder_identity === "small_explosion"
    );
}

export function is_decorative_decal(wo: any): boolean {
    if (wo == null || is_protected_render_object(wo)) {
        return false;
    }
    if (wo.is_particle_effect) {
        return true;
    }
    const name = wo.name || wo.world_builder_identity;
    return (
        name === "tank_tracks"
        || name === "dirt"
        || name === "blood_splatter"
        || name === "small_blood"
        || name === "brass"
        || name === "steel_case"
        || name === "light_smoke"
        || name === "small_smoke"
        || name === "dark_smoke"
    );
}

export function should_cull_tiny_decal(
    wo: any,
    scale: number,
    source_size: number[] | null = null
): boolean {
    // Skip purely decorative sprites whose scaled screen size is under 2px.
    // pygame.rotozoom keeps a 1px minimum and rotation can bump a speck to
    // 2px, so source size * scale is the reliable zoomed-out measure.
    // AIAnimatedSprite still expires them from grid visibility and
    // minimum_visible_scale, so culling the blit does not leak objects.
    if (!is_decorative_decal(wo)) {
        return false;
    }
    const obj_scale = scale + (wo.scale_modifier || 0);
    if (source_size) {
        return Math.max(source_size[0], source_size[1]) * obj_scale < 2;
    }
    if (wo.image_size) {
        return Math.max(wo.image_size[0], wo.image_size[1]) < 2;
    }
    if (wo.image && typeof wo.image.get_size === "function") {
        const size = wo.image.get_size();
        return Math.max(size[0], size[1]) * obj_scale < 2;
    }
    return false;
}

export class Graphics_2D_Pygame {
    images: any;
    image_cache: Map<any, any>;
    opaque_bounds_cache: Map<string, number[]>;
    double_buffering: boolean;
    vsync_enabled: boolean;
    screen_size: any;
    screen: any;
    screen_center: number[];
    background: any;
    screenshot_folder: string | null;
    aar_screenshot_interval: number;
    last_aar_screenshot_time: number;
    mode: number;
    game_menu: any;
    world: any;
    strategic_map: any;
    vehicle_diagnostics: any;
    saved_scale: any;
    render_level_count: number;
    renderlists: any[];
    render_count: number;
    clock: any;
    time_passed: any;
    time_passed_seconds: any;
    small_font: any;
    medium_font: any;
    large_font: any;
    menu_color: string;
    color_black: string;
    draw_collision: boolean;
    quit: boolean;
    max_fps: number;
    view_buffer: number;
    debug_text_frame_counter: number;
    debug_text_update_interval: number;
    key_press_actions: Map<number, () => void>;
    key_down_translations: Map<number, string>;
    menu_background_image: any;
    menu_background_rect: any;

    constructor(screen_size: any) {
        // called by World.__init__

        this.images = {};
        this.image_cache = new Map();

        pygame.init();
        pygame.display.set_caption("https://github.com/openmarmot/twe");

        this.double_buffering = true;

        // when True, request vsync from the display compositor and let it drive frame pacing.
        // clock.tick() will not hard-limit the rate; flip() provides natural pacing.
        // this eliminates micro-stutter on macOS (and often improves smoothness elsewhere).
        // set False to restore the old clock.tick(max_fps) + no-vsync behavior.
        this.vsync_enabled = true;

        const info = pygame.display.Info();
        const desktops = pygame.display.get_desktop_sizes();
        let display_w: number;
        let display_h: number;
        if (py_bool(desktops)) {
            let best = desktops[0];
            for (const size of desktops) {
                if (size[0] * size[1] > best[0] * best[1]) {
                    best = size;
                }
            }
            display_w = best[0];
            display_h = best[1];
        } else {
            display_w = info.current_w;
            display_h = info.current_h;
        }

        // explicit pixel size, as opposed to fullscreen or auto
        let explicit_size = false;
        let flags = pygame.DOUBLEBUF | pygame.RESIZABLE | pygame.SCALED;
        if (screen_size === null) {
            this.screen_size = [display_w, display_h];
            flags = pygame.FULLSCREEN | pygame.DOUBLEBUF | pygame.SCALED;
        } else if (screen_size === "auto") {
            let w = Math.min(py_int(display_w * 0.82), 1920);
            let h = Math.min(py_int(display_h * 0.82), 1080);
            if (w / h > 1.78) {
                w = py_int(h * 1.7778);
            }
            this.screen_size = [w, h];
            flags = pygame.DOUBLEBUF | pygame.RESIZABLE | pygame.SCALED;
        } else {
            explicit_size = true;
            this.screen_size = screen_size;
            flags = pygame.DOUBLEBUF | pygame.RESIZABLE | pygame.SCALED;
        }

        py_print("Display detected:", display_w, "x", display_h);
        py_print("Using screen size:", this.screen_size[0], "x", this.screen_size[1]);

        const vsync_arg = this.vsync_enabled ? 1 : 0;
        this.screen = pygame.display.set_mode(this.screen_size, flags, 0, 0, vsync_arg);
        // SCALED grows a small surface to fill a high-resolution desktop.
        // A requested size should still open at that size. Auto is unchanged.
        if (explicit_size) {
            const window = pygame.Window.from_display_module();
            // SCALED will not shrink below the logical size. The player docks
            // this window into a pane, so the pane has to be able to win.
            window.minimum_size = [320, 240];
            const wanted = [py_int(this.screen_size[0]), py_int(this.screen_size[1])];
            // Arrays do not compare by value. This is pygame's tuple compare.
            const current = window.size;
            if (current[0] !== wanted[0] || current[1] !== wanted[1]) {
                window.size = wanted;
            }
            py_print("Window size:", window.size[0], "x", window.size[1]);
        }
        this.screen_center = [py_floordiv(this.screen_size[0], 2), py_floordiv(this.screen_size[1], 2)];

        if (this.vsync_enabled) {
            if (pygame.display.is_vsync()) {
                py_print("VSync: enabled (display is driving frame pacing)");
            } else {
                py_print("VSync: requested but not active on this display");
            }
        } else {
            py_print("VSync: disabled (using clock.tick() frame limiting)");
        }

        this.background = new pygame.surface.Surface(this.screen_size).convert();
        this.background.fill([255, 255, 255]);

        this.screenshot_folder = null;

        this.aar_screenshot_interval = 10;
        this.last_aar_screenshot_time = 0;

        this.mode = 0;
        // 0 - game menu
        // 1 - world
        // 2 - strategic_map

        this.game_menu = new GameMenu(this);
        this.world = new World();
        this.strategic_map = new StrategicMap(this);
        this.vehicle_diagnostics = new VehicleDiagnostics();
        this.opaque_bounds_cache = new Map();
        this.saved_scale = null;

        // render level kind of a 'z' layer
        // 0 - ground cover
        // 1 - man made ground cover (cement, building insides)
        // 2 - objects laying on the ground (weapons,etc)
        // 3 - objects slightly elevated above ground (vehicles, animals??)
        // 4 - vehicle turrets
        // 5 - humans
        // 6 - roofs (custom building ai)
        // 7 - objects above ground (birds, planes, clouds, etc)

        this.render_level_count = 10;
        this.renderlists = [];
        for (let i = 0; i < this.render_level_count; i++) {
            this.renderlists.push([]);
        }

        // count of rendered objects
        this.render_count = 0;

        // time stuff
        this.clock = new pygame.time.Clock();
        this.time_passed = null;
        this.time_passed_seconds = null;

        // text stuff
        // Different text sizes for in menus
        const font_path = os.path.join(os.path.dirname(pygame.__file__), "freesansbold.ttf");
        this.small_font = new pygame.freetype.Font(font_path, 14);
        this.medium_font = new pygame.freetype.Font(font_path, 18);
        this.large_font = new pygame.freetype.Font(font_path, 30);

        this.menu_color = "#ffffff";
        this.color_black = "#000000";

        // draw collision circles
        this.draw_collision = false;

        // will cause everything to exit
        this.quit = false;

        // max_fps max frames for every second.
        this.max_fps = 60;

        // buffer to make objects start rendering slightly off screen
        this.view_buffer = 100;

        // debug text update throttling
        this.debug_text_frame_counter = 0;
        this.debug_text_update_interval = 30;

        // -- key stuff --
        // https://www.pygame.org/docs/ref/key.html
        // continuous
        // Map, not a plain object: pygame key constants are ints, and a JS
        // object would walk those keys in numeric order instead of the
        // order this dict was written in.
        this.key_press_actions = new Map();
        this.key_press_actions.set(pygame.K_w, () => this.world.handle_key_press(
            "w", this.get_mouse_screen_coords()
        ));
        this.key_press_actions.set(pygame.K_s, () => this.world.handle_key_press("s"));
        this.key_press_actions.set(pygame.K_a, () => this.world.handle_key_press("a"));
        this.key_press_actions.set(pygame.K_d, () => this.world.handle_key_press("d"));
        this.key_press_actions.set(pygame.K_f, () => this.world.handle_key_press(
            "f", this.get_mouse_screen_coords()
        ));
        this.key_press_actions.set(pygame.K_g, () => this.world.handle_key_press(
            "g", this.get_mouse_screen_coords()
        ));
        this.key_press_actions.set(pygame.K_t, () => this.world.handle_key_press(
            "t", this.get_mouse_screen_coords()
        ));
        this.key_press_actions.set(pygame.K_b, () => this.world.handle_key_press("b"));
        this.key_press_actions.set(pygame.K_p, () => this.world.handle_key_press("p"));
        this.key_press_actions.set(pygame.K_UP, () => this.world.handle_key_press("up"));
        this.key_press_actions.set(pygame.K_DOWN, () => this.world.handle_key_press("down"));
        this.key_press_actions.set(pygame.K_LEFT, () => this.world.handle_key_press("left"));
        this.key_press_actions.set(pygame.K_RIGHT, () => this.world.handle_key_press("right"));

        // one time
        this.key_down_translations = new Map();
        this.key_down_translations.set(pygame.K_BACKQUOTE, "tilde");
        this.key_down_translations.set(pygame.K_0, "0");
        this.key_down_translations.set(pygame.K_1, "1");
        this.key_down_translations.set(pygame.K_2, "2");
        this.key_down_translations.set(pygame.K_3, "3");
        this.key_down_translations.set(pygame.K_4, "4");
        this.key_down_translations.set(pygame.K_5, "5");
        this.key_down_translations.set(pygame.K_6, "6");
        this.key_down_translations.set(pygame.K_7, "7");
        this.key_down_translations.set(pygame.K_8, "8");
        this.key_down_translations.set(pygame.K_9, "9");
        this.key_down_translations.set(pygame.K_ESCAPE, "esc");
        this.key_down_translations.set(pygame.K_TAB, "tab");
        this.key_down_translations.set(pygame.K_p, "p");
        this.key_down_translations.set(pygame.K_t, "t");
        this.key_down_translations.set(pygame.K_g, "g");
        this.key_down_translations.set(pygame.K_r, "r");
        this.key_down_translations.set(pygame.K_MINUS, "-");
        this.key_down_translations.set(pygame.K_EQUALS, "+");
        this.key_down_translations.set(pygame.K_z, "z");
        this.key_down_translations.set(pygame.K_x, "x");
        this.key_down_translations.set(pygame.K_LEFTBRACKET, "[");
        this.key_down_translations.set(pygame.K_RIGHTBRACKET, "]");
        this.key_down_translations.set(pygame.K_UP, "up");
        this.key_down_translations.set(pygame.K_DOWN, "down");
        this.key_down_translations.set(pygame.K_PAGEUP, "pageup");
        this.key_down_translations.set(pygame.K_PAGEDOWN, "pagedown");
        this.key_down_translations.set(pygame.K_LEFT, "left");
        this.key_down_translations.set(pygame.K_RIGHT, "right");
        this.key_down_translations.set(pygame.K_SPACE, "space");
        this.key_down_translations.set(pygame.K_LCTRL, "l_ctrl");
        this.key_down_translations.set(pygame.K_i, "i");
        this.key_down_translations.set(pygame.K_j, "j");
        this.key_down_translations.set(pygame.K_k, "k");
        this.key_down_translations.set(pygame.K_l, "l");
        this.key_down_translations.set(pygame.K_m, "m");
        this.key_down_translations.set(pygame.K_n, "n");
        this.key_down_translations.set(pygame.K_o, "o");

        // load all images. object_defs is the source of truth (typically
        // an images/ folder next to each object). code/images is a
        // fallback for sprites that have not been moved yet.
        const engine_dir = os.engine_dir_from_meta(import.meta.url);
        this.load_all_images(os.path.join(engine_dir, "object_defs"));
        this.load_all_images(
            os.path.join(engine_dir, "..", "images"), false
        );

        // setup and scale the background images
        this.menu_background_image = null;
        this.menu_background_rect = null;
    }

    create_screenshot(): void {
        if (this.screenshot_folder === null) {
            this.screenshot_folder = "game_screenshots/" + stamp_folder(new Date());
            os.makedirs(this.screenshot_folder, { exist_ok: true });
        }
        pygame.image.save(
            this.screen,
            this.screenshot_folder + "/twe-" + py_str_round(this.world.world_seconds, 2, true) + ".png"
        );
    }

    get_mouse_screen_coords(): number[] {
        // return mouse screen coordinates
        const pos = pygame.mouse.get_pos();
        return [pos[0], pos[1]];
    }

    get_translation(): number[] {
        // returns integer translation for world to screen coords.
        //
        // Camera is snapped to whole pixels so neighboring objects keep stable
        // relative screen positions while the player moves (no 1px crawl).
        const scale = this.world.scale;
        const cam_x = py_round_int(this.world.player.world_coords[0] * scale);
        const cam_y = py_round_int(this.world.player.world_coords[1] * scale);

        // copy, do not alias screen_center
        this.world.player.screen_coords = [
            this.screen_center[0],
            this.screen_center[1],
        ];

        return [this.screen_center[0] - cam_x, this.screen_center[1] - cam_y];
    }

    handle_input(): void {
        // handle input from user

        // usefull for single button presses where you don't
        // need to know if the button is still pressed
        // QUIT is applied before any key. A load started from a key in the
        // same batch would run to completion before this loop reached QUIT,
        // and a QUIT drained inside that load would never set quit.
        const events = pygame.event.get();
        for (const event of events) {
            if (event.type === pygame.QUIT) {
                this.quit = true;
                return;
            }
        }
        for (const event of events) {
            if (event.type === pygame.KEYDOWN) {
                const translated_key = mapping_get(this.key_down_translations, event.key, "none");

                if (this.mode === 0) {
                    this.game_menu.handle_input(translated_key);
                } else if (this.mode === 1) {
                    if (translated_key === "l_ctrl") {
                        this.create_screenshot();
                    } else {
                        this.world.handle_keydown(
                            translated_key, this.get_mouse_screen_coords()
                        );
                    }
                } else if (this.mode === 2) {
                    this.strategic_map.handle_keydown(translated_key);
                } else if (this.mode === 3) {
                    this.vehicle_diagnostics.handle_keydown(translated_key);
                } else {
                    log.add_data(
                        "error",
                        "graphics_2d_pygame.handle_input graphic_engine.mode unknown "
                        + String(this.mode),
                        true
                    );
                }
            }

            if (event.type === pygame.MOUSEBUTTONDOWN) {
                const debug_menu_open = (
                    this.mode === 1
                    && this.world.world_menu.active_menu === "debug"
                );
                // left click
                if (event.button === 1) {
                    if (debug_menu_open) {
                        this.world.world_menu.debug_overlay.set_screen_size(
                            this.screen_size[0], this.screen_size[1]
                        );
                        this.world.world_menu.handle_debug_click(
                            this.get_mouse_screen_coords()
                        );
                    } else {
                        this.select_closest_object_with_mouse(
                            this.get_mouse_screen_coords()
                        );
                    }
                }
                // middle button click
                if (event.button === 2) {
                    // pass
                }
                // right click
                if (event.button === 3) {
                    // pass
                }
                // scroll up. World zoom belongs to tactical view only.
                // Vehicle diagnostics (mode 3) uses world.scale to place
                // the inspected vehicle, so a wheel notch there would
                // resize that overlay. Wheel notches scroll the hit log
                // or the current diagnostics tab instead.
                // The debug menu overlay also consumes the wheel so a
                // spawn list can scroll without zooming the world.
                if (event.button === 4 && this.mode === 1) {
                    if (debug_menu_open) {
                        this.world.world_menu.debug_overlay.set_screen_size(
                            this.screen_size[0], this.screen_size[1]
                        );
                        this.world.world_menu.handle_debug_wheel(1);
                    } else {
                        this.world.zoom_in();
                    }
                }
                if (event.button === 4 && this.mode === 3) {
                    this.vehicle_diagnostics.handle_wheel(1);
                }
                // scroll down
                if (event.button === 5 && this.mode === 1) {
                    if (debug_menu_open) {
                        this.world.world_menu.debug_overlay.set_screen_size(
                            this.screen_size[0], this.screen_size[1]
                        );
                        this.world.world_menu.handle_debug_wheel(-1);
                    } else {
                        this.world.zoom_out();
                    }
                }
                if (event.button === 5 && this.mode === 3) {
                    this.vehicle_diagnostics.handle_wheel(-1);
                }
            }
            if (event.type === pygame.MOUSEMOTION) {
                // pass
            }
            if (this.quit) {
                return;
            }
        }

        // handle key press (continuous input)
        // i think more than one can be down at once, that is why we don't do if/elif
        if (this.mode === 1) {
            const keys = pygame.key.get_pressed();

            for (const pair of this.key_press_actions) {
                if (keys[pair[0]]) {
                    pair[1]();
                }
            }
        }
    }

    load_all_images(folder_path: string, overwrite: boolean = true): void {
        // Recursively load PNG images from folder_path into pygame.
        //
        // Images are keyed by filename without extension so existing
        // image_list entries (e.g. "kar98k") keep working. Skip
        // __pycache__. Duplicate names log a warning; overwrite=False
        // leaves the first loaded image in place.
        folder_path = os.path.abspath(folder_path);
        if (!os.path.isdir(folder_path)) {
            log.add_data(
                "error", "Image folder does not exist: " + folder_path, true
            );
            return;
        }

        let loaded = 0;
        try {
            // os.walk already drops __pycache__, which is the dirs[:] filter.
            const frames = os.walk(folder_path);
            for (const frame of frames) {
                const root = frame[0];
                const files = frame[2];
                for (const filename of files) {
                    const parts = os.path.splitext(filename);
                    const name = parts[0];
                    const ext = parts[1];
                    if (ext.toLowerCase() !== ".png") {
                        continue;
                    }
                    if (dict_has(this.images, name) && !overwrite) {
                        continue;
                    }
                    const filepath = os.path.join(root, filename);
                    if (dict_has(this.images, name)) {
                        log.add_data(
                            "warn",
                            "Duplicate image name '" + name + "', replacing with " + filepath,
                            true
                        );
                    }
                    this.images[name] = pygame.image.load(filepath).convert_alpha();
                    loaded += 1;
                }
            }
            py_print("Image loading complete: " + loaded + " from " + folder_path);
        } catch (err) {
            log.add_data(
                "error", "Failed to load images from " + folder_path + ": " + err_text(err), true
            );
        }
    }

    _consume_quit(): boolean {
        // event.get() empties the queue. A QUIT in that batch has to set
        // quit before the events are discarded, or the main loop keeps
        // drawing mode 0 after the player already asked to leave.
        if (this.quit) {
            return true;
        }
        const events = pygame.event.get();
        for (const event of events) {
            if (event.type === pygame.QUIT) {
                this.quit = true;
            }
        }
        return this.quit === true;
    }

    _finish_loading_thread(thread: threading.Thread): void {
        // start() has already run the worker. One pump, then stop.
        // A tight loop while is_alive() stays true never returns to the
        // event loop, so a later QUIT cannot arrive. A blocking wait for a
        // completion signal that already fired sits at 0% CPU forever.
        let loading = true;
        let passes = 0;
        while (loading) {
            if (this._consume_quit()) {
                loading = false;
                break;
            }
            if (!thread.is_alive()) {
                loading = false;
                break;
            }
            passes += 1;
            if (passes >= 1) {
                loading = false;
            }
        }
    }

    load_battle_from_thread(
        player_spawn_faction: any, target: any, args: any[], loading_text: string
    ): void {
        // run a map-object builder in a thread, then load_world from the result

        // used by load_quick_battle and load_scenario
        // result_container[0] is a dict:
        //   map_objects, defending_faction, name, year

        if (this._consume_quit()) {
            return;
        }

        const result_container: any[] = [{}];
        const thread = new threading.Thread({
            target: target,
            args: args.concat([result_container]),
        });
        thread.start();

        this.game_menu.text_queue = [loading_text];
        this.render_mode_0();

        this._finish_loading_thread(thread);
        if (this.quit) {
            return;
        }

        const result = result_container[0];
        if (!dict_has(result, "map_objects")) {
            log.add_data(
                "error", "battle load returned no result", true
            );
            return;
        }

        this.load_world(
            player_spawn_faction,
            dict_get(result, "name", "Battle"),
            result["map_objects"],
            dict_get(result, "defending_faction", "none")
        );
    }

    load_quick_battle(player_spawn_faction: any, battle_option: any): void {
        // load a quick battle, skipping the pre-battle squad screen

        // --quick-battle and --ai-test. the menu shows the forces first
        // and then calls load_quick_battle_forces.

        this.load_battle_from_thread(
            player_spawn_faction,
            world_builder.load_quick_battle_map_objects,
            [battle_option],
            "Creating quick battle map objects..."
        );
    }

    load_quick_battle_forces(player_spawn_faction: any, forces: any): void {
        // load a quick battle from the roll already shown on the menu

        // called by game_menu.quick_battle_start. the squad lists are the
        // ones on the briefing screen. this does not roll again.

        this.load_battle_from_thread(
            player_spawn_faction,
            world_builder.load_quick_battle_from_forces,
            [forces],
            "Creating quick battle map objects..."
        );
    }

    load_scenario(player_spawn_faction: any, scenario: any): void {
        // load a predefined scenario

        // called by game_menu.scenario_menu

        this.load_battle_from_thread(
            player_spawn_faction,
            world_builder.load_scenario_map_objects,
            [scenario],
            "Creating scenario map objects..."
        );
    }

    load_custom_scenario(
        player_spawn_faction: any, year: any, german_squads: any, soviet_squads: any
    ): void {
        // load a custom scenario from edited squad lists

        // called by game_menu.custom_scenario_menu

        this.load_battle_from_thread(
            player_spawn_faction,
            world_builder.load_custom_scenario_map_objects,
            [year, german_squads, soviet_squads],
            "Creating custom scenario..."
        );
    }

    load_world(
        player_spawn_faction: any, map_square_name: any, map_objects: any, defending_faction: any
    ): void {
        // this is the central load_world function. calls other load_world functions

        // one of the main points of this function is to keep pygame responsive while
        // all the heavy world gen computation is done so the os doesn't think its not
        // responding

        if (this._consume_quit()) {
            return;
        }

        // create a new world
        this.world = new World();
        this.world.player_spawn_faction = player_spawn_faction;
        this.world.map_square_name = map_square_name;

        // Start computation in a separate thread
        const thread = new threading.Thread({
            target: world_builder.load_world,
            args: [this.world, map_objects, defending_faction],
        });
        thread.start();

        this.game_menu.text_queue = ["Loading world ..."];
        // render
        this.render_mode_0();

        this._finish_loading_thread(thread);
        if (this.quit) {
            // Stay out of world mode. The frame loop sees quit and exits
            // instead of drawing the menu forever.
            return;
        }

        // switch to world mode
        this.switch_mode(1);
    }

    render(): void {

        if (this.mode === 0) {
            this.render_mode_0();
        } else if (this.mode === 1) {
            this.render_mode_1();
        } else if (this.mode === 2) {
            this.render_mode_2();
        } else if (this.mode === 3) {
            this.render_mode_3();
        }
    }

    _font_height(font: any): number {
        // pixel height of a menu font, from a line with ascenders and descenders

        return font.get_rect("Ag").height;
    }

    briefing_fact_rows(facts: any, width: number): any[] {
        // wrap the header facts into rows that fit the screen

        const rows: any[] = [];
        let row: any[] = [];
        let row_width = 0;
        const dot_width = this.small_font.get_rect("·").width;
        const gap = (this as any).BRIEFING_FACT_PAD + dot_width + (this as any).BRIEFING_FACT_PAD;
        const list = py_or(facts, []);
        for (const fact_value of list) {
            const fact = String(fact_value);
            const fact_width = this.small_font.get_rect(fact).width;
            const extra = py_bool(row) ? gap : 0;
            if (py_bool(row) && row_width + extra + fact_width > width) {
                rows.push(row);
                row = [fact];
                row_width = fact_width;
            } else {
                row.push(fact);
                row_width += extra + fact_width;
            }
        }
        if (py_bool(row)) {
            rows.push(row);
        }
        return rows;
    }

    briefing_footer_rows(items: any, width: number): any[] {
        // lay the control hints in rows, keeping each hint in one piece

        const rows: any[] = [];
        let row: any[] = [];
        let row_width = 0;
        const gap = (this as any).BRIEFING_FOOTER_ITEM_GAP;
        const list = py_or(items, []);
        for (const item_value of list) {
            const item = String(item_value);
            const item_width = this.small_font.get_rect(item).width;
            const extra = py_bool(row) ? gap : 0;
            if (py_bool(row) && row_width + extra + item_width > width) {
                rows.push(row);
                row = [item];
                row_width = item_width;
            } else {
                row.push(item);
                row_width += extra + item_width;
            }
        }
        if (py_bool(row)) {
            rows.push(row);
        }
        return rows;
    }

    briefing_layout(banner: any, footer_items: any): any {
        // pixel positions and page size for the quick battle squad screen

        if (banner === null) {
            banner = {};
        }
        const width = py_int(this.screen_size[0]);
        const height = py_int(this.screen_size[1]);
        let inner = width - (this as any).BRIEFING_MARGIN_X * 2;
        if (inner < 40) {
            inner = 40;
        }
        const kicker_h = this._font_height(this.small_font);
        const title_h = this._font_height(this.large_font);
        let fact_rows = this.briefing_fact_rows(dict_get(banner, "facts"), inner);
        if (!py_bool(fact_rows)) {
            fact_rows = [[]];
        }
        let footer_rows = this.briefing_footer_rows(footer_items, inner);
        if (!py_bool(footer_rows)) {
            footer_rows = [[]];
        }

        const kicker_y = (this as any).BRIEFING_TOP;
        const battle_y = kicker_y + kicker_h + (this as any).BRIEFING_KICKER_GAP;
        const facts_y = battle_y + title_h + (this as any).BRIEFING_TITLE_GAP;
        const header_bottom = facts_y + fact_rows.length * (this as any).BRIEFING_FACT_LINE;
        const title_y = header_bottom + (this as any).BRIEFING_FACTS_GAP;
        const column_title_h = this._font_height(this.medium_font);
        const underline_y = title_y + column_title_h + 5;
        const body_top = underline_y + 12;
        const footer_count = footer_rows.length;
        const footer_y = height - 20 - (this as any).BRIEFING_LINE * (footer_count - 1);
        const body_bottom = footer_y - (this as any).BRIEFING_FOOTER_GAP;
        let page_size = py_int((body_bottom - body_top) / (this as any).BRIEFING_LINE);
        if (page_size < 1) {
            page_size = 1;
        }
        return {
            "kicker_y": kicker_y,
            "battle_y": battle_y,
            "facts_y": facts_y,
            "title_y": title_y,
            "underline_y": underline_y,
            "body_top": body_top,
            "body_bottom": body_bottom,
            "footer_y": footer_y,
            "page_size": page_size,
            "fact_rows": fact_rows,
            "footer_rows": footer_rows,
            "inner_width": inner,
        };
    }

    fit_menu_line(text: any, max_width: number, font: any = null): string {
        // shorten a menu line so it stays inside a column

        if (font === null) {
            font = this.small_font;
        }
        if (text === null) {
            return "";
        }
        text = String(text);
        if (text === "" || max_width < 12) {
            return text;
        }
        if (font.get_rect(text).width <= max_width) {
            return text;
        }
        let trimmed = text;
        while (py_bool(trimmed)) {
            trimmed = trimmed.slice(0, -1);
            if (font.get_rect(trimmed + "...").width <= max_width) {
                return trimmed + "...";
            }
        }
        return "";
    }

    render_quick_battle_briefing(): void {
        // both sides' squads, on white so the names stay readable

        const data = this.game_menu.quick_columns;
        if (!py_bool(data)) {
            return;
        }
        const banner = py_or(dict_get(data, "banner"), {});
        const footer = py_or(dict_get(data, "footer"), []);
        const columns = py_or(dict_get(data, "columns"), []);
        const layout = this.briefing_layout(banner, footer);

        this.screen.fill([255, 255, 255]);
        const width = py_int(this.screen_size[0]);
        const margin = (this as any).BRIEFING_MARGIN_X;
        const quiet = [110, 110, 110];
        const rule = [210, 210, 210];
        const ink = this.color_black;

        const kicker = py_or(dict_get(banner, "kicker"), "");
        if (py_bool(kicker)) {
            this.small_font.render_to(
                this.screen, [margin, layout["kicker_y"]], kicker, quiet
            );
        }

        const title = py_or(dict_get(banner, "title"), "");
        const page = py_or(dict_get(banner, "page"), "");
        const page_width = py_bool(page) ? this.small_font.get_rect(page).width : 0;
        let title_limit = layout["inner_width"] - page_width - 24;
        if (title_limit < 40) {
            title_limit = 40;
        }
        this.large_font.render_to(
            this.screen,
            [margin, layout["battle_y"]],
            this.fit_menu_line(title, title_limit, this.large_font),
            ink
        );
        if (py_bool(page)) {
            const page_x = width - margin - page_width;
            const page_y = layout["battle_y"] + py_floordiv(
                this._font_height(this.large_font) - this._font_height(this.small_font),
                2
            );
            this.small_font.render_to(
                this.screen, [page_x, page_y], page, quiet
            );
        }

        const dot_width = this.small_font.get_rect("·").width;
        let fact_y = layout["facts_y"];
        for (const row of layout["fact_rows"]) {
            let x = margin;
            for (let index = 0; index < row.length; index++) {
                const fact = row[index];
                if (index) {
                    x += (this as any).BRIEFING_FACT_PAD;
                    this.small_font.render_to(
                        this.screen, [x, fact_y], "·", quiet
                    );
                    x += dot_width + (this as any).BRIEFING_FACT_PAD;
                }
                this.small_font.render_to(this.screen, [x, fact_y], fact, ink);
                x += this.small_font.get_rect(fact).width;
            }
            fact_y += (this as any).BRIEFING_FACT_LINE;
        }

        const gap = 40;
        const column_count = columns.length;
        let column_gaps = 0;
        if (column_count > 1) {
            column_gaps = gap * (column_count - 1);
        }
        let usable = width - margin * 2 - column_gaps;
        if (usable < 40) {
            usable = 40;
        }
        let col_w: number;
        if (column_count < 1) {
            col_w = usable;
        } else {
            col_w = py_int(usable / column_count);
        }

        const title_y = layout["title_y"];
        const underline_y = layout["underline_y"];
        const body_top = layout["body_top"];
        let body_bottom = layout["body_bottom"];
        if (body_bottom < body_top) {
            body_bottom = body_top + (this as any).BRIEFING_LINE;
        }

        for (let index = 0; index < columns.length; index++) {
            const column = columns[index];
            const col_x = margin + index * (col_w + gap);
            const column_title = this.fit_menu_line(
                dict_get(column, "title", ""), col_w - 12, this.medium_font
            );
            this.medium_font.render_to(
                this.screen, [col_x, title_y], column_title, ink
            );
            pygame.draw.line(
                this.screen,
                [50, 50, 50],
                [col_x, underline_y],
                [col_x + col_w - 12, underline_y],
                1
            );
            if (index > 0) {
                const div_x = col_x - py_floordiv(gap, 2);
                pygame.draw.line(
                    this.screen,
                    rule,
                    [div_x, title_y],
                    [div_x, body_bottom],
                    1
                );
            }
            const clip = new pygame.Rect(
                col_x, body_top, col_w - 8, body_bottom - body_top
            );
            this.screen.set_clip(clip);
            let line_y = body_top;
            const lines = py_or(dict_get(column, "lines"), []);
            for (const line of lines) {
                let section = false;
                let text: any;
                if (py_is_dict(line)) {
                    text = dict_get(line, "text", "");
                    section = dict_get(line, "rule", false);
                } else {
                    text = line;
                }
                const shown = this.fit_menu_line(text, col_w - 16);
                this.small_font.render_to(
                    this.screen, [col_x, line_y], shown, ink
                );
                if (section && py_bool(shown)) {
                    // stop at the words, so this stays shorter than the
                    // faction rule above the column
                    let text_width = this.small_font.get_rect(shown).width;
                    const cap = py_int((col_w - 16) * 0.55);
                    if (text_width > cap) {
                        text_width = cap;
                    }
                    const rule_y = line_y + this._font_height(this.small_font) + 2;
                    pygame.draw.line(
                        this.screen,
                        [150, 150, 150],
                        [col_x, rule_y],
                        [col_x + text_width, rule_y],
                        1
                    );
                    line_y += (this as any).BRIEFING_LINE + 4;
                } else {
                    line_y += (this as any).BRIEFING_LINE;
                }
            }
            this.screen.set_clip(null);
        }

        let footer_y = layout["footer_y"];
        pygame.draw.line(
            this.screen,
            rule,
            [margin, footer_y - 10],
            [width - margin, footer_y - 10],
            1
        );
        for (const row of layout["footer_rows"]) {
            let x = margin;
            for (let index = 0; index < row.length; index++) {
                const item = row[index];
                if (index) {
                    x += (this as any).BRIEFING_FOOTER_ITEM_GAP;
                }
                this.small_font.render_to(this.screen, [x, footer_y], item, ink);
                x += this.small_font.get_rect(item).width;
            }
            footer_y += (this as any).BRIEFING_LINE;
        }

        if (this.double_buffering) {
            pygame.display.flip();
        } else {
            pygame.display.update();
        }
    }

    render_mode_0(): void {
        // render mode 0 : main game menu
        if (
            this.game_menu.menu_state === "briefing"
            && py_bool(this.game_menu.quick_columns)
        ) {
            this.render_quick_battle_briefing();
            return;
        }
        this.screen.fill([255, 255, 255]);
        this.screen.blit(this.menu_background_image, this.menu_background_rect);
        let h = 0;
        for (const b of this.game_menu.text_queue) {
            h += 15;
            this.small_font.render_to(this.screen, [40, h], b, this.color_black);
        }

        if (this.double_buffering) {
            pygame.display.flip();
        } else {
            pygame.display.update();
        }
    }

    blit_tactical_ground(): void {
        // one world-locked fill of the seamless steppe tile. headless Node
        // has no canvas, so fill_world_pattern falls back to the earth tone.
        const translation = this.get_translation();
        const texture = dict_get(this.images, STEPPE_GROUND_IMAGE, null);
        this.screen.fill_world_pattern(
            texture,
            this.world.scale,
            translation[0],
            translation[1],
            STEPPE_GROUND_COLOR
        );
    }

    render_mode_1(): void {
        // render mode 1 : tactical mode

        this.update_render_info();
        this.blit_tactical_ground();
        for (const b of this.renderlists) {
            for (const c of b) {
                if (c.reset_image) {
                    this.reset_pygame_image(c);
                }
                this.blit_world_object(c);

                if (this.draw_collision) {
                    pygame.draw.circle(
                        this.screen,
                        [236, 64, 122],
                        c.screen_coords,
                        c.collision_radius * this.world.scale
                    );
                }
            }
        }
        let h = 0;
        for (const b of islice(this.world.text_queue, this.world.text_queue_display_size)) {
            h += 15;
            this.small_font.render_to(this.screen, [40, h], b, this.menu_color);
        }

        h += 20;
        if (this.world.world_menu.active_menu !== "debug") {
            for (const b of this.world.world_menu.text_queue) {
                h += 15;
                this.small_font.render_to(this.screen, [40, h], b, this.menu_color);
            }
        }

        if (this.world.debug_mode) {
            h = 0;
            for (const b of this.world.debug_text_queue) {
                h += 15;
                this.small_font.render_to(
                    this.screen, [this.screen_size[0] - 350, h], b, this.menu_color
                );
            }
        }

        if (this.world.display_vehicle_text) {
            h = 0;
            for (const b of this.world.vehicle_text_queue) {
                h += 15;
                this.small_font.render_to(this.screen, [500, h], b, this.menu_color);
            }
        }

        if (this.world.display_weapon_range) {
            if (this.world.player.ai.in_vehicle()) {
                const vehicle = this.world.player.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ].vehicle;
                let primary_turret = null;
                for (const turret of vehicle.ai.turrets) {
                    if (turret.ai.primary_turret) {
                        primary_turret = turret;
                        break;
                    }
                }
                if (primary_turret !== null) {
                    if (primary_turret.ai.primary_weapon !== null) {
                        const radius = primary_turret.ai.primary_weapon.ai.range * this.world.scale;
                        pygame.draw.circle(
                            this.screen,
                            [236, 64, 122],
                            primary_turret.screen_coords,
                            radius,
                            5
                        );
                    }
                    if (primary_turret.ai.coaxial_weapon !== null) {
                        const radius = primary_turret.ai.coaxial_weapon.ai.range * this.world.scale;
                        pygame.draw.circle(
                            this.screen,
                            [236, 64, 122],
                            primary_turret.screen_coords,
                            radius,
                            5
                        );
                    }
                }
            } else {
                if (this.world.player.ai.primary_weapon !== null) {
                    const radius = (
                        this.world.player.ai.primary_weapon.ai.range * this.world.scale
                    );
                    pygame.draw.circle(
                        this.screen,
                        [236, 64, 122],
                        this.world.player.screen_coords,
                        radius,
                        5
                    );
                }

                if (this.world.player.ai.antitank !== null) {
                    const radius = this.world.player.ai.antitank.ai.range * this.world.scale;
                    pygame.draw.circle(
                        this.screen,
                        [236, 64, 50],
                        this.world.player.screen_coords,
                        radius,
                        5
                    );
                }
            }
        }

        if (this.world.world_menu.active_menu === "debug") {
            render_debug_menu(this);
        }

        if (this.double_buffering) {
            pygame.display.flip();
        } else {
            pygame.display.update();
        }
    }

    render_mode_2(): void {
        // render mode 3 : strategic mode

        this.screen.blit(this.background, [0, 0]);
        for (const c of this.strategic_map.map_squares) {
            if (c.reset_image) {
                this.reset_pygame_image(c);
            }
            this.blit_world_object(c);

            if (c.airport) {
                this.small_font.render_to(
                    this.screen,
                    [c.screen_coords[0], c.screen_coords[1]],
                    "A",
                    this.color_black
                );
            }
            if (c.rail_yard) {
                this.small_font.render_to(
                    this.screen,
                    [c.screen_coords[0] + 10, c.screen_coords[1]],
                    "R",
                    this.color_black
                );
            }
            if (c.town) {
                this.small_font.render_to(
                    this.screen,
                    [c.screen_coords[0] - 10, c.screen_coords[1]],
                    "T",
                    this.color_black
                );
            }

            if (c.german_count > 0) {
                this.small_font.render_to(
                    this.screen,
                    [c.screen_coords[0] - 25, c.screen_coords[1] + 20],
                    String(c.german_count),
                    this.color_black
                );
            }
            if (c.soviet_count > 0) {
                this.small_font.render_to(
                    this.screen,
                    [c.screen_coords[0] + 15, c.screen_coords[1] + 20],
                    String(c.soviet_count),
                    this.color_black
                );
            }
        }

        let h = 0;
        for (const b of this.strategic_map.strategic_menu.text_queue) {
            h += 15;
            this.small_font.render_to(this.screen, [40, h], b, this.color_black);
        }

        if (this.double_buffering) {
            pygame.display.flip();
        } else {
            pygame.display.update();
        }
    }

    render_mode_3(): void {
        // render mode 4 : vehicle diagnostic overlay
        render_vehicle_diagnostics(this);

        if (this.double_buffering) {
            pygame.display.flip();
        } else {
            pygame.display.update();
        }
    }

    fit_vehicle_diagnostics_diagram(): void {
        // Fit the inspected vehicle and its hit arrows inside the diagram card.
        // World zoom can be larger than that card, which cropped long hulls
        // and clipped front-hit arrows against the panel edge.
        const diag = this.vehicle_diagnostics;
        const vehicle = diag.vehicle;
        const layout_w = this.screen_size[0];
        const layout_h = this.screen_size[1];
        diag.set_screen_size(layout_w, layout_h);
        if (diag.current_tab === "turrets") {
            this.fit_vehicle_diagnostics_turret_sprites();
            return;
        }
        let next_scale = 1;
        if (
            vehicle
            && vehicle.image_list
            && this.images
            && this.images[vehicle.image_list[vehicle.image_index]]
        ) {
            const size = this.images[vehicle.image_list[vehicle.image_index]].get_size();
            const layout = layout_diagnostics(layout_w, layout_h);
            const inner_w = Math.max(80, layout.diagram.w - 16);
            const inner_h = Math.max(80, layout.diagram.h - 52);
            const pad = 100;
            const sx = (inner_w - pad) / Math.max(1, size[0]);
            const sy = (inner_h - pad) / Math.max(1, size[1]);
            next_scale = Math.max(0.2, Math.min(sx, sy, 2.4));
        }
        if (Math.abs((diag.diagram_scale || 0) - next_scale) > 0.001) {
            diag.diagram_scale = next_scale;
            for (const sprite of diag.image_objects) {
                sprite.scale_modifier = next_scale - this.world.scale;
                sprite.reset_image = true;
            }
        } else {
            for (const sprite of diag.image_objects) {
                sprite.scale_modifier = next_scale - this.world.scale;
            }
        }
    }

    fit_vehicle_diagnostics_turret_sprites(): void {
        const diag = this.vehicle_diagnostics;
        const turrets = diag.vehicle && diag.vehicle.ai ? diag.vehicle.ai.turrets || [] : [];
        const layout = layout_turrets_tab(
            this.screen_size[0],
            this.screen_size[1],
            turrets.length
        );
        for (const sprite of diag.image_objects) {
            const card = layout.cards[Number(sprite.turret_index)];
            let next_scale = 1;
            if (
                card
                && sprite.image_list
                && this.images
                && this.images[sprite.image_list[sprite.image_index]]
            ) {
                const image_name = sprite.image_list[sprite.image_index];
                const image = this.images[image_name];
                const size = image.get_size();
                const bounds = this.opaque_bounds_for(image_name, image);
                sprite.source_size = size;
                sprite.opaque_bounds = bounds;
                const extent = sprite_fit_extent(
                    size,
                    bounds,
                    sprite.rotation_angle,
                    sprite.image_rotation_offset
                );
                const turret = turrets[Number(sprite.turret_index)];
                const callouts = turret_armor_callouts(
                    card.diagram,
                    armor_table_rows(turret && turret.ai ? turret.ai.turret_armor : null)
                );
                const area = diagram_sprite_area(card.diagram, callouts);
                next_scale = fit_sprite_scale(extent, area, 8);
            }
            sprite.draw_scale = next_scale;
            const modifier = next_scale - this.world.scale;
            if (Math.abs((sprite.scale_modifier || 0) - modifier) > 0.001) {
                sprite.reset_image = true;
            }
            sprite.scale_modifier = modifier;
        }
    }

    opaque_bounds_for(image_name: string, image: any): number[] {
        if (this.opaque_bounds_cache == null) {
            this.opaque_bounds_cache = new Map();
        }
        if (this.opaque_bounds_cache.has(image_name)) {
            return this.opaque_bounds_cache.get(image_name) || [0, 0, 1, 1];
        }
        let bounds = null;
        if (image && typeof image.get_opaque_bounds === "function") {
            bounds = image.get_opaque_bounds(8);
        }
        if (!Array.isArray(bounds) || bounds.length < 4) {
            const size = image && typeof image.get_size === "function" ? image.get_size() : [1, 1];
            bounds = [0, 0, size[0], size[1]];
        }
        this.opaque_bounds_cache.set(image_name, bounds);
        return bounds;
    }

    update_vehicle_diagnostics_render(): void {
        // convert world coordinates to screen coordinates for vehicle diagnostics
        if (this.mode !== 3) {
            return;
        }

        this.vehicle_diagnostics.set_screen_size(
            this.screen_size[0], this.screen_size[1]
        );
        this.fit_vehicle_diagnostics_diagram();

        if (this.vehicle_diagnostics.current_tab === "turrets") {
            this.vehicle_diagnostics.place_turret_sprites();
            return;
        }
        if (this.vehicle_diagnostics.current_tab !== "main") {
            return;
        }

        const vehicle = this.world.vehicle_diagnostics_vehicle;
        const scale = this.vehicle_diagnostics.diagram_scale || this.world.scale;
        const origin = this.vehicle_diagnostics.diagram_center || this.screen_center;
        let tx: number;
        let ty: number;
        if (vehicle && py_hasattr(vehicle, "world_coords")) {
            const cam_x = py_round_int(vehicle.world_coords[0] * scale);
            const cam_y = py_round_int(vehicle.world_coords[1] * scale);
            tx = origin[0] - cam_x;
            ty = origin[1] - cam_y;
        } else {
            tx = 0;
            ty = 0;
        }

        const objects = this.vehicle_diagnostics.image_objects;
        for (const c of objects) {
            if (
                py_hasattr(c, "world_coords")
                && vehicle
                && py_hasattr(vehicle, "world_coords")
            ) {
                if (c === objects[0]) {
                    c.screen_coords = [
                        origin[0],
                        origin[1],
                    ];
                } else {
                    c.screen_coords[0] = py_round_int(c.world_coords[0] * scale) + tx;
                    c.screen_coords[1] = py_round_int(c.world_coords[1] * scale) + ty;
                }
            }
        }
    }

    blit_world_object(wo: any): void {
        // blit a world object so its rotation origin lands on screen_coords
        let source_size = null;
        if (
            this.images
            && wo.image_list
            && this.images[wo.image_list[wo.image_index]]
        ) {
            source_size = this.images[wo.image_list[wo.image_index]].get_size();
        }
        if (should_cull_tiny_decal(wo, this.world ? this.world.scale : 1, source_size)) {
            return;
        }
        let offset = wo.image_blit_offset;
        if (offset === null || offset === undefined) {
            offset = wo.image_center;
        }
        this.screen.blit(
            wo.image,
            [
                wo.screen_coords[0] - offset[0],
                wo.screen_coords[1] - offset[1],
            ]
        );
    }

    update_image_blit_offset(wo: any, obj_scale: number): void {
        // set blit offset so image_rotation_offset stays on screen_coords.
        //
        // pygame.rotozoom rotates around the image geometric center. a non-zero
        // image_rotation_offset is the source-pixel offset of the desired origin
        // from that center. Vector2.rotate(-angle) matches pygame's CCW rotate
        // in y-down screen space.
        const center = wo.image_center;
        const offset = py_getattr(wo, "image_rotation_offset", null, true);
        if (center === null) {
            wo.image_blit_offset = null;
            return;
        }
        if (offset === null || (offset[0] === 0 && offset[1] === 0)) {
            wo.image_blit_offset = [center[0], center[1]];
            return;
        }
        const scaled = new pygame.math.Vector2(
            offset[0] * obj_scale, offset[1] * obj_scale
        );
        const rotated = scaled.rotate(-wo.rotation_angle);
        wo.image_blit_offset = [
            center[0] + rotated.x,
            center[1] + rotated.y,
        ];
    }

    image_cache_get(key: string): any {
        if (!this.image_cache.has(key)) {
            return undefined;
        }
        const cached = this.image_cache.get(key);
        // Map insertion order is LRU: delete and re-insert to mark MRU.
        this.image_cache.delete(key);
        this.image_cache.set(key, cached);
        return cached;
    }

    image_cache_set(key: string, image: any): void {
        if (this.image_cache.has(key)) {
            this.image_cache.delete(key);
        }
        this.image_cache.set(key, image);
        while (this.image_cache.size > MAX_IMAGE_CACHE_SIZE) {
            const oldest = this.image_cache.keys().next().value;
            this.image_cache.delete(oldest);
        }
    }

    reset_pygame_image(wo: any): void {
        // Reset the image with optional smoothing + improved caching
        wo.reset_image = false;
        const obj_scale = this.world.scale + wo.scale_modifier;

        // Cache key: world scale, source image, object scale, quantized angle.
        const key = py_float_str(this.world.scale) + "_"
            + wo.image_list[wo.image_index] + "_"
            + py_float_str(py_round(obj_scale, 3)) + "_"
            + py_float_str(quantize_render_angle(wo.rotation_angle, obj_scale));

        const cached = this.image_cache_get(key);
        if (cached !== undefined) {
            wo.image = cached;
            wo.image_size = wo.image.get_size();
            wo.image_center = [
                py_round(wo.image_size[0] * 0.5, 1),
                py_round(wo.image_size[1] * 0.5, 1),
            ];
            this.update_image_blit_offset(wo, obj_scale);
            return;
        }

        try {
            const base_image = this.images[wo.image_list[wo.image_index]];

            // antialiasing and efficient zoom/rotation
            wo.image = pygame.transform.rotozoom(
                base_image, wo.rotation_angle, obj_scale
            );

            wo.image_size = wo.image.get_size();
            wo.image_center = [
                py_round(wo.image_size[0] * 0.5, 1),
                py_round(wo.image_size[1] * 0.5, 1),
            ];
            this.image_cache_set(key, wo.image);
            this.update_image_blit_offset(wo, obj_scale);

        } catch (err) {
            log.add_data("error", "reset_pygame_image failed: " + err_text(err), true);
        }
    }

    select_closest_object_with_mouse(mouse_coords: number[]): void {
        let possible_objects: any[] = [];

        if (this.mode === 1) {
            // Collect valid clickable objects (same as before)
            for (const b of this.renderlists) {
                for (const c of b) {
                    if (
                        c.is_player === false
                        && c !== this.world.player.ai.large_pickup
                        && c.is_turret === false
                        && c.is_ground_texture === false
                        && c.is_particle_effect === false
                        && c.no_save === false
                    ) {
                        possible_objects.push(c);
                    }
                }
            }
        } else if (this.mode === 2) {
            possible_objects = this.strategic_map.map_squares;
        }

        const max_distance = 75;
        const max_vehicle_range = 75; // Only consider vehicles within this distance
        let closest_vehicle = null;
        let closest_vehicle_dist = Infinity;

        let closest_non_vehicle = null;
        let closest_non_vehicle_dist = Infinity;

        // Single pass: evaluate all objects
        for (const obj of possible_objects) {
            const distance = math_2d.get_distance(mouse_coords, obj.screen_coords);
            if (distance < max_distance) {
                if (obj.is_vehicle) {
                    if (distance < max_vehicle_range && distance < closest_vehicle_dist) {
                        closest_vehicle_dist = distance;
                        closest_vehicle = obj;
                    }
                } else {
                    if (distance < closest_non_vehicle_dist) {
                        closest_non_vehicle_dist = distance;
                        closest_non_vehicle = obj;
                    }
                }
            }
        }

        // Decision logic:
        let selected_object = null;
        if (closest_vehicle !== null) {
            selected_object = closest_vehicle;
        } else if (closest_non_vehicle !== null) {
            selected_object = closest_non_vehicle;
        }

        // Activate menu if we selected something
        if (selected_object !== null) {
            if (this.mode === 1) {
                this.world.world_menu.activate_menu(selected_object);
            } else if (this.mode === 2) {
                this.strategic_map.strategic_menu.activate_menu(selected_object);
            }
        }
    }

    set_background_image(image_name: string): void {
        // sets and scales the background image
        // Load and scale the menu background image, preserving aspect ratio
        try {
            const background_image = dict_get(this.images, image_name, this.background);
            // Calculate scaling to fit right 3/4 of screen width
            const img_size = background_image.get_size();
            const img_width = img_size[0];
            const img_height = img_size[1];
            const target_width = this.screen_size[0] * 3 / 4; // Right 3/4 of screen
            const target_height = this.screen_size[1]; // Full screen height
            const aspect_ratio = img_width / img_height;
            const target_aspect = target_width / target_height;

            let new_width: number;
            let new_height: number;
            if (aspect_ratio > target_aspect) {
                // Image is wider than target area, scale by width
                new_width = py_int(target_width);
                new_height = py_int(new_width / aspect_ratio);
            } else {
                // Image is taller than target area, scale by height
                new_height = py_int(target_height);
                new_width = py_int(new_height * aspect_ratio);
            }

            this.menu_background_image = pygame.transform.scale(
                background_image, [new_width, new_height]
            );
            // Position the image in the right 3/4 of the screen
            // Left edge starts at 1/4 screen width, centered vertically
            const left_edge = this.screen_size[0] / 4;
            this.menu_background_rect = this.menu_background_image.get_rect({
                center: [left_edge + target_width / 2, this.screen_size[1] / 2],
            });
        } catch (err) {
            log.add_data(
                "error", "Failed to load or scale menu background image: " + err_text(err), true
            );
            this.menu_background_image = this.background;
            this.menu_background_rect = this.menu_background_image.get_rect();
        }
    }

    switch_mode(desired_mode: number): void {
        // switch the graphic engine mode

        // reset scale to defaults
        this.world.scale = this.world.scale_limit[1];
        this.world.reset_all();

        // main menu
        if (desired_mode === 0) {
            this.mode = 0;
            const random_image = random.choice(
                [
                    "background_kubelwagen",
                    "background_panther",
                    "background_t34_column",
                    "background_t34_76",
                    "background_ju88",
                    "background_me163",
                    "background_su85",
                    "background_su100",
                ]
            );
            this.set_background_image(random_image);

        // tactical battle
        } else if (desired_mode === 1) {
            this.mode = 1;
            // this one has great constrast with the sprites
            // bullets are very visible
            this.background.fill(STEPPE_GROUND_COLOR);

        // strategic screen
        } else if (desired_mode === 2) {
            this.mode = 2;
            this.background.fill([255, 255, 255]);
        // vehicle info
        } else if (desired_mode === 3) {
            this.mode = 3;
            this.background.fill([255, 255, 255]);
        } else {
            log.add_data(
                "Error",
                "graphic_engine.switch_mode mode not recognized: " + String(desired_mode),
                true
            );
        }
    }

    update(): void {
        // any misc updating that needs to be done
        this.handle_input();
        if (this.quit) {
            return;
        }

        // update time
        if (this.vsync_enabled) {
            // let the display's vsync (via flip) provide pacing; tick(0) just measures delta
            // without imposing an artificial sleep that fights the compositor
            this.time_passed = this.clock.tick(0);
        } else {
            this.time_passed = this.clock.tick(this.max_fps);
        }
        this.time_passed_seconds = this.time_passed / 1000.0;
        const fps = py_int(this.clock.get_fps());

        if (this.mode === 0) {
            // pass
        } else if (this.mode === 1) {
            this.world.update(this.time_passed_seconds, fps);

            if (this.world.aar_mode_enabled) {
                if (
                    this.world.world_seconds - this.last_aar_screenshot_time
                    > this.aar_screenshot_interval
                ) {
                    this.last_aar_screenshot_time = this.world.world_seconds;
                    this.create_screenshot();
                }
            }

            if (this.world.debug_mode && this.world.is_paused === false) {
                this.debug_text_frame_counter += 1;

                if (this.debug_text_frame_counter % this.debug_text_update_interval === 0) {
                    this.world.update_debug_info(); // always starts with "World scale:"
                }

                // insert stable top lines without overwriting
                this.world.debug_text_queue.splice(0, 0, "FPS: " + String(fps));
                this.world.debug_text_queue.splice(1, 0, "Rendered Objects: " + String(this.render_count));
            }

            if (this.world.return_to_main_menu || this.world.exit_world) {
                handle_world_exit(this);
            } else if (this.world.vehicle_diagnostics) {
                this.world.vehicle_diagnostics = false;
                this.saved_scale = this.world.scale;
                this.vehicle_diagnostics.set_screen_size(
                    this.screen_size[0], this.screen_size[1]
                );
                this.vehicle_diagnostics.load(
                    this.world.vehicle_diagnostics_vehicle, this.screen_center
                );
                this.switch_mode(3);
            }

        } else if (this.mode === 2) {
            this.strategic_map.update();
        } else if (this.mode === 3) {
            this.update_vehicle_diagnostics_render();
            this.vehicle_diagnostics.update();

            if (this.vehicle_diagnostics.exit) {
                this.vehicle_diagnostics.exit = false;
                this.vehicle_diagnostics.reset_session();
                this.switch_mode(1);
                if (this.saved_scale !== null) {
                    this.world.scale = this.saved_scale;
                    this.world.reset_all();
                    this.saved_scale = null;
                }
            }
        }
    }

    update_render_info(): void {
        // checks if world objects are within the viewable screen area,
        // and if so, translates their world coordinates to screen coordinates
        // only used by tactical mode

        // clear out the render levels
        this.renderlists = [];
        for (let i = 0; i < this.render_level_count; i++) {
            this.renderlists.push([]);
        }

        this.render_count = 0;

        // Calculate half the visible world distance (accounting for scale)
        const half_width_world = (this.screen_size[0] / 2.0) / this.world.scale;
        const half_height_world = (this.screen_size[1] / 2.0) / this.world.scale;

        // Buffer in world coordinates
        const buffer_world = this.view_buffer / this.world.scale;

        // Visible ranges in world coordinates (min/max with buffer)
        const max_x = this.world.player.world_coords[0] + half_width_world + buffer_world;
        const min_x = this.world.player.world_coords[0] - half_width_world - buffer_world;
        const max_y = this.world.player.world_coords[1] + half_height_world + buffer_world;
        const min_y = this.world.player.world_coords[1] - half_height_world - buffer_world;

        const viewrange_x = [max_x, min_x];
        const viewrange_y = [max_y, min_y];

        const translation = this.get_translation();
        const scale = this.world.scale;
        const tx = translation[0];
        const ty = translation[1];
        let render_count = 0;

        // make a visibility determination per grid square. this worked well with grid square size set to 1000
        for (const grid_square of this.world.grid_manager.index_map.values()) {
            if (
                grid_square.top_left[0] < viewrange_x[0]
                && grid_square.bottom_right[0] > viewrange_x[1]
                && grid_square.top_left[1] < viewrange_y[0]
                && grid_square.bottom_right[1] > viewrange_y[1]
            ) {
                grid_square.switch_to_visible();

                for (const obj of grid_square.wo_objects) {
                    if (
                        obj.render
                        && (scale + obj.scale_modifier)
                        >= obj.minimum_visible_scale
                    ) {
                        this.renderlists[obj.render_level].push(obj);
                        render_count += 1;
                        if (!obj.is_player) {
                            // round in world-scaled space, then add integer camera
                            // so relative spacing stays stable while moving
                            if (
                                obj.is_turret
                                && obj.ai.vehicle !== null
                            ) {
                                // attach to hull in screen space so co-moving
                                // hull+turret do not crawl by 1px independently
                                const v = obj.ai.vehicle;
                                const ox = (
                                    obj.world_coords[0] - v.world_coords[0]
                                );
                                const oy = (
                                    obj.world_coords[1] - v.world_coords[1]
                                );
                                obj.screen_coords[0] = (
                                    py_round_int(v.world_coords[0] * scale)
                                    + py_round_int(ox * scale)
                                    + tx
                                );
                                obj.screen_coords[1] = (
                                    py_round_int(v.world_coords[1] * scale)
                                    + py_round_int(oy * scale)
                                    + ty
                                );
                            } else {
                                obj.screen_coords[0] = (
                                    py_round_int(obj.world_coords[0] * scale) + tx
                                );
                                obj.screen_coords[1] = (
                                    py_round_int(obj.world_coords[1] * scale) + ty
                                );
                            }
                        }
                    }
                }
            } else {
                grid_square.visible = false;
            }
        }

        this.render_count = render_count;
    }
}

// a campaign world goes back to the strategic map. a quick battle
// (return_to_main_menu) goes back to the main menu and does not exit.
export function handle_world_exit(engine: any): void {
    if (engine.world.return_to_main_menu) {
        engine.world.return_to_main_menu = false;
        engine.game_menu.change_menu("start");
        engine.switch_mode(0);
        return;
    }
    if (engine.world.exit_world) {
        engine.strategic_map.unload_world();
        engine.switch_mode(2);
    }
}

// squad rows use the menu small font. the header is measured from the
// real fonts so a large title does not collide with the columns.
// Class attributes, so a test can call the methods without running __init__.
const proto = Graphics_2D_Pygame.prototype as any;
proto.BRIEFING_LINE = 15;
proto.BRIEFING_MARGIN_X = 48;
proto.BRIEFING_TOP = 26;
proto.BRIEFING_KICKER_GAP = 6;
proto.BRIEFING_TITLE_GAP = 16;
proto.BRIEFING_FACT_LINE = 22;
proto.BRIEFING_FACTS_GAP = 22;
proto.BRIEFING_FOOTER_GAP = 16;
proto.BRIEFING_FOOTER_ITEM_GAP = 36;
proto.BRIEFING_FACT_PAD = 14;
