/**
 * rg_42_grenade object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIThrowable } from "../../../../ai/ai_throwable.js";
import { register_object } from "../../../../engine/object_registry.js";

// 1 foot = 8.0608 game units, so 1 meter is 26.45 units.
const METER: any = 26.45;


export const create = register_object("rg_42_grenade")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["rg_42_grenade"], AIThrowable);
    z.name = "RG-42 Grenade";
    z.description = "A Soviet RG-42 fragmentation grenade with a scored liner.";
    z.minimum_visible_scale = 0.4;
    z.is_grenade = true;
    z.is_throwable = true;
    z.ai.explosive = true;
    // about 118 g TNT. Lethal blast near 1 m, casualty blast near 3 m.
    // smaller charge than the stick grenade, so the blast is the smaller part.
    z.ai.lethal_radius = 1.0 * METER;
    z.ai.explosion_radius = 3.0 * METER;
    z.ai.edge_power = 40;
    // three-layer scored liner. Brassey's gives a 20 m fragmentation range.
    // 25 m is the outer danger, not a ring of certain hits. 24 pieces stand in
    // for the liner: enough that a man in the open inside 10 m is likely hit.
    z.ai.shrapnel_count = 24;
    z.ai.fragment_range = 20 * METER;
    // UZRG delay is 3.2-4.2 seconds. A normal throw is about 25 m in 2 seconds.
    // Manuals put a hard throw at 30-40 m.
    z.ai.fuse_max_time = 3.7;
    z.ai.max_flight_time = 2.0;
    z.ai.range = 25 * METER;
    z.ai.max_speed = z.ai.range / z.ai.max_flight_time;
    // a defensive grenade. inside this the thrower is in his own fragment pattern.
    z.ai.min_range = 15 * METER;
    z.ai.has_fuse = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
