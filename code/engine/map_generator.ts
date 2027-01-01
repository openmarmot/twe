import * as random from "../ts_compat/random.js";
import * as math from "../ts_compat/math.js";
import { py_int } from "../ts_compat/python_semantics.js";
import { py_list_pop } from "../ts_compat/py_runtime.js";

// import custom modules
import { MapObject } from "./map_object.js";
import * as math_2d from "./math_2d.js";
import * as world_builder from "./world_builder.js";
import * as log from "./log.js";
import {
    generate_road_network,
    point_hits_corridors,
    sample_polyline,
} from "./road_network.js";
import type { AirportBox } from "./road_network.js";
import {
    BUILDING_SPRITE_HALF,
    building_half_extent,
    building_overlaps_any_corridor,
    corridors_from_map_objects,
    rotated_rect_corners,
    ROAD_TYPES,
    road_corridor_half,
} from "./road_types.js";
import { tree_terrain_radius } from "./tree_identities.js";
import { generate_farm_fields } from "./farm_fields.js";
import { is_field_identity } from "./farm_identities.js";
import {
    airfield_building_side_point,
    collect_airport_boxes,
    generate_map_area_airport as layout_airport,
} from "./airport_layout.js";

export const HOUSE_IDENTITIES = [
    "wooden_cottage",
    "village_house",
    "barn",
    "townhouse_l",
    "village_church",
    "ruined_house",
];

export const INDUSTRIAL_IDENTITIES = [
    "factory_hall",
    "machine_shop",
    "freight_depot",
    "grain_mill",
    "ruined_factory",
];

export function is_house_identity(identity: any): boolean {
    return HOUSE_IDENTITIES.indexOf(identity) !== -1;
}

export function is_industrial_identity(identity: any): boolean {
    return INDUSTRIAL_IDENTITIES.indexOf(identity) !== -1;
}

export function is_building_identity(identity: any): boolean {
    return is_house_identity(identity)
        || is_industrial_identity(identity)
        || identity === "hangar"
        || identity === "hangar_camo"
        || identity === "field_hangar_wooden"
        || identity === "tent_hangar"
        || identity === "wooden_barracks_hut"
        || identity === "flight_control_hut"
        || identity === "control_building_brick"
        || identity === "turf_dugout"
        || identity === "soviet_log_shelter";
}

function pick_industrial(): string {
    return random.choice(INDUSTRIAL_IDENTITIES);
}

function pick_street_house(): string {
    const roll = random.randint(1, 100);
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
    return "ruined_house";
}

function pick_farm_house(): string {
    const roll = random.randint(1, 100);
    if (roll <= 40) {
        return "wooden_cottage";
    }
    if (roll <= 75) {
        return "barn";
    }
    return "ruined_house";
}

