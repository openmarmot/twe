/**
 * After the tanks run dry the engine burns only its internal reservoir.
 * 0.01 L stalls in about 3 s at full throttle and about 10 s at idle,
 * instead of running on for 30-100 s.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIEngine } from "../code/ai/ai_engine.js";

const DT = 0.05;

function make_running_engine(throttle_control: number): AIEngine {
    const owner = {
        world: {
            time_passed_seconds: DT,
        },
    };
    const engine = new AIEngine(owner);
    engine.engine_on = true;
    engine.throttle_control = throttle_control;
    return engine;
}

function run_for(engine: AIEngine, seconds: number): void {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) {
        if (!engine.engine_on) {
            return;
        }
        engine.consume_fuel();
    }
}

function stall_time(engine: AIEngine, max_seconds: number): number {
    let elapsed = 0;
    while (engine.engine_on && elapsed < max_seconds) {
        engine.consume_fuel();
        elapsed += DT;
    }
    return elapsed;
}

test("engine fuel reservoir is 0.01 L", () => {
    const engine = make_running_engine(1);
    assert.equal(engine.fuel_reservoir, 0.01);
});

test("empty-tank engine stalls after about 3 seconds at full throttle", () => {
    const engine = make_running_engine(1);
    assert.equal(engine.fuel_consumption_rate, 0.003);

    // 0.003 L/s * 3 s = 0.009 L, still inside the 0.01 L reservoir
    run_for(engine, 3);
    assert.equal(engine.engine_on, true);

    const extra = stall_time(engine, 10);
    assert.equal(engine.engine_on, false);
    const stalled_at = 3 + extra;
    assert.ok(stalled_at > 3 && stalled_at < 4, "stalled at " + stalled_at + " s");

    // the old 0.1 L reservoir kept a dry engine running past 30 s
    const long_run = make_running_engine(1);
    run_for(long_run, 30);
    assert.equal(long_run.engine_on, false);
});

test("empty-tank engine stalls after about 10 seconds at idle", () => {
    const engine = make_running_engine(0);
    assert.equal(engine.idle_fuel_consumption_rate, 0.001);

    // 0.001 L/s * 10 s = 0.01 L, and shutdown waits until consumed > reservoir
    run_for(engine, 10);
    assert.equal(engine.engine_on, true);

    const extra = stall_time(engine, 10);
    assert.equal(engine.engine_on, false);
    const stalled_at = 10 + extra;
    assert.ok(stalled_at > 10 && stalled_at < 11, "stalled at " + stalled_at + " s");

    const long_run = make_running_engine(0);
    run_for(long_run, 30);
    assert.equal(long_run.engine_on, false);
});
