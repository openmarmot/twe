/**
 * pygame for the developer tools.
 *
 * squad_data_tool, projectile_data_tool, and image_tool call pygame the
 * same way the Python files do. This module is the only place they import
 * it from. The implementation is the canvas shim. Do not grow a second one.
 *
 * pygame.freetype stays pygame.freetype on that object.
 */

import { pygame as pygame_shim } from "./pygame_shim.js";

// The Python tools set this before `import pygame`. ESM imports are
// evaluated first, so the assignment has to live in this module.
if (typeof process !== "undefined" && process.env && process.env.PYGAME_HIDE_SUPPORT_PROMPT === undefined) {
    process.env.PYGAME_HIDE_SUPPORT_PROMPT = "1";
}

export const pygame: any = pygame_shim;

// The Python tools block in `while not quit`. A browser tab cannot.
// Node keeps that loop. The page runs the same body once per frame.
export function pump_frames(step: () => boolean): void {
    const root: any = globalThis;
    if (typeof root.document === "undefined") {
        while (step()) {
        }
        return;
    }
    const again = () => {
        let keep = false;
        try {
            keep = step();
        } catch (err) {
            // A bad click or draw must not freeze the studio. The tool
            // reports the error on screen; keep pumping frames.
            keep = true;
            if (typeof root.__TWE_TOOL_ERROR === "function") {
                try {
                    root.__TWE_TOOL_ERROR(err);
                } catch (_report_err) {
                    console.log("tool frame error", err);
                }
            } else {
                console.log("tool frame error", err);
            }
        } finally {
            if (root.document.body) {
                root.document.body.setAttribute("data-twe-frame", "1");
            }
        }
        if (!keep) {
            return;
        }
        if (typeof root.requestAnimationFrame === "function") {
            root.requestAnimationFrame(again);
        } else {
            setTimeout(again, 16);
        }
    };
    again();
}