export function generate_civilians(map_objects: any[], corridors: any[] = []): any[] {
    // generates and returns a array of civilian map_objects
    const civilians = [];

    for (let bi = 0; bi < map_objects.length; bi++) {
        const b = map_objects[bi];
        if (is_industrial_identity(b.world_builder_identity)) {
            const count = random.randint(0, 10);
            for (let _i = 0; _i < count; _i++) {
                const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
                if (point_hits_corridors(coords[0], coords[1], corridors, 8)) {
                    continue;
                }
                const rotation = random.randint(0, 359);
                civilians.push(new MapObject("civilian_man", "", coords, rotation, []));
            }
        } else if (is_house_identity(b.world_builder_identity)) {
            const count = random.randint(1, 3);
            for (let _i = 0; _i < count; _i++) {
                const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
                if (point_hits_corridors(coords[0], coords[1], corridors, 8)) {
                    continue;
                }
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

    // just in case there aren't any buildings of the right type.
    // Townless airport maps stay empty of this fallback crowd.
    let has_airport = false;
    for (let i = 0; i < map_objects.length; i++) {
        if (map_objects[i].world_builder_identity === "world_area_airport") {
            has_airport = true;
            break;
        }
    }
    if (civilians.length === 0 && !has_airport) {
        const count = random.randint(20, 100);
        for (let _i = 0; _i < count; _i++) {
            const map_size = 2000;
            const coords = [random.randint(-map_size, map_size), random.randint(-map_size, map_size)];
            if (point_hits_corridors(coords[0], coords[1], corridors, 8)) {
                continue;
            }
            const rotation = random.randint(0, 359);
            civilians.push(new MapObject("civilian_man", "", coords, rotation, []));
        }
    }

    return civilians;
}

export function generate_clutter(map_objects: any[], corridors: any[] = []): any[] {
    // generates and auto places small objects around the map
    // map_objects - array of map_objects
    // returns array of map_objects
    const clutter = [];

    for (let bi = 0; bi < map_objects.length; bi++) {
        const b = map_objects[bi];

        // industrial clutter
        if (is_industrial_identity(b.world_builder_identity)) {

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
                if (point_hits_corridors(coords[0], coords[1], corridors, 6)) {
                    continue;
                }
                const crate = random.choice(["crate", "crate_mp40", "crate_random_consumables"]);
                clutter.push(new MapObject(crate, "crate", coords, rotation, []));
            }

            // add other random stuff
            const chance = random.randint(1, 7);
            const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
            const rotation = random.randint(0, 359);
            if (point_hits_corridors(coords[0], coords[1], corridors, 6)) {
                continue;
            }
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
                if (point_hits_corridors(coords[0], coords[1], corridors, 6)) {
                    continue;
                }
                clutter.push(new MapObject("cupboard", "cupboard", coords, rotation, []));
            }

            // - add other junk -
            const chance = random.randint(1, 8);
            const coords = [b.world_coords[0] + random.randint(-20, 20), b.world_coords[1] + random.randint(-20, 20)];
            const rotation = random.randint(0, 359);
            if (point_hits_corridors(coords[0], coords[1], corridors, 6)) {
                continue;
            }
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

function pick_airport_coords(avoid: number[][], world_size: number): number[] {
    // Keep the whole keep-out box inside the map. Measured boxes reach about
    // 7200 from the field center, so 9000 leaves a margin inside world_size.
    const limit = Math.max(2000, world_size - 9000);
    for (let attempt = 0; attempt < 80; attempt++) {
        const coords = [random.randint(-limit, limit), random.randint(-limit, limit)];
        let clear = true;
        for (let i = 0; i < avoid.length; i++) {
            if (math_2d.get_distance(coords, avoid[i]) < 7000) {
                clear = false;
                break;
            }
        }
        if (clear) {
            return coords;
        }
    }
    return [random.randint(-limit, limit), random.randint(-limit, limit)];
}

export function generate_map(
    map_areas: any[], defending_faction: any = null, airfield_type: any = null,
    battle_weather: any = null
): any[] {
    // entry point
    // generate a map. return a list of map objects
    //
    // map_areas : list of map areas to be created
    // options airport,rail_yard,town

    const map_objects = [];

    const min_world_size = 20000;
    const has_airport = map_areas.indexOf("airport") !== -1;

    let world_size = Math.max(min_world_size, map_areas.length * 4000);
    if (has_airport) {
        world_size = Math.max(world_size, 24000);
    }

    const area_sep = has_airport ? 7000 : 5000;
    const coord_list = math_2d.get_random_constrained_coords_v2(
        [0, 0], 8000, area_sep, map_areas.length, [], 0
    );
    const towns = [];
    const rail_yards = [];
    const placed_area_coords = [];
    for (let ai = 0; ai < map_areas.length; ai++) {
        const map_area = map_areas[ai];
        if (map_area === "airport") {
            // Airport centers are independent of the main road, which is laid
            // afterward. Keep the keep-out box inside the map half-extent.
            const airport_coords = pick_airport_coords(placed_area_coords, world_size);
            placed_area_coords.push(airport_coords);
            const generated = generate_map_area_airport(
                airport_coords, "airport", defending_faction, airfield_type, battle_weather
            );
            for (let i = 0; i < generated.length; i++) {
                map_objects.push(generated[i]);
            }
        } else if (map_area === "rail_yard") {
            const generated = generate_map_area_rail_yard(py_list_pop(coord_list), "rail_yard");
            for (let i = 0; i < generated.length; i++) {
                map_objects.push(generated[i]);
                if (generated[i].world_builder_identity === "world_area_rail_yard") {
                    rail_yards.push(generated[i]);
                    placed_area_coords.push(generated[i].world_coords);
                }
            }
        } else if (map_area === "town") {
            const generated = generate_map_area_town(py_list_pop(coord_list), "town");
            for (let i = 0; i < generated.length; i++) {
                map_objects.push(generated[i]);
                if (generated[i].world_builder_identity === "world_area_town") {
                    towns.push(generated[i]);
                    placed_area_coords.push(generated[i].world_coords);
                }
            }
        }
    }

    // road graph first, then buildings / vegetation / clutter share the corridors
    const airport_boxes = collect_airport_boxes(map_objects);
    nudge_towns_clear_of_airports(towns, airport_boxes);
    const network = generate_road_network(towns, world_size, airport_boxes);
    for (let i = 0; i < network.map_objects.length; i++) {
        map_objects.push(network.map_objects[i]);
    }
    const airfield_roads = connect_roads_to_airfields(
        map_objects, airport_boxes, network.map_objects
    );
    for (let i = 0; i < airfield_roads.length; i++) {
        map_objects.push(airfield_roads[i]);
    }
    const corridors = network.corridors.concat(
        corridors_from_map_objects(network.map_objects.concat(airfield_roads))
    );

    for (let ti = 0; ti < network.streets.length; ti++) {
        const buildings = generate_street_village(
            towns[ti], corridors, map_objects, network.streets[ti], airport_boxes
        );
        for (let i = 0; i < buildings.length; i++) {
            map_objects.push(buildings[i]);
        }
    }

    for (let yi = 0; yi < rail_yards.length; yi++) {
        const yard_buildings = generate_rail_yard_industry(
            rail_yards[yi], corridors, map_objects, airport_boxes
        );
        for (let i = 0; i < yard_buildings.length; i++) {
            map_objects.push(yard_buildings[i]);
        }
    }
    for (let ti = 0; ti < towns.length; ti++) {
        const outskirts = generate_town_industry(
            towns[ti], corridors, map_objects, airport_boxes
        );
        for (let i = 0; i < outskirts.length; i++) {
            map_objects.push(outskirts[i]);
        }
    }

    const clutter = generate_clutter(map_objects, corridors);
    for (let i = 0; i < clutter.length; i++) {
        map_objects.push(clutter[i]);
    }

    // farm plots after buildings and roads so fields stay in open country
    const farms = generate_farm_fields(map_objects, world_size, corridors);
    for (let i = 0; i < farms.length; i++) {
        map_objects.push(farms[i]);
    }

    // generate vegetation (new generator already avoids buildings + roads via sized exclusions)
    const veg = generate_vegetation(map_objects, world_size, corridors, airport_boxes);
    for (let i = 0; i < veg.length; i++) {
        map_objects.push(veg[i]);
    }

    const civilians = generate_civilians(map_objects, corridors);
    for (let i = 0; i < civilians.length; i++) {
        map_objects.push(civilians[i]);
    }

    // generate terrain

    return map_objects;
}

export function generate_map_area_airport(
    world_coords: any, name: any, defending_faction: any = null, forced_type: any = null,
    battle_weather: any = null
): any[] {
    return layout_airport(world_coords, name, defending_faction, forced_type, battle_weather);
}

export function generate_map_area_rail_yard(world_coords: any, name: any): any[] {
    // generate rail yard map area
    // industrial buildings are placed after the road graph so lots stay clear
    const map_objects = [];

    // add a world_area map object so the tactical ai can recognize it, and so it shows up on maps
    const world_area = new MapObject("world_area_" + "rail_yard", name, world_coords, 0, []);
    map_objects.push(world_area);
    return map_objects;
}

export function generate_map_area_town(world_coords: any, name: any): any[] {
    const map_objects = [];
    // buildings are placed after the road graph so lots can face the street
    const world_area = new MapObject("world_area_" + "town", name, world_coords, 0, []);
    map_objects.push(world_area);
    return map_objects;
}

function sat_overlap(a: number[][], b: number[][]): boolean {
    const polys = [a, b];
    for (let p = 0; p < polys.length; p++) {
        const poly = polys[p];
        for (let i = 0; i < poly.length; i++) {
            const j = (i + 1) % poly.length;
            const ex = poly[j][0] - poly[i][0];
            const ey = poly[j][1] - poly[i][1];
            const ax = -ey;
            const ay = ex;
            let amin = Infinity;
            let amax = -Infinity;
            let bmin = Infinity;
            let bmax = -Infinity;
            for (let k = 0; k < a.length; k++) {
                const pa = a[k][0] * ax + a[k][1] * ay;
                if (pa < amin) {
                    amin = pa;
                }
                if (pa > amax) {
                    amax = pa;
                }
            }
            for (let k = 0; k < b.length; k++) {
                const pb = b[k][0] * ax + b[k][1] * ay;
                if (pb < bmin) {
                    bmin = pb;
                }
                if (pb > bmax) {
                    bmax = pb;
                }
            }
            if (amax < bmin || bmax < amin) {
                return false;
            }
        }
    }
    return true;
}

function buildings_overlap(a: any, b: any): boolean {
    const ha = building_half_extent(a.world_builder_identity);
    const hb = building_half_extent(b.world_builder_identity);
    const ca = rotated_rect_corners(a.world_coords[0], a.world_coords[1], a.rotation, ha);
    const cb = rotated_rect_corners(b.world_coords[0], b.world_coords[1], b.rotation, hb);
    return sat_overlap(ca, cb);
}

function lot_clear(candidate: any, corridors: any[], placed: any[]): boolean {
    if (building_overlaps_any_corridor(candidate, corridors)) {
        return false;
    }
    for (let i = 0; i < placed.length; i++) {
        if (buildings_overlap(candidate, placed[i])) {
            return false;
        }
    }
    return true;
}

function try_place_building(
    identity: string, name: string, coords: number[], rotation: number,
    corridors: any[], placed: any[]
): any {
    const candidate = new MapObject(identity, name, coords, rotation, []);
    if (!lot_clear(candidate, corridors, placed)) {
        return null;
    }
    placed.push(candidate);
    return candidate;
}

function town_hits_airport(x: number, y: number, boxes: AirportBox[], pad: number): boolean {
    for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (x >= box.min_x - pad && x <= box.max_x + pad
            && y >= box.min_y - pad && y <= box.max_y + pad) {
            return true;
        }
    }
    return false;
}

function nudge_towns_clear_of_airports(towns: any[], boxes: AirportBox[]): void {
    // runway strips run thousands of units from the airport origin, so the
    // 5000 town/airport spawn separation can still leave a town on the strip.
    const pad = 2200;
    for (let ti = 0; ti < towns.length; ti++) {
        const town = towns[ti];
        for (let pass = 0; pass < 8; pass++) {
            let moved = false;
            for (let bi = 0; bi < boxes.length; bi++) {
                const box = boxes[bi];
                const x = town.world_coords[0];
                const y = town.world_coords[1];
                if (!town_hits_airport(x, y, [box], pad)) {
                    continue;
                }
                const left = box.min_x - pad - 40;
                const right = box.max_x + pad + 40;
                const down = box.min_y - pad - 40;
                const up = box.max_y + pad + 40;
                const d_left = Math.abs(x - left);
                const d_right = Math.abs(right - x);
                const d_down = Math.abs(y - down);
                const d_up = Math.abs(up - y);
                const nearest = Math.min(d_left, d_right, d_down, d_up);
                if (nearest === d_left) {
                    town.world_coords = [left, y];
                } else if (nearest === d_right) {
                    town.world_coords = [right, y];
                } else if (nearest === d_down) {
                    town.world_coords = [x, down];
                } else {
                    town.world_coords = [x, up];
                }
                moved = true;
            }
            if (!moved) {
                break;
            }
        }
    }
}

type RoadObstacle = { x: number; y: number; clear: number };

function airfield_road_obstacles(map_objects: any[]): RoadObstacle[] {
    const dirt_half = road_corridor_half(ROAD_TYPES["dirt_road"]);
    const obstacles: RoadObstacle[] = [];
    for (let oi = 0; oi < map_objects.length; oi++) {
        const obj = map_objects[oi];
        const id = obj.world_builder_identity;
        const ground = id.startsWith("airfield_") || id === "concrete_square";
        const tree = id === "pinus_sylvestris" || id === "betula_pendula"
            || id === "picea_abies" || id === "abies_alba"
            || id === "quercus_robur" || id === "populus_tremula";
        const solid = id === "tent_hangar" || id === "field_hangar_wooden"
            || id === "hangar" || id === "hangar_camo"
            || id === "wooden_barracks_hut" || id === "revetment_fighter"
            || id === "revetment_twin" || id === "soviet_log_shelter"
            || id === "flight_control_hut" || id === "control_building_brick"
            || id === "turf_dugout" || id === "flak_pit_light" || id === "flak_pit_heavy";
        if (!ground && !tree && !solid) {
            continue;
        }
        let clear = 128 + dirt_half + 80;
        if (tree) {
            clear = tree_terrain_radius(id) + dirt_half + 20;
        } else if (solid) {
            if (id === "field_hangar_wooden") clear = 1200;
            else if (id === "hangar" || id === "hangar_camo" || id === "tent_hangar") clear = 900;
            else if (id === "wooden_barracks_hut") clear = 960;
            else if (id === "turf_dugout") clear = 380;
            else if (id === "revetment_twin") clear = 780;
            else if (id === "revetment_fighter") clear = 540;
            else if (id === "flak_pit_heavy") clear = 420;
            else if (id === "flak_pit_light") clear = 300;
            else clear = 780;
        }
        obstacles.push({ x: obj.world_coords[0], y: obj.world_coords[1], clear: clear });
    }
    return obstacles;
}

const road_obstacle_cache = new WeakMap<any[], RoadObstacle[]>();

function airfield_road_blocked(map_objects: any[], x: number, y: number): boolean {
    let obstacles = road_obstacle_cache.get(map_objects);
    if (obstacles === undefined) {
        obstacles = airfield_road_obstacles(map_objects);
        road_obstacle_cache.set(map_objects, obstacles);
    }
    for (let i = 0; i < obstacles.length; i++) {
        const obstacle = obstacles[i];
        const dx = obstacle.x - x;
        const dy = obstacle.y - y;
        if (dx * dx + dy * dy < obstacle.clear * obstacle.clear) {
            return true;
        }
    }
    return false;
}

function path_clear(map_objects: any[], points: number[][]): boolean {
    for (let i = 0; i < points.length - 1; i++) {
        const dist = Math.hypot(
            points[i + 1][0] - points[i][0],
            points[i + 1][1] - points[i][1]
        );
        const steps = Math.max(1, Math.ceil(dist / 120));
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const x = points[i][0] + (points[i + 1][0] - points[i][0]) * t;
            const y = points[i][1] + (points[i + 1][1] - points[i][1]) * t;
            if (airfield_road_blocked(map_objects, x, y)) {
                return false;
            }
        }
    }
    return true;
}

function airfield_access_path(
    join: number[], road: number[], box: AirportBox, map_objects: any[]
): number[][] {
    const candidates: number[][][] = [[join, road]];
    const pads = [700, 1100, 1600];
    for (let p = 0; p < pads.length; p++) {
        const pad = pads[p];
        const corners = [
            [box.min_x - pad, box.min_y - pad],
            [box.min_x - pad, box.max_y + pad],
            [box.max_x + pad, box.min_y - pad],
            [box.max_x + pad, box.max_y + pad],
        ];
        for (let i = 0; i < corners.length; i++) {
            candidates.push([join, corners[i], road]);
        }
        candidates.push([
            join,
            [box.min_x - pad, join[1]],
            [box.min_x - pad, road[1]],
            road,
        ]);
        candidates.push([
            join,
            [box.max_x + pad, join[1]],
            [box.max_x + pad, road[1]],
            road,
        ]);
        candidates.push([
            join,
            [join[0], box.min_y - pad],
            [road[0], box.min_y - pad],
            road,
        ]);
        candidates.push([
            join,
            [join[0], box.max_y + pad],
            [road[0], box.max_y + pad],
            road,
        ]);
    }
    let best: number[][] | null = null;
    let best_len = Infinity;
    for (let i = 0; i < candidates.length; i++) {
        if (!path_clear(map_objects, candidates[i])) {
            continue;
        }
        let len = 0;
        for (let s = 0; s < candidates[i].length - 1; s++) {
            len += Math.hypot(
                candidates[i][s + 1][0] - candidates[i][s][0],
                candidates[i][s + 1][1] - candidates[i][s][1]
            );
        }
        if (len < best_len) {
            best_len = len;
            best = candidates[i];
        }
    }
    if (best !== null) {
        return best;
    }
    const routed = route_around_airfield(join, road, box, map_objects);
    if (routed !== null) {
        return routed;
    }
    return [];
}

function route_around_airfield(
    join: number[], road: number[], box: AirportBox, map_objects: any[]
): number[][] | null {
    const cell = 140;
    const min_x = Math.min(join[0], road[0], box.min_x) - 2400;
    const max_x = Math.max(join[0], road[0], box.max_x) + 2400;
    const min_y = Math.min(join[1], road[1], box.min_y) - 2400;
    const max_y = Math.max(join[1], road[1], box.max_y) + 2400;
    const cols = Math.max(2, Math.ceil((max_x - min_x) / cell));
    const rows = Math.max(2, Math.ceil((max_y - min_y) / cell));
    const key = (c: number, r: number) => c + "," + r;
    const center = (c: number, r: number) => [min_x + (c + 0.5) * cell, min_y + (r + 0.5) * cell];
    const clamp_cell = (p: number[]) => {
        let c = Math.floor((p[0] - min_x) / cell);
        let r = Math.floor((p[1] - min_y) / cell);
        if (c < 0) c = 0;
        if (r < 0) r = 0;
        if (c >= cols) c = cols - 1;
        if (r >= rows) r = rows - 1;
        return [c, r];
    };
    const start_guess = clamp_cell(join);
    const goal_guess = clamp_cell(road);
    const blocked = (c: number, r: number) => {
        const p = center(c, r);
        return airfield_road_blocked(map_objects, p[0], p[1]);
    };
    function nearest_open_cell(origin: number[], point: number[]): number[] {
        if (!blocked(origin[0], origin[1])) {
            return origin;
        }
        for (let radius = 1; radius <= 24; radius++) {
            for (let dc = -radius; dc <= radius; dc++) {
                for (let dr = -radius; dr <= radius; dr++) {
                    const c = origin[0] + dc;
                    const r = origin[1] + dr;
                    if (c < 0 || r < 0 || c >= cols || r >= rows) {
                        continue;
                    }
                    if (!blocked(c, r)) {
                        return [c, r];
                    }
                }
            }
        }
        void point;
        return origin;
    }
    const start = nearest_open_cell(start_guess, join);
    const goal = nearest_open_cell(goal_guess, road);
    const prev: Record<string, string> = {};
    const seen = new Set<string>();
    const queue = [key(start[0], start[1])];
    seen.add(queue[0]);
    let found = false;
    while (queue.length > 0) {
        const cur = queue.shift() as string;
        const parts = cur.split(",");
        const c = Number(parts[0]);
        const r = Number(parts[1]);
        if (c === goal[0] && r === goal[1]) {
            found = true;
            break;
        }
        for (let dc = -1; dc <= 1; dc++) {
            for (let dr = -1; dr <= 1; dr++) {
                if (dc === 0 && dr === 0) {
                    continue;
                }
                const nc = c + dc;
                const nr = r + dr;
                if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) {
                    continue;
                }
                const nk = key(nc, nr);
                if (seen.has(nk) || blocked(nc, nr)) {
                    continue;
                }
                seen.add(nk);
                prev[nk] = cur;
                queue.push(nk);
            }
        }
    }
    if (!found) {
        return null;
    }
    const cells: number[][] = [];
    let walk = key(goal[0], goal[1]);
    while (walk) {
        const parts = walk.split(",");
        cells.push(center(Number(parts[0]), Number(parts[1])));
        walk = prev[walk];
        if (cells.length > cols * rows) {
            break;
        }
    }
    cells.reverse();
    // Start and goal cells may be blocked even though the join and the
    // main-road point are usable. Keep the real endpoints and only the
    // clear cells between them.
    const points = [join];
    for (let i = 1; i < cells.length - 1; i++) {
        if (!airfield_road_blocked(map_objects, cells[i][0], cells[i][1])) {
            points.push(cells[i]);
        }
    }
    points.push(road);
    return points;
}

function clear_airfield_join(map_objects: any[], join: number[], box: AirportBox): number[] {
    if (!airfield_road_blocked(map_objects, join[0], join[1])) {
        return join;
    }
    const cx = (box.min_x + box.max_x) / 2;
    const cy = (box.min_y + box.max_y) / 2;
    let dx = join[0] - cx;
    let dy = join[1] - cy;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    for (let step = 160; step <= 8000; step += 160) {
        for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            const cand = [join[0] + Math.cos(ang) * step, join[1] + Math.sin(ang) * step];
            if (!airfield_road_blocked(map_objects, cand[0], cand[1])) {
                return cand;
            }
        }
    }
    return join;
}

