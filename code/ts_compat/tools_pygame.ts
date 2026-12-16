/**
 * Placeholder pygame for the developer tools.
 *
 * squad_data_tool, projectile_data_tool, and image_tool call pygame the
 * same way the Python files do. This module is the only place they import
 * it from. It is intentionally empty: another agent is writing the HTML
 * canvas shim, and this file should not grow a second implementation.
 *
 * TODO: re-export the canvas pygame shim once it lands at
 *       code/ts_compat/pygame_shim.ts:
 *         export { pygame } from "./pygame_shim.js";
 *       pygame.freetype stays pygame.freetype on that object.
 */

// The Python tools set this before `import pygame`. ESM imports are
// evaluated first, so the assignment has to live in this module.
if (process.env.PYGAME_HIDE_SUPPORT_PROMPT === undefined) {
    process.env.PYGAME_HIDE_SUPPORT_PROMPT = "1";
}

// Tests install a fake by assigning properties onto this object.
// The canvas shim should replace the export (see the TODO above).
export const pygame: any = {};

// `import pygame.freetype` in Python. The tools call pygame.freetype.*.
export const pygame_freetype: any = undefined;
