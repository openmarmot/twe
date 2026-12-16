/**
 * TypeScript checks that do not compare against a Python fixture.
 *
 * py_round's fast path stays aligned with the exact rounder. float("inf")
 * is a real upper bound for closest-target search. str(round()) keeps an
 * int as an int and prints a whole float with .0.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import * as random from "../code/ts_compat/random.js";
import { py_round, py_round_exact } from "../code/ts_compat/python_semantics.js";
import { py_float, py_is_float_field, py_mark_float, py_str_num, py_str_round } from "../code/ts_compat/py_runtime.js";

test("py_round fast path matches exact path", () => {
    const ties = [2.675, 0.125, 1.005, 2.5, -2.5, 0.285, 1e16, 1e20, 1e-10, 5e-7, -1.005, 123456789.125];
    for (const value of ties) {
        for (const digits of [0, 1, 2, 3, 6]) {
            assert.ok(
                Object.is(py_round(value, digits), py_round_exact(value, digits)),
                value + " ndigits " + digits
            );
        }
    }
    random.seed(1);
    let mismatches = 0;
    let first = "";
    for (let i = 0; i < 1000000; i++) {
        const magnitude = random.randint(-8, 8);
        const x = (random.random() - 0.5) * (10 ** magnitude);
        const digits = i % 9;
        const fast = py_round(x, digits);
        const exact = py_round_exact(x, digits);
        if (!Object.is(fast, exact)) {
            mismatches += 1;
            if (first === "") {
                first = x + " ndigits " + digits + " fast " + fast + " exact " + exact;
            }
        }
    }
    assert.equal(mismatches, 0, first);
});

test("float('inf') is a real upper bound for closest-target search", () => {
    // evaluate_targets starts closest_distance at float("inf"). Number("inf")
    // is NaN, and every distance comparison against NaN is false, so the
    // closest object stayed null and a squad leader with live targets never
    // switched to task_engage_enemy.
    assert.equal(py_float("inf"), Infinity);
    assert.equal(py_float("+inf"), Infinity);
    assert.equal(py_float("infinity"), Infinity);
    assert.equal(py_float("+infinity"), Infinity);
    assert.equal(py_float("-inf"), -Infinity);
    assert.equal(py_float("-infinity"), -Infinity);
    assert.equal(py_float("INF"), Infinity);
    assert.equal(Number.isNaN(py_float("nan")), true);
    assert.equal(Number.isNaN(py_float("+nan")), true);
    assert.equal(Number.isNaN(py_float("-nan")), true);
    let closest_distance = py_float("inf");
    let closest: number | null = null;
    for (const d of [300.1, 225.76, 400]) {
        if (d < closest_distance) {
            closest_distance = d;
            closest = d;
        }
    }
    assert.equal(closest, 225.76);
});

test("str(round()) keeps an int and prints a whole float with .0", () => {
    assert.equal(py_str_round(100, 1, false), "100");
    assert.equal(py_str_round(0, 1, false), "0");
    assert.equal(py_str_round(55, 2, false), "55");
    assert.equal(py_str_round(100, 1, true), "100.0");
    assert.equal(py_str_round(0, 1, true), "0.0");
    assert.equal(py_str_round(100.04, 1), "100.0");
    assert.equal(py_str_round(100.06, 1), "100.1");
    assert.equal(py_str_num(100, false), "100");
    assert.equal(py_str_num(100, true), "100.0");
    assert.equal(py_str_num(87.4, false), "87.4");
    const soldier: any = { blood_pressure: 100, hunger: 0 };
    assert.equal(py_is_float_field(soldier, "blood_pressure"), false);
    assert.equal(py_str_round(soldier.blood_pressure, 1, py_is_float_field(soldier, "blood_pressure")), "100");
    soldier.hunger += 0.1 * 0.05;
    py_mark_float(soldier, "hunger");
    assert.equal(py_str_round(soldier.hunger, 1, py_is_float_field(soldier, "hunger")), "0.0");
});
