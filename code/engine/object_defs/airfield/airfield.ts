/**
 * Eastern Front airfield buildings, field works, and ground tiles.
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_circle_wall_circles,
    add_sprite_ellipse_wall_circles,
    add_sprite_polyline_circles,
    add_sprite_rect_wall_circles,
    add_sprite_u_wall_circles,
    cut_sprite_door,
    push_sprite_circle,
} from "../buildings/building_collision.js";
import { set_wall } from "../../wall_materials.js";

const M_TO_PX = 8.0608 * 3.280839895;

function meters(n: number): number {
    return n * M_TO_PX;
}

function cover_radius(half_w: number, half_h: number, circle_r: number): number {
    return Math.ceil(Math.hypot(half_w, half_h) + circle_r + 8);
}

function make_building(
    identity: string,
    name: string,
    description: string,
    collision_radius: number,
    wall_material: string,
    wall_thickness_cm: number,
    setup: (z: any) => void,
): any {
    return register_object(identity)(function create(world: any, world_coords: any): any {
        void world_coords;
        const z: any = new WorldObject(
            world, [identity + "_outside", identity + "_inside"], AIBuilding
        );
        z.name = name;
        z.description = description;
        z.collision_radius = collision_radius;
        z.weight = 10000;
        z.is_building = true;
        set_wall(z, wall_material, wall_thickness_cm);
        setup(z);
        return z;
    });
}

function make_static(
    identity: string,
    name: string,
    description: string,
    setup: (z: any) => void,
    images: string[] | null = null,
): any {
    return register_object(identity)(function create(world: any, world_coords: any): any {
        void world_coords;
        const z: any = new WorldObject(world, images || [identity], AINone);
        z.name = name;
        z.description = description;
        z.rotation_angle = 0;
        z.no_update = true;
        setup(z);
        return z;
    });
}

function make_ground(identity: string, name: string, description: string): any {
    return register_object(identity)(function create(world: any, world_coords: any): any {
        void world_coords;
        const z: any = new WorldObject(world, [identity], AINone);
        z.name = name;
        z.description = description;
        z.rotation_angle = 0;
        z.no_update = true;
        z.is_ground_texture = true;
        z.collision = false;
        return z;
    });
}

export const field_hangar_wooden = make_building(
    "field_hangar_wooden",
    "wooden field hangar",
    "A Luftwaffe timber field hangar with a wide door on one long side",
    cover_radius(meters(22.5), meters(15), 22),
    "timber",
    12,
    (z) => {
        add_sprite_rect_wall_circles(z, meters(22.5), meters(15), 22, meters(14));
    },
);

export const tent_hangar = make_building(
    "tent_hangar",
    "tent hangar",
    "A canvas aircraft tent with guy ropes and pegs",
    cover_radius(meters(11), meters(9), 16),
    "canvas",
    0.4,
    (z) => {
        add_sprite_rect_wall_circles(z, meters(11), meters(9), 16, meters(6));
    },
);

export const hangar_camo = make_building(
    "hangar_camo",
    "camouflaged hangar",
    "A hangar with an irregular green and brown field camouflage roof",
    cover_radius(390, 236, 22),
    "concrete",
    30,
    (z) => {
        // Same sprite footprint and sprite-aligned walls as hangar.
        add_sprite_rect_wall_circles(z, 390, 236, 22, 0);
    },
);

export const wooden_barracks_hut = make_building(
    "wooden_barracks_hut",
    "wooden barracks hut",
    "A three-module Luftwaffe wooden barracks hut with a tarred felt roof",
    cover_radius(meters(15), meters(4.05), 16),
    "timber",
    12,
    (z) => {
        // south door is 43 px on the sprite
        add_sprite_rect_wall_circles(z, meters(15), meters(4.05), 16, 21.5);
    },
);

export const flight_control_hut = make_building(
    "flight_control_hut",
    "flight control hut",
    "A Flugleitung post with an observation platform and antenna mast",
    cover_radius(meters(6) + 20, meters(4.5) + 24, 14),
    "timber",
    12,
    (z) => {
        // south door is 43 px on the sprite
        add_sprite_rect_wall_circles(z, meters(6), meters(4.5), 14, 21.5);
    },
);

export const control_building_brick = make_building(
    "control_building_brick",
    "brick control building",
    "A permanent brick operations building with a glazed roof tower",
    cover_radius(meters(10), meters(6), 18),
    "brick",
    38,
    (z) => {
        // south door is 43 px on the sprite
        add_sprite_rect_wall_circles(z, meters(10), meters(6), 18, 21.5);
    },
);

export const turf_dugout = make_building(
    "turf_dugout",
    "turf dugout",
    "A turf-roofed earth dugout with entrance steps",
    cover_radius(meters(4), meters(2.5), 14),
    "earth",
    90,
    (z) => {
        add_sprite_ellipse_wall_circles(z, meters(4) - 4, meters(2.5) - 4, 12, Math.PI / 2, 0.34);
    },
);

export const soviet_log_shelter = make_building(
    "soviet_log_shelter",
    "Soviet log shelter",
    "An earth-and-log aircraft shelter with a branch-covered net roof",
    cover_radius(meters(7.5), meters(6.5), 18),
    "timber",
    30,
    (z) => {
        const hw = meters(7.5);
        const hh = meters(6.5);
        const door = meters(3.2);
        add_sprite_polyline_circles(z, [[-hw, -hh], [hw, -hh]], 18);
        add_sprite_polyline_circles(z, [[-hw, -hh], [-hw, hh]], 18);
        add_sprite_polyline_circles(z, [[hw, -hh], [hw, hh]], 18);
        add_sprite_polyline_circles(z, [[-hw, hh], [hw, hh]], 18);
        cut_sprite_door(z, 0, hh, door, 20, 18, true);
    },
);

export const revetment_fighter = make_static(
    "revetment_fighter",
    "fighter revetment",
    "An open earth blast pen for a single-engine fighter",
    (z) => {
        const inner_w = meters(17);
        const inner_h = meters(14);
        const wall = meters(3.2);
        const half_w = inner_w / 2 + wall;
        const half_h = (inner_h + wall) / 2;
        z.collision = true;
        z.collision_radius = cover_radius(half_w, half_h, 22);
        z.weight = 8000;
        z.blocks_los = true;
        // fighter revetment earth wall, 3.2 m
        set_wall(z, "earth", 320);
        add_sprite_u_wall_circles(z, half_w, half_h, wall, 22);
    },
);

export const revetment_twin = make_static(
    "revetment_twin",
    "twin-engine revetment",
    "An open earth blast pen for a twin-engine aircraft",
    (z) => {
        const inner_w = meters(30);
        const inner_h = meters(27);
        const wall = meters(3.6);
        const half_w = inner_w / 2 + wall;
        const half_h = (inner_h + wall) / 2;
        z.collision = true;
        z.collision_radius = cover_radius(half_w, half_h, 24);
        z.weight = 12000;
        z.blocks_los = true;
        // twin-engine revetment earth wall, 3.6 m
        set_wall(z, "earth", 360);
        add_sprite_u_wall_circles(z, half_w, half_h, wall, 24);
    },
);

export const camo_net = make_static(
    "camo_net",
    "camouflage net",
    "A foliage camouflage net on poles",
    (z) => {
        z.collision = false;
        z.collision_radius = 220;
        z.weight = 80;
        z.static_render_level = true;
        z.render_level = 7;
    },
);

export const landing_t = make_static(
    "landing_t",
    "landing T",
    "A white cloth landing T",
    (z) => {
        z.is_ground_texture = true;
        z.collision = false;
        z.collision_radius = 140;
    },
);

export const windsock = make_static(
    "windsock",
    "windsock",
    "A windsock on a mast",
    (z) => {
        z.collision = true;
        z.collision_radius = 110;
        z.weight = 40;
        push_sprite_circle(z, -37.0, 0.0, 10);
    },
);

export const flak_pit_light = make_static(
    "flak_pit_light",
    "light flak pit",
    "An empty sandbagged 2 cm flak emplacement",
    (z) => {
        z.collision = true;
        z.collision_radius = cover_radius(meters(4.5), meters(4.5), 16);
        z.weight = 2000;
        z.blocks_los = true;
        set_wall(z, "sandbag", 90);
        add_sprite_circle_wall_circles(z, 99.2, 16, Math.PI / 2, 0.40);
    },
);

export const flak_pit_heavy = make_static(
    "flak_pit_heavy",
    "heavy flak pit",
    "An empty 8.8 cm gun pit with ammo niches",
    (z) => {
        z.collision = true;
        z.collision_radius = cover_radius(meters(7.4), meters(7.4), 18);
        z.weight = 4000;
        z.blocks_los = true;
        set_wall(z, "sandbag", 120);
        add_sprite_circle_wall_circles(z, 164.0, 18, Math.PI / 2, 0.44);
    },
);

export const slit_trench = make_static(
    "slit_trench",
    "slit trench",
    "A zig-zag slit trench segment",
    (z) => {
        z.is_ground_texture = true;
        z.collision = false;
        z.collision_radius = 170;
    },
);

export const barbed_wire_fence = make_static(
    "barbed_wire_fence",
    "barbed wire fence",
    "A barbed wire fence segment on wooden posts",
    (z) => {
        z.collision = true;
        z.collision_radius = 70;
        z.weight = 60;
        z.bounding_circles.push([[0.0, -42.0], 12]);
        z.bounding_circles.push([[0.0, 0.0], 12]);
        z.bounding_circles.push([[0.0, 42.0], 12]);
    },
);

export const airfield_grass = make_ground(
    "airfield_grass",
    "airfield grass",
    "Airfield grass with clumps, tufts, and occasional bare patches",
);

export const airfield_grass_b = make_ground(
    "airfield_grass_b",
    "airfield grass",
    "Airfield grass with clumps, tufts, and occasional bare patches",
);

export const airfield_grass_c = make_ground(
    "airfield_grass_c",
    "airfield grass",
    "Airfield grass with clumps, tufts, and occasional bare patches",
);

export const airfield_worn_track = make_ground(
    "airfield_worn_track",
    "worn takeoff track",
    "A worn dirt takeoff and taxi track",
);

export const airfield_worn_track_b = make_ground(
    "airfield_worn_track_b",
    "worn takeoff track",
    "A worn dirt takeoff and taxi track",
);

export const airfield_worn_track_c = make_ground(
    "airfield_worn_track_c",
    "worn takeoff track",
    "A worn dirt takeoff and taxi track",
);

export const airfield_gravel = make_ground(
    "airfield_gravel",
    "airfield gravel",
    "Rolled sand and gravel for a Soviet strip",
);

export const airfield_gravel_b = make_ground(
    "airfield_gravel_b",
    "airfield gravel",
    "Rolled sand and gravel for a Soviet strip",
);

export const airfield_gravel_c = make_ground(
    "airfield_gravel_c",
    "airfield gravel",
    "Rolled sand and gravel for a Soviet strip",
);
