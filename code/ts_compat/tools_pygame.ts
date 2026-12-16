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

// `import pygame.freetype` in Python. The tools call pygame.freetype.*.
export const pygame_freetype: any = pygame_shim.freetype;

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
