/**
 * Eastern Front road object definitions
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";
import {
    ROAD_TYPES,
    ROAD_TYPE_IDS,
    road_kind_for_identity,
    road_type_for_identity,
} from "../../road_types.js";

function make_road(identity: string): any {
    return register_object(identity)(function create(world: any, world_coords: any): any {
        void world_coords;
        const z: any = new WorldObject(world, [identity], AINone);
        const def = road_type_for_identity(identity);
        const kind = road_kind_for_identity(identity);
        z.name = "road";
        z.weight = 1000;
        z.rotation_angle = 0;
        z.no_update = true;
        z.is_ground_texture = true;
        z.collision = false;
        z.is_road = true;
        z.road_kind = kind;
        if (def !== null) {
            z.road_type = def.id;
            z.road_width = def.width;
            z.road_length = def.segment_length;
            z.road_stamp_half = def.width / 2.0 + def.shoulder_margin;
        }
        return z;
    });
}

export const creates: any[] = [];

for (let i = 0; i < ROAD_TYPE_IDS.length; i++) {
    const def = ROAD_TYPES[ROAD_TYPE_IDS[i]];
    creates.push(make_road(def.identities.straight));
    creates.push(make_road(def.identities.t));
    creates.push(make_road(def.identities.cross));
    creates.push(make_road(def.identities.end));
    if (def.id !== "main_road") {
        creates.push(make_road(def.identities.join));
    }
}
