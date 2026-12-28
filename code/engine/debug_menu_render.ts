/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : pygame drawing for the debug menu overlay
 */

import * as pygame from "../ts_compat/pygame_shim.js";
import {
    THEME,
    draw_card,
    draw_pill,
    fit_text,
    pill_fill_for_tone,
    tone_color,
} from "./tactical_ui.js";
import { box_intersects_viewport, nation_label, scrolled_box } from "./debug_menu_ui.js";

function clip_box(screen: any, box: any) {
    screen.set_clip(new pygame.Rect(box.x, box.y, box.w, box.h));
}

function status_pill(on: boolean, on_label: string, off_label: string): { text: string, tone: string } {
    if (on) {
        return { text: on_label, tone: "green" };
    }
    return { text: off_label, tone: "muted" };
}

export function render_debug_menu(engine: any) {
    const screen = engine.screen;
    const menu = engine.world.world_menu.debug_overlay;
    const width = engine.screen_size[0];
    const height = engine.screen_size[1];
    menu.set_screen_size(width, height);
    menu.set_measure((text: string) => {
        return Math.ceil(engine.small_font.get_rect(text).width) + 16;
    });
    const built = menu.rebuild_hits();
    const layout = built.layout;
    const view = built.view;
    const status = menu.collect_status();

    screen.fill(THEME.bg);
    draw_header(engine, layout, status);
    draw_body(engine, menu, layout, view, status);
    draw_toast(engine, layout, status);
    screen.set_clip(null);
}

function draw_header(engine: any, layout: any, status: any) {
    const screen = engine.screen;
    const box = layout.header;
    pygame.draw.rect(screen, THEME.header, [box.x, box.y, box.w, box.h]);
    pygame.draw.line(
        screen,
        THEME.border,
        [0, box.h - 1],
        [box.w, box.h - 1],
        1
    );

    engine.medium_font.render_to(screen, [16, 8], "Debug Menu", THEME.text);
    let x = 16 + engine.medium_font.get_rect("Debug Menu").width + 12;
    const pills = [
        status_pill(status.debug, "DEBUG ON", "DEBUG OFF"),
        status_pill(status.hits, "HITS ON", "HITS OFF"),
        status_pill(status.aar, "AAR ON", "AAR OFF"),
    ];
    if (status.in_vehicle) {
        pills.push({ text: "IN VEHICLE", tone: "amber" });
    }
    for (const pill of pills) {
        const fill = pill.tone === "muted" ? THEME.card : pill_fill_for_tone(pill.tone);
        const ink = pill.tone === "muted" ? THEME.muted : tone_color(pill.tone);
        x += draw_pill(screen, engine.small_font, pill.text, x, 12, fill, ink) + 8;
    }

    for (const tab of layout.tabs) {
        const active = status.tab === tab.id;
        draw_pill(
            screen,
            engine.small_font,
            tab.label,
            tab.x,
            tab.y,
            active ? THEME.tab_active : THEME.card,
            active ? THEME.text : THEME.label
        );
    }

    draw_pill(
        screen,
        engine.small_font,
        "[Esc] Close",
        layout.close.x,
        layout.close.y,
        THEME.card,
        THEME.label
    );
}