function stamp_dirt_road(points: number[][], join_main: boolean): any[] {
    const added: any[] = [];
    let length = 0;
    for (let i = 0; i < points.length - 1; i++) {
        length += Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    }
    if (length < 1) {
        return added;
    }
    const step = 180;
    const count = Math.max(1, Math.ceil(length / step));
    for (let i = 0; i < count; i++) {
        let dist = (i + 0.5) * (length / count);
        if (i === 0) {
            dist = Math.min(length, 118);
        } else if (i === count - 1) {
            dist = Math.max(0, length - 118);
        }
        let remaining = dist;
        let coords = points[0];
        let next = points[1];
        for (let p = 0; p < points.length - 1; p++) {
            const d = Math.hypot(points[p + 1][0] - points[p][0], points[p + 1][1] - points[p][1]);
            if (remaining <= d || p === points.length - 2) {
                const t = d < 1e-6 ? 0 : remaining / d;
                coords = [
                    points[p][0] + (points[p + 1][0] - points[p][0]) * t,
                    points[p][1] + (points[p + 1][1] - points[p][1]) * t,
                ];
                next = points[p + 1];
                break;
            }
            remaining -= d;
        }
        const rot = math_2d.get_rotation(coords, next);
        const back = math_2d.get_normalized_angle(rot + 180);
        let identity = "dirt_road";
        let tile_rot = rot;
        if (join_main && i === count - 1) {
            identity = "dirt_road_join";
            tile_rot = back;
        } else if (i === 0) {
            identity = "dirt_road_end";
            tile_rot = rot;
        }
        added.push(new MapObject(identity, "dirt_road", coords, tile_rot, []));
    }
    return added;
}

