/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

// import built in modules
import * as random from "../ts_compat/random.js";
import * as math from "../ts_compat/math.js";
import { py_int } from "../ts_compat/python_semantics.js";
import { py_list_pop } from "../ts_compat/py_runtime.js";

// import custom modules
import { MapObject } from "./map_object.js";
import * as math_2d from "./math_2d.js";
import * as world_builder from "./world_builder.js";
import * as log from "./log.js";

// ------------------------------------------------------------------------------
export function generate_civilians(map_objects: any[]): any[] {
    // generates and returns a array of civilian map_objects
    const civilians = [];

    for (let bi = 0; bi < map_objects.length; bi++) {
        const b = map_objects[bi];
        if (b.world_builder_identity === "warehouse") {
            const count = random.randint(0, 10);
            for (let _i = 0; _i < count; _i++) {
                const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
                const rotation = random.randint(0, 359);
                civilians.push(new MapObject("civilian_man", "", coords, rotation, []));
            }
        } else if (is_house_identity(b.world_builder_identity)) {
            const count = random.randint(1, 3);
            for (let _i = 0; _i < count; _i++) {
                const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
                const rotation = random.randint(0, 359);
                civilians.push(new MapObject("civilian_man", "", coords, rotation, []));
            }
        }
    }

    // unique civilian big cheese
    if (random.randint(1, 100) < 5) {
        const coords = [random.randint(-1000, 1000), random.randint(-1000, 1000)];
        const rotation = random.randint(0, 359);
        civilians.push(new MapObject("civilian_big_cheese", "", coords, rotation, []));
        log.add_data("note", "big_cheese added to map", true);
    }

    // unique civilian shovel_man
    if (random.randint(1, 100) < 5) {
        const coords = [random.randint(-1000, 1000), random.randint(-1000, 1000)];
        const rotation = random.randint(0, 359);
        civilians.push(new MapObject("civilian_shovel_man", "", coords, rotation, []));
        log.add_data("note", "shovel_man added to map", true);
    }

    // just in case there aren't any buildings of the right type
    if (civilians.length === 0) {
        const count = random.randint(20, 100);
        for (let _i = 0; _i < count; _i++) {
            const map_size = 2000;
            const coords = [random.randint(-map_size, map_size), random.randint(-map_size, map_size)];
            const rotation = random.randint(0, 359);
            civilians.push(new MapObject("civilian_man", "", coords, rotation, []));
        }
    }

    return civilians;
}

// ------------------------------------------------------------------------------
export function generate_clutter(map_objects: any[]): any[] {
    // generates and auto places small objects around the map
    // map_objects - array of map_objects
    // returns array of map_objects
    const clutter = [];

    for (let bi = 0; bi < map_objects.length; bi++) {
        const b = map_objects[bi];

        // industrial clutter
        if (b.world_builder_identity === "warehouse") {

            // - add crate with specific locations -
            const locations = []; // [position,rotation]
            locations.push([[36.0, 162.0], 0]);
            locations.push([[-30.0, 170.0], 0]);
            locations.push([[-85.0, 170.0], 0]);
            locations.push([[-150.0, 170.0], 0]);
            locations.push([[-86.0, 354.0], 90]);

            const crate_amount = random.randint(1, 3);
            for (let _i = 0; _i < crate_amount; _i++) {
                const location = py_list_pop(locations);
                const coords = math_2d.calculate_relative_position(b.world_coords, b.rotation, location[0]);
                const rotation = b.rotation + location[1];
                const crate = random.choice(["crate", "crate_mp40", "crate_random_consumables"]);
                clutter.push(new MapObject(crate, "crate", coords, rotation, []));
            }

            // add other random stuff
            const chance = random.randint(1, 7);
            const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
            const rotation = random.randint(0, 359);
            if (chance === 1 || chance === 2) {
                clutter.push(new MapObject("brown_chair", "brown chair", coords, rotation, []));
            }
            if (chance === 1 || chance === 3 || chance === 4) {
                // some overlap
                clutter.push(new MapObject("cupboard", "cupboard", coords, rotation, []));
            }
            if (chance === 5) {
                clutter.push(new MapObject("wood_log", "wood log", coords, rotation, []));
            }
            if (chance === 6) {
                clutter.push(new MapObject("barrel", "barrel", coords, rotation, []));
            }
            if (chance === 7) {
                clutter.push(new MapObject("red_bicycle", "red bicycle", coords, rotation, []));
            }

        // house clutter
        } else if (is_house_identity(b.world_builder_identity)) {

            // - add cupboard with specific locations -
            const cupboard_locations = []; // [position,rotation]
            cupboard_locations.push([[-46.0, 0.0], 0]);
            cupboard_locations.push([[-26.0, 48.0], 90]);
            cupboard_locations.push([[-33.0, -48.0], 90]);
            cupboard_locations.push([[9.0, -48.0], 90]);
            cupboard_locations.push([[31.0, -20.0], 0]);

            const cupboard_amount = random.randint(1, 2);
            for (let _i = 0; _i < cupboard_amount; _i++) {
                const location = py_list_pop(cupboard_locations);
                const coords = math_2d.calculate_relative_position(b.world_coords, b.rotation, location[0]);
                const rotation = b.rotation + location[1];
                clutter.push(new MapObject("cupboard", "cupboard", coords, rotation, []));
            }

            // - add other junk -
            const chance = random.randint(1, 8);
            const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
            const rotation = random.randint(0, 359);
            if (chance === 1 || chance === 2) {
                clutter.push(new MapObject("brown_chair", "brown chair", coords, rotation, []));
            }
            if (chance === 5) {
                clutter.push(new MapObject("wood_log", "wood log", coords, rotation, []));
            }
            if (chance === 6) {
                clutter.push(new MapObject("barrel", "barrel", coords, rotation, []));
            }
            if (chance === 7) {
                clutter.push(new MapObject("red_bicycle", "red bicycle", coords, rotation, []));
            }
        }
    }

    // add some crates

    // add some vehicles

    return clutter;
}

