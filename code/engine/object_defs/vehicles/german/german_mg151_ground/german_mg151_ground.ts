/**
 * 
 * german_mg151_ground object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * One MG 151/20 on an improvised ground mount. Luftwaffe stocks of the
 * aircraft gun were put on pipes, logs, and other local pedestals for
 * airfield and object defense. The triple mount was the systematic
 * version. This one is a single gun.
 * The sprite is the sMG42. Crew push it, same as that mount.
 * The gun is about 42 kg. The improvised carriage brings it to 75 kg.
 */

import { py_bool, py_float } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export function _add_belts(world: any, world_coords: any, vehicle: any, projectile: any, count: any) {
    let _: any;
    let belt: any;

    for (_ of py_range(count).toArray()) {
        belt = world_builder.spawn_object(world, world_coords, "mg151_20_belt", false);
        if (py_bool((projectile !== null))) {
            world_builder.load_magazine(world, belt, projectile, true);
        }
        // inventory, not the ammo rack. a single gun reload takes the belt
        // from inventory. the sMG42 stores its belts the same way.
        vehicle.add_inventory(belt);
    }
}
export const create = register_object("german_mg151_ground")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;

    z = new WorldObject(world, ["smg42_base"], AIVehicle);
    z.name = "MG 151/20 Ground Mount";
    z.is_vehicle = true;
    z.is_towable = false;
    turret = world_builder.spawn_object(world, world_coords, "mg151_ground_turret", true);
    turret.ai.position_offset = [0, 0];
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [28.8, 20.0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [19.6, (-(0.4))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_offset = [27.6, (-(28.0))];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 75 kg. a step slower than the 32 kg Lafette (90).
    z.ai.max_speed = 85;
    z.ai.max_offroad_speed = 85;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[0.0, 0.0], 25]);
    z.weight = 75;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.ammo_rack_capacity = 12;
    // the gun starts on the mine shell. AP stays in the pile.
    // 5 mine belts (one on the gun), 2 AP, 1 APHE. 1,600 rounds.
    world_builder.load_magazine(world, turret.ai.primary_weapon.ai.magazine, "20x82_M-Geschoss", true);
    _add_belts(world, world_coords, z, "20x82_M-Geschoss", 4);
    _add_belts(world, world_coords, z, null, 2);
    _add_belts(world, world_coords, z, "20x82_Pzsprgr", 1);
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
