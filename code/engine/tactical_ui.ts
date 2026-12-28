/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : shared dark tactical card drawing used by vehicle diagnostics
 * and the debug menu overlay.
 */

import * as pygame from "../ts_compat/pygame_shim.js";
import { THEME, clamp_scroll } from "./vehicle_diagnostics_ui.js";

export { THEME, clamp_scroll };

export function tone_color(tone: string): number[] {
    if (tone === "green") {
        return THEME.green;
    }
    if (tone === "amber") {
        return THEME.amber;
    }
    if (tone === "red") {
        return THEME.red;
    }
    return THEME.text;
}

export function pill_fill_for_tone(tone: string): number[] {
    if (tone === "green") {
        return [24, 52, 36];
    }
    if (tone === "amber") {
        return [72, 56, 24];
    }
    if (tone === "red") {
        return [72, 32, 28];
    }
    return THEME.card_alt;
}

export function draw_card(screen: any, box: any) {
    pygame.draw.rect(screen, THEME.card, [box.x, box.y, box.w, box.h], 0, 6);
    pygame.draw.rect(screen, THEME.border, [box.x, box.y, box.w, box.h], 1, 6);
}

export function draw_pill(screen: any, font: any, text: string, x: number, y: number, fill: any, ink: any) {
    const pad_x = 8;
    const pad_y = 3;
    const size = font.get_rect(text);
    const w = Math.ceil(size.width) + pad_x * 2;
    const h = Math.ceil(size.height) + pad_y * 2;
    pygame.draw.rect(screen, fill, [x, y, w, h], 0, 8);
    font.render_to(screen, [x + pad_x, y + pad_y], text, ink);
    return w;
}

export function fit_text(font: any, text: string, max_width: number): string {
    if (font.get_rect(text).width <= max_width) {
        return text;
    }
    let trimmed = text;
    while (trimmed.length > 1 && font.get_rect(trimmed + "…").width > max_width) {
        trimmed = trimmed.slice(0, -1);
    }
    return trimmed + "…";
}

export function draw_section_title(engine: any, box: any, title: string) {
    engine.small_font.render_to(engine.screen, [box.x + 8, box.y + 6], title, THEME.label);
}

export function pill_size(font: any, text: string): { w: number, h: number } {
    const size = font.get_rect(text);
    return {
        w: Math.ceil(size.width) + 16,
        h: Math.ceil(size.height) + 6,
    };
}

export function default_pill_width(text: any): number {
    return String(text == null ? "" : text).length * 7 + 16;
}

export function point_in_box(x: any, y: any, box: any): boolean {
    if (box == null) {
        return false;
    }
    const px = Number(x) || 0;
    const py = Number(y) || 0;
    return (
        px >= box.x
        && py >= box.y
        && px < box.x + box.w
        && py < box.y + box.h
    );
}
