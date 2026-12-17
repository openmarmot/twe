/**
 * Fixes for regress_to_zero (#243), optic dispersion (#244),
 * and penetration at max distance (#246).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIOptic } from "../code/ai/ai_optic.js";
import * as log from "../code/engine/log.js";
import { regress_to_zero } from "../code/engine/math_2d.js";
import * as penetration from "../code/engine/penetration_calculator.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

test("regress_to_zero clamps a step that would cross zero", () => {
    assert.equal(regress_to_zero(-0.1, 1), 0);
    assert.equal(regress_to_zero(0.1, 1), 0);
    assert.equal(regress_to_zero(-0.04, 0), 0);
    assert.equal(regress_to_zero(0.04, 0), 0);
    assert.equal(regress_to_zero(0, 5), 0);
});

test("regress_to_zero keeps the sign when the step stays outside the dead zone", () => {
    assert.equal(regress_to_zero(-1, 0.25), -0.75);
    assert.equal(regress_to_zero(1, 0.25), 0.75);
    assert.equal(regress_to_zero(-0.05, 0), -0.05);
    assert.equal(regress_to_zero(0.05, 0), 0.05);
    assert.equal(regress_to_zero(-0.1, 0.04), -0.06);
    assert.equal(regress_to_zero(0.1, 0.04), 0.06);
});

test("default AIOptic dispersion is neutral at long range", () => {
    const optic = new AIOptic(null);
    assert.equal(optic.magnification, 0);
    assert.equal(optic.optical_quality, 0);
    assert.equal(optic.get_effective_power(), 0);
    assert.equal(optic.get_dispersion_multiplier(500), 1.0);
    assert.equal(optic.get_dispersion_multiplier(1000), 1.0);
    assert.equal(Number.isFinite(optic.get_dispersion_multiplier(500)), true);
    assert.equal(Number.isFinite(optic.get_dispersion_multiplier(1000)), true);
});

test("dispersion multiplier stays finite for the other zero-power edges", () => {
    const unset = new AIOptic(null);
    unset.close_range_penalty = 2;
    // close range floors magnification at 1, so magnification 0 does not divide by zero
    assert.equal(unset.get_dispersion_multiplier(0), 9);
    assert.equal(unset.get_dispersion_multiplier(499), 9);

    const quality_zero = new AIOptic(null);
    quality_zero.magnification = 4;
    quality_zero.optical_quality = 0;
    assert.equal(quality_zero.get_dispersion_multiplier(800), 1.0);

    const mag_zero = new AIOptic(null);
    mag_zero.magnification = 0;
    mag_zero.optical_quality = 2;
    assert.equal(mag_zero.get_dispersion_multiplier(800), 1.0);

    const negative = new AIOptic(null);
    negative.magnification = -2;
    negative.optical_quality = 1;
    assert.equal(negative.get_dispersion_multiplier(500), 1.0);

    const good = new AIOptic(null);
    good.magnification = 4;
    good.optical_quality = 1;
    assert.equal(good.get_dispersion_multiplier(1000), 0.75);

    const strong = new AIOptic(null);
    strong.magnification = 8;
    strong.optical_quality = 1;
    assert.equal(strong.get_dispersion_multiplier(1000), 0.5);
});

function penetration_at(distance: number): [boolean, number, number, string] {
    const projectile = {
        ai: {
            projectile_type: "9mm_124",
            flightTime: 1,
            maxTime: 2,
        },
    };
    return penetration.calculate_penetration(projectile, distance, "steel", [30, 0, 0], "front", 180);
}

test("calculate_penetration uses the 5000 m column at and past max distance", () => {
    const row = penetration.projectile_data["9mm_124"];
    assert.equal(row["0"], 3);
    assert.equal(row["500"], 2);
    assert.equal(row["4500"], 0);
    assert.equal(row["5000"], 0);
    assert.equal(Object.prototype.hasOwnProperty.call(row, "5500"), false);

    assert.deepEqual(penetration_at(0), [false, 3, 30, ""]);
    assert.deepEqual(penetration_at(250), [false, 2.5, 30, ""]);
    assert.deepEqual(penetration_at(4999), [false, 0, 30, ""]);
    assert.deepEqual(penetration_at(5000), [false, 0, 30, ""]);
    assert.deepEqual(penetration_at(6000), [false, 0, 30, ""]);
});