function add_airfield_turnaround(join: number[], heading_from: number[]): any[] {
    // Short dirt apron so the secondary road ends in a turnaround, not a stub.
    const added: any[] = [];
    const rot = math_2d.get_rotation(heading_from, join);
    const rad = rot * Math.PI / 180;
    const fx = Math.sin(rad);
    const fy = Math.cos(rad);
    const px = fy;
    const py = -fx;
    const spots = [
        [join[0] + px * 180, join[1] + py * 180],
        [join[0] - px * 180, join[1] - py * 180],
        [join[0] + fx * 160, join[1] + fy * 160],
    ];
    for (let i = 0; i < spots.length; i++) {
        added.push(new MapObject("dirt_road", "dirt_road", spots[i], rot, []));
    }
    return added;
}

function connect_roads_to_airfields(
    map_objects: any[], boxes: AirportBox[], road_objects: any[]
): any[] {
    const added: any[] = [];
    if (boxes.length === 0 || road_objects.length === 0) {
        return added;
    }
    for (let bi = 0; bi < boxes.length; bi++) {
        const box = boxes[bi];
        const join = clear_airfield_join(
            map_objects, airfield_building_side_point(map_objects, box), box
        );
        let best = null;
        let best_d = Infinity;
        for (let i = 0; i < road_objects.length; i++) {
            const road = road_objects[i];
            if (road.world_builder_identity !== "main_road"
                && road.world_builder_identity !== "main_road_end"
                && road.world_builder_identity !== "main_road_t"
                && road.world_builder_identity !== "main_road_cross") {
                continue;
            }
            const dx = road.world_coords[0] - join[0];
            const dy = road.world_coords[1] - join[1];
            const d = dx * dx + dy * dy;
            if (d < best_d) {
                best_d = d;
                best = road.world_coords;
            }
        }
        if (best === null) {
            continue;
        }
        let path = airfield_access_path(join, best, box, map_objects);
        if (path.length < 2) {
            const ranked = [];
            for (let i = 0; i < road_objects.length; i++) {
                const road = road_objects[i];
                if (road.world_builder_identity !== "main_road") {
                    continue;
                }
                ranked.push(road.world_coords);
            }
            ranked.sort((a, b) => {
                const da = Math.hypot(a[0] - join[0], a[1] - join[1]);
                const db = Math.hypot(b[0] - join[0], b[1] - join[1]);
                return da - db;
            });
            for (let i = 0; i < Math.min(12, ranked.length); i++) {
                path = airfield_access_path(join, ranked[i], box, map_objects);
                if (path.length >= 2) {
                    best = ranked[i];
                    break;
                }
            }
        }
        if (path.length < 2) {
            continue;
        }
        // Stamp from the airfield end toward the main road. A blocked tile
        // is not dropped, because that would break the road.
        const stamped = stamp_dirt_road(path, true);
        for (let i = 0; i < stamped.length; i++) {
            added.push(stamped[i]);
        }
        const turn = add_airfield_turnaround(join, best);
        for (let i = 0; i < turn.length; i++) {
            if (!airfield_road_blocked(map_objects, turn[i].world_coords[0], turn[i].world_coords[1])) {
                added.push(turn[i]);
            }
        }
    }
    return added;
}