function draw_body(engine: any, menu: any, layout: any, view: any, status: any) {
    const screen = engine.screen;
    if (menu.current_tab === "vehicles") {
        for (const pill of view.filters) {
            const active = pill.id === "show_bases"
                ? status.show_bases
                : status.filter === pill.id;
            draw_pill(
                screen,
                engine.small_font,
                pill.label,
                pill.x,
                pill.y,
                active ? THEME.tab_active : THEME.card,
                active ? THEME.text : THEME.label
            );
        }
    }

    clip_box(screen, view.viewport);
    for (const header of view.headers) {
        const drawn = scrolled_box(header, menu.scroll);
        if (!box_intersects_viewport(drawn, view.viewport)) {
            continue;
        }
        engine.small_font.render_to(screen, [drawn.x, drawn.y + 4], drawn.title, THEME.label);
    }
    if (view.cards.length === 0) {
        engine.small_font.render_to(
            screen,
            [view.viewport.x + 8, view.viewport.y + 8],
            menu.current_tab === "vehicles" ? "No vehicles match this filter" : "Nothing to show",
            THEME.muted
        );
    }
    for (const card of view.cards) {
        const drawn = scrolled_box(card, menu.scroll);
        if (!box_intersects_viewport(drawn, view.viewport)) {
            continue;
        }
        draw_item_card(engine, menu, drawn, status);
    }
    screen.set_clip(null);

    if (view.content_height > view.viewport.h && !status.toast) {
        pygame.draw.rect(
            screen,
            THEME.header,
            [layout.toast.x, layout.toast.y, layout.toast.w, layout.toast.h],
            0,
            6
        );
        const hint = "↑/↓ or Wheel";
        engine.small_font.render_to(
            screen,
            [layout.toast.x + 12, layout.toast.y + 8],
            hint,
            THEME.muted
        );
    }
}

function draw_item_card(engine: any, menu: any, card: any, status: any) {
    const screen = engine.screen;
    const item = card.item;
    const muted_action = menu.current_tab === "actions"
        && item.id === "empty_fuel"
        && !status.in_vehicle;
    draw_card(screen, card);
    const title_ink = muted_action ? THEME.muted : THEME.text;
    const title = fit_text(engine.medium_font, item.title || item.name || item.id, card.w - 24);
    engine.medium_font.render_to(screen, [card.x + 12, card.y + 10], title, title_ink);

    const detail = item.detail || item.identity || "";
    if (detail) {
        engine.small_font.render_to(
            screen,
            [card.x + 12, card.y + 34],
            fit_text(engine.small_font, detail, card.w - 24),
            THEME.muted
        );
    }

    let pill_x = card.x + 12;
    const pill_y = card.y + card.h - 26;
    if (menu.current_tab === "actions" && item.status_key) {
        let label = "";
        let tone = "muted";
        if (item.status_key === "debug") {
            label = status.debug ? "ON" : "OFF";
            tone = status.debug ? "green" : "muted";
        } else if (item.status_key === "hits") {
            label = status.hits ? "ON" : "OFF";
            tone = status.hits ? "green" : "muted";
        } else if (item.status_key === "aar") {
            label = status.aar ? "ON" : "OFF";
            tone = status.aar ? "green" : "muted";
        } else if (item.status_key === "vehicle") {
            label = status.in_vehicle ? "READY" : "NOT IN VEHICLE";
            tone = status.in_vehicle ? "green" : "amber";
        }
        if (label) {
            draw_pill(
                screen,
                engine.small_font,
                label,
                pill_x,
                pill_y,
                tone === "muted" ? THEME.card_alt : pill_fill_for_tone(tone),
                tone === "muted" ? THEME.muted : tone_color(tone)
            );
        }
    }
    if (menu.current_tab === "vehicles") {
        pill_x += draw_pill(
            screen,
            engine.small_font,
            nation_label(item.nation),
            pill_x,
            pill_y,
            THEME.card_alt,
            THEME.label
        ) + 6;
        if (item.wip) {
            pill_x += draw_pill(
                screen,
                engine.small_font,
                "WIP",
                pill_x,
                pill_y,
                pill_fill_for_tone("amber"),
                tone_color("amber")
            ) + 6;
        }
        if (item.is_base) {
            draw_pill(
                screen,
                engine.small_font,
                "BASE",
                pill_x,
                pill_y,
                THEME.card_alt,
                THEME.muted
            );
        }
    }
}

function draw_toast(engine: any, layout: any, status: any) {
    if (!status.toast) {
        return;
    }
    const box = layout.toast;
    draw_card(engine.screen, box);
    engine.small_font.render_to(
        engine.screen,
        [box.x + 12, box.y + 8],
        status.toast,
        THEME.green
    );
}
