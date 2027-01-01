//import built in modules

//import custom packages
import { MapObject } from "./map_object.js";
import * as log from "./log.js";
import * as world_builder from "./world_builder.js";
import * as weather_mod from "./weather.js";

void MapObject;

export class MapSquare {
    name: any;
    screen_coords: any;
    scale_modifier: number;
    image: any;
    image_index: number;
    image_list: string[];
    image_size: any;
    rotation_angle: number;
    reset_image: boolean;
    north: any;
    south: any;
    west: any;
    east: any;
    rail_yard: boolean;
    airport: boolean;
    town: boolean;
    map_control: string;
    german_count: number;
    soviet_count: number;
    american_count: number;
    civilian_count: number;
    hostile_count: number;
    map_objects: any[];
    month: number;
    temperature_c: number;
    wind_direction_deg: number;
    wind_speed_kmh: number;
    weather_saved: boolean;

    constructor(name: any, screen_coords: any) {
        this.name = name;
        this.screen_coords = screen_coords;
        this.scale_modifier = 0;
        this.image = null;
        this.image_index = 0;
        this.image_list = ["map_blue", "map_red", "map_grey", "map_contested"];
        this.image_size = null;
        this.rotation_angle = 0;
        this.reset_image = true;

        // neighboring squares
        this.north = null;
        this.south = null;
        this.west = null;
        this.east = null;

        // large world areas that are visible on the map interface
        this.rail_yard = false;
        this.airport = false;
        this.town = false;

        // when this is updated the image_index should also be updated
        // 'german'/'soviet'/'neutral'
        this.map_control = "none";
        this.german_count = 0;
        this.soviet_count = 0;
        this.american_count = 0;
        this.civilian_count = 0;

        // a count of how many neigbhoring squares are hostile. 0-4
        this.hostile_count = 0;

        // array of MapObject(s) for this map
        // a MapObject is a world_object in a compressed form that is used for saving and loading
        this.map_objects = [];

        const start_weather = weather_mod.default_weather();
        this.month = start_weather.month;
        this.temperature_c = start_weather.temperature_c;
        this.wind_direction_deg = start_weather.wind_direction_deg;
        this.wind_speed_kmh = start_weather.wind_speed_kmh;
        this.weather_saved = false;
    }

    update_hostile_count(): void {
        // returns a count of how many hostile squares border the square
        this.hostile_count = 0;
        if (this.north !== null) {
            if (this.north.map_control !== "neutral" && this.north.map_control !== this.map_control) {
                this.hostile_count += 1;
            }
        }
        if (this.south !== null) {
            if (this.south.map_control !== "neutral" && this.south.map_control !== this.map_control) {
                this.hostile_count += 1;
            }
        }
        if (this.west !== null) {
            if (this.west.map_control !== "neutral" && this.west.map_control !== this.map_control) {
                this.hostile_count += 1;
            }
        }
        if (this.east !== null) {
            if (this.east.map_control !== "neutral" && this.east.map_control !== this.map_control) {
                this.hostile_count += 1;
            }
        }
    }

    update_map_control(): void {
        //  check who controls the map and update the map image

        // if we have no map objects we won't update the map control

        this.german_count = 0;
        this.american_count = 0;
        this.soviet_count = 0;
        this.civilian_count = 0;

        if (this.map_objects.length > 0) {
            for (const b of this.map_objects) {
                // equipment that shares a faction prefix (german_fuel_can) is
                // not a unit. unknown identities still count, same as before.
                if (!world_builder.is_map_unit(b)) {
                    continue;
                }
                const identity = b.world_builder_identity;
                if (typeof identity !== "string") {
                    continue;
                }
                if (identity.startsWith("german")) {
                    this.german_count += 1;
                } else if (identity.startsWith("soviet")) {
                    this.soviet_count += 1;
                } else if (identity.startsWith("american")) {
                    this.american_count += 1;
                } else if (identity.startsWith("civilian")) {
                    this.civilian_count += 1;
                }
            }

            if (this.german_count > 0 && this.soviet_count === 0 && this.american_count === 0) {
                this.map_control = "german";
                this.image_index = 2;
            } else if (this.soviet_count > 0 && this.german_count === 0 && this.american_count === 0) {
                this.map_control = "soviet";
                this.image_index = 1;
            } else if (this.american_count > 0 && this.german_count === 0 && this.soviet_count === 0) {
                this.map_control = "american";
                this.image_index = 0; // need a american map color
                // engine is not really setup for 3v3 yet
                log.add_data("warn", "map_square.update_map_control - square is american. not ready for this", true);
            } else if (this.american_count === 0 && this.german_count === 0 && this.soviet_count === 0) {
                this.map_control = "neutral";
                this.image_index = 0;
                this.reset_image = true;
            } else if (this.german_count > 0 && this.soviet_count > 0) {
                this.map_control = "contested";
                this.image_index = 3;
            }

            // tell graphic_engine to reset
            this.reset_image = true;
        } else {
            // no map objects. if in conflict set it back to neutral
            if (this.map_control === "contested") {
                this.map_control = "neutral";
                this.image_index = 0;
                this.reset_image = true;
            }
        }
    }

    update_map_features(): void {
        // update the map features based on world_area in map objects

        // reset everything to false
        this.rail_yard = false;
        this.airport = false;
        this.town = false;

        for (const b of this.map_objects) {
            if (b.world_builder_identity.startsWith("world_area_")) {
                // split out the actual type from the name
                const area_type = b.world_builder_identity.split("world_area_")[1];

                if (area_type === "rail_yard") {
                    this.rail_yard = true;
                } else if (area_type === "town") {
                    this.town = true;
                } else if (area_type === "airport") {
                    this.airport = true;
                } else {
                    log.add_data("error", "map_square.update_map_features - area unknown: " + area_type, true);
                }
            }
        }
    }
}