function face_road_rotation(from: number[], to: number[]): number {
    // building/house sprites face +Y at rotation 0, opposite the unit heading.
    return math_2d.get_normalized_angle(math_2d.get_rotation(from, to) + 180);
}

function shuffle_slots(slots: any[]): void {
    random.shuffle(slots);
}

function add_poly_slots(
    slots: any[], poly: number[][], spacing: number, setback: number,
    sides: string, town: number[], max_dist: number
): void {
    if (poly === null || poly.length < 2) {
        return;
    }
    const samples = sample_polyline(poly, spacing);
    for (let si = 0; si < samples.length; si++) {
        const px = samples[si][0];
        const py = samples[si][1];
        const dx = px - town[0];
        const dy = py - town[1];
        if (dx * dx + dy * dy > max_dist * max_dist) {
            continue;
        }
        if (random.random() < 0.18) {
            continue;
        }
        const txv = samples[si][2];
        const tyv = samples[si][3];
        const tlen = Math.sqrt(txv * txv + tyv * tyv) || 1;
        const nx = -tyv / tlen;
        const ny = txv / tlen;
        const along = random.uniform(-spacing * 0.22, spacing * 0.22);
        const extra = random.uniform(0, 36);
        const cx = px + (txv / tlen) * along;
        const cy = py + (tyv / tlen) * along;
        const left = [cx + nx * (setback + extra), cy + ny * (setback + extra)];
        const right = [cx - nx * (setback + extra), cy - ny * (setback + extra)];
        if (sides !== "right") {
            slots.push({
                coords: left,
                rotation: face_road_rotation(left, [cx, cy]),
            });
        }
        if (sides !== "left") {
            slots.push({
                coords: right,
                rotation: face_road_rotation(right, [cx, cy]),
            });
        }
    }
}

function fill_mixed_industrial_slots(
    slots: any[], count: number, corridors: any[], placed: any[],
    buildings: any[], airport_boxes: AirportBox[]
): number {
    let placed_count = 0;
    for (let i = 0; i < slots.length && placed_count < count; i++) {
        const slot = slots[i];
        const identity = pick_industrial();
        const placed_one = try_place_industrial(
            identity, slot.coords, slot.rotation, corridors, placed, airport_boxes
        );
        if (placed_one !== null) {
            buildings.push(placed_one);
            placed_count += 1;
        }
    }
    return placed_count;
}

function fill_industrial_town_cluster(
    town: number[], count: number, already: number, corridors: any[],
    placed: any[], buildings: any[], airport_boxes: AirportBox[]
): void {
    let placed_count = already;
    let attempts = 0;
    const max_attempts = count * 40;
    while (placed_count < count && attempts < max_attempts) {
        attempts += 1;
        const ang = random.uniform(0, Math.PI * 2);
        const rad = random.uniform(280, 1700);
        const coords = [
            town[0] + Math.cos(ang) * rad,
            town[1] + Math.sin(ang) * rad,
        ];
        const rotation = random.choice([0, 90, 180, 270]);
        const identity = pick_industrial();
        const placed_one = try_place_industrial(
            identity, coords, rotation, corridors, placed, airport_boxes
        );
        if (placed_one !== null) {
            buildings.push(placed_one);
            placed_count += 1;
        }
    }
}

function fill_mixed_houses(
    slots: any[], count: number, corridors: any[], placed: any[],
    buildings: any[], farm: boolean
): number {
    let placed_count = 0;
    for (let i = 0; i < slots.length && placed_count < count; i++) {
        const slot = slots[i];
        const identity = farm ? pick_farm_house() : pick_street_house();
        const placed_one = try_place_building(
            identity, identity, slot.coords, slot.rotation, corridors, placed
        );
        if (placed_one !== null) {
            buildings.push(placed_one);
            placed_count += 1;
        }
    }
    return placed_count;
}