// ------------------------------------------------------------------------------
export function generate_map(map_areas: any[]): any[] {
    // entry point
    // generate a map. return a list of map objects
    //
    // map_areas : list of map areas to be created
    // options airport,rail_yard,town

    const map_objects = [];

    const min_world_size = 20000;

    const world_size = Math.max(min_world_size, map_areas.length * 4000);

    const coord_list = math_2d.get_random_constrained_coords_v2([0, 0], 8000, 5000, map_areas.length, [], 0);
    const town_coords = [];
    for (let ai = 0; ai < map_areas.length; ai++) {
        const map_area = map_areas[ai];
        if (map_area === "airport") {
            const generated = generate_map_area_airport(py_list_pop(coord_list), "airport");
            for (let i = 0; i < generated.length; i++) {
                map_objects.push(generated[i]);
            }
        } else if (map_area === "rail_yard") {
            const generated = generate_map_area_rail_yard(py_list_pop(coord_list), "rail_yard");
            for (let i = 0; i < generated.length; i++) {
                map_objects.push(generated[i]);
            }
        } else if (map_area === "town") {
            const town_coord = py_list_pop(coord_list);
            town_coords.push(town_coord);
            map_objects.push(new MapObject("world_area_town", "town", town_coord, 0, []));
        }
    }

    // generate dynamic roads between towns before village buildings so
    // street placement can keep every footprint off the road strip
    const dynamic_roads = generate_dynamic_roads(map_objects);
    for (let i = 0; i < dynamic_roads.length; i++) {
        map_objects.push(dynamic_roads[i]);
    }
    for (let ti = 0; ti < town_coords.length; ti++) {
        const generated = generate_street_village(town_coords[ti], map_objects);
        for (let i = 0; i < generated.length; i++) {
            map_objects.push(generated[i]);
        }
    }
    resolve_building_overlaps(map_objects);

    // generate clutter
    const clutter = generate_clutter(map_objects);
    for (let i = 0; i < clutter.length; i++) {
        map_objects.push(clutter[i]);
    }

    // generate vegetation (new generator already avoids buildings + roads via sized exclusions)
    const veg = generate_vegetation(map_objects, world_size);
    for (let i = 0; i < veg.length; i++) {
        map_objects.push(veg[i]);
    }

    // generate civilians
    const civilians = generate_civilians(map_objects);
    for (let i = 0; i < civilians.length; i++) {
        map_objects.push(civilians[i]);
    }

    // generate terrain

    return map_objects;
}

// ------------------------------------------------------------------------------
export function generate_map_area_airport(world_coords: any, name: any): any[] {
    const map_objects = [];
    // create a long runway
    const count = 400;
    const coords = math_2d.get_column_coords(world_coords, 80, count, 270, 4);
    for (let _i = 0; _i < count; _i++) {
        map_objects.push(new MapObject("concrete_square", "", py_list_pop(coords), random.choice([0, 90, 180, 270]), []));
    }

    // add hangars
    map_objects.push(new MapObject("hangar", "hangar", [world_coords[0] + 1500, world_coords[1] + 600], 0, []));
    map_objects.push(new MapObject("hangar", "hangar", [world_coords[0] + 2500, world_coords[1] + 600], 0, []));
    map_objects.push(new MapObject("hangar", "hangar", [world_coords[0] + 3500, world_coords[1] + 600], 0, []));

    // add a world_area map object so the tactical ai can recognize it, and so it shows up on maps
    const world_area = new MapObject("world_area_" + "airport", name, world_coords, 0, []);
    map_objects.push(world_area);

    return map_objects;
}

