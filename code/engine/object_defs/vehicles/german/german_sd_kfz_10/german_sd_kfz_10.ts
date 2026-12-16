/**
 * 
 * german_sd_kfz_10 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_10")(function create(world: any, world_coords: any): any {
    let z: any;
    let passenger_positions: any;
    let x: any;
    let role: any;

    z = world_builder.spawn_object(world, world_coords, "german_sd_kfz_10_base", false);
    z.name = "Sd.Kfz.10";
    passenger_positions = [[15.0, (-(13.0))], [15.0, 0.0], [15.0, 12.0], [43.0, (-(13.0))], [42.0, 0.0], [42.0, 14.0]];
    for (x of py_range(6).toArray()) {
        role = new VehicleRole("passenger", z);
        role.is_passenger = true;
        role.seat_visible = true;
        role.seat_offset = passenger_positions.pop();
        z.ai.vehicle_crew.push(role);
    }
    return z;
});