function fill_house_cluster(
    town: number[], count: number, already: number, corridors: any[],
    placed: any[], buildings: any[]
): void {
    let placed_count = already;
    let attempts = 0;
    const max_attempts = count * 40;
    while (placed_count < count && attempts < max_attempts) {
        attempts += 1;
        const ang = random.uniform(0, Math.PI * 2);
        const rad = random.uniform(280, 1700);
        const coords = [
            town[0] + Math.cos(ang) * rad,
            town[1] + Math.sin(ang) * rad,
        ];
        const rotation = random.choice([0, 90, 180, 270]);
        const identity = pick_street_house();
        const placed_one = try_place_building(
            identity, identity, coords, rotation, corridors, placed
        );
        if (placed_one !== null) {
            buildings.push(placed_one);
            placed_count += 1;
        }
    }
}

export function generate_street_village(
    town: any, corridors: any[], existing: any[], street: any = null,
    airport_boxes: AirportBox[] = []
): any[] {
    const placed = [];
    for (let i = 0; i < existing.length; i++) {
        const id = existing[i].world_builder_identity;
        if (is_building_identity(id)) {
            placed.push(existing[i]);
        }
    }
    const buildings = [];
    const tx = town.world_coords[0];
    const ty = town.world_coords[1];
    const town_xy = [tx, ty];
    const main_half = road_corridor_half(ROAD_TYPES["main_road"]);
    const street_half = road_corridor_half(ROAD_TYPES["dirt_road"]);
    const track_half = road_corridor_half(ROAD_TYPES["country_track"]);
    const count_industrial = random.randint(2, 5);
    const count_building = random.randint(6, 14);

    const industrial_half = BUILDING_SPRITE_HALF["factory_hall"];
    const house_half = BUILDING_SPRITE_HALF["barn"];
    const industrial_setback_main = main_half + industrial_half + 24;
    const house_setback_main = main_half + house_half + 24;
    const industrial_setback_street = street_half + industrial_half + 24;
    const house_setback_street = street_half + house_half + 24;
    const house_setback_track = track_half + house_half + 18;

    const sides = street !== null && street.sides !== undefined
        ? street.sides : "both";
    const street_polys = [];
    if (street !== null && street.streets !== undefined) {
        for (let i = 0; i < street.streets.length; i++) {
            street_polys.push(street.streets[i]);
        }
    }

    const industrial_slots = [];
    if (street !== null && street.highway !== undefined
        && street.highway.length >= 2) {
        add_poly_slots(
            industrial_slots, street.highway, 820, industrial_setback_main,
            sides, town_xy, 2400
        );
    }
    for (let pi = 0; pi < street_polys.length; pi++) {
        add_poly_slots(
            industrial_slots, street_polys[pi], 860, industrial_setback_street,
            sides, town_xy, 2100
        );
    }
    shuffle_slots(industrial_slots);
    const industrial_placed = fill_mixed_industrial_slots(
        industrial_slots, count_industrial, corridors, placed, buildings,
        airport_boxes
    );
    fill_industrial_town_cluster(
        town_xy, count_industrial, industrial_placed, corridors, placed, buildings,
        airport_boxes
    );

    const house_slots = [];
    if (street !== null && street.highway !== undefined
        && street.highway.length >= 2) {
        add_poly_slots(
            house_slots, street.highway, random.uniform(360, 460),
            house_setback_main, sides, town_xy, 2300
        );
    }
    for (let pi = 0; pi < street_polys.length; pi++) {
        add_poly_slots(
            house_slots, street_polys[pi], random.uniform(350, 470),
            house_setback_street, sides, town_xy, 2000
        );
    }
    shuffle_slots(house_slots);
    if (random.randint(1, 100) <= 35) {
        for (let ci = 0; ci < house_slots.length; ci++) {
            const church_slot = house_slots[ci];
            let church = try_place_building(
                "village_church", "village church",
                church_slot.coords, church_slot.rotation, corridors, placed
            );
            if (church === null) {
                const dx = church_slot.coords[0] - town_xy[0];
                const dy = church_slot.coords[1] - town_xy[1];
                const len = Math.sqrt(dx * dx + dy * dy) || 1;
                church = try_place_building(
                    "village_church", "village church",
                    [
                        church_slot.coords[0] + dx / len * 40,
                        church_slot.coords[1] + dy / len * 40,
                    ],
                    church_slot.rotation, corridors, placed
                );
            }
            if (church !== null) {
                buildings.push(church);
                break;
            }
        }
    }
    const houses_placed = fill_mixed_houses(
        house_slots, count_building, corridors, placed, buildings, false
    );
    fill_house_cluster(
        town_xy, count_building, houses_placed, corridors, placed, buildings
    );

    if (street !== null && street.farms !== undefined) {
        for (let fi = 0; fi < street.farms.length; fi++) {
            const farm = street.farms[fi];
            const farm_count = random.randint(1, 3);
            const farm_slots = [];
            for (let n = 0; n < 8; n++) {
                const ang = random.uniform(0, Math.PI * 2);
                const rad = house_setback_track + random.uniform(20, 160);
                farm_slots.push({
                    coords: [
                        farm[0] + Math.cos(ang) * rad,
                        farm[1] + Math.sin(ang) * rad,
                    ],
                    rotation: random.choice([0, 90, 180, 270]),
                });
            }
            fill_mixed_houses(
                farm_slots, farm_count, corridors, placed, buildings, true
            );
        }
    }

    return buildings;
}

function building_hits_airport_box(candidate: any, boxes: AirportBox[]): boolean {
    const half = building_half_extent(candidate.world_builder_identity);
    const pad = half * 1.45 + 40;
    return town_hits_airport(
        candidate.world_coords[0], candidate.world_coords[1], boxes, pad
    );
}

function industrial_lot_clear(
    candidate: any, corridors: any[], placed: any[], airport_boxes: AirportBox[]
): boolean {
    if (!lot_clear(candidate, corridors, placed)) {
        return false;
    }
    if (building_hits_airport_box(candidate, airport_boxes)) {
        return false;
    }
    return true;
}

function try_place_industrial(
    identity: string, coords: number[], rotation: number,
    corridors: any[], placed: any[], airport_boxes: AirportBox[]
): any {
    const candidate = new MapObject(identity, identity, coords, rotation, []);
    if (!industrial_lot_clear(candidate, corridors, placed, airport_boxes)) {
        return null;
    }
    placed.push(candidate);
    return candidate;
}

function collect_placed_buildings(existing: any[]): any[] {
    const placed = [];
    for (let i = 0; i < existing.length; i++) {
        if (is_building_identity(existing[i].world_builder_identity)) {
            placed.push(existing[i]);
        }
    }
    return placed;
}