// ------------------------------------------------------------------------------
export function generate_map_area_rail_yard(world_coords: any, name: any): any[] {
    // generate rail yard map area
    log.add_data("warn", "map_generator.generate_map_area_rail_yard: not implemented", true);
    const map_objects = [];

    // add a world_area map object so the tactical ai can recognize it, and so it shows up on maps
    const world_area = new MapObject("world_area_" + "rail_yard", name, world_coords, 0, []);
    map_objects.push(world_area);
    return map_objects;
}

// ------------------------------------------------------------------------------
export const BUILDING_FOOTPRINTS: Record<string, { w: number, h: number }> = {
    "square_building": { w: 126, h: 116 },
    "warehouse": { w: 757, h: 421 },
    "hangar": { w: 781, h: 472 },
    "wooden_cottage": { w: 194, h: 146 },
    "village_house": { w: 275, h: 178 },
    "barn": { w: 387, h: 210 },
    "townhouse_l": { w: 339, h: 291 },
    "village_church": { w: 436, h: 226 },
    "ruined_house": { w: 258, h: 178 },
};

export const HOUSE_IDENTITIES = [
    "square_building",
    "wooden_cottage",
    "village_house",
    "barn",
    "townhouse_l",
    "village_church",
    "ruined_house",
];

export const BUILDING_IDENTITIES = HOUSE_IDENTITIES.concat(["warehouse", "hangar"]);

export function is_house_identity(identity: any): boolean {
    return HOUSE_IDENTITIES.indexOf(identity) !== -1;
}

export function is_building_identity(identity: any): boolean {
    return BUILDING_IDENTITIES.indexOf(identity) !== -1;
}

function normalized_rotation(rotation: any): number {
    let rot = Number(rotation) % 360;
    if (rot < 0) {
        rot += 360;
    }
    return rot;
}

function rotation_swaps_axes(rotation: any): boolean {
    const rot = normalized_rotation(rotation);
    return (rot > 45 && rot < 135) || (rot > 225 && rot < 315);
}

export function building_aabb(obj: any): number[] {
    const fp = BUILDING_FOOTPRINTS[obj.world_builder_identity];
    if (fp == null) {
        return [obj.world_coords[0], obj.world_coords[1], obj.world_coords[0], obj.world_coords[1]];
    }
    let w = fp.w;
    let h = fp.h;
    if (rotation_swaps_axes(obj.rotation)) {
        w = fp.h;
        h = fp.w;
    }
    const cx = obj.world_coords[0];
    const cy = obj.world_coords[1];
    return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
}

export function road_aabb(obj: any): number[] {
    const cx = obj.world_coords[0];
    const cy = obj.world_coords[1];
    if (rotation_swaps_axes(obj.rotation)) {
        return [cx - ROAD_SEGMENT_LENGTH / 2, cy - ROAD_WIDTH / 2, cx + ROAD_SEGMENT_LENGTH / 2, cy + ROAD_WIDTH / 2];
    }
    return [cx - ROAD_WIDTH / 2, cy - ROAD_SEGMENT_LENGTH / 2, cx + ROAD_WIDTH / 2, cy + ROAD_SEGMENT_LENGTH / 2];
}

export function aabb_overlap(a: number[], b: number[], margin: number = 0): boolean {
    return !(
        a[2] + margin <= b[0]
        || b[2] + margin <= a[0]
        || a[3] + margin <= b[1]
        || b[3] + margin <= a[1]
    );
}

function building_hits_blockers(b: any, buildings: any[], roads: any[]): boolean {
    const aabb = building_aabb(b);
    for (let ri = 0; ri < roads.length; ri++) {
        if (aabb_overlap(aabb, road_aabb(roads[ri]), 4)) {
            return true;
        }
    }
    for (let i = 0; i < buildings.length; i++) {
        const other = buildings[i];
        if (other === b) {
            continue;
        }
        if (aabb_overlap(aabb, building_aabb(other), 4)) {
            return true;
        }
    }
    return false;
}

function relocate_building(b: any, buildings: any[], roads: any[]): void {
    if (!building_hits_blockers(b, buildings, roads)) {
        return;
    }
    const origin = [b.world_coords[0], b.world_coords[1]];
    const steps = [48, 96, 144, 192, 256, 320, 400, 500, 640, 800, 1000];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let si = 0; si < steps.length; si++) {
        const dist = steps[si];
        for (let di = 0; di < dirs.length; di++) {
            b.world_coords = [origin[0] + dirs[di][0] * dist, origin[1] + dirs[di][1] * dist];
            if (!building_hits_blockers(b, buildings, roads)) {
                return;
            }
        }
    }
    b.world_coords = origin;
}

