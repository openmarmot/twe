/**
 * Eastern Front farm field object definitions
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";
import { FIELD_IDENTITIES } from "../../farm_identities.js";

function make_field(identity: string): any {
    return register_object(identity)(function create(world: any, world_coords: any): any {
        void world_coords;
        const z: any = new WorldObject(world, [identity], AINone);
        z.name = identity;
        z.weight = 1000;
        z.rotation_angle = 0;
        z.no_update = true;
        z.is_ground_texture = true;
        z.collision = false;
        return z;
    });
}

export const creates: any[] = [];

for (let i = 0; i < FIELD_IDENTITIES.length; i++) {
    creates.push(make_field(FIELD_IDENTITIES[i]));
}
