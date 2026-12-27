/**
 * Eastern Front ground plate and cover object definitions
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";
import {
    GROUND_COVER_IDENTITIES,
    GROUND_PLATE_IDENTITIES,
} from "../../ground_identities.js";

function make_ground_decor(identity: string): any {
    return register_object(identity)(function create(world: any, world_coords: any): any {
        void world_coords;
        const z: any = new WorldObject(world, [identity], AINone);
        z.name = identity;
        z.weight = 1000;
        z.rotation_angle = Number(random.randint(0, 359));
        z.no_update = true;
        z.is_ground_texture = true;
        z.collision = false;
        z.default_scale = 1;
        return z;
    });
}

export const creates: any[] = [];

for (let i = 0; i < GROUND_PLATE_IDENTITIES.length; i++) {
    creates.push(make_ground_decor(GROUND_PLATE_IDENTITIES[i]));
}
for (let i = 0; i < GROUND_COVER_IDENTITIES.length; i++) {
    creates.push(make_ground_decor(GROUND_COVER_IDENTITIES[i]));
}