export function resolve_building_overlaps(map_objects: any[]): void {
    const buildings = [];
    const roads = [];
    for (let i = 0; i < map_objects.length; i++) {
        const obj = map_objects[i];
        if (is_building_identity(obj.world_builder_identity)) {
            buildings.push(obj);
        } else if (obj.world_builder_identity === "road_300") {
            roads.push(obj);
        }
    }

    // hangars stay put; village buildings move if a road or hangar is in the way
    for (let pass = 0; pass < 4; pass++) {
        for (let bi = 0; bi < buildings.length; bi++) {
            const b = buildings[bi];
            relocate_building(b, buildings, roads);
        }
    }
}

function footprint_hits_any(aabb: number[], objects: any[], margin: number): boolean {
    for (let i = 0; i < objects.length; i++) {
        const obj = objects[i];
        if (obj.world_builder_identity === "road_300") {
            if (aabb_overlap(aabb, road_aabb(obj), margin)) {
                return true;
            }
        } else if (is_building_identity(obj.world_builder_identity)) {
            if (aabb_overlap(aabb, building_aabb(obj), margin)) {
                return true;
            }
        }
    }
    return false;
}

function pick_village_building(allow_church: boolean): string {
    const roll = random.randint(1, 100);
    if (allow_church && roll <= 4) {
        return "village_church";
    }
    if (roll <= 30) {
        return "wooden_cottage";
    }
    if (roll <= 56) {
        return "village_house";
    }
    if (roll <= 72) {
        return "barn";
    }
    if (roll <= 86) {
        return "townhouse_l";
    }
    if (roll <= 94) {
        return "ruined_house";
    }
    return "square_building";
}

// ------------------------------------------------------------------------------
export function generate_street_village(world_coords: any, existing_objects: any[] = []): any[] {
    // street village: one local road with buildings facing the street
    const map_objects = [];
    const occupied = existing_objects.slice();
    const horizontal = random.choice([true, false]);
    const street_half = random.randint(900, 1400);
    const street_start = horizontal
        ? [world_coords[0] - street_half, world_coords[1]]
        : [world_coords[0], world_coords[1] - street_half];
    const street_end = horizontal
        ? [world_coords[0] + street_half, world_coords[1]]
        : [world_coords[0], world_coords[1] + street_half];
    const street = generate_road(street_start, street_end, "road_300", ROAD_SEGMENT_LENGTH);
    for (let i = 0; i < street.length; i++) {
        map_objects.push(street[i]);
        occupied.push(street[i]);
    }

    const want_church = random.randint(1, 100) <= 35;
    let church_placed = false;
    const sides = [-1, 1];
    const gap = 28;
    const road_half = ROAD_WIDTH / 2;

    if (want_church) {
        const church_rot = horizontal ? 0 : 90;
        const fp = BUILDING_FOOTPRINTS["village_church"];
        const depth = horizontal ? fp.h : fp.w;
        const church_coord = horizontal
            ? [world_coords[0], world_coords[1] - (road_half + gap + depth / 2)]
            : [world_coords[0] - (road_half + gap + depth / 2), world_coords[1]];
        const church = new MapObject("village_church", "village church", church_coord, church_rot, []);
        if (!footprint_hits_any(building_aabb(church), occupied, 8)) {
            map_objects.push(church);
            occupied.push(church);
            church_placed = true;
        }
    }

    for (let si = 0; si < sides.length; si++) {
        const side = sides[si];
        if (church_placed && ((horizontal && side < 0) || (!horizontal && side < 0))) {
            // church already occupies the north / west frontage near the center
        }
        let cursor = -street_half + 80;
        while (cursor < street_half - 80) {
            let identity = pick_village_building(false);
            if (random.randint(1, 100) <= 8) {
                identity = "warehouse";
            }
            const fp = BUILDING_FOOTPRINTS[identity];
            const rotation = horizontal
                ? (side < 0 ? 0 : 180)
                : (side < 0 ? 270 : 90);
            const along = rotation_swaps_axes(rotation) ? fp.h : fp.w;
            const depth = rotation_swaps_axes(rotation) ? fp.w : fp.h;
            const center_along = cursor + along / 2;
            const offset = road_half + gap + depth / 2;
            const coord = horizontal
                ? [world_coords[0] + center_along, world_coords[1] + side * offset]
                : [world_coords[0] + side * offset, world_coords[1] + center_along];
            const building = new MapObject(identity, identity, coord, rotation, []);
            if (!footprint_hits_any(building_aabb(building), occupied, 8)) {
                map_objects.push(building);
                occupied.push(building);
                cursor += along + gap;
            } else {
                cursor += 40;
            }
        }
    }

    return map_objects;
}

// ------------------------------------------------------------------------------
export function generate_map_area_town(world_coords: any, name: any): any[] {
    const map_objects = [];
    const generated = generate_street_village(world_coords, []);
    for (let i = 0; i < generated.length; i++) {
        map_objects.push(generated[i]);
    }
    const world_area = new MapObject("world_area_" + "town", name, world_coords, 0, []);
    map_objects.push(world_area);
    return map_objects;
}

