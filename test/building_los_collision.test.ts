/**
 * Building line-of-sight and collision: occupants can shoot out, spotted
 * infantry inside can be engaged, intervening walls still block, and large
 * footprints that overhang a grid square still collide.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { after, test } from "node:test";

import { AIHumanVehicleCommander } from "../code/ai/ai_human_vehicle_commander.js";
import { AIHumanVehicleGunner } from "../code/ai/ai_human_vehicle_gunner.js";
import { VehicleCrewAction } from "../code/ai/ai_human_vehicle_crew_action.js";
import * as log from "../code/engine/log.js";
import * as math_2d from "../code/engine/math_2d.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function place(world: World, coords: number[], identity: string): any {
    const obj = world_builder.spawn_object(world, coords, identity, false);
    world.add_object(obj);
    return obj;
}

function occupy(human: any, building: any): void {
    human.ai.in_building = true;
    human.ai.building_list = [building];
}

function los_between(observer: any, target: any, buildings: any[]): boolean {
    return observer.ai.has_line_of_sight(target, buildings);
}

test("infantry inside a building have LOS out, unless a second building intervenes", () => {
    const world = new World();
    const house = place(world, [0, 0], "village_house");
    const observer = place(world, [0, 0], "german_soldier");
    // At rotation 0 the south door faces world +Y, so this ray leaves through
    // the doorway of the observer's own house and must still be clear.
    const outside = place(world, [0, 400], "soviet_mosin_nagant");
    occupy(observer, house);
    observer.ai.building_check();

    const nearby = observer.ai._get_nearby_buildings(500);
    assert.equal(los_between(observer, outside, nearby), true);

    // Own walls are ignored, matching shots from inside.
    const through_wall = place(world, [400, 0], "soviet_mosin_nagant");
    assert.equal(los_between(observer, through_wall, nearby), true);

    const blocker = place(world, [0, 200], "wooden_cottage");
    const blocked = observer.ai._get_nearby_buildings(500);
    assert.equal(los_between(observer, outside, blocked), false);
    void blocker;
});

test("outsiders have LOS to infantry inside only through a doorway or opening", () => {
    const world = new World();
    const house = place(world, [0, 300], "village_house");
    house.rotation_angle = 0;
    const observer = place(world, [0, 0], "german_soldier");
    const occupant = place(world, [0, 300], "soviet_mosin_nagant");
    occupy(occupant, house);
    occupant.ai.recent_noise_or_move = true;

    const nearby = observer.ai._get_nearby_buildings(500);
    // Observer is north of the house, so the north wall stands between them.
    assert.equal(los_between(observer, occupant, nearby), false);

    const door_observer = place(world, [0, 520], "german_soldier");
    const door_nearby = door_observer.ai._get_nearby_buildings(500);
    assert.equal(los_between(door_observer, occupant, door_nearby), true);

    place(world, [0, 430], "wooden_cottage");
    const blocked = door_observer.ai._get_nearby_buildings(500);
    assert.equal(los_between(door_observer, occupant, blocked), false);
});

test("wall-circle LOS is clear through a doorway, courtyard, and ruin gap", () => {
    const world = new World();

    const house = place(world, [0, 0], "village_house");
    house.rotation_angle = 0;
    // Sprite +Y is world +Y at rotation 0, so the south door opens on +Y.
    assert.equal(
        math_2d.segment_hits_building([0, 220], [0, 0], house),
        false,
        "village_house doorway should leave a wall gap",
    );
    assert.equal(
        math_2d.segment_hits_building([220, 0], [0, 0], house),
        true,
        "village_house solid wall should block",
    );

    const townhouse = place(world, [800, 0], "townhouse_l");
    townhouse.rotation_angle = 0;
    // Courtyard sits in the missing south-east quadrant of the L.
    assert.equal(
        math_2d.segment_hits_building([880, 150], [980, 150], townhouse),
        false,
        "townhouse_l courtyard should stay open",
    );
    assert.equal(
        math_2d.segment_hits_building([800, -220], [800, 0], townhouse),
        true,
        "townhouse_l north wall should block",
    );

    const ruin = place(world, [1600, 0], "ruined_house");
    ruin.rotation_angle = 0;
    assert.equal(
        math_2d.segment_hits_building([1680, 180], [1680, 100], ruin),
        false,
        "ruined_house gap should stay open",
    );
    assert.equal(
        math_2d.segment_hits_building([1600, -180], [1600, 0], ruin),
        true,
        "ruined_house north wall should block",
    );
});

test("wall-circle LOS respects building rotation_angle", () => {
    const world = new World();
    const house = place(world, [0, 0], "village_house");
    house.rotation_angle = 0;
    assert.equal(math_2d.segment_hits_building([220, 0], [80, 0], house), true);
    assert.equal(math_2d.segment_hits_building([0, 220], [0, 80], house), false);

    house.rotation_angle = 90;
    math_2d.bake_building_wall_circles(house);
    // After a quarter turn the south doorway lands on world +X.
    assert.equal(math_2d.segment_hits_building([220, 0], [80, 0], house), false);
    assert.equal(math_2d.segment_hits_building([0, 220], [0, 80], house), true);
});

test("hangar uses wall circles that match the sprite footprint", () => {
    const world = new World();
    const hangar = place(world, [0, 0], "hangar");
    assert.ok(hangar.bounding_circles.length >= 4);
    assert.ok(hangar.collision_radius < 600);
    assert.ok(hangar.collision_radius >= 450);

    // Empty ground beside the short side used to sit inside the 600 disk.
    // Sprite +X (long side) is world +X at rotation 0.
    assert.equal(math_2d.check_collision_bounding_circles([0, 280], hangar), false);
    assert.equal(math_2d.segment_hits_building([0, 320], [0, 280], hangar), false);
    assert.equal(math_2d.segment_hits_building([500, 0], [0, 0], hangar), true);
});

test("a large building overhanging a grid square still blocks shells and marks in_building", () => {
    const world = new World();
    const hangar = place(world, [900, 500], "hangar");
    const occupant = place(world, [1100, 500], "german_soldier");
    occupant.ai.building_check();
    assert.equal(occupant.grid_square === hangar.grid_square, false);
    assert.equal(occupant.ai.in_building, true);
    assert.equal(occupant.ai.building_list.includes(hangar), true);

    const shot = world_builder.spawn_object(world, [1288, 500], "projectile", false);
    world.add_object(shot);
    const objects = world.grid_manager.get_projectile_collision_objects(shot);
    assert.equal(objects.includes(hangar), true);
    const hit = world.check_collision_return_object(shot, [shot, occupant], objects, true);
    assert.equal(hit === hangar, true);

    const hall = place(world, [900, 2500], "factory_hall");
    const hall_occupant = place(world, [1120, 2560], "soviet_mosin_nagant");
    hall_occupant.ai.building_check();
    assert.equal(hall_occupant.grid_square === hall.grid_square, false);
    assert.equal(hall_occupant.ai.in_building, true);

    const hall_shot = world_builder.spawn_object(world, [1188, 2500], "projectile", false);
    world.add_object(hall_shot);
    const hall_objects = world.grid_manager.get_projectile_collision_objects(hall_shot);
    assert.equal(hall_objects.includes(hall), true);
});

test("vehicle gunner pre-fire LOS re-check stops fire when the target moves behind a building", () => {
    const world = new World();
    const gunner_human = place(world, [0, 0], "german_soldier");
    const target = place(world, [400, 0], "soviet_mosin_nagant");
    const house = place(world, [200, 220], "village_house");

    const turret = {
        world_coords: [0, 0],
        rotation_angle: 0,
        ai: {
            handle_fire() {
                fired += 1;
                return true;
            },
            handle_fire_coax() {
                return false;
            },
        },
    };
    const crew = {
        vehicle_role: { vehicle: { ai: {} }, turret: turret, role_name: "gunner" },
        current_action: VehicleCrewAction.ENGAGING,
        target: target,
        calculated_turret_angle: 0,
        engage_primary_weapon: true,
        engage_coaxial_weapon: false,
    };
    gunner_human.ai.memory["task_vehicle_crew"] = crew;
    const gunner = new AIHumanVehicleGunner(gunner_human);

    let fired = 0;
    gunner.rotate_turret = () => true;
    gunner.action_engage_target();
    assert.equal(fired, 1);
    assert.equal(crew.target === target, true);

    house.world_coords = [200, 40];
    math_2d.bake_building_wall_circles(house);
    world.grid_manager.update_wo_object_square(house);
    fired = 0;
    crew.target = target;
    crew.current_action = VehicleCrewAction.ENGAGING;
    crew.engage_primary_weapon = true;
    gunner.action_engage_target();
    assert.equal(fired, 0);
    assert.equal(crew.target, null);
    assert.equal(crew.current_action, VehicleCrewAction.SCANNING);
});

test("indirect fire is not blocked by direct building LOS", () => {
    const world = new World();
    const observer = place(world, [0, 0], "german_soldier");
    const target = place(world, [0, 1400], "soviet_mosin_nagant");
    place(world, [0, 700], "village_house");

    observer.ai.squad = {
        faction: "german",
        faction_tactical: { hostile_factions: ["soviet"] },
    };
    target.ai.squad = { faction: "soviet" };
    target.ai.memory["current_task"] = "task_think";
    observer.ai.memory["current_task"] = "task_vehicle_crew";
    observer.ai.evaluate_targets(2000);

    assert.equal(observer.ai.human_targets.includes(target), false);
    assert.equal(observer.ai.indirect_human_targets.includes(target), true);
    assert.equal(observer.ai.human_targets.length, 0);

    const commander = new AIHumanVehicleCommander(observer);
    const vehicle = { world_coords: [0, 0] };
    const picked = commander.get_indirect_fire_targets(vehicle);
    assert.equal(picked.length, 1);
    assert.equal(picked[0] === target, true);
});

test("crew seat position does not jump when the grid square is not visible", () => {
    const world = new World();
    const vehicle = place(world, [0, 0], "soviet_t34_76_model_1943");
    const crewman = place(world, [0, 0], "german_soldier");
    const role = vehicle.ai.vehicle_crew.find((r: any) => r.seat_visible === true)
        || vehicle.ai.vehicle_crew[0];
    role.role_occupied = true;
    role.human = crewman;
    role.seat_visible = true;
    vehicle.grid_square.visible = false;
    vehicle.ai.update_child_position_rotation();

    const expected = math_2d.calculate_relative_position(
        role.seat_rotates_with_turret && role.turret !== null
            ? role.turret.world_coords
            : vehicle.world_coords,
        role.seat_rotates_with_turret && role.turret !== null
            ? role.turret.rotation_angle
            : vehicle.rotation_angle,
        role.seat_offset,
    );
    assert.equal(crewman.world_coords[0], expected[0]);
    assert.equal(crewman.world_coords[1], expected[1]);
});

test("units just outside a building wall do not get LOS through the building", () => {
    const world = new World();
    const house = place(world, [0, 0], "village_house");
    const observer = place(world, [0, 400], "german_soldier");
    // Wall centers sit near y=±85. y=0 is the interior; y=-110 and y=-140
    // are outside the back wall even though they overlap collision_radius.
    const inside = place(world, [0, 0], "soviet_mosin_nagant");
    const just_outside = place(world, [0, -110], "soviet_mosin_nagant");
    const outside_list = place(world, [0, -140], "soviet_mosin_nagant");
    inside.ai.building_check();
    just_outside.ai.building_check();
    outside_list.ai.building_check();

    const nearby = observer.ai._get_nearby_buildings(600);
    assert.equal(math_2d.point_inside_building(inside.world_coords, house), true);
    // Observer stands south of the house, so the south doorway still gives LOS.
    assert.equal(los_between(observer, inside, nearby), true);
    assert.equal(math_2d.point_inside_building(just_outside.world_coords, house), false);
    assert.equal(los_between(observer, just_outside, nearby), false);
    assert.equal(math_2d.point_inside_building(outside_list.world_coords, house), false);
    assert.equal(los_between(observer, outside_list, nearby), false);

    const hangar = place(world, [2000, 0], "hangar");
    const hangar_observer = place(world, [1600, 0], "german_soldier");
    const hangar_inside = place(world, [2000, 0], "soviet_mosin_nagant");
    const hangar_behind = place(world, [2420, 0], "soviet_mosin_nagant");
    hangar_inside.ai.building_check();
    hangar_behind.ai.building_check();
    const hangar_nearby = hangar_observer.ai._get_nearby_buildings(800);
    assert.equal(math_2d.point_inside_building(hangar_inside.world_coords, hangar), true);
    // Hangar walls are closed, so an outsider cannot see an occupant through them.
    assert.equal(los_between(hangar_observer, hangar_inside, hangar_nearby), false);
    assert.equal(math_2d.point_inside_building(hangar_behind.world_coords, hangar), false);
    assert.equal(los_between(hangar_observer, hangar_behind, hangar_nearby), false);

    const townhouse = place(world, [0, 2000], "townhouse_l");
    assert.equal(math_2d.point_inside_building([80, 2080], townhouse), false);
    const courtyard_target = place(world, [80, 2080], "soviet_mosin_nagant");
    const l_observer = place(world, [-250, 2000], "german_soldier");
    const l_nearby = l_observer.ai._get_nearby_buildings(500);
    assert.equal(los_between(l_observer, courtyard_target, l_nearby), false);
});

test("nearby building search covers diagonal candidates past the axis search radius", () => {
    const world = new World();
    const observer = place(world, [0, 0], "german_soldier");
    // Axis search of 800 puts a corner candidate near (800, 800), distance ~1131.
    // A blocker on that diagonal must still be collected.
    const blocker = place(world, [900, 900], "village_house");
    const buildings = observer.ai._get_nearby_buildings(800 * Math.SQRT2);
    assert.equal(buildings.includes(blocker), true);
    void blocker;
});
