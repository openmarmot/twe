/**
 * Building, earthwork, explosion, and throwable interaction:
 * material penetration, swept hits, occupants, doorways, and blast cover.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import * as penetration from "../code/engine/penetration_calculator.js";
import * as swept_collision from "../code/engine/swept_collision.js";
import * as wall_materials from "../code/engine/wall_materials.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const WALLED = [
    "barn",
    "factory_hall",
    "freight_depot",
    "grain_mill",
    "hangar",
    "machine_shop",
    "ruined_factory",
    "ruined_house",
    "townhouse_l",
    "village_church",
    "village_house",
    "wooden_cottage",
    "field_hangar_wooden",
    "tent_hangar",
    "hangar_camo",
    "wooden_barracks_hut",
    "flight_control_hut",
    "control_building_brick",
    "turf_dugout",
    "soviet_log_shelter",
    "revetment_fighter",
    "revetment_twin",
    "flak_pit_light",
    "flak_pit_heavy",
];

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function place(world: World, coords: number[], identity: string): any {
    const obj = world_builder.spawn_object(world, coords, identity, false);
    world.add_object(obj);
    return obj;
}

function flush(world: World): void {
    world.process_add_remove_queue();
}

function fire_shot(
    world: World,
    from: number[],
    to: number[],
    projectile_type: string,
    dt: number,
    max_steps: number = 80,
): any {
    const shot = world_builder.spawn_object(world, [from[0], from[1]], "projectile", false);
    shot.ai.projectile_type = projectile_type;
    shot.ai.speed = 1000;
    shot.ai.maxTime = 5;
    shot.ai.starting_coords = [from[0], from[1]];
    shot.rotation_angle = math_2d.get_rotation(from, to);
    shot.heading = math_2d.get_heading_vector(from, to);
    shot.ai.ignore_list = [shot];
    world.add_object(shot);
    world.time_passed_seconds = dt;
    for (let i = 0; i < max_steps; i++) {
        if (world.remove_queue.includes(shot) || shot.in_world === false) {
            break;
        }
        shot.ai.update();
        flush(world);
        if (shot.in_world === false || shot.grid_square === null) {
            break;
        }
        world.grid_manager.update_wo_object_square(shot);
    }
    const stopped = shot.in_world === false || shot.grid_square === null;
    return { shot, stopped };
}

function pass_rate(
    identity: string,
    projectile_type: string,
    shots: number,
    from: number[],
    to: number[],
): number {
    let passed = 0;
    for (let i = 0; i < shots; i++) {
        const world = new World();
        place(world, [0, 0], identity);
        const result = fire_shot(world, from, to, projectile_type, 1 / 60, 40);
        const crossed_near_wall = (
            (from[1] > 0 && result.shot.world_coords[1] < from[1] - 140)
            || (from[0] > 0 && result.shot.world_coords[0] < from[0] - 80)
        );
        if (!result.stopped || crossed_near_wall) {
            passed += 1;
        }
        flush(world);
    }
    return passed / shots;
}

test("every building, tent, and earthwork has wall material and thickness", () => {
    const world = new World();
    for (let i = 0; i < WALLED.length; i++) {
        const identity = WALLED[i];
        assert.equal(typeof OBJECT_REGISTRY[identity], "function", identity);
        const obj = world_builder.spawn_object(world, [i * 50, 0], identity, false);
        assert.equal(wall_materials.object_has_wall(obj), true, identity);
        assert.equal(wall_materials.WALL_MATERIALS.includes(obj.wall_material), true, identity);
        assert.ok(obj.wall_thickness_cm > 0, identity);
    }
});

test("rifle rounds stop in brick and stone, and pass thin timber", () => {
    const brick = pass_rate("village_house", "7.92x57_SME", 40, [40, 220], [40, 40]);
    const stone = pass_rate("village_church", "7.92x57_SME", 24, [40, 260], [40, 40]);
    const timber = pass_rate("wooden_cottage", "7.92x57_SME", 40, [40, 200], [40, 20]);
    assert.equal(brick, 0);
    assert.equal(stone, 0);
    assert.equal(timber, 1);
});

test("75 mm and 88 mm AP pass timber, brick, and 80 cm stone", () => {
    const timber75 = pass_rate("wooden_cottage", "PzGr39_75_L48", 16, [40, 200], [40, 20]);
    const brick75 = pass_rate("village_house", "PzGr39_75_L48", 16, [40, 220], [40, 40]);
    const stone75 = pass_rate("village_church", "PzGr39_75_L48", 16, [40, 260], [40, 40]);
    const stone88 = pass_rate("village_church", "PzGr39_88_L56", 16, [40, 260], [40, 40]);
    assert.equal(timber75, 1);
    assert.equal(brick75, 1);
    assert.equal(stone75, 1);
    assert.equal(stone88, 1);
});

test("a round that passes the first wall keeps reduced penetration", () => {
    const world = new World();
    place(world, [0, 0], "wooden_cottage");
    const ap = fire_shot(world, [40, 200], [40, 20], "76x385_AP", 1 / 60, 20);
    assert.equal(ap.stopped, false);
    assert.ok(ap.shot.ai.penetration_remaining < ap.shot.ai.penetration_start);
    assert.ok(ap.shot.ai.damage_scale < 1);
    assert.ok(ap.shot.ai.speed < 1000);
});

test("an occupant behind a penetrated wall can be hit", () => {
    let hits = 0;
    for (let i = 0; i < 12; i++) {
        const world = new World();
        world.player = { world_coords: [10000, 10000] };
        place(world, [0, 0], "wooden_cottage");
        const occupant = place(world, [40, 0], "soviet_mosin_nagant");
        occupant.ai.prone = false;
        occupant.ai.wearable_head = null;
        occupant.ai.wearable_upper_body = null;
        const before = occupant.ai.blood_pressure;
        fire_shot(world, [40, 200], [40, -20], "37x252_AP-T", 1 / 60, 30);
        if (occupant.ai.blood_pressure < before) {
            hits += 1;
        }
    }
    assert.ok(hits > 0, "occupant hits " + hits);
});

test("an outside shooter cannot fire through a wall, and an inside shooter ignores that building", () => {
    const world = new World();
    world.player = { world_coords: [10000, 10000] };
    const house = place(world, [0, 0], "village_house");
    const outsider = place(world, [80, -150], "german_soldier");
    outsider.ai.building_check();
    assert.equal(math_2d.point_inside_building(outsider.world_coords, house), false);
    assert.equal(outsider.ai.in_building, false);

    const wall_shot = fire_shot(world, [40, -180], [40, 0], "7.92x57_SME", 1 / 60, 20);
    assert.equal(wall_shot.stopped, true);

    const inside = place(world, [30, 20], "german_soldier");
    inside.ai.wearable_head = null;
    inside.ai.wearable_upper_body = null;
    inside.ai.building_check();
    inside.ai.squad = {
        members: [inside],
        faction_tactical: { allied_humans: [], allied_crewed_vehicles: [] },
    };
    assert.equal(inside.ai.in_building, true);
    const ignore = world.generate_ignore_list(inside);
    assert.equal(ignore.includes(house), true);

    const through_wall = world_builder.spawn_object(world, [30, 20], "projectile", false);
    through_wall.ai.projectile_type = "7.92x57_SME";
    through_wall.ai.speed = 1000;
    through_wall.ai.maxTime = 5;
    through_wall.ai.starting_coords = [30, 20];
    through_wall.rotation_angle = math_2d.get_rotation([30, 20], [30, -180]);
    through_wall.heading = math_2d.get_heading_vector([30, 20], [30, -180]);
    through_wall.ai.ignore_list = ignore;
    world.add_object(through_wall);
    world.time_passed_seconds = 1 / 60;
    for (let i = 0; i < 20; i++) {
        if (world.remove_queue.includes(through_wall) || through_wall.in_world === false) {
            break;
        }
        through_wall.ai.update();
        flush(world);
        if (through_wall.grid_square) {
            world.grid_manager.update_wo_object_square(through_wall);
        }
    }
    assert.equal(through_wall.in_world !== false && through_wall.world_coords[1] < -100, true);

    place(world, [30, -260], "village_church");
    const other = world_builder.spawn_object(world, [30, 20], "projectile", false);
    other.ai.projectile_type = "7.92x57_SME";
    other.ai.speed = 1000;
    other.ai.maxTime = 5;
    other.ai.starting_coords = [30, 20];
    other.rotation_angle = math_2d.get_rotation([30, 20], [30, -320]);
    other.heading = math_2d.get_heading_vector([30, 20], [30, -320]);
    other.ai.ignore_list = world.generate_ignore_list(inside);
    world.add_object(other);
    for (let i = 0; i < 30; i++) {
        if (world.remove_queue.includes(other) || other.in_world === false) {
            break;
        }
        other.ai.update();
        flush(world);
        if (other.grid_square) {
            world.grid_manager.update_wo_object_square(other);
        }
    }
    assert.equal(other.in_world === false || other.grid_square === null, true);
});

test("walls are not skipped at 30 fps or 60 fps", () => {
    for (const dt of [1 / 30, 1 / 60]) {
        let hits = 0;
        for (let i = 0; i < 16; i++) {
            const world = new World();
            place(world, [0, 0], "village_house");
            const offset = (i - 8) * 1.5;
            const result = fire_shot(
                world,
                [offset, -220],
                [offset, 0],
                "Sprgr_34_75_L48",
                dt,
                30,
            );
            if (result.stopped) {
                hits += 1;
            }
        }
        assert.equal(hits, 16, "wall hits at dt " + dt);
    }
});

test("swept collision resolves the nearest object first", () => {
    const world = new World();
    const near = place(world, [0, 80], "wooden_cottage");
    const far = place(world, [0, -80], "village_house");
    const shot = world_builder.spawn_object(world, [0, 220], "projectile", false);
    world.add_object(shot);
    const hits = math_2d.collect_swept_hits(
        [0, 220],
        [0, -220],
        [far, near],
        [shot],
        shot,
    );
    assert.ok(hits.length >= 2);
    assert.equal(hits[0].object, near);
});

test("blast is weaker when a wall stands between the burst and the target", () => {
    const open = new World();
    open.player = { world_coords: [10000, 10000] };
    const open_target = place(open, [0, 40], "german_soldier");
    open_target.ai.prone = false;
    const open_before = open_target.ai.blood_pressure;
    open.create_explosion([0, 0], 150, 0, open_target, null, 0, 0, null, null, 0, 75, 650);
    const open_loss = open_before - open_target.ai.blood_pressure;

    const covered = new World();
    covered.player = { world_coords: [10000, 10000] };
    place(covered, [0, 0], "village_house");
    const inside = place(covered, [0, 20], "german_soldier");
    inside.ai.prone = false;
    const inside_before = inside.ai.blood_pressure;
    covered.create_explosion([0, -160], 150, 0, inside, null, 0, 0, null, null, 0, 75, 650);
    const covered_loss = inside_before - inside.ai.blood_pressure;
    assert.ok(covered_loss < open_loss, "covered " + covered_loss + " open " + open_loss);
});

test("a grenade enters through a doorway and bounces off a wall", () => {
    const door_world = new World();
    place(door_world, [0, 0], "village_house");
    const grenade = world_builder.spawn_object(door_world, [0, 200], "model24", false);
    grenade.ai.thrown = true;
    grenade.ai.fuse_active = true;
    grenade.ai.speed = grenade.ai.max_speed;
    grenade.heading = math_2d.get_heading_vector([0, 200], [0, 0]);
    grenade.rotation_angle = math_2d.get_rotation([0, 200], [0, 0]);
    door_world.add_object(grenade);
    door_world.time_passed_seconds = 1 / 30;
    for (let i = 0; i < 40; i++) {
        grenade.ai.update();
        flush(door_world);
        door_world.grid_manager.update_wo_object_square(grenade);
        if (math_2d.point_inside_building(grenade.world_coords, door_world.grid_manager.get_all_objects().find((o: any) => o.world_builder_identity === "village_house"))) {
            break;
        }
    }
    const house = door_world.grid_manager.get_all_objects().find((o: any) => o.is_building);
    assert.equal(math_2d.point_inside_building(grenade.world_coords, house), true);

    const wall_world = new World();
    place(wall_world, [0, 0], "village_house");
    const wall_nade = world_builder.spawn_object(wall_world, [40, -200], "model24", false);
    wall_nade.ai.thrown = true;
    wall_nade.ai.fuse_active = true;
    wall_nade.ai.speed = wall_nade.ai.max_speed;
    wall_nade.heading = math_2d.get_heading_vector([40, -200], [40, 0]);
    wall_nade.rotation_angle = math_2d.get_rotation([40, -200], [40, 0]);
    wall_world.add_object(wall_nade);
    wall_world.time_passed_seconds = 1 / 30;
    let bounced = false;
    for (let i = 0; i < 40; i++) {
        wall_nade.ai.update();
        flush(wall_world);
        if (wall_nade.grid_square) {
            wall_world.grid_manager.update_wo_object_square(wall_nade);
        }
        if (wall_nade.ai.speed < 0) {
            bounced = true;
            break;
        }
    }
    assert.equal(bounced, true);
    const wall_house = wall_world.grid_manager.get_all_objects().find((o: any) => o.is_building);
    assert.equal(math_2d.point_inside_building(wall_nade.world_coords, wall_house), false);
});

function decode_png(file_path: string): { w: number, h: number, rgba: Buffer } {
    const buf = fs.readFileSync(file_path);
    let offset = 8;
    const idats: Buffer[] = [];
    let w = 0;
    let h = 0;
    while (offset < buf.length) {
        const len = buf.readUInt32BE(offset);
        const type = buf.toString("ascii", offset + 4, offset + 8);
        if (type === "IHDR") {
            w = buf.readUInt32BE(offset + 8);
            h = buf.readUInt32BE(offset + 12);
        } else if (type === "IDAT") {
            idats.push(buf.subarray(offset + 8, offset + 8 + len));
        }
        offset += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const stride = w * 4;
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        const filter = raw[y * (stride + 1)];
        const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let i = 0; i < stride; i++) {
            const left = i >= 4 ? rgba[y * stride + i - 4] : 0;
            const up = y > 0 ? rgba[(y - 1) * stride + i] : 0;
            const ul = (i >= 4 && y > 0) ? rgba[(y - 1) * stride + i - 4] : 0;
            let val = src[i];
            if (filter === 1) {
                val = (val + left) & 255;
            } else if (filter === 2) {
                val = (val + up) & 255;
            } else if (filter === 3) {
                val = (val + Math.floor((left + up) / 2)) & 255;
            } else if (filter === 4) {
                const p = left + up - ul;
                const pa = Math.abs(p - left);
                const pb = Math.abs(p - up);
                const pc = Math.abs(p - ul);
                const pr = pa <= pb && pa <= pc ? left : (pb <= pc ? up : ul);
                val = (val + pr) & 255;
            }
            rgba[y * stride + i] = val;
        }
    }
    return { w, h, rgba };
}

function door_clear_units(obj: any, y: number): number {
    let best = 0;
    let run = 0;
    for (let x = -80; x <= 80; x++) {
        if (!math_2d.check_collision_bounding_circles([obj.world_coords[0] + x, obj.world_coords[1] + y], obj)) {
            run += 1;
            if (run > best) {
                best = run;
            }
        } else {
            run = 0;
        }
    }
    return best;
}

test("doorways stay clear at the sprite opening", () => {
    const world = new World();
    const house_img = decode_png(path.join(ROOT, "code", "images", "village_house_outside.png"));
    const house = place(world, [0, 0], "village_house");
    house.rotation_angle = 0;
    math_2d.bake_building_wall_circles(house);
    const house_bot = 84.7;
    const house_clear = door_clear_units(house, house_bot);
    assert.ok(house_clear >= 22 && house_clear <= 28, "village house door clear " + house_clear);
    void house_img;

    const cottage = place(world, [2000, 0], "wooden_cottage");
    cottage.rotation_angle = 0;
    math_2d.bake_building_wall_circles(cottage);
    const cottage_clear = door_clear_units(cottage, 69.0);
    assert.ok(cottage_clear >= 18 && cottage_clear <= 24, "wooden cottage door clear " + cottage_clear);

    const mill = place(world, [3000, 0], "grain_mill");
    mill.rotation_angle = 0;
    math_2d.bake_building_wall_circles(mill);
    let mill_clear = 0;
    let mill_run = 0;
    for (let x = -120; x <= 20; x++) {
        if (!math_2d.check_collision_bounding_circles([3000 + x, 137.0], mill)) {
            mill_run += 1;
            mill_clear = Math.max(mill_clear, mill_run);
        } else {
            mill_run = 0;
        }
    }
    assert.ok(mill_clear >= 20 && mill_clear <= 26, "grain mill door clear " + mill_clear);

    const church = place(world, [4000, 0], "village_church");
    church.rotation_angle = 0;
    math_2d.bake_building_wall_circles(church);
    let church_clear = 0;
    let run = 0;
    for (let x = -180; x <= -120; x++) {
        if (!math_2d.check_collision_bounding_circles([4000 + x, 64.5], church)) {
            run += 1;
            church_clear = Math.max(church_clear, run);
        } else {
            run = 0;
        }
    }
    assert.ok(church_clear >= 20 && church_clear <= 28, "church tower door clear " + church_clear);
    assert.equal(
        math_2d.check_collision_bounding_circles([4000 - 217.6, -64.5], church),
        true,
        "church northwest tower corner stays solid",
    );
    assert.equal(
        math_2d.check_collision_bounding_circles([4000 - 217.6, 0], church),
        true,
        "church west tower wall stays solid",
    );
});

test("a blast touching a wall does not attenuate targets on the same side", () => {
    const open = new World();
    open.player = { world_coords: [10000, 10000] };
    const open_target = place(open, [40, -150], "german_soldier");
    open_target.ai.prone = false;
    const open_before = open_target.ai.blood_pressure;
    open.create_explosion([40, -100], 150, 0, open_target, null, 0, 0, null, null, 0, 75, 650);
    const open_loss = open_before - open_target.ai.blood_pressure;

    const same = new World();
    same.player = { world_coords: [10000, 10000] };
    place(same, [0, 0], "village_house");
    const same_target = place(same, [40, -150], "german_soldier");
    same_target.ai.prone = false;
    const same_before = same_target.ai.blood_pressure;
    // Burst sits on the north face of the house; the target is also north of it.
    same.create_explosion([40, -100], 150, 0, same_target, null, 0, 0, null, null, 0, 75, 650);
    const same_loss = same_before - same_target.ai.blood_pressure;
    assert.ok(
        Math.abs(same_loss - open_loss) < 1,
        "same-side blast " + same_loss + " open " + open_loss,
    );
    assert.equal(math_2d.wall_lies_between([40, -100], [40, -150], same.grid_manager.get_all_objects().find((o: any) => o.is_building)), false);
});

test("APHE bursts just past the wall exit so fragments are not swallowed", () => {
    const world = new World();
    world.player = { world_coords: [10000, 10000] };
    const church = place(world, [0, 0], "village_church");
    const occupant = place(world, [40, 0], "german_soldier");
    occupant.ai.prone = false;
    occupant.ai.wearable_head = null;
    occupant.ai.wearable_upper_body = null;
    const before = occupant.ai.blood_pressure;
    const result = fire_shot(world, [40, 260], [40, 0], "PzGr39_75_L48", 1 / 60, 30);
    assert.equal(result.stopped, true);
    assert.equal(
        math_2d.check_collision_bounding_circles(result.shot.world_coords, church),
        false,
        "burst stayed inside the wall at " + result.shot.world_coords,
    );
    assert.ok(
        occupant.ai.blood_pressure < before || result.shot.world_coords[1] < 120,
        "APHE burst should land inside the church",
    );
});

test("prone miss chance is rolled once per bullet per soldier", () => {
    const world = new World();
    world.player = { world_coords: [10000, 10000] };
    const soldier = place(world, [0, 0], "german_soldier");
    soldier.ai.prone = true;
    const shot = world_builder.spawn_object(world, [0, 8], "projectile", false);
    shot.ai.projectile_type = "7.92x57_SME";
    shot.ai.starting_coords = [0, 8];
    shot.ai.shooter = soldier;
    shot.ai.weapon = { is_gun: true, ai: { rounds_hit: 0 } };
    shot.ai.ignore_list = [shot];
    world.add_object(shot);

    swept_collision.resolve_swept_projectile(shot, [0, 8], [0, 0]);
    const checked_once = shot.ai.prone_checked.length;
    shot.world_coords = [0, 4];
    swept_collision.resolve_swept_projectile(shot, [0, 4], [0, -4]);
    shot.world_coords = [0, 0];
    swept_collision.resolve_swept_projectile(shot, [0, 0], [0, -8]);
    assert.equal(checked_once, 1);
    assert.equal(shot.ai.prone_checked.length, 1);
    assert.equal(shot.ai.prone_checked[0], soldier);
});

test("speak does not throw when the world has no player", () => {
    const world = new World();
    world.player = null;
    const soldier = place(world, [0, 0], "german_soldier");
    soldier.ai.speak("react to being shot");
    assert.equal(soldier.ai.last_speak, "react to being shot");
});

test("a vehicle ricochet leaves along the deflected heading", () => {
    const world = new World();
    world.player = { world_coords: [10000, 10000] };
    const tank = place(world, [0, 0], "soviet_t34_76_model_1943");
    const shot = world_builder.spawn_object(world, [0, 80], "projectile", false);
    shot.ai.projectile_type = "7.92x57_SME";
    shot.ai.speed = 800;
    shot.ai.maxTime = 5;
    shot.ai.starting_coords = [0, 80];
    shot.heading = [0, -1];
    shot.rotation_angle = 180;
    shot.ai.ignore_list = [shot];
    shot.ai.weapon = { is_gun: true, ai: { rounds_hit: 0 } };
    world.add_object(shot);
    world.process_add_remove_queue();
    tank.ai.check_if_vehicle_is_occupied = () => true;

    // Force the ricochet so the result does not depend on the shared RNG.
    // The old sweep kept the original heading and snapped the shot to the
    // far end of the segment after this deflection.
    tank.ai.projectile_bounce = (projectile: any) => {
        projectile.rotation_angle = 0;
        projectile.heading = [0, 1];
        projectile.ai.ignore_list = [tank];
    };
    swept_collision.resolve_swept_projectile(shot, [0, 80], [0, -40]);
    assert.equal(world.remove_queue.includes(shot), false);
    assert.equal(shot.heading[0], 0);
    assert.equal(shot.heading[1], 1);
    assert.notEqual(shot.world_coords[1], -40);
    assert.ok(shot.world_coords[1] > 0, "ricochet position " + shot.world_coords);
});

test("PzGr_30_HEAT is copper, and relabeled AP rounds keep master soldier pass-through", () => {
    assert.equal(penetration.projectile_data["PzGr_30_HEAT"]["projectile_material"], "copper");
    assert.equal(penetration.projectile_data["PzGr39_88_L56"]["projectile_material"], "steel");
    assert.equal(penetration.projectile_data["BR-240"]["projectile_material"], "steel");

    const fake = { ai: { projectile_type: "PzGr39_88_L56" } };
    let passed = 0;
    const trials = 4000;
    for (let i = 0; i < trials; i++) {
        if (penetration.get_human_passthrough(fake, { is_human: true })) {
            passed += 1;
        }
    }
    const rate = passed / trials;
    assert.ok(rate > 0.16 && rate < 0.23, "steel pass-through " + rate);
});

test("wall factors follow round class", () => {
    assert.equal(wall_materials.wall_armor_equivalent("brick", 38, "SA"), 38 * 0.60);
    assert.equal(wall_materials.wall_armor_equivalent("brick", 38, "AP"), 38 * 0.45);
    assert.equal(wall_materials.wall_armor_equivalent("stone", 80, "HEAT"), 80 * 5.0);
    assert.equal(penetration.round_class({ ai: { projectile_type: "7.92x57_SME" } }), "SA");
    assert.equal(penetration.round_class({ ai: { projectile_type: "50_BMG_M2" } }), "SA");
    assert.equal(penetration.round_class({ ai: { projectile_type: "37x252_AP-T" } }), "AP");
    assert.equal(penetration.round_class({ ai: { projectile_type: "panzerfaust_60_HEAT" } }), "HEAT");
});

test("weapon versus wall outcomes match the research table", () => {
    const weapons = [
        ["rifle", "7.92x57_SME"],
        [".50", "50_BMG_M2"],
        ["37mm", "37x252_AP-T"],
        ["75mm", "PzGr39_75_L48"],
        ["88mm", "PzGr39_88_L56"],
        ["faust", "panzerfaust_60_HEAT"],
    ];
    const walls = [
        ["canvas", "tent_hangar", [0, 280], [0, 40]],
        ["timber", "wooden_cottage", [40, 200], [40, 20]],
        ["brick", "village_house", [40, 220], [40, 40]],
        ["stone", "village_church", [40, 260], [40, 40]],
        ["concrete", "hangar", [0, 300], [0, 40]],
        ["earth", "revetment_fighter", [0, -280], [0, -40]],
        ["sandbag", "flak_pit_light", [0, 180], [0, 20]],
    ];
    const expected: Record<string, Record<string, string>> = {
        "canvas": { "rifle": "pass", ".50": "pass", "37mm": "pass", "75mm": "pass", "88mm": "pass", "faust": "pass" },
        "timber": { "rifle": "pass", ".50": "pass", "37mm": "pass", "75mm": "pass", "88mm": "pass", "faust": "pass" },
        "brick": { "rifle": "stop", ".50": "pass", "37mm": "pass", "75mm": "pass", "88mm": "pass", "faust": "pass" },
        "stone": { "rifle": "stop", ".50": "stop", "37mm": "stop", "75mm": "pass", "88mm": "pass", "faust": "stop" },
        "concrete": { "rifle": "stop", ".50": "stop", "37mm": "pass", "75mm": "pass", "88mm": "pass", "faust": "pass" },
        "earth": { "rifle": "stop", ".50": "stop", "37mm": "stop", "75mm": "pass", "88mm": "pass", "faust": "stop" },
        "sandbag": { "rifle": "stop", ".50": "pass", "37mm": "pass", "75mm": "pass", "88mm": "pass", "faust": "stop" },
    };

    console.log("weapon-vs-wall pass rates");
    for (let w = 0; w < walls.length; w++) {
        const [material, identity, from, to] = walls[w] as [string, string, number[], number[]];
        const row: string[] = [material];
        for (let g = 0; g < weapons.length; g++) {
            const [label, projectile_type] = weapons[g];
            const world = new World();
            const wall = place(world, [0, 0], identity);
            let passed = 0;
            const shots = 24;
            for (let i = 0; i < shots; i++) {
                const shot = world_builder.spawn_object(world, [0, 200], "projectile", false);
                shot.ai.projectile_type = projectile_type;
                shot.ai.starting_coords = [0, 200];
                shot.world_coords = [0, 200];
                const result = penetration.check_wall_penetration(shot, wall);
                if (result[0]) {
                    passed += 1;
                }
            }
            const rate = passed / shots;
            row.push(label + "=" + rate.toFixed(2));
            const want = expected[material][label];
            if (want === "pass") {
                assert.ok(rate >= 0.75, material + " " + label + " pass rate " + rate);
            } else {
                assert.ok(rate <= 0.25, material + " " + label + " pass rate " + rate);
            }
            void from;
            void to;
        }
        console.log(row.join(" "));
    }
});

test("world wall circles are baked once when the building is spawned", () => {
    const world = new World();
    const house = place(world, [40, 80], "village_house");
    assert.ok(house.world_wall_circles.length === house.bounding_circles.length);
    const first = house.world_wall_circles;
    const second = math_2d.world_wall_circles(house);
    assert.equal(first, second);
    const circle = house.bounding_circles[0];
    const expected = math_2d.calculate_relative_position(
        house.world_coords, house.rotation_angle, circle[0]
    );
    assert.equal(first[0][0], expected[0]);
    assert.equal(first[0][1], expected[1]);
    assert.equal(first[0][2], circle[1]);
});
