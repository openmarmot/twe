/**
 * Airport map generation: three Eastern Front field types, dumps,
 * capturable areas, and solid-object clearance.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import {
    collect_airport_boxes,
    generate_map_area_airport,
    pick_airfield_type,
    sprite_plus_y_world,
} from "../code/engine/airport_layout.js";
import { scenario_data } from "../code/data/game_data.js";
import * as world_builder from "../code/engine/world_builder.js";
import { World } from "../code/engine/world.js";
import { World_Menu } from "../code/engine/world_menu.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as random from "../code/ts_compat/random.js";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const GRASS = new Set(["airfield_grass", "airfield_grass_b", "airfield_grass_c"]);
const TRACK = new Set([
    "airfield_worn_track", "airfield_worn_track_b", "airfield_worn_track_c",
]);
const GRAVEL = new Set(["airfield_gravel", "airfield_gravel_b", "airfield_gravel_c"]);
const SOLID = [
    "hangar", "hangar_camo", "field_hangar_wooden", "tent_hangar",
    "wooden_barracks_hut", "flight_control_hut", "control_building_brick",
    "turf_dugout", "soviet_log_shelter", "revetment_fighter", "revetment_twin",
    "flak_pit_light", "flak_pit_heavy", "windsock", "barbed_wire_fence",
];
const SOLID_RADIUS: Record<string, number> = {
    "hangar": 400,
    "hangar_camo": 400,
    "field_hangar_wooden": 600,
    "tent_hangar": 300,
    "wooden_barracks_hut": 380,
    "flight_control_hut": 200,
    "control_building_brick": 280,
    "turf_dugout": 110,
    "soviet_log_shelter": 210,
    "revetment_fighter": 300,
    "revetment_twin": 480,
    "flak_pit_light": 120,
    "flak_pit_heavy": 200,
    "windsock": 30,
    "barbed_wire_fence": 42,
};

function ids_of(objects: any[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (let i = 0; i < objects.length; i++) {
        const id = objects[i].world_builder_identity;
        counts[id] = (counts[id] || 0) + 1;
    }
    return counts;
}

function count_set(counts: Record<string, number>, ids: Set<string>): number {
    let n = 0;
    for (const id of ids) {
        n += counts[id] || 0;
    }
    return n;
}

function centroid(objects: any[], ids: string[]): number[] | null {
    let x = 0;
    let y = 0;
    let n = 0;
    for (let i = 0; i < objects.length; i++) {
        if (ids.indexOf(objects[i].world_builder_identity) === -1) {
            continue;
        }
        x += objects[i].world_coords[0];
        y += objects[i].world_coords[1];
        n += 1;
    }
    if (n === 0) {
        return null;
    }
    return [x / n, y / n];
}

function assert_solids_clear(objects: any[], label: string): void {
    const solids = [];
    for (let i = 0; i < objects.length; i++) {
        const id = objects[i].world_builder_identity;
        if (SOLID.indexOf(id) === -1) {
            continue;
        }
        solids.push(objects[i]);
    }
    for (let i = 0; i < solids.length; i++) {
        for (let j = i + 1; j < solids.length; j++) {
            const a = solids[i];
            const b = solids[j];
            const ra = SOLID_RADIUS[a.world_builder_identity] || 40;
            const rb = SOLID_RADIUS[b.world_builder_identity] || 40;
            const dx = a.world_coords[0] - b.world_coords[0];
            const dy = a.world_coords[1] - b.world_coords[1];
            const need = ra + rb;
            assert.ok(
                dx * dx + dy * dy >= need * need * 0.72,
                label + " overlap " + a.world_builder_identity
                + " / " + b.world_builder_identity,
            );
        }
    }
}

function assert_mixed_tiles(objects: any[], ids: Set<string>, label: string): void {
    const seen = new Set();
    const rots = new Set();
    for (let i = 0; i < objects.length; i++) {
        const id = objects[i].world_builder_identity;
        if (!ids.has(id)) {
            continue;
        }
        seen.add(id);
        rots.add(objects[i].rotation);
    }
    assert.ok(seen.size >= 2, label + " used a single tile variant");
    assert.ok(rots.size >= 2, label + " used a single tile rotation");
}

test("Airfield scenario and quick battles use an airport without a town", () => {
    const airfield = scenario_data.find((row: any) => row.name === "Airfield");
    assert.ok(airfield);
    assert.equal(airfield.map_areas, "airport");
    const german = world_builder.roll_quick_battle_forces("1");
    assert.ok(Array.isArray(german.map_areas));
});

test("Luftwaffe forward field has grass, worn track, revetments, and no concrete", () => {
    const objects = generate_map_area_airport([0, 0], "airport", "german", "luftwaffe_forward");
    const counts = ids_of(objects);
    assert.equal(counts["concrete_square"] || 0, 0);
    assert.ok(count_set(counts, GRASS) >= 620);
    assert.ok(count_set(counts, TRACK) >= 30);
    assert_mixed_tiles(objects, GRASS, "forward grass");
    const hangars = (counts["field_hangar_wooden"] || 0) + (counts["tent_hangar"] || 0);
    assert.ok(hangars >= 1 && hangars <= 2);
    assert.ok((counts["flight_control_hut"] || 0) >= 1);
    assert.ok((counts["landing_t"] || 0) >= 1);
    assert.ok((counts["windsock"] || 0) >= 1);
    const pens = (counts["revetment_fighter"] || 0) + (counts["revetment_twin"] || 0);
    assert.ok(pens >= 6 && pens <= 12);
    assert.ok((counts["wooden_barracks_hut"] || 0) >= 2);
    assert.ok((counts["flak_pit_light"] || 0) >= 2);
    assert.ok((counts["slit_trench"] || 0) >= 2);
    assert.ok((counts["55_gallon_drum"] || 0) >= 6);
    assert.ok((counts["german_fuel_can"] || 0) >= 10);
    assert.ok((counts["german_mg_ammo_can"] || 0) >= 6);
    assert.ok((counts["bomb_sc250"] || 0) >= 4);
    const areas = objects.filter((o) => o.world_builder_identity === "world_area_airport");
    assert.ok(areas.length >= 4);
    assert_solids_clear(objects, "forward");
    const fuel = centroid(objects, ["55_gallon_drum"]);
    const ammo = centroid(objects, ["bomb_sc250"]);
    const hangar = centroid(objects, ["field_hangar_wooden", "tent_hangar"]);
    assert.ok(fuel && ammo && hangar);
    assert.ok(math_2d.get_distance(fuel, ammo) > 2500);
    assert.ok(math_2d.get_distance(fuel, hangar) > 1200);
    assert.ok(math_2d.get_distance(ammo, hangar) > 1200);
});

test("Fliegerhorst has a paved runway, mixed hangars, wire, and a heavy battery", () => {
    const objects = generate_map_area_airport([0, 0], "airport", "german", "fliegerhorst");
    const counts = ids_of(objects);
    assert.ok((counts["concrete_square"] || 0) >= 80);
    assert.ok(count_set(counts, GRASS) >= 620);
    assert_mixed_tiles(objects, GRASS, "horst grass");
    const hangars = (counts["hangar"] || 0) + (counts["hangar_camo"] || 0)
        + (counts["field_hangar_wooden"] || 0);
    assert.ok(hangars >= 2 && hangars <= 4);
    const hangar_types = ["hangar", "hangar_camo", "field_hangar_wooden"]
        .filter((id) => (counts[id] || 0) > 0);
    assert.ok(hangar_types.length >= 2);
    assert.ok((counts["control_building_brick"] || 0) >= 1);
    assert.ok((counts["barbed_wire_fence"] || 0) >= 20);
    assert.ok((counts["flak_pit_heavy"] || 0) >= 4);
    assert.ok((counts["flak_pit_light"] || 0) >= 2);
    assert.ok((counts["german_fuel_can"] || 0) >= 10);
    assert.ok((counts["german_mg_ammo_can"] || 0) >= 6);
    const pens = (counts["revetment_fighter"] || 0) + (counts["revetment_twin"] || 0);
    assert.ok(pens >= 6);
    const areas = objects.filter((o) => o.world_builder_identity === "world_area_airport");
    assert.ok(areas.length >= 4);
    assert_solids_clear(objects, "horst");
    const fuel = centroid(objects, ["55_gallon_drum"]);
    const ammo = centroid(objects, ["bomb_sc250"]);
    assert.ok(fuel && ammo);
    assert.ok(math_2d.get_distance(fuel, ammo) > 2500);
});

test("Soviet strip has gravel, log shelters, dugouts, and no hangars", () => {
    const objects = generate_map_area_airport([0, 0], "airport", "soviet", "soviet_strip");
    const counts = ids_of(objects);
    assert.equal(counts["concrete_square"] || 0, 0);
    assert.equal(counts["hangar"] || 0, 0);
    assert.equal(counts["field_hangar_wooden"] || 0, 0);
    assert.equal(counts["tent_hangar"] || 0, 0);
    assert.ok(count_set(counts, GRAVEL) >= 80);
    assert.ok(count_set(counts, TRACK) >= 40);
    assert_mixed_tiles(objects, GRAVEL, "soviet gravel");
    assert.ok((counts["soviet_log_shelter"] || 0) >= 4);
    assert.ok((counts["turf_dugout"] || 0) >= 3);
    assert.ok((counts["landing_t"] || 0) >= 1);
    assert.ok((counts["flak_pit_light"] || 0) >= 2);
    const soviet_bombs = (counts["bomb_fab100"] || 0) + (counts["bomb_fab250"] || 0)
        + (counts["bomb_fab500"] || 0);
    assert.ok(soviet_bombs >= 4);
    assert.ok((counts["german_mg_ammo_can"] || 0) >= 4);
    assert.equal(counts["bomb_sc250"] || 0, 0);
    const areas = objects.filter((o) => o.world_builder_identity === "world_area_airport");
    assert.ok(areas.length >= 4);
    assert_solids_clear(objects, "soviet");
});

test("defending faction picks the matching field type", () => {
    assert.equal(pick_airfield_type("soviet"), "soviet_strip");
    const german = new Set();
    for (let i = 0; i < 40; i++) {
        german.add(pick_airfield_type("german"));
        assert.notEqual(pick_airfield_type("german"), "soviet_strip");
    }
    assert.ok(german.has("luftwaffe_forward"));
});

function dirt_road_identity(id: string): boolean {
    return id === "dirt_road" || id === "dirt_road_end" || id === "dirt_road_join"
        || id === "dirt_road_t" || id === "dirt_road_cross";
}

test("every generated airport has a dirt road from the main road to the field", () => {
    const types = ["luftwaffe_forward", "fliegerhorst", "soviet_strip"];
    for (let t = 0; t < types.length; t++) {
      for (let seed = 1; seed <= 50; seed++) {
        random.seed(seed);
        const faction = types[t] === "soviet_strip" ? "soviet" : "german";
        const objects = map_generator.generate_map(["airport"], faction, types[t]);
        const mains = objects.filter((o) =>
            o.world_builder_identity === "main_road"
            || o.world_builder_identity === "main_road_end"
            || o.world_builder_identity === "main_road_t"
            || o.world_builder_identity === "main_road_cross"
        );
        const dirt = objects.filter((o) => dirt_road_identity(o.world_builder_identity));
        assert.ok(mains.length > 0, types[t] + " has no main road");
        assert.ok(dirt.length >= 3, types[t] + " has no dirt access road");
        let start = -1;
        for (let i = 0; i < dirt.length; i++) {
            for (let m = 0; m < mains.length; m++) {
                if (math_2d.get_distance(dirt[i].world_coords, mains[m].world_coords) < 260) {
                    start = i;
                    break;
                }
            }
            if (start >= 0) {
                break;
            }
        }
        assert.ok(start >= 0, types[t] + " dirt road does not meet the main road");
        const seen = new Set<number>();
        const queue = [start];
        seen.add(start);
        while (queue.length > 0) {
            const i = queue.pop() as number;
            for (let j = 0; j < dirt.length; j++) {
                if (seen.has(j)) {
                    continue;
                }
                if (math_2d.get_distance(dirt[i].world_coords, dirt[j].world_coords) < 320) {
                    seen.add(j);
                    queue.push(j);
                }
            }
        }
        const box = collect_airport_boxes(objects)[0];
        let reached = false;
        for (const index of seen) {
            const c = dirt[index].world_coords;
            if (
                c[0] >= box.min_x - 200 && c[0] <= box.max_x + 200
                && c[1] >= box.min_y - 200 && c[1] <= box.max_y + 200
            ) {
                reached = true;
                break;
            }
        }
        assert.equal(reached, true, types[t] + " dirt road does not reach the airfield");
        const landing = objects.filter((o) => {
            const id = o.world_builder_identity;
            return id.startsWith("airfield_") || id === "concrete_square";
        });
        for (const index of seen) {
            for (let i = 0; i < landing.length; i++) {
                const dist = math_2d.get_distance(dirt[index].world_coords, landing[i].world_coords);
                assert.ok(dist > 160, types[t] + " dirt road runs onto the landing ground");
            }
        }
        assert.equal(seen.size, dirt.length, types[t] + " seed " + seed + " dirt road is broken");
      }
    }
});

test("non-airport maps keep the master road layout", () => {
    const expected: Record<string, string> = {
        "[]:1": "32ba27cad13a2efabb61599903ad21490131a51a",
        "[]:2": "32ba27cad13a2efabb61599903ad21490131a51a",
        "[\"rail_yard\"]:1": "32ba27cad13a2efabb61599903ad21490131a51a",
        "[\"rail_yard\"]:2": "32ba27cad13a2efabb61599903ad21490131a51a",
        "[\"town\"]:1": "8992be9b986cde7f86c4b454f8a8778486d17ef4",
        "[\"town\"]:2": "4dc4e942e8a23538715067c22294073c85876927",
        "[\"town\"]:3": "2cb5ac1c71472b54a2d9d8acdd6aa73443f3c241",
    };
    for (const key of Object.keys(expected)) {
        const split = key.lastIndexOf(":");
        const layout = JSON.parse(key.slice(0, split));
        const seed = Number(key.slice(split + 1));
        random.seed(seed);
        const objects = map_generator.generate_map(layout, "german");
        const sig = objects.filter((o) =>
            String(o.world_builder_identity).includes("road")
            || String(o.world_builder_identity).includes("track")
        ).map((o) =>
            o.world_builder_identity + ":" + Math.round(o.world_coords[0]) + ":"
            + Math.round(o.world_coords[1]) + ":" + Math.round(o.rotation)
        ).join("|");
        assert.equal(crypto.createHash("sha1").update(sig).digest("hex"), expected[key], key);
    }
});

test("main road distance from the airfield edge varies across seeds", () => {
    const gaps: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
        random.seed(seed * 19);
        const type = ["luftwaffe_forward", "fliegerhorst", "soviet_strip"][seed % 3];
        const faction = type === "soviet_strip" ? "soviet" : "german";
        const objects = map_generator.generate_map(["airport"], faction, type);
        const box = collect_airport_boxes(objects)[0];
        const mains = objects.filter((o) => o.world_builder_identity === "main_road");
        assert.ok(mains.length > 0);
        const xs = new Set(mains.map((o) => Math.round(o.world_coords[0])));
        let gap = 0;
        if (xs.size === 1) {
            const x = mains[0].world_coords[0];
            gap = x < box.min_x ? box.min_x - x : x - box.max_x;
        } else {
            const y = mains[0].world_coords[1];
            gap = y < box.min_y ? box.min_y - y : y - box.max_y;
        }
        assert.ok(gap > 200, "main road crosses the airfield keep-out on seed " + seed);
        gaps.push(gap);
    }
    const snapped = gaps.filter((gap) => Math.abs(gap - 297) < 8).length;
    assert.ok(snapped <= 2, "main road still hugs the keep-out edge: " + gaps.map((g) => Math.round(g)).join(","));
    assert.ok(Math.max(...gaps) - Math.min(...gaps) > 1500, "airfield-to-road gaps barely vary");
});

test("airport centers and runway headings vary and stay inside the map", () => {
    const xs: number[] = [];
    const ys: number[] = [];
    const headings = new Set<number>();
    const map_half = 24000;
    for (let seed = 1; seed <= 36; seed++) {
        random.seed(seed * 31);
        const objects = map_generator.generate_map(["airport"], "german", "luftwaffe_forward");
        const area = objects.find((o) => o.world_builder_identity === "world_area_airport" && o.name === "airport");
        assert.ok(area);
        xs.push(area.world_coords[0]);
        ys.push(area.world_coords[1]);
        const box = collect_airport_boxes(objects)[0];
        assert.ok(box.min_x >= -map_half && box.max_x <= map_half);
        assert.ok(box.min_y >= -map_half && box.max_y <= map_half);
        const strip = objects.filter((o) => String(o.world_builder_identity).startsWith("airfield_worn_track"));
        assert.ok(strip.length >= 2);
        let best = strip[0];
        let far = strip[0];
        let best_d = -1;
        for (let i = 0; i < strip.length; i++) {
            for (let j = i + 1; j < strip.length; j++) {
                const d = math_2d.get_distance(strip[i].world_coords, strip[j].world_coords);
                if (d > best_d) {
                    best_d = d;
                    best = strip[i];
                    far = strip[j];
                }
            }
        }
        const heading = Math.round(math_2d.get_rotation(best.world_coords, far.world_coords) / 15) * 15;
        headings.add(((heading % 180) + 180) % 180);
    }
    const span_x = Math.max(...xs) - Math.min(...xs);
    const span_y = Math.max(...ys) - Math.min(...ys);
    assert.ok(span_x > 12000, "airport x positions stayed bunched: " + span_x);
    assert.ok(span_y > 12000, "airport y positions stayed bunched: " + span_y);
    assert.ok(Math.min(...xs) < -8000 || Math.max(...xs) > 8000);
    assert.ok(Math.min(...ys) < -8000 || Math.max(...ys) > 8000);
    assert.ok(headings.size >= 4, "runway headings did not vary: " + [...headings].join(","));
});

test("generated airport maps keep towns off the new footprint and spawn several areas", () => {
    const objects = map_generator.generate_map(["airport"], "german", "luftwaffe_forward");
    const boxes = collect_airport_boxes(objects);
    assert.equal(boxes.length, 1);
    const span_x = boxes[0].max_x - boxes[0].min_x;
    const span_y = boxes[0].max_y - boxes[0].min_y;
    assert.ok(span_x > 8000 && span_y > 5000);
    const areas = objects.filter((o) => o.world_builder_identity === "world_area_airport");
    assert.ok(areas.length >= 4);
    const mixed = map_generator.generate_map(["town", "airport"], "german");
    const town = mixed.find((o) => o.world_builder_identity === "world_area_town");
    const mixed_boxes = collect_airport_boxes(mixed);
    assert.ok(town);
    assert.ok(mixed_boxes.length >= 1);
    const box = mixed_boxes[0];
    const tx = town.world_coords[0];
    const ty = town.world_coords[1];
    const inside = tx >= box.min_x && tx <= box.max_x && ty >= box.min_y && ty <= box.max_y;
    assert.equal(inside, false);
});

test("revetment and flak pit walls block AI line of sight", () => {
    const world = new World();
    const observer = world_builder.spawn_object(world, [0, 0], "german_soldier", false);
    world.add_object(observer);
    const target = world_builder.spawn_object(world, [0, 500], "soviet_mosin_nagant", false);
    world.add_object(target);
    const pit = world_builder.spawn_object(world, [0, 250], "flak_pit_light", false);
    world.add_object(pit);
    world.grid_manager.update_wo_object_square(observer);
    world.grid_manager.update_wo_object_square(target);
    world.grid_manager.update_wo_object_square(pit);
    assert.equal(pit.blocks_los, true);
    assert.equal(pit.is_building, false);
    const nearby = observer.ai._get_nearby_buildings(600);
    assert.equal(observer.ai.has_line_of_sight(target, nearby), false);

    const world2 = new World();
    const observer2 = world_builder.spawn_object(world2, [-500, 0], "german_soldier", false);
    world2.add_object(observer2);
    const target2 = world_builder.spawn_object(world2, [500, 0], "soviet_mosin_nagant", false);
    world2.add_object(target2);
    const pen = world_builder.spawn_object(world2, [0, 0], "revetment_fighter", false);
    // Back wall sits on sprite -Y; rotation 90 puts that wall across the X ray.
    pen.rotation_angle = 90;
    world2.add_object(pen);
    const nearby2 = observer2.ai._get_nearby_buildings(800);
    assert.equal(math_2d.point_inside_building(observer2.world_coords, pen), false);
    assert.equal(math_2d.point_inside_building(target2.world_coords, pen), false);
    assert.equal(observer2.ai.has_line_of_sight(target2, nearby2), false);
});

function faces_field_center(obj: any, center: number[]): boolean {
    const dir = sprite_plus_y_world(obj.rotation);
    const vx = center[0] - obj.world_coords[0];
    const vy = center[1] - obj.world_coords[1];
    return dir[0] * vx + dir[1] * vy > 0;
}

test("revetment openings and hangar doors face the field center", () => {
    for (const field_type of ["luftwaffe_forward", "fliegerhorst", "soviet_strip"]) {
        const objects = generate_map_area_airport([0, 0], "airport", null, field_type);
        const center = [0, 0];
        const facing = [
            "revetment_fighter", "revetment_twin", "soviet_log_shelter",
            "field_hangar_wooden", "tent_hangar", "hangar", "hangar_camo",
            "flight_control_hut", "control_building_brick",
        ];
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (facing.indexOf(obj.world_builder_identity) === -1) {
                continue;
            }
            assert.equal(
                faces_field_center(obj, center),
                true,
                field_type + " " + obj.world_builder_identity + " faces away from the field",
            );
        }
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (obj.world_builder_identity !== "wooden_barracks_hut") {
                continue;
            }
            const long_axis = math_2d.get_vector_rotation([0, 1], obj.rotation);
            const landing = objects.find((item) => item.world_builder_identity === "landing_t");
            assert.ok(landing);
            const rad = landing.rotation * Math.PI / 180;
            const runway = [Math.cos(rad), Math.sin(rad)];
            const cross = Math.abs(long_axis[0] * runway[1] - long_axis[1] * runway[0]);
            assert.ok(cross < 0.2, field_type + " barracks are not parallel to the runway");
        }
    }
});

test("shots into revetments and flak pits are absorbed without crashing", () => {
    const ids = ["revetment_fighter", "revetment_twin", "flak_pit_light", "flak_pit_heavy"];
    for (let i = 0; i < ids.length; i++) {
        const world = new World();
        const earth = world_builder.spawn_object(world, [0, 0], ids[i], false);
        earth.rotation_angle = 0;
        world.add_object(earth);
        let shot = null;
        let hit = null;
        for (let radius = 40; radius <= 520 && hit !== earth; radius += 20) {
            for (const offset of [[0, -radius], [0, radius], [-radius, 0], [radius, 0]]) {
                shot = world_builder.spawn_object(world, offset, "projectile", false);
                world.add_object(shot);
                const objects = world.grid_manager.get_projectile_collision_objects(shot);
                hit = world.check_collision_return_object(shot, [shot], objects, true);
                if (hit === earth) {
                    break;
                }
                world.remove_queue.push(shot);
                world.process_add_remove_queue();
            }
        }
        assert.equal(hit, earth, ids[i] + " should stop a shot on its wall");
        assert.equal(typeof hit.ai.handle_event, "function");
        hit.ai.handle_event("collision", shot);
        world.remove_queue.push(shot);
        world.process_add_remove_queue();
        assert.equal(world.grid_manager.get_all_objects().includes(shot), false);
    }
});

test("an emptied ammo can stays empty when its inventory is restored", () => {
    const world = new World();
    const saved: any = {
        world_builder_identity: "german_mg_ammo_can",
        name: "ammo can",
        world_coords: [12, 8],
        rotation: 15,
        inventory: [],
        inventory_saved: true,
    };
    world_builder.convert_map_objects_to_world_objects(world, [saved]);
    const restored = world.grid_manager.get_all_objects().find(
        (obj: any) => obj.world_builder_identity === "german_mg_ammo_can"
    );
    assert.ok(restored);
    assert.equal(restored.ai.inventory.length, 0);
});

test("german fuel cans and MG ammo cans spawn, render, and can be carried and opened", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
    for (const identity of ["german_fuel_can", "german_mg_ammo_can"]) {
        assert.equal(fs.existsSync(path.join(root, "code", "images", identity + ".png")), true);
        const world = new World();
        const can = world_builder.spawn_object(world, [40, 50], identity, false);
        world.add_object(can);
        assert.notEqual(can, null);
        assert.equal(can.world_builder_identity, identity);
        assert.equal(can.image_list[0], identity);
        assert.equal(can.render, true);
        assert.equal(can.is_container, true);
        assert.equal(can.is_large_human_pickup, true);
        assert.ok(can.collision_radius >= 8);
        assert.ok(can.grid_square !== null);
        if (identity === "german_fuel_can") {
            assert.ok(can.ai.inventory.length >= 1);
            assert.equal(can.ai.inventory[0].world_builder_identity, "gas_80_octane");
        } else {
            assert.ok(can.ai.inventory.length >= 1);
            assert.equal(can.ai.inventory[0].world_builder_identity, "mg34_belt");
        }
        const human = world_builder.spawn_object(world, [48, 50], "german_soldier", false);
        world.add_object(human);
        world.player = human;
        human.ai.pickup_object(can);
        assert.equal(human.ai.large_pickup, can);
        const menu = new World_Menu(world);
        menu.activate_menu(can);
        assert.equal(menu.active_menu, "storage");
    }
});

function load_generated(areas: string[], faction: string, field_type: string | null): any {
    const objects = map_generator.generate_map(areas, faction, field_type);
    const world = new World();
    world_builder.convert_map_objects_to_world_objects(world, objects);
    return world;
}

function containers_of(world: any, identity: string): any[] {
    return world.grid_manager.get_all_objects().filter(
        (obj: any) => obj.world_builder_identity === identity
    );
}

test("generated maps fill default container contents", () => {
    const cases = [
        [["airport"], "german", "luftwaffe_forward", ["55_gallon_drum", "german_fuel_can", "german_mg_ammo_can"]],
        [["town"], "german", null, ["cupboard", "crate_mp40", "crate_random_consumables"]],
        [["rail_yard"], "german", null, ["cupboard", "crate_random_consumables", "55_gallon_drum"]],
    ];
    for (let c = 0; c < cases.length; c++) {
        const areas = cases[c][0] as string[];
        const faction = cases[c][1] as string;
        const field_type = cases[c][2] as string | null;
        const ids = cases[c][3] as string[];
        for (let i = 0; i < ids.length; i++) {
            let filled = 0;
            let found_any = false;
            // Cupboards roll their contents, so retry a few maps before
            // treating an empty cupboard as a wiped default inventory.
            for (let attempt = 0; attempt < 6 && filled === 0; attempt++) {
                random.seed(40 + c * 10 + attempt);
                const world = load_generated(areas, faction, field_type);
                const found = containers_of(world, ids[i]);
                if (found.length === 0) {
                    continue;
                }
                found_any = true;
                for (let n = 0; n < found.length; n++) {
                    if (found[n].ai.inventory.length > 0) {
                        filled += 1;
                    }
                }
            }
            if (!found_any) {
                continue;
            }
            assert.ok(filled > 0, areas.join("+") + " " + ids[i] + " spawned empty");
        }
    }
});

test("airfield trees and supplies stay clear of solids across seeds", () => {
    const trees = new Set(["pinus_sylvestris", "betula_pendula", "picea_abies", "abies_alba"]);
    const supplies = new Set([
        "german_mg_ammo_can", "german_fuel_can", "55_gallon_drum",
        "crate", "small_crate", "crate_random_consumables",
    ]);
    const walls = new Set([
        "revetment_fighter", "revetment_twin", "soviet_log_shelter",
        "hangar", "hangar_camo", "field_hangar_wooden", "tent_hangar",
        "wooden_barracks_hut", "flight_control_hut", "control_building_brick",
        "flak_pit_light", "flak_pit_heavy", "turf_dugout",
    ]);
    const radius: Record<string, number> = {
        "pinus_sylvestris": 73, "betula_pendula": 60, "picea_abies": 65, "abies_alba": 65,
        "revetment_fighter": 415, "revetment_twin": 669, "soviet_log_shelter": 289,
        "hangar": 468, "hangar_camo": 468, "field_hangar_wooden": 746, "tent_hangar": 400,
        "wooden_barracks_hut": 435, "flight_control_hut": 251, "control_building_brick": 335,
        "flak_pit_light": 193, "flak_pit_heavy": 303, "turf_dugout": 147,
        "german_mg_ammo_can": 10, "german_fuel_can": 10, "55_gallon_drum": 15,
        "crate": 20, "small_crate": 20, "crate_random_consumables": 20,
    };
    const types = ["luftwaffe_forward", "fliegerhorst", "soviet_strip"];
    for (let t = 0; t < types.length; t++) {
        for (let seed = 1; seed <= 50; seed++) {
            random.seed(seed * 17 + t);
            const objects = generate_map_area_airport([0, 0], "airport", null, types[t]);
            const solids = objects.filter((obj: any) =>
                trees.has(obj.world_builder_identity) || walls.has(obj.world_builder_identity)
            );
            for (let i = 0; i < solids.length; i++) {
                for (let j = i + 1; j < solids.length; j++) {
                    const a = solids[i];
                    const b = solids[j];
                    const need = (radius[a.world_builder_identity] || 20)
                        + (radius[b.world_builder_identity] || 20);
                    const dist = math_2d.get_distance(a.world_coords, b.world_coords);
                    assert.ok(
                        dist + 0.01 >= need,
                        types[t] + " seed " + seed + " " + a.world_builder_identity
                        + " overlaps " + b.world_builder_identity,
                    );
                }
            }
            for (let i = 0; i < objects.length; i++) {
                const supply = objects[i];
                if (!supplies.has(supply.world_builder_identity)) {
                    continue;
                }
                for (let j = 0; j < solids.length; j++) {
                    const wall = solids[j];
                    const need = (radius[supply.world_builder_identity] || 12)
                        + (radius[wall.world_builder_identity] || 20);
                    const dist = math_2d.get_distance(supply.world_coords, wall.world_coords);
                    assert.ok(
                        dist + 0.01 >= need,
                        types[t] + " seed " + seed + " supply overlaps " + wall.world_builder_identity,
                    );
                }
            }
        }
    }
});
