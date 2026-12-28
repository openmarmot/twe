/**
 * Caliber-differentiated HE blast and fragmentation.
 *
 * game_data.ts is the source of HE filler, blast, splinters, and
 * fragment range. Peak blast follows the cube root of TNT-equivalent
 * filler. Shell splinters use the configured fragment_range. Hand
 * grenades keep the lethal-radius curve.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import { World, explosion_power, he_peak_blast_power } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { projectile_data } from "../code/data/game_data.js";
import * as penetration from "../code/engine/penetration_calculator.js";
import * as random from "../code/ts_compat/random.js";
import { create as create_model24 } from "../code/engine/object_defs/weapons/throwables/model24.js";
import { create as create_rg42 } from "../code/engine/object_defs/weapons/throwables/rg_42_grenade.js";

const METER = 26.45;
const TEN_FEET = 10 * 8.0608;

const HE_EXPECTED: Record<string, {
    he_filler_grams: number;
    explosion_radius: number;
    shrapnel_count: number;
    fragment_range: number;
}> = {
    "Breda_20_HEFI": { he_filler_grams: 3, explosion_radius: 26, shrapnel_count: 6, fragment_range: 110 },
    "15x96_HE": { he_filler_grams: 4, explosion_radius: 28, shrapnel_count: 6, fragment_range: 120 },
    "20x138_HE": { he_filler_grams: 10, explosion_radius: 38, shrapnel_count: 12, fragment_range: 180 },
    "20x82_M-Geschoss": { he_filler_grams: 31, explosion_radius: 55, shrapnel_count: 8, fragment_range: 140 },
    "OZ_23_VYa23": { he_filler_grams: 15, explosion_radius: 44, shrapnel_count: 10, fragment_range: 170 },
    "Sprgr_23": { he_filler_grams: 36, explosion_radius: 58, shrapnel_count: 12, fragment_range: 200 },
    "Sprgr_30_grenade": { he_filler_grams: 52, explosion_radius: 65, shrapnel_count: 16, fragment_range: 240 },
    "37x252_Frag": { he_filler_grams: 37, explosion_radius: 58, shrapnel_count: 18, fragment_range: 260 },
    "M63_37": { he_filler_grams: 39, explosion_radius: 59, shrapnel_count: 18, fragment_range: 258 },
    "MkII_40_Bofors": { he_filler_grams: 68, explosion_radius: 72, shrapnel_count: 20, fragment_range: 275 },
    "Sprgr18_37_Flak43": { he_filler_grams: 46, explosion_radius: 62, shrapnel_count: 18, fragment_range: 250 },
    "Sprgr18_37": { he_filler_grams: 26, explosion_radius: 52, shrapnel_count: 16, fragment_range: 225 },
    "Type94_37_HE": { he_filler_grams: 58, explosion_radius: 68, shrapnel_count: 18, fragment_range: 255 },
    "Type1_47_HE": { he_filler_grams: 88, explosion_radius: 76, shrapnel_count: 21, fragment_range: 285 },
    "O-240": { he_filler_grams: 118, explosion_radius: 85, shrapnel_count: 24, fragment_range: 310 },
    "MGeschoss_30_MK103": { he_filler_grams: 120, explosion_radius: 85, shrapnel_count: 24, fragment_range: 310 },
    "Sprgr_38_50_L60": { he_filler_grams: 166, explosion_radius: 96, shrapnel_count: 26, fragment_range: 340 },
    "Type90_57_HE": { he_filler_grams: 250, explosion_radius: 108, shrapnel_count: 32, fragment_range: 390 },
    "HE_40_2pdr": { he_filler_grams: 85, explosion_radius: 76, shrapnel_count: 21, fragment_range: 280 },
    "HE_57_6pdr": { he_filler_grams: 270, explosion_radius: 113, shrapnel_count: 34, fragment_range: 404 },
    "M42A1_76": { he_filler_grams: 390, explosion_radius: 127, shrapnel_count: 40, fragment_range: 460 },
    "O-832D": { he_filler_grams: 400, explosion_radius: 128, shrapnel_count: 42, fragment_range: 475 },
    "Igr_18": { he_filler_grams: 500, explosion_radius: 138, shrapnel_count: 40, fragment_range: 530 },
    "Wurfgranate_34": { he_filler_grams: 530, explosion_radius: 141, shrapnel_count: 44, fragment_range: 500 },
    "Sprgr_34_75_L24": { he_filler_grams: 650, explosion_radius: 150, shrapnel_count: 42, fragment_range: 450 },
    "Sprgr_34_75_L43": { he_filler_grams: 650, explosion_radius: 150, shrapnel_count: 42, fragment_range: 450 },
    "Sprgr_34_75_L48": { he_filler_grams: 650, explosion_radius: 150, shrapnel_count: 42, fragment_range: 450 },
    "M48_75": { he_filler_grams: 666, explosion_radius: 151, shrapnel_count: 43, fragment_range: 455 },
    "Type90_75_HE": { he_filler_grams: 685, explosion_radius: 152, shrapnel_count: 44, fragment_range: 458 },
    "Shell_Mk1T_17pdr": { he_filler_grams: 580, explosion_radius: 145, shrapnel_count: 42, fragment_range: 490 },
    "HE_77HV": { he_filler_grams: 580, explosion_radius: 145, shrapnel_count: 42, fragment_range: 490 },
    "Sprgr_42_75_L70": { he_filler_grams: 650, explosion_radius: 150, shrapnel_count: 42, fragment_range: 450 },
    "O365k": { he_filler_grams: 650, explosion_radius: 150, shrapnel_count: 48, fragment_range: 530 },
    "OF-350M": { he_filler_grams: 710, explosion_radius: 155, shrapnel_count: 46, fragment_range: 425 },
    "Sprgr_34_88_L56": { he_filler_grams: 820, explosion_radius: 163, shrapnel_count: 52, fragment_range: 580 },
    "HE_88_25pdr": { he_filler_grams: 827, explosion_radius: 164, shrapnel_count: 52, fragment_range: 582 },
    "Granata_90_HE": { he_filler_grams: 870, explosion_radius: 166, shrapnel_count: 54, fragment_range: 592 },
    "Sprgr_34_88_L71": { he_filler_grams: 950, explosion_radius: 171, shrapnel_count: 56, fragment_range: 610 },
    "M71_90": { he_filler_grams: 975, explosion_radius: 173, shrapnel_count: 57, fragment_range: 620 },
    "OF-412": { he_filler_grams: 1460, explosion_radius: 197, shrapnel_count: 64, fragment_range: 680 },
    "OF-471": { he_filler_grams: 3600, explosion_radius: 267, shrapnel_count: 80, fragment_range: 850 },
    "OF_462_122": { he_filler_grams: 3600, explosion_radius: 267, shrapnel_count: 80, fragment_range: 850 },
    "Sprgr_128_L55": { he_filler_grams: 3600, explosion_radius: 267, shrapnel_count: 80, fragment_range: 850 },
    "OF_540_152": { he_filler_grams: 6000, explosion_radius: 317, shrapnel_count: 100, fragment_range: 1008 },
    "Igr_38_150": { he_filler_grams: 8500, explosion_radius: 356, shrapnel_count: 112, fragment_range: 1133 },
    "R_Sprgr_4581_380": { he_filler_grams: 125000, explosion_radius: 872, shrapnel_count: 275, fragment_range: 2775 },
    "39M_40_HE": { he_filler_grams: 63, explosion_radius: 69, shrapnel_count: 20, fragment_range: 270 },
    "42_38M_75_HE": { he_filler_grams: 400, explosion_radius: 128, shrapnel_count: 42, fragment_range: 475 },
    "38_33M_105_HE": { he_filler_grams: 2200, explosion_radius: 226, shrapnel_count: 70, fragment_range: 740 },
    "M13_132": { he_filler_grams: 4900, explosion_radius: 296, shrapnel_count: 91, fragment_range: 936 },
    "M101_155": { he_filler_grams: 6560, explosion_radius: 326, shrapnel_count: 104, fragment_range: 1040 },
    "M106_203": { he_filler_grams: 16500, explosion_radius: 443, shrapnel_count: 140, fragment_range: 1410 },
};

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function game_row(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

function place(world: World, coords: number[], identity: string): any {
    const obj = world_builder.spawn_object(world, coords, identity, false);
    world.add_object(obj);
    return obj;
}

function make_shot(world: World, projectile_type: string, coords: number[] = [0, 0]): any {
    const shot = world_builder.spawn_object(world, coords, "projectile", false);
    shot.world_coords = coords.slice();
    shot.rotation_angle = 0;
    shot.heading = [1, 0];
    shot.ai.projectile_type = projectile_type;
    shot.ai.starting_coords = coords.slice();
    shot.ai.shooter = null;
    shot.ai.weapon = { is_gun: false, name: "test_gun", ai: { rounds_hit: 0 } };
    world.add_queue = [];
    return shot;
}

function shrapnel_in_queue(world: World): any[] {
    const out: any[] = [];
    for (const obj of world.add_queue) {
        if (obj.name === "shrapnel") {
            out.push(obj);
        }
    }
    return out;
}

function assert_shrapnel_burst(
    splinters: any[],
    fragment_range: number | null,
    origin: number[] | null = null,
): void {
    assert.ok(splinters.length > 0);
    let min_reach = 30;
    let max_reach = 120;
    if (fragment_range !== null && fragment_range > 0) {
        min_reach = fragment_range * 0.4;
        max_reach = fragment_range;
    }
    const speeds = new Set<number>();
    for (let i = 0; i < splinters.length; i++) {
        const splinter = splinters[i];
        assert.ok(splinter.ai.speed >= 500, "speed min " + splinter.ai.speed);
        assert.ok(splinter.ai.speed <= 900, "speed max " + splinter.ai.speed);
        assert.ok(splinter.ai.speed < 1000, "slower than muzzle_velocity");
        const reach = splinter.ai.speed * splinter.ai.maxTime;
        assert.ok(reach <= max_reach + 1e-9, "reach max " + reach);
        assert.ok(reach >= min_reach - 1e-9, "reach min " + reach);
        speeds.add(splinter.ai.speed);
        if (origin !== null) {
            assert.ok(Math.abs(splinter.world_coords[0] - origin[0]) <= 4);
            assert.ok(Math.abs(splinter.world_coords[1] - origin[1]) <= 4);
        }
    }
    if (splinters.length > 1) {
        assert.ok(speeds.size > 1, "shrapnel cloud should not share one speed");
    }
}

test("game_data.ts HE filler, blast, splinters, and fragment range", () => {
    const he_names = Object.keys(HE_EXPECTED);
    assert.equal(he_names.length, 52);

    let he_count = 0;
    for (let i = 0; i < projectile_data.length; i++) {
        const row = projectile_data[i];
        const exported = game_row(row.name);
        assert.ok(exported, row.name);
        assert.equal(Number(exported.he_filler_grams), Number(row.he_filler_grams), row.name + " filler");
        assert.equal(Number(exported.fragment_range), Number(row.fragment_range), row.name + " fragment_range");
        assert.equal(Number(exported.explosion_radius), Number(row.explosion_radius), row.name + " radius");
        assert.equal(Number(exported.shrapnel_count), Number(row.shrapnel_count), row.name + " shrapnel");

        if (row.contact_effect === "explosion") {
            he_count += 1;
            const expected = HE_EXPECTED[row.name];
            assert.ok(expected, "unexpected HE row " + row.name);
            assert.equal(Number(row.he_filler_grams), expected.he_filler_grams, row.name);
            assert.equal(Number(row.explosion_radius), expected.explosion_radius, row.name);
            assert.equal(Number(row.shrapnel_count), expected.shrapnel_count, row.name);
            assert.equal(Number(row.fragment_range), expected.fragment_range, row.name);
            assert.equal(penetration.projectile_data[row.name].he_filler_grams, expected.he_filler_grams);
            assert.equal(penetration.projectile_data[row.name].fragment_range, expected.fragment_range);
        } else {
            assert.equal(Number(row.he_filler_grams), 0, row.name + " non-HE filler");
            assert.equal(Number(row.fragment_range), 0, row.name + " non-HE fragment_range");
        }
    }
    assert.equal(he_count, 52);
});

test("HE shells progress from 15 mm pop to 380 mm blast, and M-Geschoss trades splinters for filler", () => {
    const order = [
        "15x96_HE",
        "20x138_HE",
        "20x82_M-Geschoss",
        "O-240",
        "Sprgr_34_75_L48",
        "Sprgr_34_88_L56",
        "Sprgr_34_88_L71",
        "OF-412",
        "OF-471",
        "OF_540_152",
        "Igr_38_150",
        "R_Sprgr_4581_380",
    ];
    for (let i = 1; i < order.length; i++) {
        const prev = HE_EXPECTED[order[i - 1]];
        const next = HE_EXPECTED[order[i]];
        assert.ok(next.he_filler_grams > prev.he_filler_grams, order[i] + " filler");
        assert.ok(next.explosion_radius > prev.explosion_radius, order[i] + " radius");
        assert.ok(
            he_peak_blast_power(next.he_filler_grams) > he_peak_blast_power(prev.he_filler_grams),
            order[i] + " peak",
        );
    }

    const light = HE_EXPECTED["20x138_HE"];
    const mine = HE_EXPECTED["20x82_M-Geschoss"];
    assert.ok(mine.explosion_radius > light.explosion_radius);
    assert.ok(mine.he_filler_grams > light.he_filler_grams);
    assert.ok(mine.shrapnel_count < light.shrapnel_count);
    assert.ok(mine.fragment_range < light.fragment_range);

    assert.ok(HE_EXPECTED["Sprgr_34_88_L56"].shrapnel_count > HE_EXPECTED["37x252_Frag"].shrapnel_count);
    assert.ok(HE_EXPECTED["OF-471"].fragment_range > HE_EXPECTED["Sprgr_34_88_L71"].fragment_range);
    assert.ok(HE_EXPECTED["15x96_HE"].fragment_range < HE_EXPECTED["20x138_HE"].fragment_range);
});

test("explosion_power scales with filler and falls to 0 at explosion_radius", () => {
    const shells = [
        ["20x138_HE", 10, 38],
        ["O-240", 118, 85],
        ["Sprgr_34_75_L48", 650, 150],
        ["Sprgr_34_88_L56", 820, 163],
        ["Sprgr_34_88_L71", 950, 171],
        ["OF-471", 3600, 267],
    ] as [string, number, number][];

    const peak20 = explosion_power(0, 38, null, 0, 10);
    const peak75 = explosion_power(0, 150, null, 0, 650);
    const peak88 = explosion_power(0, 163, null, 0, 820);
    const peak88l71 = explosion_power(0, 171, null, 0, 950);
    const peak122 = explosion_power(0, 267, null, 0, 3600);

    assert.ok(peak20 >= 25 && peak20 <= 50, "20 mm peak " + peak20);
    assert.ok(peak75 >= 180 && peak75 <= 195, "75 mm peak " + peak75);
    assert.ok(peak88 > peak75, "88 L56 vs 75");
    assert.ok(peak88l71 > peak88, "88 L71 vs L56");
    assert.ok(peak88l71 >= 200 && peak88l71 <= 220, "88 L71 peak " + peak88l71);
    assert.ok(peak122 >= 330, "122 mm peak " + peak122);
    assert.ok(peak20 < peak75 && peak75 < peak88 && peak88 < peak122);

    for (let i = 0; i < shells.length; i++) {
        const [, filler, radius] = shells[i];
        const peak = explosion_power(0, radius, null, 0, filler);
        const mid = explosion_power(radius / 2, radius, null, 0, filler);
        const edge = explosion_power(radius, radius, null, 0, filler);
        const outside = explosion_power(radius + 1, radius, null, 0, filler);
        assert.equal(peak, he_peak_blast_power(filler));
        assert.ok(Math.abs(mid - peak / 2) < 1e-9, "mid falloff " + mid);
        assert.equal(edge, 0);
        assert.equal(outside, 0);
        assert.ok(mid > 0 && mid < peak);
    }

    // omitted filler keeps the old cannon-shell peak of 100
    assert.equal(explosion_power(0, 80), 100);
    assert.equal(explosion_power(40, 80), 50);
    assert.equal(explosion_power(80, 80), 0);

    // grenade lethal-radius curve is unchanged
    const lethal = 1.1 * METER;
    const casualty = 3.3 * METER;
    assert.equal(explosion_power(0, casualty, lethal, 40), 100);
    assert.equal(explosion_power(lethal, casualty, lethal, 40), 100);
    assert.equal(explosion_power(casualty, casualty, lethal, 40), 0);
    const mid_grenade = explosion_power((lethal + casualty) / 2, casualty, lethal, 40);
    assert.ok(mid_grenade > 40 && mid_grenade < 100);
});

test("HE detonation passes fragment_range and he_filler_grams and spawns configured splinters", () => {
    random.seed(11);
    const world = new World();
    world.add_queue = [];

    const calls: any[] = [];
    const original = world.create_explosion.bind(world);
    world.create_explosion = function (...args: any[]) {
        calls.push(args);
        return original(...args);
    };

    const light = make_shot(world, "20x138_HE");
    light.ai.contact_effect();
    assert.equal(calls.length, 1);
    assert.equal(calls[0][1], 38);
    assert.equal(calls[0][2], 12);
    assert.equal(calls[0][7], 180);
    assert.equal(calls[0][11], 10);
    let splinters = shrapnel_in_queue(world);
    assert.equal(splinters.length, 12);
    assert_shrapnel_burst(splinters, 180, [0, 0]);
    for (let i = 0; i < splinters.length; i++) {
        assert.equal(splinters[i].ai.fragment_pen_scale, 0.5);
    }

    world.add_queue = [];
    const heavy = make_shot(world, "OF-471");
    heavy.ai.contact_effect();
    assert.equal(calls.length, 2);
    assert.equal(calls[1][1], 267);
    assert.equal(calls[1][2], 80);
    assert.equal(calls[1][7], 850);
    assert.equal(calls[1][11], 3600);
    splinters = shrapnel_in_queue(world);
    assert.equal(splinters.length, 80);
    assert_shrapnel_burst(splinters, 850, [0, 0]);
    for (let i = 0; i < splinters.length; i++) {
        assert.equal(splinters[i].ai.fragment_pen_scale, 2.5);
    }
    assert.ok(850 > 180);
});

test("20 mm HE wounds a close man and does not wipe a squad 10 ft away or kill a tank crew", () => {
    random.seed(12);
    const world = new World();

    const close = place(world, [0, 0], "german_soldier");
    const far = place(world, [TEN_FEET, 0], "german_soldier");
    const tank = place(world, [20, 0], "soviet_t34_76_model_1943");
    const close_hp = close.ai.blood_pressure;
    const far_hp = far.ai.blood_pressure;

    const shot = make_shot(world, "20x138_HE", [0, 0]);
    shot.ai.contact_effect();

    assert.ok(close.ai.blood_pressure < close_hp, "close man should be wounded");
    assert.ok(close.ai.blood_pressure > 0, "20 mm blast should not always kill at the burst");
    assert.equal(far.ai.blood_pressure, far_hp);
    for (const role of tank.ai.vehicle_crew) {
        if (role.role_occupied) {
            assert.equal(role.human.ai.blood_pressure, 100);
        }
    }
});

test("88 mm and 122 mm HE outperform 20 mm in blast radius, peak, splinters, and fragment range", () => {
    const mm20 = HE_EXPECTED["20x138_HE"];
    const mm88 = HE_EXPECTED["Sprgr_34_88_L56"];
    const mm122 = HE_EXPECTED["OF-471"];
    assert.ok(mm88.explosion_radius > mm20.explosion_radius);
    assert.ok(mm122.explosion_radius > mm88.explosion_radius);
    assert.ok(he_peak_blast_power(mm88.he_filler_grams) > he_peak_blast_power(mm20.he_filler_grams));
    assert.ok(he_peak_blast_power(mm122.he_filler_grams) > he_peak_blast_power(mm88.he_filler_grams));
    assert.ok(mm88.shrapnel_count > mm20.shrapnel_count);
    assert.ok(mm122.shrapnel_count > mm88.shrapnel_count);
    assert.ok(mm88.fragment_range > mm20.fragment_range);
    assert.ok(mm122.fragment_range > mm88.fragment_range);

    random.seed(13);
    const world = new World();
    const victim20 = place(world, [50, 0], "german_soldier");
    world.create_explosion([0, 0], mm20.explosion_radius, 0, null, null, 0.5, 1, mm20.fragment_range, null, 0, 20, mm20.he_filler_grams);
    assert.equal(victim20.ai.blood_pressure, 100);

    const victim88 = place(world, [50, 0], "soviet_mosin_nagant");
    world.create_explosion([0, 0], mm88.explosion_radius, 0, null, null, 0.5, 1, mm88.fragment_range, null, 0, 88, mm88.he_filler_grams);
    assert.ok(victim88.ai.blood_pressure < 100);

    const tank = place(world, [30, 0], "german_panzer_iv_ausf_h");
    world.create_explosion([0, 0], mm122.explosion_radius, 0, null, null, 0.5, 1, mm122.fragment_range, null, 0, 122, mm122.he_filler_grams);
    for (const role of tank.ai.vehicle_crew) {
        if (role.role_occupied) {
            assert.equal(role.human.ai.blood_pressure, 100);
        }
    }
});

test("hand grenades keep lethal-radius blast, fragment range, and splinter counts", () => {
    random.seed(14);
    const world = new World();
    world.add_queue = [];

    const stick = create_model24(world, [0, 0]);
    stick.ai.equipper = null;
    stick.ai.explode();
    let splinters = shrapnel_in_queue(world);
    assert.equal(splinters.length, 8);
    assert_shrapnel_burst(splinters, 12 * METER, stick.world_coords);
    for (let i = 0; i < splinters.length; i++) {
        assert.equal(splinters[i].ai.fragment_pen_scale, 1);
    }

    world.add_queue = [];
    const frag = create_rg42(world, [40, 0]);
    frag.ai.equipper = null;
    frag.ai.explode();
    splinters = shrapnel_in_queue(world);
    assert.equal(splinters.length, 24);
    assert_shrapnel_burst(splinters, 20 * METER, frag.world_coords);
    for (let i = 0; i < splinters.length; i++) {
        assert.equal(splinters[i].ai.fragment_pen_scale, 1);
    }

    const man = place(world, [0, 0], "german_soldier");
    world.create_explosion(
        [0, 0],
        stick.ai.explosion_radius,
        0,
        null,
        null,
        0.5,
        1,
        stick.ai.fragment_range,
        stick.ai.lethal_radius,
        stick.ai.edge_power,
    );
    assert.ok(man.ai.blood_pressure <= 0);

    const edge = place(world, [stick.ai.explosion_radius - 1, 80], "german_soldier");
    const before = edge.ai.blood_pressure;
    world.create_explosion(
        [0, 80],
        stick.ai.explosion_radius,
        0,
        null,
        null,
        0.5,
        1,
        stick.ai.fragment_range,
        stick.ai.lethal_radius,
        stick.ai.edge_power,
    );
    assert.ok(edge.ai.blood_pressure < before);
    assert.ok(edge.ai.blood_pressure > 0);
});

test("shrapnel cloud speed stays below muzzle_velocity and varies across fragments", () => {
    random.seed(21);
    const world = new World();
    world.add_queue = [];
    world_builder.spawn_shrapnel_cloud(world, [10, 20], 24, null, null, 180, 10);
    const splinters = shrapnel_in_queue(world);
    assert.equal(splinters.length, 24);
    assert_shrapnel_burst(splinters, 180, [10, 20]);
});

test("shrapnel travel reach follows fragment_range and the old 30-120 unit cloud", () => {
    random.seed(22);
    const world = new World();
    world.add_queue = [];
    world_builder.spawn_shrapnel_cloud(world, [0, 0], 16, null, null, 260, 37);
    assert_shrapnel_burst(shrapnel_in_queue(world), 260, [0, 0]);

    world.add_queue = [];
    world_builder.spawn_shrapnel_cloud(world, [0, 0], 16, null, null, null, 0);
    assert_shrapnel_burst(shrapnel_in_queue(world), null, [0, 0]);

    world.add_queue = [];
    world_builder.spawn_shrapnel_cloud(world, [0, 0], 12, null, null, 0, 0);
    assert_shrapnel_burst(shrapnel_in_queue(world), 0, [0, 0]);
});

test("spawn_shrapnel stays compatible with min_time/max_time and an explicit speed", () => {
    random.seed(23);
    const world = new World();
    world.add_queue = [];
    world_builder.spawn_shrapnel(
        world, [0, 0], [50, 0], [], "shrapnel", 0.1, 0.4, null, null,
    );
    const drawn = world.add_queue[0];
    assert.ok(drawn.ai.speed >= 500 && drawn.ai.speed <= 900);
    assert.ok(drawn.ai.speed < 1000);
    assert.ok(drawn.ai.maxTime >= 0.1 - 1e-9);
    assert.ok(drawn.ai.maxTime <= 0.4 + 1e-9);

    world.add_queue = [];
    world_builder.spawn_shrapnel(
        world, [0, 0], [50, 0], [], "heat", 0.1, 0.3, null, null, 1, 300,
    );
    const heat = world.add_queue[0];
    assert.equal(heat.ai.speed, 300);
    assert.ok(heat.ai.maxTime >= 0.1 - 1e-9);
    assert.ok(heat.ai.maxTime <= 0.3 + 1e-9);

    world.add_queue = [];
    world_builder.spawn_heat_jet(world, [0, 0], [100, 0], 8, "heat", null, null);
    assert.equal(world.add_queue.length, 8);
    for (let i = 0; i < world.add_queue.length; i++) {
        assert.equal(world.add_queue[i].ai.speed, 300);
        assert.ok(world.add_queue[i].ai.maxTime >= 0.1 - 1e-9);
        assert.ok(world.add_queue[i].ai.maxTime <= 0.3 + 1e-9);
        assert.deepEqual(world.add_queue[i].world_coords, [0, 0]);
    }
});