function fill_industrial_ring(
    origin: number[], identities: string[], min_rad: number, max_rad: number,
    corridors: any[], placed: any[], buildings: any[], airport_boxes: AirportBox[]
): void {
    for (let i = 0; i < identities.length; i++) {
        const identity = identities[i];
        let placed_one = null;
        let attempts = 0;
        while (placed_one === null && attempts < 80) {
            attempts += 1;
            const ang = random.uniform(0, Math.PI * 2);
            const rad = random.uniform(min_rad, max_rad);
            const coords = [
                origin[0] + Math.cos(ang) * rad,
                origin[1] + Math.sin(ang) * rad,
            ];
            const rotation = random.choice([0, 90, 180, 270]);
            placed_one = try_place_industrial(
                identity, coords, rotation, corridors, placed, airport_boxes
            );
        }
        if (placed_one !== null) {
            buildings.push(placed_one);
        }
    }
}

export function generate_rail_yard_industry(
    yard: any, corridors: any[], existing: any[], airport_boxes: AirportBox[]
): any[] {
    const placed = collect_placed_buildings(existing);
    const buildings = [];
    const origin = [yard.world_coords[0], yard.world_coords[1]];
    const identities = INDUSTRIAL_IDENTITIES.slice();
    random.shuffle(identities);
    fill_industrial_ring(
        origin, identities, 520, 1700, corridors, placed, buildings, airport_boxes
    );
    const extra = random.randint(1, 3);
    const extras = [];
    for (let i = 0; i < extra; i++) {
        extras.push(pick_industrial());
    }
    fill_industrial_ring(
        origin, extras, 700, 2100, corridors, placed, buildings, airport_boxes
    );
    return buildings;
}

export function generate_town_industry(
    town: any, corridors: any[], existing: any[], airport_boxes: AirportBox[]
): any[] {
    const placed = collect_placed_buildings(existing);
    const buildings = [];
    const origin = [town.world_coords[0], town.world_coords[1]];
    const count = random.randint(1, 3);
    const identities = [];
    for (let i = 0; i < count; i++) {
        identities.push(pick_industrial());
    }
    fill_industrial_ring(
        origin, identities, 1500, 2500, corridors, placed, buildings, airport_boxes
    );
    return buildings;
}

