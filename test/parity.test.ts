/**
 * Compare the TypeScript ports to fixtures produced by the Python sources.
 * Floats match within a small tolerance because sin/cos can differ by an ulp.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIBattery } from "../code/ai/ai_battery.js";
import { AIConsumable } from "../code/ai/ai_consumable.js";
import { AIContainer } from "../code/ai/ai_container.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import { AIMagazine } from "../code/ai/ai_magazine.js";
import { AIMedical } from "../code/ai/ai_medical.js";
import { AINone } from "../code/ai/ai_none.js";
import { AIOptic } from "../code/ai/ai_optic.js";
import { AIWearable } from "../code/ai/ai_wearable.js";
import { AIWheel } from "../code/ai/ai_wheel.js";
import * as battlegroup from "../code/engine/battlegroup_generator.js";
import { FireMission } from "../code/engine/fire_mission.js";
import * as global_finance from "../code/engine/global_finance.js";
import { HitData } from "../code/engine/hit_data.js";
import * as log from "../code/engine/log.js";
import { MapObject } from "../code/engine/map_object.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as name_gen from "../code/engine/name_gen.js";
import { OBJECT_REGISTRY, register_object } from "../code/engine/object_registry.js";
import * as penetration from "../code/engine/penetration_calculator.js";
import { TacticalOrder } from "../code/engine/tactical_order.js";
import { VehicleOrder } from "../code/engine/vehicle_order.js";
import { VehicleRole } from "../code/engine/vehicle_role.js";
import * as world_builder from "../code/engine/world_builder.js";
import { WorldObject } from "../code/engine/world_object.js";
import * as world_radio from "../code/engine/world_radio.js";
import { copy, deepcopy } from "../code/ts_compat/copy.js";
import * as random from "../code/ts_compat/random.js";
import { PyRange, py_floordiv, py_int, py_mod, py_round, py_round_exact, py_round_int } from "../code/ts_compat/python_semantics.js";
import { py_float, py_is_float_field, py_mark_float, py_str_num, py_str_round } from "../code/ts_compat/py_runtime.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(fs.readFileSync("test/fixtures/parity.json", "utf8"));

const CALLS: Record<string, any> = {
    "math_2d.calculate_acceleration": math_2d.calculate_acceleration,
    "math_2d.get_distance": math_2d.get_distance,
    "math_2d.segment_intersects_circle": math_2d.segment_intersects_circle,
    "math_2d.get_column_coords": math_2d.get_column_coords,
    "math_2d.get_grid_coords": math_2d.get_grid_coords,
    "math_2d.get_heading_vector": math_2d.get_heading_vector,
    "math_2d.get_heading_from_rotation": math_2d.get_heading_from_rotation,
    "math_2d.get_normalized": math_2d.get_normalized,
    "math_2d.get_normalized_angle": math_2d.get_normalized_angle,
    "math_2d.get_optimal_column_count": math_2d.get_optimal_column_count,
    "math_2d.get_rotation": math_2d.get_rotation,
    "math_2d.get_round_vector_2": math_2d.get_round_vector_2,
    "math_2d.get_transfer_results": math_2d.get_transfer_results,
    "math_2d.get_vector_addition": math_2d.get_vector_addition,
    "math_2d.get_vector_length": math_2d.get_vector_length,
    "math_2d.get_vector_rotation": math_2d.get_vector_rotation,
    "math_2d.moveAlongVector": math_2d.moveAlongVector,
    "math_2d.moveTowardsTarget": math_2d.moveTowardsTarget,
    "math_2d.randomize_coordinates": math_2d.randomize_coordinates,
    "math_2d.regress_to_zero": math_2d.regress_to_zero,
    "math_2d.calculate_relative_position": math_2d.calculate_relative_position,
    "math_2d.calculate_offset_coords_and_rotation": math_2d.calculate_offset_coords_and_rotation,
    "math_2d.calculate_hit_side": math_2d.calculate_hit_side,
    "math_2d._aabb_entry_side": math_2d._aabb_entry_side,
    "math_2d.get_random_constrained_coords_v2": math_2d.get_random_constrained_coords_v2,
    "name_gen.generate_names": name_gen.generate_names,
    "penetration.plate_throws_fragments": penetration.plate_throws_fragments,
    "penetration.overmatch_ratio": penetration.overmatch_ratio,
    "penetration.join_hit_result": penetration.join_hit_result,
    "penetration.bursts_on_contact": penetration.bursts_on_contact,
    "penetration.evaluate_spaced_armor": penetration.evaluate_spaced_armor,
    "penetration.perforation_fragment_attempts": penetration.perforation_fragment_attempts,
    "penetration.calculate_penetration": penetration.calculate_penetration,
    "penetration.projectile_diameter": penetration.projectile_diameter,
    "penetration.is_internal_burst": penetration.is_internal_burst,
    "penetration.is_explosive": penetration.is_explosive,
    "penetration.check_passthrough": penetration.check_passthrough,
    "world_builder.spawn_object": world_builder.spawn_object,
    "math_2d.checkCollisionCircleOneResult": math_2d.checkCollisionCircleOneResult,
    "math_2d.checkCollisionCircleCoordsAllResults": math_2d.checkCollisionCircleCoordsAllResults,
    "math_2d.get_collision_half_extents": math_2d.get_collision_half_extents,
    "math_2d.check_collision_bounding_circles": math_2d.check_collision_bounding_circles,
    "math_2d.randomize_position_and_rotation": math_2d.randomize_position_and_rotation,
    "battlegroup.get_camo_base_name": battlegroup.get_camo_base_name,
    "battlegroup.get_camo_groups": battlegroup.get_camo_groups,
    "battlegroup.related_squad_names": battlegroup.related_squad_names,
    "battlegroup.pick_camo_variant": battlegroup.pick_camo_variant,
    "battlegroup.command_squad_limit": battlegroup.command_squad_limit,
    "battlegroup.count_squads_of_type": battlegroup.count_squads_of_type,
    "battlegroup.count_related_squads": battlegroup.count_related_squads,
    "battlegroup.min_slot_cost": battlegroup.min_slot_cost,
    "battlegroup.accounting_cost": battlegroup.accounting_cost,
    "battlegroup.name_share_for_type": battlegroup.name_share_for_type,
    "battlegroup.category_budget_floor": battlegroup.category_budget_floor,
    "battlegroup.roll_category_budgets": battlegroup.roll_category_budgets,
    "battlegroup.soviet_advantage_percent_range": battlegroup.soviet_advantage_percent_range,
    "battlegroup.roll_soviet_budget": battlegroup.roll_soviet_budget,
    "battlegroup.create_random_battlegroup": battlegroup.create_random_battlegroup,
    "py.round": py_round,
    "py.round_int": py_round_int,
    "py.mod": py_mod,
    "py.floordiv": py_floordiv,
    "py.int": py_int,
};

const CLASSES: Record<string, any> = {
    "tactical_order.TacticalOrder": TacticalOrder,
    "vehicle_order.VehicleOrder": VehicleOrder,
    "vehicle_role.VehicleRole": VehicleRole,
    "fire_mission.FireMission": FireMission,
    "map_object.MapObject": MapObject,
    "hit_data.HitData": HitData,
    "ai_none.AINone": AINone,
    "ai_consumable.AIConsumable": AIConsumable,
    "ai_medical.AIMedical": AIMedical,
    "ai_wearable.AIWearable": AIWearable,
    "ai_magazine.AIMagazine": AIMagazine,
    "ai_wheel.AIWheel": AIWheel,
    "ai_battery.AIBattery": AIBattery,
    "ai_optic.AIOptic": AIOptic,
    "ai_container.AIContainer": AIContainer,
};

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
        return true;
    }
    const diff = Math.abs(actual - expected);
    const scale = Math.max(Math.abs(actual), Math.abs(expected), 1);
    return diff <= 1e-6 || diff <= 1e-9 * scale;
}

function toPlain(value: any): any {
    if (value === null || value === undefined || typeof value !== "object") {
        return value;
    }
    if (Array.isArray(value)) {
        return value.map(toPlain);
    }
    const out: Record<string, any> = {};
    for (const key of Object.keys(value)) {
        out[key] = toPlain(value[key]);
    }
    return out;
}

function deepEqual(actual: any, expected: any, path: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", path);
        assert.ok(near(actual, expected), path + " " + actual + " vs " + expected);
        return;
    }
    if (Array.isArray(expected)) {
        assert.ok(Array.isArray(actual), path + " expected array");
        assert.equal(actual.length, expected.length, path + " length");
        for (let i = 0; i < expected.length; i++) {
            deepEqual(actual[i], expected[i], path + "[" + i + "]");
        }
        return;
    }
    if (expected !== null && typeof expected === "object") {
        const plain = toPlain(actual);
        const actualKeys = Object.keys(plain).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, path + " keys");
        for (const key of expectedKeys) {
            deepEqual(plain[key], expected[key], path + "." + key);
        }
        return;
    }
    assert.deepEqual(actual, expected, path);
}

function resolve(value: any, refs: Record<string, any>): any {
    if (value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 1 && Object.prototype.hasOwnProperty.call(value, "$ref")) {
        return refs[value["$ref"]];
    }
    if (Array.isArray(value)) {
        return value.map((item) => resolve(item, refs));
    }
    if (value !== null && typeof value === "object") {
        const boxed: Record<string, any> = {};
        for (const key of Object.keys(value)) {
            boxed[key] = resolve(value[key], refs);
        }
        return boxed;
    }
    return value;
}

function buildRefs(spec: any): Record<string, any> {
    const refs: Record<string, any> = {};
    if (!spec) {
        return refs;
    }
    for (const name of Object.keys(spec)) {
        refs[name] = resolve(spec[name], refs);
    }
    return refs;
}

function replaceList(target: any[], source: any[]): void {
    target.length = 0;
    for (const item of source) {
        target.push(item);
    }
}

class Recorder {
    ai: any;
    messages: string[];

    constructor() {
        this.ai = this;
        this.messages = [];
    }

    receive_message(message: string): void {
        this.messages.push(message);
    }
}

function runRandomStep(step: any): any {
    random.seed(step.seed);
    if (step.op === "random") {
        const out = [];
        for (let i = 0; i < step.n; i++) {
            out.push(random.random());
        }
        return out;
    }
    if (step.op === "randint") {
        const out = [];
        for (let i = 0; i < step.n; i++) {
            out.push(random.randint(step.a, step.b));
        }
        return out;
    }
    if (step.op === "uniform") {
        const out = [];
        for (let i = 0; i < step.n; i++) {
            out.push(random.uniform(step.a, step.b));
        }
        return out;
    }
    if (step.op === "choice") {
        const out = [];
        for (let i = 0; i < step.n; i++) {
            out.push(random.choice(step.seq));
        }
        return out;
    }
    if (step.op === "shuffle") {
        const xs = step.seq.slice();
        random.shuffle(xs);
        return xs;
    }
    if (step.op === "sample") {
        return random.sample(step.seq.slice(), step.k);
    }
    if (step.op === "sample_range") {
        return random.sample(new PyRange(0, step.n, 1), step.k);
    }
    if (step.op === "choices") {
        return random.choices(step.seq, step.weights, null, step.k);
    }
    if (step.op === "gauss") {
        const out = [];
        for (let i = 0; i < step.n; i++) {
            out.push(random.gauss(0, 1));
        }
        return out;
    }
    if (step.op === "bits") {
        return step.ks.map((k: number) => random.getrandbits(k));
    }
    throw new Error("unknown random op " + step.op);
}

function runCase(c: any, index: number): void {
    const label = index + " " + (c.type || "") + " " + (c.fn || c.class || "");
    if (c.type === "call") {
        if (c.seed !== null && c.seed !== undefined) {
            random.seed(c.seed);
        }
        const fn = CALLS[c.fn];
        assert.ok(fn, "no function " + c.fn);
        deepEqual(fn(...c.args), c.result, label);
        return;
    }
    if (c.type === "call_refs") {
        const refs = buildRefs(c.refs);
        const args = c.args.map((arg: any) => resolve(arg, refs));
        if (c.seed !== null && c.seed !== undefined) {
            random.seed(c.seed);
        }
        const fn = CALLS[c.fn];
        if (c.throws) {
            assert.throws(
                () => fn(...args),
                (err: any) => err && (err.name === c.throws || err.kind === c.throws),
                label
            );
            return;
        }
        const returned = fn(...args);
        const actual = c.result_from_ref ? refs[c.result_from_ref] : returned;
        deepEqual(actual, c.result, label);
        return;
    }
    if (c.type === "random_script") {
        c.steps.forEach((step: any, stepIndex: number) => {
            deepEqual(runRandomStep(step), step.result, "random " + step.op + " " + stepIndex);
        });
        return;
    }
    if (c.type === "py_int") {
        if (c.error) {
            assert.throws(() => py_int(c.value), label);
        } else {
            assert.equal(py_int(c.value), c.result, label);
        }
        return;
    }
    if (c.type === "object_script") {
        const refs = buildRefs(c.refs);
        const args = (c.args || []).map((arg: any) => resolve(arg, refs));
        const run = () => {
            const obj = new CLASSES[c.class](...args);
            for (const step of c.steps || []) {
                if (step.op === "call") {
                    obj[step.method](...(step.args || []).map((arg: any) => resolve(arg, refs)));
                } else if (step.op === "set") {
                    for (const key of Object.keys(step.values)) {
                        obj[key] = resolve(step.values[key], refs);
                    }
                } else if (step.op === "mutate") {
                    const target = step.ref ? refs[step.ref] : obj;
                    if (step.index !== undefined) {
                        target[step.index] = step.value;
                    } else {
                        target[step.attr] = step.value;
                    }
                } else {
                    throw new Error(step.op);
                }
            }
            return obj;
        };
        if (c.error) {
            assert.throws(run, (err: any) => err && (err.name === c.error || err.kind === c.error), label);
        } else {
            deepEqual(run(), c.result, label);
        }
        return;
    }
    if (c.type === "optic_numbers") {
        const optic = new AIOptic(null);
        optic.magnification = 4;
        optic.optical_quality = 1.2;
        optic.close_range_penalty = 0.25;
        const saved = [
            optic.get_effective_power(),
            optic.get_dispersion_multiplier(100),
            optic.get_dispersion_multiplier(499),
            optic.get_dispersion_multiplier(500),
            optic.get_dispersion_multiplier(1200),
        ];
        deepEqual(saved, c.saved, label);
        return;
    }
    if (c.type === "container_remove") {
        const owner = { name: "can", world_coords: [1, 2], world: { time_passed_seconds: 0.25 } };
        const container = new AIContainer(owner);
        const item: any = { is_liquid: false, is_solid: true, name: "spanner", world_coords: [0, 0] };
        container.event_add_inventory(item);
        container.event_remove_inventory(item);
        assert.equal(container.inventory.length, c.inventory_len, label);
        deepEqual(item.world_coords, c.item_coords, label + " coords");
        deepEqual(owner.world_coords, c.owner_coords, label + " owner");
        return;
    }
    if (c.type === "name_pool") {
        random.seed(c.seed);
        replaceList(name_gen.german_names, c.german);
        replaceList(name_gen.soviet_names, c.soviet);
        replaceList(name_gen.polish_names, c.polish);
        replaceList(name_gen.german_draw, []);
        replaceList(name_gen.soviet_draw, []);
        replaceList(name_gen.polish_draw, []);
        const got = c.calls.map((ethnicity: string) => name_gen.get_name(ethnicity));
        deepEqual(got, c.result, label);
        return;
    }
    if (c.type === "world_radio") {
        world_radio.reset_world_radio();
        const radio_a = new Recorder();
        const radio_b = new Recorder();
        world_radio.add_radio(100, radio_a);
        world_radio.add_radio(100, radio_b);
        world_radio.send_message(100, "both");
        world_radio.add_radio(200, radio_a);
        world_radio.send_message(100, "only-b");
        world_radio.send_message(200, "only-a");
        world_radio.remove_radio(radio_b);
        world_radio.send_message(100, "nobody");
        assert.deepEqual(radio_a.messages, c.a, label + " a");
        assert.deepEqual(radio_b.messages, c.b, label + " b");
        const lengths: Record<string, number> = {};
        for (const key of Object.keys(world_radio.channels)) {
            lengths[key] = world_radio.channels[key].length;
        }
        assert.deepEqual(lengths, c.channels_after, label + " channels");
        return;
    }
    if (c.type === "log_add") {
        log.data_log.length = 0;
        log.add_data(c.classification, c.data, c.print);
        deepEqual(log.data_log[log.data_log.length - 1], c.result, label);
        return;
    }
    if (c.type === "csv") {
        assert.equal(log.csv_string(c.rows), c.expected, label);
        return;
    }
    if (c.type === "registry") {
        const marker = function () { return 1; };
        const wrapped = register_object(c.key)(marker);
        assert.equal(wrapped === marker, c.returned_same, label);
        assert.equal(OBJECT_REGISTRY[c.key] === marker, c.stored, label);
        return;
    }
    if (c.type === "constants") {
        deepEqual(global_finance.currencies, c.currencies, "currencies");
        deepEqual(global_finance.commodities, c.commodities, "commodities");
        deepEqual(math_2d.GRAVITY, c.GRAVITY, "GRAVITY");
        return;
    }
    if (c.type === "bg_constants") {
        deepEqual(battlegroup.category_share, c.category_share, "category_share");
        deepEqual(battlegroup.category_share_fuzz, c.category_share_fuzz, "fuzz");
        const soviet: Record<string, number[]> = {};
        for (const key of Object.keys(battlegroup.soviet_advantage_percent)) {
            soviet[key] = battlegroup.soviet_advantage_percent[key as any];
        }
        deepEqual(soviet, c.soviet_advantage_percent, "soviet");
        assert.equal(battlegroup.towed_gun_limit, c.towed_gun_limit);
        deepEqual(battlegroup.vehicle_squad_types, c.vehicle_squad_types, "vehicles");
        deepEqual(battlegroup.cheap_slot_types, c.cheap_slot_types, "cheap");
        deepEqual(battlegroup.gun_squad_types, c.gun_squad_types, "guns");
        deepEqual(battlegroup.towed_gun_types, c.towed_gun_types, "towed");
        return;
    }
    if (c.type === "enum") {
        for (const pair of c.result) {
            const member = (VehicleCrewAction as any)[pair[0]];
            assert.ok(member, pair[0]);
            assert.equal(member.name, pair[0]);
            assert.equal(member.value, pair[1]);
        }
        assert.ok(c.result.length > 20, label);
        return;
    }
    if (c.type === "deepcopy") {
        const original: any = [[1, [2, 3]], { k: [4] }];
        const cloned = deepcopy(original);
        original[0][1][0] = 99;
        original[1]["k"].push(5);
        deepEqual(cloned, c.result, label);
        return;
    }
    if (c.type === "projectile_row") {
        const row = penetration.projectile_data[c.name];
        assert.equal(row.diameter, c.diameter, label);
        assert.equal(row.contact_effect, c.contact_effect, label);
        assert.equal(row["0"], c.zero, label);
        assert.equal(row["500"], c.at_500, label);
        assert.equal(row["5000"], c.at_5000, label);
        return;
    }
    if (c.type === "coffee_cycle") {
        const world: any = { add_queue: [], remove_queue: [] };
        random.seed(3);
        const spawned = world_builder.spawn_object(world, [10, 20], "coffee_grinder", false);
        random.seed(4);
        const spawned_live = world_builder.spawn_object(world, [1, 2], "coffee_grinder", true);
        random.seed(11);
        const grinder = world_builder.spawn_object(world, [8, 9], "coffee_grinder", false);
        const beans = { name: "coffee_beans", volume: 1.5, weight: 0.2 };
        random.seed(12);
        const ground = grinder.ai.grind(beans);
        const unknown = grinder.ai.grind({ name: "rock" });
        function snap(obj: any): any {
            return {
                name: obj.name,
                rotation_angle: obj.rotation_angle,
                world_builder_identity: obj.world_builder_identity,
                world_coords: obj.world_coords.slice(),
                no_update: obj.no_update,
                minimum_visible_scale: obj.minimum_visible_scale,
                render_level: obj.render_level,
                volume: obj.volume,
                weight: obj.weight,
            };
        }
        deepEqual(snap(spawned), c.spawned, label + " spawned");
        assert.equal(world.add_queue.length, c.live_queue, label + " queue");
        assert.equal(spawned_live.rotation_angle, c.live_rotation, label + " live");
        deepEqual(snap(ground), c.ground, label + " ground");
        assert.equal(unknown === null, c.unknown_is_null, label + " unknown");
        assert.equal(typeof OBJECT_REGISTRY["coffee_grinder"], "function", label);
        assert.equal(typeof OBJECT_REGISTRY["ground_coffee"], "function", label);
        assert.equal(world_builder._cycle_ai_coffee_grinder().name, "AICoffeeGrinder", label);
        return;
    }
    if (c.type === "world_object_physics") {
        const wob = new WorldObject(null, ["img"], AINone);
        wob.altitude = 250;
        wob.world = { time_passed_seconds: 0.5 };
        wob.update();
        assert.equal(wob.altitude, c.altitude, label);
        assert.equal(wob.render_level, c.render_level, label);
        deepEqual(wob.scale_modifier, c.scale_modifier, label);
        assert.equal(wob.reset_image, c.reset_image, label);
        return;
    }
    if (c.type === "copy_shallow") {
        const original: any = [[1, [2, 3]], { k: [4] }];
        original[0][1][0] = 99;
        original[1]["k"].push(5);
        const shallow = copy(original);
        original.push("tail");
        assert.equal(shallow[0] === original[0], c.shared_inner, label);
        assert.equal(shallow.length, c.length, label);
        return;
    }
    throw new Error("unknown case " + label);
}

test("python/ts parity", () => {
    const failures: string[] = [];
    fixture.cases.forEach((c: any, index: number) => {
        try {
            runCase(c, index);
        } catch (err: any) {
            failures.push((err && err.message) ? err.message : String(err));
        }
    });
    if (failures.length) {
        const shown = failures.slice(0, 12).join("\n---\n");
        throw new Error(failures.length + " case(s) failed\n" + shown);
    }
});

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
