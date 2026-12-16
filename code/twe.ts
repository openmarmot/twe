/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * the main python file for the project.
 * contains the main loop.
 *
 * python twe.py will run the project
 *
 * test run with : python3 twe.py --quick-battle civilian 2
 *
 * force a smaller window with : python3 twe.py --screen-size 1280x720
 * default remains auto, which sizes the window for a desktop
 *
 * Project Github : https://github.com/openmarmot/twe
 *
 * This is not meant to be run directly. instead use start.sh
 *
 * for a timed test do the following
 * runs quick battle as civilian faction and exits after N seconds:
 * bash start.sh --ai-test civilian 10
 *
 * Browser: the Python `while graphic_engine.quit is False` loop blocks the
 * thread. A page cannot do that, so run() schedules the same update/render
 * body once per requestAnimationFrame (setTimeout when there is no rAF).
 * clock.tick(0) on the default vsync path reads the gap that wait already
 * produced. Node: `node ts_build/code/twe.js --screen-size 1280x720`.
 * Browser query (same flags): ?screen-size=1280x720
 *   ?quick-battle=civilian&option=2
 *   ?ai-test=civilian&seconds=3
 */

//import built in modules

//import custom packages

import * as pygame from "./ts_compat/pygame_shim.js";
import * as os_shim from "./ts_compat/os_shim.js";
import {
    Graphics_2D_Pygame,
    bind_pending_modules,
    missing_battle_loaders,
} from "./engine/graphics_2d_pygame.js";
import { py_print } from "./ts_compat/py_runtime.js";

//global variables

const screen_size = "auto";

function wall_time(): number {
    return Date.now() / 1000;
}

function sleep(seconds: number): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, seconds * 1000);
    });
}

const G: any = globalThis;

function show_boot_message(text: string): void {
    py_print(text);
    if (typeof G.document !== "undefined") {
        const pre = G.document.createElement("pre");
        pre.textContent = text;
        pre.style.color = "#f0f0f0";
        pre.style.padding = "16px";
        pre.style.whiteSpace = "pre-wrap";
        G.document.body.appendChild(pre);
    }
}

//------------------------------------------------------------------------------
export function parse_screen_size(text: any): number[] | null {
    // parse WxH into a pixel size. returns None when text is not usable.
    const parts = String(text).toLowerCase().split("x");
    if (parts.length !== 2) {
        return null;
    }
    if (/^\d+$/.test(parts[0]) === false || /^\d+$/.test(parts[1]) === false) {
        return null;
    }
    const width = parseInt(parts[0], 10);
    const height = parseInt(parts[1], 10);
    // keep the surface large enough for the menu text and the view
    if (width < 320 || height < 240) {
        return null;
    }
    return [width, height];
}

export interface TweArgs {
    quick_battle: [string, string] | null;
    ai_test: [string, string] | null;
    screen_size: string | null;
    error: string | null;
}

export function parse_args(argv: string[]): TweArgs {
    // The three flags twe.py's argparse accepts. Not a general parser.
    const args: TweArgs = {
        quick_battle: null,
        ai_test: null,
        screen_size: null,
        error: null,
    };
    for (let i = 0; i < argv.length; i++) {
        const token = argv[i];
        if (token === "--quick-battle") {
            if (i + 2 >= argv.length) {
                args.error = "quick-battle needs FACTION and OPTION";
                return args;
            }
            args.quick_battle = [argv[i + 1], argv[i + 2]];
            i += 2;
        } else if (token === "--ai-test") {
            if (i + 2 >= argv.length) {
                args.error = "ai-test needs FACTION and SECONDS";
                return args;
            }
            args.ai_test = [argv[i + 1], argv[i + 2]];
            i += 2;
        } else if (token === "--screen-size") {
            if (i + 1 >= argv.length) {
                args.error = "screen-size needs WxH";
                return args;
            }
            args.screen_size = argv[i + 1];
            i += 1;
        } else if (token === "--help" || token === "-h") {
            args.error = "usage: twe --quick-battle FACTION OPTION | --ai-test FACTION SECONDS | --screen-size WxH";
            return args;
        } else {
            args.error = "unrecognized argument " + token;
            return args;
        }
    }
    return args;
}

