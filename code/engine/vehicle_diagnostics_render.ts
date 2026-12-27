/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : pygame drawing for the vehicle diagnostics overlay
 */

import * as pygame from "../ts_compat/pygame_shim.js";
import {
    THEME,
    HIT_ARROW_GREEN,
    HIT_ARROW_ORANGE,
    clamp_scroll,
    hit_arrow_tail_label_position,
    label_display_text,
    layout_diagnostics,
    resolve_diameter_labels,
    visible_index_range,
    wrap_text,
} from "./vehicle_diagnostics_ui.js";

const TABS = [
    ["1", "main", "Main"],
    ["2", "turrets", "Turrets"],
    ["3", "crew", "Crew"],
    ["4", "engine", "Engine"],
    ["5", "wheels", "Wheels"],
];

function tone_color(tone: string): number[] {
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

function draw_card(screen: any, box: any) {
    pygame.draw.rect(screen, THEME.card, [box.x, box.y, box.w, box.h], 0, 6);
    pygame.draw.rect(screen, THEME.border, [box.x, box.y, box.w, box.h], 1, 6);
}

function draw_pill(screen: any, font: any, text: string, x: number, y: number, fill: any, ink: any) {
    const pad_x = 8;
    const pad_y = 3;
    const size = font.get_rect(text);
    const w = Math.ceil(size.width) + pad_x * 2;
    const h = Math.ceil(size.height) + pad_y * 2;
    pygame.draw.rect(screen, fill, [x, y, w, h], 0, 8);
    font.render_to(screen, [x + pad_x, y + pad_y], text, ink);
    return w;
}

function clip_box(screen: any, box: any) {
    screen.set_clip(new pygame.Rect(box.x, box.y, box.w, box.h));
}

function font_height(font: any): number {
    return font.get_rect("Ag").height;
}

export function render_vehicle_diagnostics(engine: any) {
    const screen = engine.screen;
    const diag = engine.vehicle_diagnostics;
    const width = engine.screen_size[0];
    const height = engine.screen_size[1];
    diag.set_screen_size(width, height);
    const layout = layout_diagnostics(width, height);

    screen.fill(THEME.bg);
    draw_header(engine, layout);
    if (diag.current_tab === "main") {
        draw_main(engine, layout);
    } else {
        draw_detail_tab(engine, layout);
    }
    screen.set_clip(null);
}

function draw_header(engine: any, layout: any) {
    const screen = engine.screen;
    const diag = engine.vehicle_diagnostics;
    const header = diag.collect_header();
    const box = layout.header;
    pygame.draw.rect(screen, THEME.header, [box.x, box.y, box.w, box.h]);
    pygame.draw.line(
        screen,
        THEME.border,
        [0, box.h - 1],
        [box.w, box.h - 1],
        1
    );

    engine.medium_font.render_to(screen, [16, 8], header.name, THEME.text);
    let x = 16 + engine.medium_font.get_rect(header.name).width + 12;
    if (header.faction) {
        x += draw_pill(screen, engine.small_font, header.faction, x, 12, THEME.card, THEME.label) + 8;
    }
    if (header.on_fire) {
        x += draw_pill(screen, engine.small_font, "ON FIRE", x, 12, [72, 32, 28], THEME.red) + 8;
    }
    if (header.disabled) {
        draw_pill(screen, engine.small_font, "DISABLED", x, 12, [72, 32, 28], THEME.red);
    } else {
        draw_pill(screen, engine.small_font, "OPERATIONAL", x, 12, [24, 52, 36], THEME.green);
    }

    let tab_x = 16;
    const tab_y = 32;
    for (const tab of TABS) {
        const label = "[" + tab[0] + "] " + tab[2];
        const active = header.tab === tab[1];
        const w = draw_pill(
            screen,
            engine.small_font,
            label,
            tab_x,
            tab_y,
            active ? THEME.tab_active : THEME.card,
            active ? THEME.text : THEME.label
        );
        tab_x += w + 6;
    }

    const exit_label = "[Esc] Exit";
    const exit_w = engine.small_font.get_rect(exit_label).width + 16;
    draw_pill(
        screen,
        engine.small_font,
        exit_label,
        box.w - 16 - exit_w,
        16,
        THEME.card,
        THEME.label
    );
}

function draw_main(engine: any, layout: any) {
    const diag = engine.vehicle_diagnostics;
    const view = diag.collect_main_view();
    draw_left_column(engine, layout, view);
    draw_diagram_card(engine, layout);
    draw_summary_card(engine, layout, view);
    draw_hit_log(engine, layout, view);
}

function draw_left_column(engine: any, layout: any, view: any) {
    const screen = engine.screen;
    const left = layout.left;
    const gap = 8;
    const fuel_h = 78 + Math.min(2, view.fuel.tanks.length) * 15;
    const diag_h = 26 + Math.min(5, Math.max(1, view.diagnostics.length)) * 15;
    const armor_h = Math.max(80, left.h - fuel_h - diag_h - gap * 2);
    const armor_box = { x: left.x, y: left.y, w: left.w, h: armor_h };
    const diag_box = { x: left.x, y: armor_box.y + armor_box.h + gap, w: left.w, h: diag_h };
    const fuel_box = { x: left.x, y: diag_box.y + diag_box.h + gap, w: left.w, h: fuel_h };

    draw_card(screen, armor_box);
    clip_box(screen, {
        x: armor_box.x + 1,
        y: armor_box.y + 1,
        w: armor_box.w - 2,
        h: armor_box.h - 2,
    });
    engine.small_font.render_to(screen, [armor_box.x + 10, armor_box.y + 8], "ARMOR", THEME.label);
    let y = armor_box.y + 26;
    const two_col = armor_box.w >= 250 && view.armor_sections.length >= 2;
    if (two_col) {
        const col_w = Math.floor((armor_box.w - 20) / 2);
        for (let i = 0; i < view.armor_sections.length; i++) {
            const section = view.armor_sections[i];
            const col = i % 2;
            const row_block = Math.floor(i / 2);
            const x = armor_box.x + 10 + col * col_w;
            let sy = armor_box.y + 26 + row_block * 108;
            const title = fit_text(engine.small_font, section.title, col_w - 8);
            engine.small_font.render_to(screen, [x, sy], title, THEME.text);
            sy += 14;
            for (const row of section.rows) {
                engine.small_font.render_to(screen, [x, sy], row.side, THEME.label);
                engine.small_font.render_to(screen, [x + 52, sy], row.text, THEME.text);
                sy += 13;
            }
        }
    } else {
        for (const section of view.armor_sections) {
            engine.small_font.render_to(screen, [armor_box.x + 10, y], section.title, THEME.text);
            y += 16;
            for (const row of section.rows) {
                engine.small_font.render_to(screen, [armor_box.x + 10, y], row.side, THEME.label);
                engine.small_font.render_to(screen, [armor_box.x + 78, y], row.text, THEME.text);
                y += 15;
            }
            y += 4;
        }
    }
    screen.set_clip(null);

    draw_card(screen, diag_box);
    clip_box(screen, {
        x: diag_box.x + 1,
        y: diag_box.y + 1,
        w: diag_box.w - 2,
        h: diag_box.h - 2,
    });
    engine.small_font.render_to(screen, [diag_box.x + 10, diag_box.y + 8], "DIAGNOSTICS", THEME.label);
    y = diag_box.y + 26;
    for (const issue of view.diagnostics) {
        engine.small_font.render_to(
            screen,
            [diag_box.x + 10, y],
            issue.text,
            tone_color(issue.tone)
        );
        y += 16;
    }
    screen.set_clip(null);

    draw_card(screen, fuel_box);
    engine.small_font.render_to(screen, [fuel_box.x + 10, fuel_box.y + 8], "FUEL", THEME.label);
    engine.medium_font.render_to(screen, [fuel_box.x + 10, fuel_box.y + 22], view.fuel.text, THEME.text);
    const bar_x = fuel_box.x + 10;
    const bar_y = fuel_box.y + 46;
    const bar_w = fuel_box.w - 20;
    pygame.draw.rect(screen, THEME.bar_track, [bar_x, bar_y, bar_w, 10], 0, 4);
    const fill_w = Math.max(0, Math.round(bar_w * view.fuel.ratio));
    const fill_color = view.fuel.ratio < 0.15 ? THEME.red : (view.fuel.ratio < 0.35 ? THEME.amber : THEME.green);
    if (fill_w > 0) {
        pygame.draw.rect(screen, fill_color, [bar_x, bar_y, fill_w, 10], 0, 4);
    }
    y = fuel_box.y + 60;
    for (const tank of view.fuel.tanks.slice(0, 3)) {
        const tone = tank.punctured ? THEME.red : (tank.contaminated ? THEME.amber : THEME.label);
        engine.small_font.render_to(
            screen,
            [fuel_box.x + 10, y],
            tank.name + "  " + tank.text,
            tone
        );
        y += 15;
    }
}

function draw_diagram_card(engine: any, layout: any) {
    const screen = engine.screen;
    const diag = engine.vehicle_diagnostics;
    const box = layout.diagram;
    draw_card(screen, box);
    engine.small_font.render_to(screen, [box.x + 10, box.y + 8], "HIT DIAGRAM", THEME.label);

    const inner = {
        x: box.x + 8,
        y: box.y + 26,
        w: box.w - 16,
        h: box.h - 52,
    };
    pygame.draw.rect(screen, THEME.card_alt, [inner.x, inner.y, inner.w, inner.h], 0, 4);
    draw_blueprint_grid(screen, inner);

    clip_box(screen, inner);
    for (const sprite of diag.image_objects) {
        if (sprite.reset_image) {
            engine.reset_pygame_image(sprite);
        }
        engine.blit_world_object(sprite);
    }
    draw_diameter_labels(engine, inner);
    screen.set_clip(null);

    const legend_y = box.y + box.h - 22;
    pygame.draw.rect(screen, HIT_ARROW_GREEN, [box.x + 12, legend_y + 3, 10, 10], 0, 2);
    engine.small_font.render_to(screen, [box.x + 26, legend_y], "Non-penetration", THEME.label);
    pygame.draw.rect(screen, HIT_ARROW_ORANGE, [box.x + 150, legend_y + 3, 10, 10], 0, 2);
    engine.small_font.render_to(screen, [box.x + 164, legend_y], "Penetration", THEME.label);
    engine.small_font.render_to(
        screen,
        [box.x + 270, legend_y],
        "Caliber labels sit on the arrow tail",
        THEME.muted
    );
}

function draw_blueprint_grid(screen: any, inner: any) {
    const step = 24;
    for (let x = inner.x; x < inner.x + inner.w; x += step) {
        pygame.draw.line(screen, THEME.grid, [x, inner.y], [x, inner.y + inner.h], 1);
    }
    for (let y = inner.y; y < inner.y + inner.h; y += step) {
        pygame.draw.line(screen, THEME.grid, [inner.x, y], [inner.x + inner.w, y], 1);
    }
}

function draw_diameter_labels(engine: any, inner: any) {
    const diag = engine.vehicle_diagnostics;
    const scale = engine.vehicle_diagnostics.diagram_scale || (engine.world && engine.world.scale ? engine.world.scale : 1);
    const labels = [];
    for (const sprite of diag.image_objects) {
        if (!sprite.is_hit_arrow) {
            continue;
        }
        const text = diag.diameter_label_for(sprite.projectile_name);
        if (!text) {
            continue;
        }
        let arrow_length = 20 * scale;
        if (sprite.image_size) {
            arrow_length = Math.max(sprite.image_size[0], sprite.image_size[1]) * 0.5;
        }
        const anchor = hit_arrow_tail_label_position(
            sprite.screen_coords,
            sprite.rotation_angle,
            arrow_length,
            8
        );
        const size = engine.small_font.get_rect(text);
        labels.push({
            text: text,
            x: anchor[0],
            y: anchor[1],
            w: Math.ceil(size.width) + 10,
            h: Math.ceil(size.height) + 6,
            penetrated: !!sprite.hit_penetrated,
        });
    }
    const measure = (value: string) => {
        const size = engine.small_font.get_rect(value);
        return { w: Math.ceil(size.width) + 10, h: Math.ceil(size.height) + 6 };
    };
    const resolved = resolve_diameter_labels(labels, {
        pad: 4,
        bounds: inner,
        measure: measure,
    });
    for (const label of resolved) {
        const shown = label.display || label_display_text(label);
        const x = Math.round(label.x - label.w / 2);
        const y = Math.round(label.y - label.h / 2);
        const border = label.penetrated ? HIT_ARROW_ORANGE : THEME.border;
        pygame.draw.rect(engine.screen, THEME.pill_bg, [x, y, label.w, label.h], 0, 6);
        pygame.draw.rect(engine.screen, border, [x, y, label.w, label.h], label.penetrated ? 2 : 1, 6);
        engine.small_font.render_to(
            engine.screen,
            [x + 5, y + 2],
            shown,
            label.penetrated ? HIT_ARROW_ORANGE : THEME.text
        );
    }
}

function draw_summary_card(engine: any, layout: any, view: any) {
    const screen = engine.screen;
    const box = layout.summary;
    draw_card(screen, box);
    engine.small_font.render_to(screen, [box.x + 10, box.y + 8], "HIT SUMMARY", THEME.label);
    const lines = [
        ["Total hits", String(view.summary.total), THEME.text],
        ["Penetrations", String(view.summary.penetrations), THEME.red],
        ["Non-penetrations", String(view.summary.non_pen), THEME.green],
        ["Filter", view.penetrations_only ? "Penetrations only" : "All hits", THEME.text],
    ];
    let y = box.y + 32;
    for (const line of lines) {
        engine.small_font.render_to(screen, [box.x + 10, y], line[0], THEME.label);
        engine.medium_font.render_to(screen, [box.x + 10, y + 14], line[1], line[2]);
        y += 42;
    }
    engine.small_font.render_to(screen, [box.x + 10, y + 4], "[P] toggle filter", THEME.muted);
    engine.small_font.render_to(screen, [box.x + 10, y + 20], "↑/↓ or wheel to scroll", THEME.muted);
}

function hit_columns(box: any) {
    const pad = 10;
    const status_w = 78;
    const dist_w = 70;
    const proj_w = Math.max(120, Math.round(box.w * 0.18));
    const pen_w = 118;
    const zone_w = Math.max(120, Math.round(box.w * 0.14));
    const result_x = box.x + pad + status_w + dist_w + proj_w + pen_w + zone_w;
    const result_w = Math.max(80, box.x + box.w - pad - result_x);
    return {
        pad: pad,
        status_x: box.x + pad,
        dist_x: box.x + pad + status_w,
        proj_x: box.x + pad + status_w + dist_w,
        pen_x: box.x + pad + status_w + dist_w + proj_w,
        zone_x: box.x + pad + status_w + dist_w + proj_w + pen_w,
        result_x: result_x,
        result_w: result_w,
        proj_w: proj_w,
        zone_w: zone_w,
    };
}

function draw_hit_log(engine: any, layout: any, view: any) {
    const screen = engine.screen;
    const diag = engine.vehicle_diagnostics;
    const box = layout.hit_log;
    draw_card(screen, box);

    engine.small_font.render_to(screen, [box.x + 10, box.y + 8], "RECENT HIT LOG", THEME.label);
    let pill_x = box.x + 140;
    pill_x += draw_pill(screen, engine.small_font, "Total: " + view.summary.total, pill_x, box.y + 6, THEME.card_alt, THEME.text) + 6;
    pill_x += draw_pill(screen, engine.small_font, "Penetrations: " + view.summary.penetrations, pill_x, box.y + 6, [72, 32, 28], THEME.red) + 6;
    pill_x += draw_pill(screen, engine.small_font, "Non-pen: " + view.summary.non_pen, pill_x, box.y + 6, [24, 52, 36], THEME.green) + 6;
    const filter_label = view.penetrations_only ? "[P] Filter: Penetrations only" : "[P] Filter: All";
    draw_pill(screen, engine.small_font, filter_label, pill_x, box.y + 6, THEME.card_alt, THEME.text);

    const cols = hit_columns(box);
    const header_y = box.y + 30;
    engine.small_font.render_to(screen, [cols.status_x, header_y], "STATUS", THEME.muted);
    engine.small_font.render_to(screen, [cols.dist_x, header_y], "DIST", THEME.muted);
    engine.small_font.render_to(screen, [cols.proj_x, header_y], "PROJECTILE", THEME.muted);
    engine.small_font.render_to(screen, [cols.pen_x, header_y], "PEN / ARMOR", THEME.muted);
    engine.small_font.render_to(screen, [cols.zone_x, header_y], "ZONE", THEME.muted);
    engine.small_font.render_to(screen, [cols.result_x, header_y], "RESULT", THEME.muted);

    const body = {
        x: box.x + 4,
        y: box.y + 48,
        w: box.w - 8,
        h: box.h - 56,
    };
    diag.hit_viewport_height = body.h;

    const line_h = font_height(engine.small_font) + 2;
    const measure = (text: string) => engine.small_font.get_rect(text).width;
    const prepared = [];
    let content_h = 0;
    for (const row of view.rows) {
        const result_lines = wrap_text(row.result || "—", cols.result_w, measure);
        const row_h = Math.max(22, result_lines.length * line_h + 6);
        prepared.push({ row: row, result_lines: result_lines, top: content_h, height: row_h });
        content_h += row_h;
    }
    diag.hit_content_height = content_h;
    diag.hit_scroll = clamp_scroll(diag.hit_scroll, content_h, body.h);

    const range = visible_index_range(
        prepared.map((item) => item.top),
        prepared.map((item) => item.height),
        diag.hit_scroll,
        body.h
    );
    const showing = prepared.length === 0
        ? "Showing 0 of 0"
        : "Showing " + range.start + "–" + range.end + " of " + prepared.length + "  ·  ↑/↓ or Wheel";
    const showing_w = engine.small_font.get_rect(showing).width;
    engine.small_font.render_to(
        screen,
        [box.x + box.w - 10 - showing_w, box.y + 8],
        showing,
        THEME.muted
    );

    clip_box(screen, body);
    if (prepared.length === 0) {
        engine.small_font.render_to(
            screen,
            [body.x + 8, body.y + 8],
            view.penetrations_only ? "No penetrating hits" : "No hits recorded",
            THEME.muted
        );
    }
    for (let i = 0; i < prepared.length; i++) {
        const item = prepared[i];
        const y = body.y + item.top - diag.hit_scroll;
        if (y + item.height < body.y || y > body.y + body.h) {
            continue;
        }
        if (i % 2 === 1) {
            pygame.draw.rect(screen, THEME.row_alt, [body.x, y, body.w, item.height]);
        }
        const row = item.row;
        const badge = row.penetrated ? "PEN" : "NON";
        const badge_fill = row.penetrated ? [72, 32, 28] : THEME.card_alt;
        const badge_ink = row.penetrated ? THEME.red : THEME.muted;
        draw_pill(screen, engine.small_font, badge, cols.status_x, y + 2, badge_fill, badge_ink);
        if (row.count > 1) {
            draw_pill(
                screen,
                engine.small_font,
                "×" + row.count,
                cols.status_x + 42,
                y + 2,
                THEME.card_alt,
                THEME.text
            );
        }
        engine.small_font.render_to(screen, [cols.dist_x, y + 4], row.distance_label, THEME.text);
        const projectile = fit_text(engine.small_font, row.projectile, cols.proj_w - 8);
        engine.small_font.render_to(screen, [cols.proj_x, y + 4], projectile, THEME.text);
        engine.small_font.render_to(screen, [cols.pen_x, y + 4], row.pen_armor, THEME.text);
        const zone = fit_text(engine.small_font, row.zone, cols.zone_w - 8);
        engine.small_font.render_to(screen, [cols.zone_x, y + 4], zone, THEME.label);
        let result_y = y + 4;
        for (const line of item.result_lines) {
            engine.small_font.render_to(
                screen,
                [cols.result_x, result_y],
                line,
                row.penetrated ? THEME.text : THEME.label
            );
            result_y += line_h;
        }
    }
    screen.set_clip(null);
}

function fit_text(font: any, text: string, max_width: number): string {
    if (font.get_rect(text).width <= max_width) {
        return text;
    }
    let trimmed = text;
    while (trimmed.length > 1 && font.get_rect(trimmed + "…").width > max_width) {
        trimmed = trimmed.slice(0, -1);
    }
    return trimmed + "…";
}

function draw_detail_tab(engine: any, layout: any) {
    const diag = engine.vehicle_diagnostics;
    const box = layout.content;
    draw_card(engine.screen, box);
    const inner = {
        x: box.x + 8,
        y: box.y + 8,
        w: box.w - 16,
        h: box.h - 16,
    };
    diag.content_viewport_height = inner.h;

    const lines = collect_detail_lines(engine);
    const line_h = 18;
    const sprite_pad = diag.current_tab === "turrets" && diag.image_objects.length > 0 ? 132 : 0;
    diag.content_height = lines.length * line_h + 8 + sprite_pad;
    diag.content_scroll = clamp_scroll(
        diag.content_scroll,
        diag.content_height,
        inner.h
    );

    clip_box(engine.screen, inner);
    let sprite_band = 0;
    if (diag.current_tab === "turrets" && diag.image_objects.length > 0) {
        sprite_band = 132;
        for (const sprite of diag.image_objects) {
            if (sprite.reset_image) {
                engine.reset_pygame_image(sprite);
            }
            engine.blit_world_object(sprite);
        }
    }
    if (sprite_band > 0) {
        clip_box(engine.screen, {
            x: inner.x,
            y: inner.y + sprite_band,
            w: inner.w,
            h: Math.max(0, inner.h - sprite_band),
        });
    }
    let y = inner.y + 4 + sprite_band - diag.content_scroll;
    for (const line of lines) {
        if (y + line_h >= inner.y + sprite_band && y <= inner.y + inner.h) {
            engine.small_font.render_to(
                engine.screen,
                [inner.x + 8 + (line.indent || 0), y],
                line.text,
                tone_color(line.tone || "text")
            );
        }
        y += line_h;
    }
    engine.screen.set_clip(null);

    if (diag.content_height > inner.h) {
        const hint = "↑/↓ or Wheel";
        engine.small_font.render_to(
            engine.screen,
            [box.x + box.w - 12 - engine.small_font.get_rect(hint).width, box.y + 8],
            hint,
            THEME.muted
        );
    }
}

function collect_detail_lines(engine: any): { text: string, tone?: string, indent?: number }[] {
    const diag = engine.vehicle_diagnostics;
    if (diag.current_tab === "turrets") {
        return turret_lines(diag);
    }
    if (diag.current_tab === "crew") {
        return crew_lines(diag);
    }
    if (diag.current_tab === "engine") {
        return engine_lines(diag);
    }
    return wheel_lines(diag);
}

function turret_lines(diag: any) {
    const lines: { text: string, tone?: string, indent?: number }[] = [];
    const cards = diag.collect_turret_view();
    if (cards.length === 0) {
        lines.push({ text: "No turrets", tone: "muted" });
        return lines;
    }
    for (const card of cards) {
        lines.push({ text: card.name, tone: "text" });
        if (card.jammed) {
            lines.push({ text: "Turret ring jammed", tone: "red", indent: 16 });
        }
        for (const row of card.armor) {
            lines.push({
                text: row.side + "  " + row.text,
                tone: "label",
                indent: 16,
            });
        }
        for (const weapon of card.weapons) {
            lines.push({ text: weapon.name, tone: "text", indent: 16 });
            if (weapon.damaged) {
                lines.push({ text: "Weapon damaged", tone: "red", indent: 32 });
            }
            if (weapon.jammed) {
                lines.push({ text: "Action jammed", tone: "amber", indent: 32 });
            }
            lines.push({ text: "Ammo  " + weapon.ammo, tone: "label", indent: 32 });
            lines.push({ text: "Rounds fired  " + String(weapon.rounds_fired), tone: "label", indent: 32 });
            lines.push({ text: "Accuracy  " + String(weapon.accuracy), tone: "label", indent: 32 });
            for (const key of Object.keys(weapon.ammo_types || {})) {
                lines.push({
                    text: key + ": " + String(weapon.ammo_types[key]),
                    tone: "label",
                    indent: 48,
                });
            }
        }
        lines.push({ text: "" });
    }
    return lines;
}

function crew_lines(diag: any) {
    const lines: { text: string, tone?: string, indent?: number }[] = [];
    lines.push({ text: "CREW", tone: "label" });
    lines.push({ text: "Role                 Member                    Blood    Action", tone: "muted" });
    for (const row of diag.collect_crew_view()) {
        const role = pad_right(row.role, 20);
        const name = pad_right(row.name, 24);
        const blood = pad_right(String(row.blood), 8);
        let tone = "text";
        if (!row.occupied) {
            tone = "muted";
        } else if (row.wounded) {
            tone = "amber";
        }
        lines.push({
            text: role + name + blood + row.action,
            tone: tone,
        });
    }
    if (lines.length === 2) {
        lines.push({ text: "No crew roles", tone: "muted" });
    }
    return lines;
}

function engine_lines(diag: any) {
    const view = diag.collect_engine_view();
    const left: { text: string, tone?: string }[] = [];
    const right: { text: string, tone?: string }[] = [];
    left.push({ text: "DRIVETRAIN", tone: "label" });
    for (const pair of view.drivetrain) {
        let tone = "text";
        if ((pair[0] === "Fuel leak" || pair[0] === "Disabled") && pair[1] === "yes") {
            tone = "red";
        }
        left.push({ text: pad_right(pair[0], 22) + pair[1], tone: tone });
    }
    left.push({ text: "" });
    left.push({ text: "ENGINES", tone: "label" });
    if (view.engines.length === 0) {
        left.push({ text: "No engines", tone: "muted" });
    }
    for (const engine of view.engines) {
        left.push({ text: engine.name, tone: engine.damaged ? "red" : "text" });
        left.push({
            text: "On " + String(engine.on) + "   Damaged " + String(engine.damaged),
            tone: engine.damaged ? "red" : "label",
        });
        left.push({ text: "Fuel  " + engine.fuels + "   Burn  " + engine.burn + " L/s", tone: "label" });
        left.push({
            text: "Output  " + engine.output + " N    " + engine.horsepower + " hp",
            tone: "label",
        });
    }

    right.push({ text: "FUEL  " + view.fuel_text, tone: "label" });
    for (const tank of view.tanks) {
        right.push({ text: tank.name + "   " + tank.capacity + " L", tone: "text" });
        if (tank.contents.length === 0) {
            right.push({ text: "Empty", tone: "red" });
        }
        for (const item of tank.contents) {
            right.push({ text: item, tone: "label" });
        }
        right.push({
            text: "Integrity  " + tank.integrity + (tank.punctured ? "   punctured" : ""),
            tone: tank.punctured ? "red" : "label",
        });
        if (tank.contaminated) {
            right.push({ text: "Contaminated", tone: "amber" });
        }
    }
    right.push({ text: "" });
    right.push({
        text: "ELECTRICAL  " + (view.electrical_ok ? "functioning" : "failed"),
        tone: view.electrical_ok ? "green" : "red",
    });
    right.push({ text: "Alternator  " + String(view.alternator) + " A", tone: "label" });
    for (const battery of view.batteries) {
        right.push({
            text: battery.name + "  " + battery.charge + "/" + battery.capacity + " Ah",
            tone: battery.empty ? "red" : "text",
        });
        right.push({
            text: String(battery.voltage) + " V " + String(battery.type) + "   health " + battery.health,
            tone: "label",
        });
    }

    const lines: { text: string, tone?: string, indent?: number }[] = [];
    const count = Math.max(left.length, right.length);
    for (let i = 0; i < count; i++) {
        const l = left[i] || { text: "", tone: "text" };
        const r = right[i] || { text: "", tone: "text" };
        lines.push({
            text: pad_right(l.text, 52) + r.text,
            tone: l.tone || r.tone || "text",
        });
    }
    return lines;
}

function wheel_lines(diag: any) {
    const lines: { text: string, tone?: string, indent?: number }[] = [];
    lines.push({ text: "WHEELS", tone: "label" });
    for (const card of diag.collect_wheels_view()) {
        lines.push({ text: card.title, tone: "text" });
        if (card.wheels.length === 0) {
            lines.push({ text: "None", tone: "muted", indent: 16 });
        }
        for (const wheel of card.wheels) {
            lines.push({
                text: wheel.name + "   " + wheel.status,
                tone: wheel.tone,
                indent: 16,
            });
        }
        lines.push({ text: "" });
    }
    return lines;
}

function pad_right(text: string, width: number): string {
    let value = String(text);
    while (value.length < width) {
        value += " ";
    }
    return value;
}
