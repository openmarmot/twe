/**
 * Newly added 0_not_finished kinetic AP rows use the same game-unit
 * penetration columns as finished cannons: 1000 = 500 m, 2000 = 1000 m.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { projectile_data } from "../code/data/game_data.js";

const RANGE_COLUMNS = ["0", "500", "1000", "1500", "2000", "2500", "3000", "3500", "4000"];

const NORMALIZED_AP_ROWS = [
    "M61_75",
    "M62_76",
    "M82_90",
    "50_BMG_M2",
    "M93_76",
    "M304_90",
    "Pzgr18_37_Flak43",
    "Pzgr40_30_MK103",
    "Shot_Mk8_17pdr",
    "Shot_Mk1_APDS_17pdr",
    "APCBC_77HV",
    "APDS_77HV",
    "M51B1_37",
    "APCBC_57_6pdr",
    "APDS_57_6pdr",
    "APCBC_40_2pdr",
    "Type94_37_APHE",
    "Type92_57_APHE",
    "Type1_47_APHE",
    "36M_40_APHEBC",
    "42_36M_75_APHEBC",
    "Breda_20_API",
    "Granata_90_APCBC",
    "Type1_75_APHE",
    "AP_88_25pdr",
    "Pzgr_37_PaK36",
    "Pzgr40_37_PaK36",
    "BZ_23_VYa23",
    "B32_127_UB",
    "Pzgr40_37_Flak43",
    "M81A1_40",
];

const ALREADY_COMPLIANT_AP_ROWS = [
    "PzGr39_75_L70",
    "PzGr43_128_L55",
    "BR_540_152",
    "M112_155",
];

function projectile_by_name(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

function assert_monotonic(row: any): void {
    for (let i = 1; i < RANGE_COLUMNS.length; i++) {
        const prev = RANGE_COLUMNS[i - 1];
        const col = RANGE_COLUMNS[i];
        assert.ok(
            row[col] <= row[prev],
            row.name + " penetration rose from " + prev + " to " + col,
        );
    }
}

test("finished cannon reference stores 1000 m penetration in column 2000", () => {
    const m112 = projectile_by_name("M112_155");
    const l48 = projectile_by_name("PzGr39_75_L48");
    assert.equal(m112["2000"], 155);
    assert.equal(l48["0"], l48["500"]);
    assert.equal(l48["1000"], 130);
    assert.equal(l48["2000"], 116);
});

test("normalized 0_not_finished AP rows keep 500 m and 1000 m figures on game-unit columns", () => {
    const expected_500m_at_1000: Record<string, number> = {
        "M61_75": 92,
        "M62_76": 137,
        "M82_90": 160,
        "M51B1_37": 65,
        "Shot_Mk8_17pdr": 163,
        "Pzgr_37_PaK36": 40,
        "M81A1_40": 49,
    };
    const expected_1000m_at_2000: Record<string, number> = {
        "M61_75": 76,
        "M62_76": 125,
        "M82_90": 147,
        "M51B1_37": 53,
        "Shot_Mk8_17pdr": 150,
        "Pzgr_37_PaK36": 30,
        "M81A1_40": 42,
    };

    for (let i = 0; i < NORMALIZED_AP_ROWS.length; i++) {
        const name = NORMALIZED_AP_ROWS[i];
        const row = projectile_by_name(name);
        assert.ok(row, name);
        assert_monotonic(row);
        assert.ok(row["1000"] <= row["0"], name + " 500 m figure");
        assert.ok(row["2000"] <= row["1000"], name + " 1000 m figure");
        if (name in expected_500m_at_1000) {
            assert.equal(row["1000"], expected_500m_at_1000[name], name);
        }
        if (name in expected_1000m_at_2000) {
            assert.equal(row["2000"], expected_1000m_at_2000[name], name);
        }
    }
});

test("already compliant 0_not_finished AP rows keep the finished cannon range convention", () => {
    const l70 = projectile_by_name("PzGr39_75_L70");
    const l55 = projectile_by_name("PzGr43_128_L55");
    const br540 = projectile_by_name("BR_540_152");
    const m112 = projectile_by_name("M112_155");

    assert.equal(l70["0"], 165);
    assert.equal(l70["500"], 165);
    assert.equal(l70["1000"], 149);
    assert.equal(l70["2000"], 134);
    assert.equal(l55["0"], 272);
    assert.equal(l55["1000"], 250);
    assert.equal(l55["2000"], 230);
    assert.equal(br540["0"], 124);
    assert.equal(br540["500"], 124);
    assert.equal(br540["2000"], 95);
    assert.equal(m112["2000"], 155);

    for (let i = 0; i < ALREADY_COMPLIANT_AP_ROWS.length; i++) {
        assert_monotonic(projectile_by_name(ALREADY_COMPLIANT_AP_ROWS[i]));
    }
});

test("newly added HEAT rows stay constant across range columns", () => {
    const heat_names = [
        "BP_460A_122",
        "Igr_39_HlA_150",
        "42M_75_HEAT",
        "42M_105_HEAT",
        "M66_75_HEAT",
    ];
    for (let i = 0; i < heat_names.length; i++) {
        const row = projectile_by_name(heat_names[i]);
        assert.ok(row, heat_names[i]);
        for (let c = 0; c < RANGE_COLUMNS.length; c++) {
            assert.equal(row[RANGE_COLUMNS[c]], row["0"], heat_names[i]);
        }
    }
});