// ------------------------------------------------------------------------------
// road_300.png is 300x300. the beige strip runs the full height and is 113px
// wide, centered on the sprite. one segment is 300 world units long.
export const ROAD_SEGMENT_LENGTH = 300;
export const ROAD_WIDTH = 113;

// ------------------------------------------------------------------------------
export function generate_road(start_coords: any, end_coords: any, road_type: any, segment_height: any, anchor: any = "start"): any[] {
    // lay straight road segments from start_coords toward end_coords.
    //
    // road_type: world_builder_identity of the road segment
    // anchor 'start': the first segment begins on start_coords. the last
    // segment can run past end_coords.
    // anchor 'end': the leading edge of the last segment stops on end_coords.
    // extra length hangs past start_coords instead, so a spur can meet a
    // crossing road without sticking out the far side.
    const actual_distance = math_2d.get_distance(start_coords, end_coords);
    if (actual_distance < 1) {
        return [];
    }

    const actual_rotation = math_2d.get_rotation(start_coords, end_coords);
    const direction = math_2d.get_heading_vector(start_coords, end_coords);
    const number_of_segments = math.ceil(actual_distance / segment_height);
    const half = segment_height / 2.0;
    const segments = [];

    for (let i = 0; i < number_of_segments; i++) {
        let center_pos;
        if (anchor === "end") {
            // i=0 is the junction segment. step back toward the start.
            const along = half + i * segment_height;
            center_pos = [
                end_coords[0] - direction[0] * along,
                end_coords[1] - direction[1] * along];
        } else {
            const along = i * segment_height + half;
            center_pos = [
                start_coords[0] + direction[0] * along,
                start_coords[1] + direction[1] * along];
        }
        segments.push(new MapObject(road_type, road_type, center_pos, actual_rotation, []));
    }

    return segments;
}

// ------------------------------------------------------------------------------
export function generate_dynamic_roads(map_objects: any[]): any[] {
    const towns = [];
    for (let i = 0; i < map_objects.length; i++) {
        const obj = map_objects[i];
        if (obj.world_builder_identity === "world_area_town") {
            towns.push(obj);
        }
    }
    if (towns.length <= 1) {
        return [];
    }
    const xs = [];
    const ys = [];
    for (let i = 0; i < towns.length; i++) {
        xs.push(towns[i].world_coords[0]);
        ys.push(towns[i].world_coords[1]);
    }
    let y_sum = 0;
    for (let i = 0; i < ys.length; i++) {
        y_sum += ys[i];
    }
    const y_mean = y_sum / ys.length;
    let x_min = xs[0];
    let x_max = xs[0];
    for (let i = 1; i < xs.length; i++) {
        if (xs[i] < x_min) {
            x_min = xs[i];
        }
        if (xs[i] > x_max) {
            x_max = xs[i];
        }
    }
    x_min = x_min - 2000;
    x_max = x_max + 2000;
    const roads = generate_road([x_min, y_mean], [x_max, y_mean], "road_300", ROAD_SEGMENT_LENGTH);
    // stop each spur just inside the far edge of the main road. aiming short
    // by a fixed 150 and then letting the last 300-long segment run past that
    // point left either a gap or a stub, depending on the leftover distance.
    const end_inset = 12;
    const half_width = ROAD_WIDTH / 2.0;
    for (let ti = 0; ti < towns.length; ti++) {
        const t = towns[ti];
        const dy = t.world_coords[1] - y_mean;
        if (Math.abs(dy) < 1) {
            continue;
        }
        const side = dy > 0 ? 1 : -1;
        const tip_y = y_mean - side * (half_width - end_inset);
        const tip = [t.world_coords[0], tip_y];
        // leave the street-village core clear; the spur meets the town edge
        const village_clear = 820;
        let start_y = t.world_coords[1] - side * village_clear;
        if ((side > 0 && start_y < tip_y) || (side < 0 && start_y > tip_y)) {
            start_y = t.world_coords[1];
        }
        const start = [t.world_coords[0], start_y];
        const spur = generate_road(
            start, tip, "road_300", ROAD_SEGMENT_LENGTH, "end");
        for (let i = 0; i < spur.length; i++) {
            roads.push(spur[i]);
        }
    }
    return roads;
}