export function generate_vegetation(
    map_objects: any[], world_size: number, corridors: any[] = [],
    airport_boxes: AirportBox[] = []
): any[] {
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
        "wooden_cottage": 140,
        "village_house": 180,
        "barn": 240,
        "townhouse_l": 220,
        "village_church": 270,
        "ruined_house": 170,
        "factory_hall": 350,
        "machine_shop": 250,
        "freight_depot": 310,
        "grain_mill": 280,
        "ruined_factory": 300,
        "concrete_square": 48,
        "hangar_camo": 620,
        "field_hangar_wooden": 680,
        "tent_hangar": 440,
        "wooden_barracks_hut": 440,
        "flight_control_hut": 280,
        "control_building_brick": 320,
        "turf_dugout": 150,
        "soviet_log_shelter": 250,
        "revetment_fighter": 360,
        "revetment_twin": 540,
        "flak_pit_light": 160,
        "flak_pit_heavy": 240,
        "camo_net": 80,
        "windsock": 50,
        "barbed_wire_fence": 40,
        "field_plowed": 250,
        "field_stubble": 250,
        "field_pasture": 250,
        "haystack": 52,
        "wooden_fence": 36,
    };
    for (let i = 0; i < map_objects.length; i++) {
        const obj = map_objects[i];
        const wid = obj.world_builder_identity;
        if (Object.prototype.hasOwnProperty.call(building_clear, wid)) {
            const c = obj.world_coords;
            exclusions.push([c[0], c[1], building_clear[wid]]);
        }
    }

    const road_corridors = corridors.length > 0
        ? corridors
        : corridors_from_map_objects(map_objects);

    // Fast helpers (nested so they can see exclusions list)
    function _clear(x: number, y: number, margin: number): boolean {
        if (point_hits_corridors(x, y, road_corridors, margin)) {
            return false;
        }
        for (let bi = 0; bi < airport_boxes.length; bi++) {
            const box = airport_boxes[bi];
            if (
                x >= box.min_x - margin && x <= box.max_x + margin
                && y >= box.min_y - margin && y <= box.max_y + margin
            ) {
                return false;
            }
        }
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

    function tree_sep_for(identity: string, base_sep: number): number {
        // oak crowns are wider, so keep extra space around them
        if (identity === "quercus_robur" || identity === "quercus_robur_dead") {
            return Math.max(base_sep * 1.55, tree_terrain_radius(identity) * 2.1);
        }
        return base_sep;
    }

    function too_close_tree(placed: any[], x: number, y: number, identity: string, base_sep: number): boolean {
        const my_sep = tree_sep_for(identity, base_sep);
        for (let i = 0; i < placed.length; i++) {
            const other = placed[i];
            const need = Math.max(my_sep, other[2]);
            const dx = other[0] - x;
            const dy = other[1] - y;
            if (dx * dx + dy * dy < need * need) {
                return true;
            }
        }
        return false;
    }

    function pick_stand_kind(): string {
        return random.choices(["conifer", "deciduous", "mixed"], [0.42, 0.36, 0.22])[0];
    }

    function pick_tree_identity(stand: string): string {
        // small battlefield share of bare / shell-damaged trees
        if (random.random() < 0.07) {
            return random.choices(
                ["pinus_sylvestris_dead", "quercus_robur_dead"],
                [0.58, 0.42],
            )[0];
        }
        if (stand === "conifer") {
            return random.choices(
                ["pinus_sylvestris", "picea_abies", "abies_alba", "betula_pendula", "populus_tremula"],
                [0.38, 0.26, 0.20, 0.10, 0.06],
            )[0];
        }
        if (stand === "deciduous") {
            return random.choices(
                ["betula_pendula", "populus_tremula", "quercus_robur", "pinus_sylvestris", "picea_abies", "abies_alba"],
                [0.32, 0.26, 0.24, 0.10, 0.05, 0.03],
            )[0];
        }
        return random.choices(
            ["pinus_sylvestris", "picea_abies", "abies_alba", "betula_pendula", "populus_tremula", "quercus_robur"],
            [0.22, 0.14, 0.10, 0.22, 0.16, 0.16],
        )[0];
    }

    const fences: number[][] = [];
    const field_edges: number[][] = [];
    for (let i = 0; i < map_objects.length; i++) {
        const obj = map_objects[i];
        const wid = obj.world_builder_identity;
        if (wid === "wooden_fence") {
            fences.push([obj.world_coords[0], obj.world_coords[1]]);
        } else if (is_field_identity(wid)) {
            field_edges.push([obj.world_coords[0], obj.world_coords[1]]);
        }
    }

    const plate_points: number[][] = [];
    const cover_points: number[][] = [];

    function push_plate(identity: string, x: number, y: number): void {
        vegetation.push(new MapObject(
            identity, identity, [Number(x), Number(y)], random.randint(0, 359), []));
        plate_points.push([Number(x), Number(y)]);
    }

    function push_cover(identity: string, x: number, y: number): void {
        vegetation.push(new MapObject(
            identity, identity, [Number(x), Number(y)], random.randint(0, 359), []));
        cover_points.push([Number(x), Number(y)]);
    }

    // --- 1. Sparse meadow plates in open country ---
    const MEADOW_PLATES = random.randint(36, 62);
    const MEADOW_SEP = 480;
    const MEADOW_MARGIN = 46;
    let m_att = 0;
    const m_max = MEADOW_PLATES * 50;
    while (plate_points.length < MEADOW_PLATES && m_att < m_max) {
        m_att += 1;
        const mx = random.randint(-half, half);
        const my = random.randint(-half, half);
        if (!_clear(mx, my, MEADOW_MARGIN)) {
            continue;
        }
        if (too_close(plate_points, mx, my, MEADOW_SEP)) {
            continue;
        }
        push_plate("meadow_patch", mx, my);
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
        const under_p = profile[3];
        const shape = _pick_shape();
        const orient = random.random() * math.pi * 2;
        const size = random.uniform(340, 700);
        const axes = _blob_axes(size, shape);
        const major = axes[0];
        const minor = axes[1];
        const stand = pick_stand_kind();

        // trees
        const area_scale = (major * minor) / (520.0 * 520.0);
        const n_trees = Math.max(2, py_int(random.randint(6, 22) * t_scale * math.sqrt(Math.max(0.25, area_scale))));
        const t_margin = 30;
        const trees: any[] = [];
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
            const identity = pick_tree_identity(stand);
            if (too_close_tree(trees, tx, ty, identity, t_sep)) {
                continue;
            }
            trees.push([tx, ty, tree_sep_for(identity, t_sep), identity]);
        }
        for (let ti = 0; ti < trees.length; ti++) {
            const tc = trees[ti];
            const rot = random.randint(0, 359);
            const identity = tc[3];
            vegetation.push(new MapObject(identity, identity, [tc[0], tc[1]], rot, []));
        }

        // one or two forest-floor plates under the stand
        const MAX_PLATES = 168;
        const want_plates = plate_points.length >= MAX_PLATES
            ? 0
            : (dens_name === "dense"
                ? (random.random() < 0.55 ? 2 : 1)
                : (dens_name === "medium" ? 1 : (random.random() < 0.38 ? 1 : 0)));
        for (let p = 0; p < want_plates && plate_points.length < MAX_PLATES; p++) {
            const sampled = _sample_blob(
                seed[0], seed[1], major * 0.42, minor * 0.42, orient, shape, 0.35);
            if (!_clear(sampled[0], sampled[1], 18)) {
                continue;
            }
            if (too_close(plate_points, sampled[0], sampled[1], 160)) {
                continue;
            }
            const plate_id = random.random() < 0.55 ? "forest_floor" : "forest_duff";
            push_plate(plate_id, sampled[0], sampled[1]);
        }

        if (cover_points.length < 220 && random.random() < 0.72) {
            const sampled = _sample_blob(
                seed[0], seed[1], major * 0.92, minor * 0.92, orient, shape, 0.82);
            if (
                _clear(sampled[0], sampled[1], 10)
                && !too_close(cover_points, sampled[0], sampled[1], 36)
            ) {
                const cover_id = random.random() < under_p ? "low_scrub" : "grass_tuft";
                push_cover(cover_id, sampled[0], sampled[1]);
            }
        }
    }

    // --- 3. Scattered trees (open country, light understory) ---
    const SCAT_TARGET = random.randint(90, 240);
    const SCAT_SEP = 225;
    const SCAT_MARGIN = 48;
    const scats: any[] = [];
    let sa = 0;
    const smax = SCAT_TARGET * 55;
    while (scats.length < SCAT_TARGET && sa < smax) {
        sa += 1;
        const sx = random.randint(-half, half);
        const sy = random.randint(-half, half);
        if (!_clear(sx, sy, SCAT_MARGIN)) {
            continue;
        }
        const identity = pick_tree_identity("mixed");
        if (too_close_tree(scats, sx, sy, identity, SCAT_SEP)) {
            continue;
        }
        scats.push([sx, sy, tree_sep_for(identity, SCAT_SEP), identity]);
    }
    for (let sci = 0; sci < scats.length; sci++) {
        const sc = scats[sci];
        const rot = random.randint(0, 359);
        const identity = sc[3];
        vegetation.push(new MapObject(identity, identity, [sc[0], sc[1]], rot, []));
        const dead = identity === "pinus_sylvestris_dead" || identity === "quercus_robur_dead";
        if (!dead && random.random() < 0.34) {
            const ox = sc[0] + random.randint(-34, 34);
            const oy = sc[1] + random.randint(-34, 34);
            if (_clear(ox, oy, 8) && !too_close(cover_points, ox, oy, 28)) {
                push_cover(random.random() < 0.45 ? "low_scrub" : "grass_tuft", ox, oy);
            }
        }
    }

    // --- 4. Grass and scrub along field borders and wooden fences ---
    const COVER_TARGET = random.randint(150, 280);
    for (let i = 0; i < fences.length && cover_points.length < COVER_TARGET; i++) {
        if (random.random() > 0.62) {
            continue;
        }
        const fx = fences[i][0] + random.randint(-28, 28);
        const fy = fences[i][1] + random.randint(-28, 28);
        if (!_clear(fx, fy, 8) || too_close(cover_points, fx, fy, 26)) {
            continue;
        }
        push_cover(random.random() < 0.55 ? "grass_tuft" : "low_scrub", fx, fy);
    }
    for (let i = 0; i < field_edges.length && cover_points.length < COVER_TARGET; i++) {
        if (random.random() > 0.38) {
            continue;
        }
        const ang = random.random() * math.pi * 2;
        const rad = random.uniform(210, 270);
        const fx = field_edges[i][0] + Math.cos(ang) * rad;
        const fy = field_edges[i][1] + Math.sin(ang) * rad;
        if (!_clear(fx, fy, 12) || too_close(cover_points, fx, fy, 30)) {
            continue;
        }
        push_cover("grass_tuft", fx, fy);
    }
    let open_att = 0;
    while (cover_points.length < COVER_TARGET && open_att < COVER_TARGET * 20) {
        open_att += 1;
        const ox = random.randint(-half, half);
        const oy = random.randint(-half, half);
        if (!_clear(ox, oy, 16) || too_close(cover_points, ox, oy, 42)) {
            continue;
        }
        push_cover(random.random() < 0.62 ? "grass_tuft" : "low_scrub", ox, oy);
    }

    return vegetation;
}

// Python imports world_builder. The binding is live and is not read while
// either module is still evaluating.
void world_builder;