function browser_argv(): string[] {
    if (typeof G.location === "undefined") {
        return [];
    }
    const query = new URLSearchParams(G.location.search);
    const argv: string[] = [];
    const sized = query.get("screen-size");
    if (sized) {
        argv.push("--screen-size", sized);
    }
    const quick = query.get("quick-battle");
    if (quick) {
        argv.push("--quick-battle", quick, query.get("option") || "0");
    }
    const ai = query.get("ai-test");
    if (ai) {
        argv.push("--ai-test", ai, query.get("seconds") || "1");
    }
    return argv;
}

function node_argv(): string[] {
    if (typeof process === "undefined" || !process.argv) {
        return [];
    }
    return process.argv.slice(2);
}

function running_as_script(): boolean {
    if (typeof process === "undefined" || !process.argv || !process.argv[1]) {
        return false;
    }
    const entry = process.argv[1].replace(/\\/g, "/");
    return import.meta.url.indexOf(entry) !== -1;
}

//------------------------------------------------------------------------------
export async function run(): Promise<void> {
    // main function

    const argv = typeof G.document !== "undefined" ? browser_argv() : node_argv();
    const args = parse_args(argv);
    if (args.error) {
        py_print(args.error);
        return;
    }

    let chosen_size: any = screen_size;
    if (args.screen_size) {
        chosen_size = parse_screen_size(args.screen_size);
        if (chosen_size === null) {
            py_print("screen-size must look like 1280x720, and be at least 320x240");
            return;
        }
    }

    if (!os_shim.is_node()) {
        const count = await os_shim.prepare_browser_assets();
        const files = os_shim.browser_asset_list();
        py_print("Preloading " + count + " images");
        for (const rel of files) {
            await pygame.image.preload("/" + rel);
        }
    }

    const missing = await bind_pending_modules();
    const loaders = missing_battle_loaders();
    if (missing.length) {
        const lines = [
            "TWE's canvas renderer is loaded. The simulation modules it constructs are not in this build, so the window cannot open yet.",
            "",
            "Still needed before the first frame:",
        ];
        for (const item of missing) {
            lines.push("  " + item);
        }
        if (loaders.length) {
            lines.push("Still needed before a battle can be built (world_builder is partial):");
            for (const item of loaders) {
                lines.push("  " + item);
            }
        }
        lines.push("");
        lines.push("Browser: npm run build && npm run serve, then open the printed URL.");
        lines.push("Query flags match twe.py: ?screen-size=1280x720  ?quick-battle=civilian&option=2  ?ai-test=civilian&seconds=3");
        show_boot_message(lines.join("\n"));
        return;
    }
    if (loaders.length) {
        py_print("Battle loading is not ported yet: " + loaders.join(", "));
    }

    const graphic_engine = new Graphics_2D_Pygame(chosen_size);
    graphic_engine.switch_mode(0);
    if (args.quick_battle) {
        const faction = args.quick_battle[0];
        const option = parseInt(args.quick_battle[1], 10);
        graphic_engine.load_quick_battle(faction, option);
    }

    let ai_test_seconds: number | null = null;
    let ai_test_start_time: number | null = null;
    const ai_test_grace_period = 2.0;
    if (args.ai_test) {
        const faction = args.ai_test[0];
        const option = parseInt(args.ai_test[1].split(".")[0], 10);
        ai_test_seconds = parseFloat(args.ai_test[1]);
        graphic_engine.load_quick_battle(faction, option);
        ai_test_start_time = wall_time();
    }

    // main game loop
    // Python blocks here. The body below is that loop, one frame at a time.
    await new Promise<void>((resolve) => {
        const frame = () => {
            if (graphic_engine.quit === false) {
                graphic_engine.update();
                graphic_engine.render();

                if (ai_test_seconds !== null && ai_test_start_time !== null
                    && wall_time() - ai_test_start_time >= ai_test_seconds) {
                    graphic_engine.quit = true;
                    pygame.event.post(new pygame.event.Event(pygame.QUIT));
                }
            }
            if (graphic_engine.quit === false) {
                pygame.request_frame(frame);
            } else {
                resolve();
            }
        };
        frame();
    });

    if (args.ai_test) {
        await sleep(ai_test_grace_period);
    }
}

//------------------------------------------------------------------------------
if (running_as_script()) {
    run();
}