// ------------------------------------------------------------------------------
export function generate_vegetation(map_objects: any[], world_size: number): any[] {
    // generates vegetation
    // this should be run after buildings are created
    // map_objects - list of existing map objects
    // world_size - size of map in all directions. should be > than town generation size
    // returns a list of vegetation map objects
    //
    // New implementation:
    // - Much faster generation (cheap local rejection instead of many heavy
    //   get_random_constrained_* calls per forest clump).
    // - Proper sized exclusion zones for buildings and (sampled) roads so vegetation
    //   does not overlap man-made features.
    // - Designed so you can easily increase coverage/density by adjusting a handful
    //   of constants without the function becoming slow.
    const vegetation = [];
    const half = world_size;

    // Build sized exclusion zones once: (cx, cy, clearance_radius)
    // These radii are chosen to keep sprites from visually/physically overlapping
    // buildings, runways, and roads (with a little extra margin).
    const exclusions = []; // (x, y, rad)
    const building_clear: Record<string, number> = {
        "hangar": 620,
        "warehouse": 430,
        "square_building": 130,
        "wooden_cottage": 130,
        "village_house": 175,
        "barn": 230,
        "townhouse_l": 235,
        "village_church": 255,
        "ruined_house": 170,
        "concrete_square": 48,
    };
    const ROAD_CLEAR = 148;

    const roads = [];
    for (let i = 0; i < map_objects.length; i++) {
        const obj = map_objects[i];
        const wid = obj.world_builder_identity;
        if (Object.prototype.hasOwnProperty.call(building_clear, wid)) {
            const c = obj.world_coords;
            exclusions.push([c[0], c[1], building_clear[wid]]);
        } else if (wid === "road_300") {
            roads.push(obj);
        }
    }

    for (let ri = 0; ri < roads.length; ri++) {
        const r = roads[ri];
        // Sample a few points along each road segment for decent linear avoidance
        const c = r.world_coords;
        let rot = 0;
        if (r != null && Object.prototype.hasOwnProperty.call(r, "rotation")) {
            rot = r.rotation;
        }
        const rad = math.radians(rot);
        const hx = math.cos(rad);
        const hy = math.sin(rad);
        const offsets = [-110.0, 0.0, 110.0];
        for (let oi = 0; oi < offsets.length; oi++) {
            const off = offsets[oi];
            exclusions.push([c[0] + off * hx, c[1] + off * hy, ROAD_CLEAR]);
        }
    }

    // Fast helpers (nested so they can see exclusions list)
    function _clear(x: number, y: number, margin: number): boolean {
        for (let i = 0; i < exclusions.length; i++) {
            const cx = exclusions[i][0];
            const cy = exclusions[i][1];
            const rad = exclusions[i][2];
            const dx = x - cx;
            const dy = y - cy;
            if (dx * dx + dy * dy < (rad + margin) * (rad + margin)) {
                return false;
            }
        }
        return true;
    }

    function _pick_shape(): string {
        // weighted: ovals/kidneys more common than plain circles
        return random.choices(
            ["circle", "oval", "kidney"], [0.18, 0.42, 0.40])[0];
    }

    function _sample_blob(cx: number, cy: number, major: number, minor: number, orient: number, shape: string, edge_bias: number = 0.5): number[] {
        // sample a point inside an oriented blob.
        // edge_bias: 0.5 ~ area-uniform disk; higher packs toward edge; lower toward center.
        // shape: circle | oval | kidney
        const r = random.random() ** edge_bias;
        const t = random.random() * math.pi * 2;
        const ux = r * math.cos(t);
        const uy = r * math.sin(t);
        let lx;
        let ly;
        if (shape === "circle") {
            lx = ux * major;
            ly = uy * major;
        } else if (shape === "oval") {
            lx = ux * major;
            ly = uy * minor;
        } else {
            // kidney / cashew: elongate, then bend so one long side is concave
            lx = ux * major * (0.78 + 0.22 * Math.abs(uy));
            ly = uy * minor;
            lx = lx + 0.52 * major * (uy * uy);
        }
        const ca = math.cos(orient);
        const sa = math.sin(orient);
        return [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca];
    }

    function _blob_axes(size: number, shape: string): number[] {
        // return (major, minor) radii for a given nominal size + shape
        if (shape === "circle") {
            return [size, size];
        }
        if (shape === "oval") {
            const aspect = random.uniform(0.38, 0.72);
            return [size, size * aspect];
        }
        // kidney: fairly elongated
        const aspect = random.uniform(0.42, 0.70);
        return [size, size * aspect];
    }

    function too_close(points: number[][], x: number, y: number, sep: number): boolean {
        const sep2 = sep * sep;
        for (let i = 0; i < points.length; i++) {
            const dx = points[i][0] - x;
            const dy = points[i][1] - y;
            if (dx * dx + dy * dy < sep2) {
                return true;
            }
        }
        return false;
    }

    // --- 1. Small meadow clumps (never place solo terrain_green) ---
    // terrain_green has a square sprite that looks bad in isolation; always
    // place it in tight clumps so the pattern blends.
    const MEADOW_CLUMPS = random.randint(55, 95);
    const MEADOW_SEP = 420;
    const MEADOW_MARGIN = 28;
    const meadow_seeds: number[][] = [];
    let m_att = 0;
    const m_max = MEADOW_CLUMPS * 40;
    while (meadow_seeds.length < MEADOW_CLUMPS && m_att < m_max) {
        m_att += 1;
        const mx = random.randint(-half, half);
        const my = random.randint(-half, half);
        if (!_clear(mx, my, MEADOW_MARGIN)) {
            continue;
        }
        if (too_close(meadow_seeds, mx, my, MEADOW_SEP)) {
            continue;
        }
        meadow_seeds.push([Number(mx), Number(my)]);
    }
    for (let si = 0; si < meadow_seeds.length; si++) {
        const seed = meadow_seeds[si];
        const shape = _pick_shape();
        const axes = _blob_axes(random.uniform(55, 130), shape);
        const major = axes[0];
        const minor = axes[1];
        const orient = random.random() * math.pi * 2;
        const n_green = random.randint(4, 12);
        const g_sep = 28;
        const greens: number[][] = [];
        let ga = 0;
        const gmax = n_green * 40;
        while (greens.length < n_green && ga < gmax) {
            ga += 1;
            const sampled = _sample_blob(seed[0], seed[1], major, minor, orient, shape, 0.55);
            const gx = sampled[0];
            const gy = sampled[1];
            if (!_clear(gx, gy, 4)) {
                continue;
            }
            if (too_close(greens, gx, gy, g_sep)) {
                continue;
            }
            greens.push([gx, gy]);
        }
        // drop undersized clumps so we never leave a few lonely squares
        if (greens.length < 3) {
            continue;
        }
        for (let gi = 0; gi < greens.length; gi++) {
            const gc = greens[gi];
            vegetation.push(new MapObject(
                "terrain_green", "terrain_green", gc, random.randint(0, 359), []));
        }
    }

    // --- 2. Forest patches (main "more vegetation" mechanism) ---
    // Each patch picks a density profile and a blob shape so the map reads as
    // mixed open woodland / medium stands / thick forest, not uniform circles.
    const NUM_PATCHES = random.randint(90, 190);
    const PATCH_SEP = 590;
    const PATCH_MARGIN = 210;
    // density: (tree_count_scale, tree_sep, green_fill_scale, understory_chance)
    const DENSITY_PROFILES: Record<string, number[]> = {
        "sparse": [0.45, 110, 0.22, 0.18],
        "medium": [0.85, 82, 0.48, 0.38],
        "dense": [1.35, 62, 0.78, 0.58],
    };
    const DENSITY_WEIGHTS = [0.30, 0.45, 0.25]; // sparse, medium, dense

    const patches: number[][] = [];
    let attempts = 0;
    const max_att = NUM_PATCHES * 45;
    while (patches.length < NUM_PATCHES && attempts < max_att) {
        attempts += 1;
        const px = random.randint(-half, half);
        const py = random.randint(-half, half);
        if (!_clear(px, py, PATCH_MARGIN)) {
            continue;
        }
        if (too_close(patches, px, py, PATCH_SEP)) {
            continue;
        }
        patches.push([px, py]);
    }

    for (let pi = 0; pi < patches.length; pi++) {
        const seed = patches[pi];
        const dens_name = random.choices(
            ["sparse", "medium", "dense"], DENSITY_WEIGHTS)[0];
        const profile = DENSITY_PROFILES[dens_name];
        const t_scale = profile[0];
        const t_sep = profile[1];
        const g_scale = profile[2];
        const under_p = profile[3];
        const shape = _pick_shape();
        const orient = random.random() * math.pi * 2;
        const size = random.uniform(340, 700);
        const axes = _blob_axes(size, shape);
        const major = axes[0];
        const minor = axes[1];

        // trees
        const area_scale = (major * minor) / (520.0 * 520.0);
        const n_trees = Math.max(2, py_int(random.randint(6, 22) * t_scale * math.sqrt(Math.max(0.25, area_scale))));
        const t_margin = 30;
        const trees: number[][] = [];
        let ta = 0;
        const tmax = n_trees * 70;
        while (trees.length < n_trees && ta < tmax) {
            ta += 1;
            // trees slightly more center-weighted in dense stands, more spread in sparse
            const edge = dens_name === "sparse" ? 0.78 : (dens_name === "medium" ? 0.62 : 0.48);
            const sampled = _sample_blob(seed[0], seed[1], major, minor, orient, shape, edge);
            const tx = sampled[0];
            const ty = sampled[1];
            if (!_clear(tx, ty, t_margin)) {
                continue;
            }
            if (too_close(trees, tx, ty, t_sep)) {
                continue;
            }
            trees.push([tx, ty]);
        }
        for (let ti = 0; ti < trees.length; ti++) {
            const tc = trees[ti];
            const rot = random.randint(0, 359);
            vegetation.push(new MapObject("pinus_sylvestris", "pinus_sylvestris", tc, rot, []));
            // small under-tree clump (never a single square)
            if (random.random() < under_p) {
                const clump = random.randint(3, 6);
                for (let _i = 0; _i < clump; _i++) {
                    const ox = random.randint(-30, 30);
                    const oy = random.randint(-30, 30);
                    vegetation.push(new MapObject(
                        "terrain_green", "terrain_green",
                        [tc[0] + ox, tc[1] + oy], random.randint(0, 359), []));
                }
            }
        }

        // ground cover fill inside the same blob (main green carpet)
        const g_major = major + random.uniform(60, 160);
        const g_minor = minor + random.uniform(40, 120);
        const target_g = py_int((g_major / 82.0) * (g_minor / 82.0) * g_scale);
        const g_margin = 2;
        let added = 0;
        let tries = 0;
        const max_tries = Math.max(30, target_g * 4);
        while (added < target_g && tries < max_tries) {
            tries += 1;
            const sampled = _sample_blob(seed[0], seed[1], g_major, g_minor, orient, shape, 0.5);
            const ex = sampled[0];
            const ey = sampled[1];
            if (_clear(ex, ey, g_margin)) {
                vegetation.push(new MapObject(
                    "terrain_green", "terrain_green",
                    [Number(ex), Number(ey)], random.randint(0, 359), []));
                added += 1;
            }
        }

        // lobe / satellite sub-clumps: push along the long axis to reinforce
        // kidney/oval silhouettes (and break remaining circular feel)
        if (dens_name !== "sparse" && random.random() < 0.70) {
            const nsubs = dens_name === "medium" ? 1 : random.randint(1, 2);
            for (let _s = 0; _s < nsubs; _s++) {
                // prefer offset along major axis with some lateral noise
                const along = random.uniform(0.35, 0.75) * major * random.choice([-1.0, 1.0]);
                const across = random.gauss(0, minor * 0.28);
                const ca = math.cos(orient);
                const sa = math.sin(orient);
                const sub_c = [
                    seed[0] + along * ca - across * sa,
                    seed[1] + along * sa + across * ca,
                ];
                const sub_shape = random.choice(["oval", "kidney", shape]);
                const sub_axes = _blob_axes(
                    random.uniform(0.35, 0.65) * major, sub_shape);
                const sub_major = sub_axes[0];
                const sub_minor = sub_axes[1];
                const sub_orient = orient + random.uniform(-0.55, 0.55);
                const sub_target = py_int((sub_major / 88.0) * (sub_minor / 88.0) * g_scale * 0.85);
                let st = 0;
                const smax = Math.max(15, sub_target * 3);
                let placed = 0;
                while (placed < sub_target && st < smax) {
                    st += 1;
                    const sampled = _sample_blob(
                        sub_c[0], sub_c[1], sub_major, sub_minor,
                        sub_orient, sub_shape, 0.5);
                    const ex = sampled[0];
                    const ey = sampled[1];
                    if (_clear(ex, ey, 2)) {
                        vegetation.push(new MapObject(
                            "terrain_green", "terrain_green",
                            [Number(ex), Number(ey)], random.randint(0, 359), []));
                        placed += 1;
                    }
                }
            }
        }
    }

    // --- 3. Scattered trees (open country, light understory) ---
    const SCAT_TARGET = random.randint(90, 240);
    const SCAT_SEP = 225;
    const SCAT_MARGIN = 48;
    const scats: number[][] = [];
    let sa = 0;
    const smax = SCAT_TARGET * 55;
    while (scats.length < SCAT_TARGET && sa < smax) {
        sa += 1;
        const sx = random.randint(-half, half);
        const sy = random.randint(-half, half);
        if (!_clear(sx, sy, SCAT_MARGIN)) {
            continue;
        }
        if (too_close(scats, sx, sy, SCAT_SEP)) {
            continue;
        }
        scats.push([sx, sy]);
    }
    for (let sci = 0; sci < scats.length; sci++) {
        const sc = scats[sci];
        const rot = random.randint(0, 359);
        vegetation.push(new MapObject("pinus_sylvestris", "pinus_sylvestris", sc, rot, []));
        // small under-tree clump (never a single square)
        if (random.random() < 0.28) {
            const clump = random.randint(3, 5);
            for (let _i = 0; _i < clump; _i++) {
                vegetation.push(new MapObject(
                    "terrain_green", "terrain_green",
                    [sc[0] + random.randint(-28, 28), sc[1] + random.randint(-28, 28)],
                    random.randint(0, 359), []));
            }
        }
    }

    return vegetation;
}

// Python imports world_builder. The binding is live and is not read while
// either module is still evaluating.
void world_builder;
