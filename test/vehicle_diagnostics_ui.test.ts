/**
 * Vehicle diagnostics formatting, hit-log grouping, wrapping, scrolling,
 * and caliber labels on the tank hit diagram.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
    box_inside,
    boxes_overlap,
    clamp_scroll,
    collapse_hit_rows,
    filter_hit_rows,
    fit_sprite_scale,
    format_armor,
    format_armor_callout,
    format_fuel_liters,
    format_projectile_diameter,
    compact_crew_action,
    diagram_sprite_area,
    format_crew_role,
    format_traverse_arc,
    format_traverse_speed,
    format_traverse_summary,
    opaque_bounds_from_rgba,
    row_fully_visible,
    sprite_fit_extent,
    sprite_opaque_center_shift,
    heading_from_rotation,
    hit_arrow_tail_label_position,
    layout_turrets_tab,
    projectile_diameter_label,
    label_boxes_overlap,
    resolve_diameter_labels,
    turret_armor_callouts,
    turret_hit_columns,
    turret_hits_for,
    turret_status,
    weapon_ready_label,
    wrap_text,
} from "../code/engine/vehicle_diagnostics_ui.js";

function measure(text: string): number {
    return text.length * 8;
}

function bounce(overrides: any = {}): any {
    return {
        penetrated: false,
        distance: 2172.4,
        projectile_name: "7.92x57_SME",
        penetration_value: 8.1,
        armor_value: 45,
        hit_side: "front",
        hit_compartment: "Vehicle Body",
        result: "",
        ...overrides,
    };
}

test("fuel rounding keeps one decimal and a litre suffix", () => {
    assert.equal(format_fuel_liters(112.698416411998), "112.7 L");
    assert.equal(format_fuel_liters(0), "0.0 L");
});

test("armor formatting shows slope and spaced plates cleanly", () => {
    assert.equal(format_armor([45, 53, 0]), "45 mm @ 53°");
    assert.equal(format_armor([45, 0, 20]), "45 mm +20 spaced");
    assert.equal(format_armor([80, 14, 5]), "80 mm @ 14° +5 spaced");
    assert.equal(format_armor([16, 0, 0]), "16 mm");
});

test("hit log collapses consecutive identical MG bounces and keeps important hits", () => {
    const hits = [
        bounce({ distance: 2100 }),
        bounce({ distance: 2110 }),
        bounce({ distance: 2120 }),
        bounce({ distance: 2130 }),
        bounce({ distance: 2140 }),
        bounce({ distance: 2150 }),
        {
            penetrated: true,
            distance: 2983.8,
            projectile_name: "PzGr39_75_L48",
            penetration_value: 104.39,
            armor_value: 102.03,
            hit_side: "front",
            hit_compartment: "Turret T34-85 Turret",
            result: "spall x4, internal burst, crew member wounded",
        },
        bounce({ distance: 1800, hit_side: "left" }),
        bounce({
            penetrated: false,
            distance: 900,
            projectile_name: "PzGr39_75_L48",
            result: "armor cracked",
        }),
    ];

    const rows = collapse_hit_rows(hits, false);
    assert.equal(rows.length, 4);
    assert.equal(rows[0].count, 6);
    assert.equal(rows[0].penetrated, false);
    assert.equal(rows[0].distance_label, "~2125");
    assert.equal(rows[1].penetrated, true);
    assert.equal(rows[1].count, 1);
    assert.equal(rows[1].result, "spall x4, internal burst, crew member wounded");
    assert.equal(rows[2].count, 1);
    assert.equal(rows[2].zone, "Left · Body");
    assert.equal(rows[3].count, 1);
    assert.equal(rows[3].result, "armor cracked");
});

test("penetrations-only filter keeps penetrating rows", () => {
    const rows = collapse_hit_rows([
        bounce(),
        {
            penetrated: true,
            distance: 400,
            projectile_name: "PzGr39_75_L48",
            penetration_value: 110,
            armor_value: 90,
            hit_side: "front",
            hit_compartment: "Vehicle Body",
            result: "engine damaged",
        },
        bounce({ projectile_name: "7.92x57_SMK" }),
    ], false);
    const filtered = filter_hit_rows(rows, true);
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].penetrated, true);
    assert.equal(filtered[0].projectile, "PzGr39_75_L48");
    assert.equal(filter_hit_rows(rows, false).length, rows.length);
});

test("long result strings wrap within the column without losing text", () => {
    const result = "spall x4, internal burst, crew member wounded, ammo rack fire, engine disabled";
    const max_width = 160;
    const lines = wrap_text(result, max_width, measure);
    assert.ok(lines.length > 1, "long result should wrap onto more than one line");
    for (const line of lines) {
        assert.ok(measure(line) <= max_width, "wrapped line exceeds column: " + line);
    }
    assert.equal(lines.join(" "), result);
});

test("scroll clamping handles empty, short, and long logs", () => {
    assert.equal(clamp_scroll(40, 0, 200), 0);
    assert.equal(clamp_scroll(-12, 80, 200), 0);
    assert.equal(clamp_scroll(30, 80, 200), 0);
    assert.equal(clamp_scroll(90, 500, 200), 90);
    assert.equal(clamp_scroll(400, 500, 200), 300);
    assert.equal(clamp_scroll(999, 500, 200), 300);
});

test("projectile diameter labels drop trailing .0 and keep one decimal", () => {
    assert.equal(format_projectile_diameter(75), "75mm");
    assert.equal(format_projectile_diameter(75.0), "75mm");
    assert.equal(format_projectile_diameter(7.92), "7.9mm");
    assert.equal(format_projectile_diameter(9), "9mm");
    assert.equal(
        projectile_diameter_label("PzGr39_75_L48", {
            "PzGr39_75_L48": { diameter: 75 },
            "7.92x57_SME": { diameter: 7.92 },
        }),
        "75mm"
    );
    assert.equal(
        projectile_diameter_label("7.92x57_SME", {
            "7.92x57_SME": { diameter: 7.92 },
        }),
        "7.9mm"
    );
});

test("caliber labels sit beyond the arrow tail, outward from the vehicle", () => {
    const hit = [400, 300];
    const rotation = 0;
    const heading = heading_from_rotation(rotation);
    assert.deepEqual(heading, [0, -1]);

    const label = hit_arrow_tail_label_position(hit, rotation, 20, 8);
    // Rotation 0 points up, so the tail and label sit below the hit.
    assert.equal(label[0], 400);
    assert.equal(label[1], 328);
    const tip_distance = Math.hypot(hit[0] - 400, hit[1] - 300);
    const label_distance = Math.hypot(label[0] - 400, label[1] - 300);
    assert.ok(label_distance > tip_distance);
    // The label is farther from a vehicle centre above the hit than the tip is.
    const vehicle = [400, 220];
    const tip_from_vehicle = Math.hypot(hit[0] - vehicle[0], hit[1] - vehicle[1]);
    const label_from_vehicle = Math.hypot(label[0] - vehicle[0], label[1] - vehicle[1]);
    assert.ok(label_from_vehicle > tip_from_vehicle);

    const rightward = hit_arrow_tail_label_position([100, 100], 90, 20, 8);
    // Rotation 90 heading is [-1, 0] (left), so the tail is to the right.
    assert.ok(Math.abs(rightward[0] - 128) < 0.001);
    assert.ok(Math.abs(rightward[1] - 100) < 0.001);
});

test("clustered same-caliber labels collapse and overlaps nudge apart", () => {
    const collapsed = resolve_diameter_labels([
        { text: "7.9mm", x: 100, y: 100, w: 36, h: 14 },
        { text: "7.9mm", x: 106, y: 104, w: 36, h: 14 },
        { text: "75mm", x: 108, y: 102, w: 32, h: 14, penetrated: true },
    ], { pad: 4 });
    const mg = collapsed.filter((label) => label.text === "7.9mm");
    const cannon = collapsed.filter((label) => label.text === "75mm");
    assert.equal(mg.length, 1);
    assert.equal(mg[0].count, 2);
    assert.equal(cannon.length, 1);
    assert.equal(cannon[0].penetrated, true);
    assert.equal(label_boxes_overlap(mg[0], cannon[0], 0), false);
});

test("clustered front hits keep the penetration label clear of merged MG labels", () => {
    const labels = [];
    for (let i = 0; i < 6; i++) {
        labels.push({
            text: "7.9mm",
            x: 200 + i * 6,
            y: 80 + (i % 2) * 4,
            w: 42,
            h: 16,
            penetrated: false,
        });
    }
    labels.push({
        text: "75mm",
        x: 214,
        y: 84,
        w: 38,
        h: 16,
        penetrated: true,
    });
    const bounds = { x: 40, y: 40, w: 360, h: 220 };
    const placed = resolve_diameter_labels(labels, {
        pad: 4,
        bounds: bounds,
        measure: (text: string) => ({ w: text.length * 8 + 10, h: 16 }),
    });
    const mg = placed.filter((label) => label.text === "7.9mm");
    const cannon = placed.filter((label) => label.text === "75mm" && label.penetrated);
    assert.equal(mg.length, 1);
    assert.equal(mg[0].count, 6);
    assert.equal(mg[0].display, "7.9mm ×6");
    assert.equal(cannon.length, 1);
    assert.equal(cannon[0].display, "75mm");
    for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
            assert.equal(
                label_boxes_overlap(placed[i], placed[j], 0),
                false,
                "placed labels must not share any box area"
            );
        }
        const label = placed[i];
        assert.ok(label.x - label.w / 2 >= bounds.x);
        assert.ok(label.x + label.w / 2 <= bounds.x + bounds.w);
        assert.ok(label.y - label.h / 2 >= bounds.y);
        assert.ok(label.y + label.h / 2 <= bounds.y + bounds.h);
    }
    assert.equal(placed[placed.length - 1].penetrated, true);
});

test("traverse arc formatting covers full rings and limited casemates", () => {
    assert.equal(format_traverse_arc([-360, 360]), "360°");
    assert.equal(format_traverse_arc([-12, 12]), "-12°..+12°");
    assert.equal(format_traverse_arc([-11, 5]), "-11°..+5°");
    assert.equal(format_traverse_speed(18), "18°/s");
    assert.equal(format_traverse_summary([-360, 360], 18, 12), "360°  ·  18°/s  ·  +12°");
});

test("turret status prefers jammed rings, then damaged or jammed guns", () => {
    assert.deepEqual(turret_status({ jammed: true, weapons: [] }), { label: "JAMMED", tone: "red" });
    assert.deepEqual(
        turret_status({ jammed: false, weapons: [{ damaged: true }] }),
        { label: "DAMAGED", tone: "red" }
    );
    assert.deepEqual(
        turret_status({ jammed: false, weapons: [{ jammed: true }] }),
        { label: "JAMMED", tone: "amber" }
    );
    assert.deepEqual(
        turret_status({ jammed: false, weapons: [{ damaged: false, jammed: false }] }),
        { label: "OPERATIONAL", tone: "green" }
    );
    assert.equal(weapon_ready_label({ damaged: true }), "Damaged");
    assert.equal(weapon_ready_label({ jammed: true }), "Jammed");
    assert.equal(weapon_ready_label({ ammo_gun: 0 }), "Empty");
    assert.equal(weapon_ready_label({ ammo_gun: 4 }), "Ready");
});

test("turret hit filter keeps only that turret compartment", () => {
    const hits = [
        { hit_compartment: "Vehicle Body", projectile_name: "7.92x57_SME" },
        { hit_compartment: "Turret T34-85 Turret", projectile_name: "PzGr39_75_L48" },
        { hit_compartment: "Turret T34 hull mg turret", projectile_name: "7.92x57_SME" },
    ];
    const turret_hits = turret_hits_for(hits, "T34-85 Turret");
    assert.equal(turret_hits.length, 1);
    assert.equal(turret_hits[0].projectile_name, "PzGr39_75_L48");
    const rows = collapse_hit_rows(turret_hits, false);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].projectile, "PzGr39_75_L48");
});

function assert_card_sections(card: any, viewport: any) {
    const sections = [card.header, card.diagram, card.armor, card.weapons, card.crew, card.hits];
    for (const section of sections) {
        assert.ok(box_inside(section, card, 0), "section escaped card");
        assert.ok(section.w > 0 && section.h > 0, "section has no area");
    }
    assert.equal(boxes_overlap(card.diagram, card.armor), false);
    assert.equal(boxes_overlap(card.diagram, card.weapons), false);
    assert.equal(boxes_overlap(card.diagram, card.crew), false);
    assert.equal(boxes_overlap(card.diagram, card.hits), false);
    assert.equal(boxes_overlap(card.armor, card.weapons), false);
    assert.equal(boxes_overlap(card.weapons, card.crew), false);
    assert.equal(boxes_overlap(card.armor, card.hits), false);
    assert.equal(boxes_overlap(card.crew, card.hits), false);
    assert.equal(boxes_overlap(card.header, card.diagram), false);
    assert.equal(boxes_overlap(card.header, card.hits), false);
    assert.ok(card.x >= viewport.x);
    assert.ok(card.x + card.w <= viewport.x + viewport.w);
}

test("turrets tab layout keeps one, two, and three cards inside the viewport", () => {
    const sizes = [
        [1280, 720],
        [800, 600],
        [640, 480],
    ];
    for (const size of sizes) {
        for (const count of [1, 2, 3]) {
            const layout = layout_turrets_tab(size[0], size[1], count);
            assert.equal(layout.cards.length, count);
            assert.ok(layout.viewport.w > 0 && layout.viewport.h > 0);
            for (let i = 0; i < layout.cards.length; i++) {
                assert_card_sections(layout.cards[i], layout.viewport);
                for (let j = i + 1; j < layout.cards.length; j++) {
                    assert.equal(
                        boxes_overlap(layout.cards[i], layout.cards[j]),
                        false,
                        "turret cards overlap at " + size[0] + "x" + size[1]
                    );
                }
            }
            if (count === 1) {
                assert.equal(layout.columns, 1);
                assert.equal(layout.scrollable, false);
            }
            if (count === 2 && size[0] >= 1280) {
                assert.equal(layout.columns, 2);
                assert.equal(layout.scrollable, false);
            }
            if (count === 3 && size[0] >= 1280) {
                assert.equal(layout.columns, 2);
                assert.equal(layout.scrollable, true);
                assert.ok(layout.content_height > layout.viewport.h);
            }
        }
    }
});

test("armor callouts stay inside the diagram and do not overlap", () => {
    const diagram = { x: 40, y: 80, w: 240, h: 220 };
    const measure = (text: string) => text.length * 7;
    const callouts = turret_armor_callouts(diagram, [
        { side: "Front", text: "50 mm @ 11°" },
        { side: "Rear", text: "30 mm @ 15°" },
        { side: "Left", text: "30 mm @ 23°" },
        { side: "Right", text: "30 mm @ 23°" },
        { side: "Top", text: "16 mm" },
    ], { measure: measure, pad_x: 6 });
    assert.equal(format_armor_callout("50 mm @ 11°"), "50 mm");
    assert.ok(callouts.some((callout) => callout.side === "right"));
    assert.ok(callouts.some((callout) => callout.side === "left"));
    const front = callouts.find((callout) => callout.side === "front");
    assert.ok(front);
    assert.equal(front.text, "Front  50 mm");
    assert.ok(front.y >= diagram.y + 18, "Front sits below the TURRET label");
    assert.ok(callouts.length >= 5);
    for (let i = 0; i < callouts.length; i++) {
        assert.ok(box_inside(callouts[i], diagram, 2));
        assert.ok(
            callouts[i].w >= measure(callouts[i].text) + 12,
            "callout pill is wide enough for " + callouts[i].text
        );
        assert.equal(callouts[i].text.indexOf("@"), -1);
        assert.equal(callouts[i].text.indexOf("…"), -1);
        for (let j = i + 1; j < callouts.length; j++) {
            assert.equal(boxes_overlap(callouts[i], callouts[j], 0), false);
        }
    }
    const area = diagram_sprite_area(diagram, callouts);
    assert.ok(area.w > 40 && area.h > 40);
    assert.ok(box_inside(area, diagram, 0));

    const narrow = { x: 10, y: 10, w: 150, h: 180 };
    const staggered = turret_armor_callouts(narrow, [
        { side: "Left", text: "30 mm @ 23°" },
        { side: "Right", text: "30 mm @ 23°" },
        { side: "Front", text: "50 mm @ 11°" },
        { side: "Rear", text: "30 mm" },
    ], { measure: measure, pad_x: 6 });
    assert.ok(staggered.some((callout) => callout.side === "right"));
    assert.ok(staggered.some((callout) => callout.side === "left"));
    for (let i = 0; i < staggered.length; i++) {
        for (let j = i + 1; j < staggered.length; j++) {
            assert.equal(boxes_overlap(staggered[i], staggered[j], 0), false);
        }
    }
});

test("opaque sprite bounds ignore transparent padding and small mounts can scale up", () => {
    const width = 8;
    const height = 8;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 2; y <= 5; y++) {
        for (let x = 3; x <= 4; x++) {
            data[(y * width + x) * 4 + 3] = 255;
        }
    }
    assert.deepEqual(opaque_bounds_from_rgba(width, height, data), [3, 2, 2, 4]);
    assert.deepEqual(opaque_bounds_from_rgba(width, height, null), [0, 0, 8, 8]);
    const extent = sprite_fit_extent([225, 225], [70, 20, 80, 160], 0, [0, 0]);
    assert.ok(extent[0] < 225);
    assert.ok(extent[1] < 225);
    const shift = sprite_opaque_center_shift([225, 225], [90, 40, 70, 120], 0, [0, 0], 1);
    assert.ok(Math.abs(shift[0] - ((90 + 35) - 112.5)) < 0.001);
    assert.ok(Math.abs(shift[1] - ((40 + 60) - 112.5)) < 0.001);
    assert.ok(fit_sprite_scale([80, 120], { w: 220, h: 200 }, 16) <= 2.4);
    assert.ok(fit_sprite_scale([25, 25], { w: 180, h: 160 }, 8) > 2.4);
    assert.ok(fit_sprite_scale([25, 25], { w: 180, h: 160 }, 8) <= 5);
});

test("crew labels and hit rows stay readable without clipping", () => {
    assert.equal(format_crew_role("assistant_gunner"), "assistant gunner");
    assert.equal(format_crew_role("radio_operator"), "radio operator");
    assert.equal(compact_crew_action("Monitoring the situation"), "Monitoring");
    assert.equal(compact_crew_action("Scanning for targets"), "Scanning");
    const body = { x: 10, y: 40, w: 200, h: 64 };
    assert.equal(row_fully_visible(40, 20, body, 4), true);
    assert.equal(row_fully_visible(82, 20, body, 4), false);
    const box = { x: 20, y: 400, w: 300, h: 120 };
    const cols = turret_hit_columns(box);
    assert.ok(cols.status_x >= box.x);
    assert.ok(cols.zone_x + cols.zone_w <= box.x + box.w);
    assert.ok(cols.pen_x + cols.pen_w <= cols.zone_x);
    assert.ok(cols.pen_w >= 70);
    assert.ok(cols.proj_w > 0);
});
