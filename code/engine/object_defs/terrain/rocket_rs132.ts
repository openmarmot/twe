import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("rocket_rs132")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["sc250"], AINone);
    z.name = "rocket_rs132";
    z.weight = 23;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
