/**
 * World weather: month, temperature, and wind.
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Wind direction is the direction the wind blows FROM, in game-map degrees.
 * The engine heading convention is 0 north, 90 west, 180 south, 270 east
 * (counterclockwise from north). Display converts that to a compass name.
 *
 * Temperature ranges are a plausible 1944-45 Eastern Front / Central Europe
 * spread for each month: winter lows near -20 C, July highs near 30 C.
 */

import * as random from "../ts_compat/random.js";
import * as math_2d from "./math_2d.js";

export type Weather = {
    month: number;
    temperature_c: number;
    wind_direction_deg: number;
    wind_speed_kmh: number;
};

// Inclusive integer Celsius range for each month, January at index 0.
// Comments are the climate notes the roll uses.
export const MONTH_TEMPERATURE_C: number[][] = [
    [-20, 0],   // January: deep winter, often well below freezing
    [-18, 1],   // February: still winter, rare thaw
    [-8, 8],    // March: late frost into early mud
    [2, 16],    // April: thaw and cool spring days
    [8, 22],    // May: mild spring
    [12, 26],   // June: early summer
    [15, 30],   // July: warmest month
    [14, 28],   // August: late summer heat
    [8, 22],    // September: cooling autumn
    [1, 14],    // October: cold rain and first frosts
    [-6, 6],    // November: freeze setting in
    [-16, 1],   // December: winter again
];

export const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

export const WIND_SPEED_KMH_MIN = 0;
export const WIND_SPEED_KMH_MAX = 40;

const COMPASS_NAMES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

export function default_weather(): Weather {
    // Calm July day used until a battle or save supplies real weather.
    // World() uses this so tests that spawn a world do not consume RNG.
    return {
        "month": 7,
        "temperature_c": 20,
        "wind_direction_deg": 0,
        "wind_speed_kmh": 0,
    };
}

export function month_temperature_range(month: any): number[] {
    const index = clamp_month(month) - 1;
    return MONTH_TEMPERATURE_C[index];
}

export function clamp_month(month: any): number {
    const value = Math.round(Number(month));
    if (!Number.isFinite(value)) {
        return 7;
    }
    if (value < 1) {
        return 1;
    }
    if (value > 12) {
        return 12;
    }
    return value;
}

export function month_name(month: any): string {
    return MONTH_NAMES[clamp_month(month) - 1];
}

export function celsius_to_fahrenheit(temperature_c: any): number {
    return Math.round(Number(temperature_c) * 9 / 5 + 32);
}

export function game_deg_to_compass_deg(game_deg: any): number {
    // Game 0 is north, 90 is west. Compass 0 is north, 90 is east.
    return math_2d.get_normalized_angle(360 - Number(game_deg));
}

export function compass_name_from_game_deg(game_deg: any): string {
    const compass = game_deg_to_compass_deg(game_deg);
    const index = Math.round(compass / 45) % 8;
    return COMPASS_NAMES[index];
}

export function windsock_rotation_deg(wind_direction_deg: any): number {
    // Sprite at rotation 0 points the sock east (+X). pygame.transform.rotozoom
    // turns the sprite counterclockwise as rotation_angle grows.
    // The sock points downwind, opposite the FROM heading.
    // Wind from north (0) blows south, so the sock rotation is 270.
    return math_2d.get_normalized_angle(Number(wind_direction_deg) - 90);
}

export function landing_t_rotation_deg(wind_direction_deg: any): number {
    // Landing T cross arm is sprite -Y, which points north at rotation 0.
    // Aircraft land along the stem toward the cross arm, into the wind, so
    // the cross arm sits on the upwind side. Rotation matches the FROM heading.
    return math_2d.get_normalized_angle(Number(wind_direction_deg));
}

export function sock_points_game_deg(rotation_angle: any): number {
    // Game heading the windsock cloth points toward after a counterclockwise
    // render rotation. Rotation 0 points east, which is game heading 270.
    return math_2d.get_normalized_angle(270 + Number(rotation_angle));
}

function clamp_int(value: any, lo: number, hi: number, fallback: number): number {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) {
        return fallback;
    }
    if (number < lo) {
        return lo;
    }
    if (number > hi) {
        return hi;
    }
    return number;
}

function has_field(source: any, key: string): boolean {
    if (source === null || source === undefined) {
        return false;
    }
    const value = source[key];
    return value !== null && value !== undefined && value !== "";
}

export function weather_from_source(source: any): Weather | null {
    // Read weather fields from a battle roll, scenario, or save row.
    // Missing month is treated as "no weather stored".
    if (!has_field(source, "month")) {
        return null;
    }
    const month = clamp_month(source["month"]);
    const range = month_temperature_range(month);
    const fallback = default_weather();
    let temperature_c: number;
    if (has_field(source, "temperature_c")) {
        temperature_c = clamp_int(source["temperature_c"], range[0], range[1], fallback.temperature_c);
    } else {
        temperature_c = random.randint(range[0], range[1]);
    }
    let wind_direction_deg: number;
    if (has_field(source, "wind_direction_deg")) {
        wind_direction_deg = math_2d.get_normalized_angle(Number(source["wind_direction_deg"]));
        if (wind_direction_deg >= 360) {
            wind_direction_deg = 0;
        }
        wind_direction_deg = Math.round(wind_direction_deg) % 360;
    } else {
        wind_direction_deg = random.randint(0, 359);
    }
    let wind_speed_kmh: number;
    if (has_field(source, "wind_speed_kmh")) {
        wind_speed_kmh = clamp_int(
            source["wind_speed_kmh"], WIND_SPEED_KMH_MIN, WIND_SPEED_KMH_MAX, fallback.wind_speed_kmh
        );
    } else {
        wind_speed_kmh = random.randint(WIND_SPEED_KMH_MIN, WIND_SPEED_KMH_MAX);
    }
    return {
        "month": month,
        "temperature_c": temperature_c,
        "wind_direction_deg": wind_direction_deg,
        "wind_speed_kmh": wind_speed_kmh,
    };
}

export function roll_weather(source: any = null): Weather {
    // Pick a month, then a temperature from that month's range, then wind.
    // Scenario or save fields, when present, stay as given.
    const stored = weather_from_source(source);
    if (stored !== null && has_field(source, "temperature_c")
        && has_field(source, "wind_direction_deg")
        && has_field(source, "wind_speed_kmh")) {
        return stored;
    }
    const month = stored !== null ? stored.month : random.randint(1, 12);
    const range = month_temperature_range(month);
    const temperature_c = stored !== null && has_field(source, "temperature_c")
        ? stored.temperature_c
        : random.randint(range[0], range[1]);
    const wind_direction_deg = stored !== null && has_field(source, "wind_direction_deg")
        ? stored.wind_direction_deg
        : random.randint(0, 359);
    const wind_speed_kmh = stored !== null && has_field(source, "wind_speed_kmh")
        ? stored.wind_speed_kmh
        : random.randint(WIND_SPEED_KMH_MIN, WIND_SPEED_KMH_MAX);
    return {
        "month": month,
        "temperature_c": temperature_c,
        "wind_direction_deg": wind_direction_deg,
        "wind_speed_kmh": wind_speed_kmh,
    };
}

export function copy_weather(weather: Weather): Weather {
    return {
        "month": weather.month,
        "temperature_c": weather.temperature_c,
        "wind_direction_deg": weather.wind_direction_deg,
        "wind_speed_kmh": weather.wind_speed_kmh,
    };
}

export function write_weather(target: any, weather: Weather): void {
    target.month = weather.month;
    target.temperature_c = weather.temperature_c;
    target.wind_direction_deg = weather.wind_direction_deg;
    target.wind_speed_kmh = weather.wind_speed_kmh;
}

export function weather_from_world(world: any): Weather {
    if (world === null || world === undefined) {
        return default_weather();
    }
    return {
        "month": clamp_month(world.month),
        "temperature_c": clamp_int(world.temperature_c, -40, 45, 20),
        "wind_direction_deg": Math.round(math_2d.get_normalized_angle(Number(world.wind_direction_deg) || 0)) % 360,
        "wind_speed_kmh": clamp_int(world.wind_speed_kmh, WIND_SPEED_KMH_MIN, WIND_SPEED_KMH_MAX, 0),
    };
}

export function format_temperature_line(weather: any): string {
    const celsius = Math.round(Number(weather.temperature_c));
    const fahrenheit = celsius_to_fahrenheit(celsius);
    return "Temperature: " + String(celsius) + " °C (" + String(fahrenheit) + " °F)";
}

export function format_wind_line(weather: any): string {
    const speed = Math.round(Number(weather.wind_speed_kmh));
    if (speed <= 0) {
        return "Wind: calm";
    }
    return (
        "Wind: from " + compass_name_from_game_deg(weather.wind_direction_deg)
        + ", " + String(speed) + " km/h"
    );
}

export function format_month_line(weather: any): string {
    return "Month: " + month_name(weather.month);
}

export function format_weather_facts(weather: any): string[] {
    // Force-selection facts, in the same short style as Year / Map.
    if (weather === null || weather === undefined) {
        weather = default_weather();
    }
    return [
        format_month_line(weather),
        format_temperature_line(weather),
        format_wind_line(weather),
    ];
}

export function format_weather_debug_line(weather: any): string {
    const facts = format_weather_facts(weather);
    return facts[0] + "  " + facts[1] + "  " + facts[2];
}

function orient_object(obj: any, rotation: number): void {
    obj.rotation_angle = rotation;
    obj.reset_image = true;
}

export function apply_weather_objects(world: any): void {
    // Point windsocks downwind and the landing T into the wind.
    if (world === null || world === undefined) {
        return;
    }
    if (world.grid_manager === null || world.grid_manager === undefined) {
        return;
    }
    const sock_rot = windsock_rotation_deg(world.wind_direction_deg);
    const tee_rot = landing_t_rotation_deg(world.wind_direction_deg);
    const objects = world.grid_manager.get_all_objects();
    for (let i = 0; i < objects.length; i++) {
        const obj = objects[i];
        if (obj.world_builder_identity === "windsock") {
            orient_object(obj, sock_rot);
        } else if (obj.world_builder_identity === "landing_t") {
            orient_object(obj, tee_rot);
        }
    }
}

export function apply_weather(world: any, weather: any): Weather {
    // Copy weather onto the world and rotate windsocks / landing T.
    const next = weather_from_source(weather) || roll_weather(weather);
    world.month = next.month;
    world.temperature_c = next.temperature_c;
    world.wind_direction_deg = next.wind_direction_deg;
    world.wind_speed_kmh = next.wind_speed_kmh;
    world.weather_ready = true;
    apply_weather_objects(world);
    return next;
}

export function orient_spawned_weather_object(world: any, obj: any): void {
    // Debug spawns after the battle starts pick up the current wind.
    if (world === null || obj === null || world.weather_ready !== true) {
        return;
    }
    if (obj.world_builder_identity === "windsock") {
        orient_object(obj, windsock_rotation_deg(world.wind_direction_deg));
    } else if (obj.world_builder_identity === "landing_t") {
        orient_object(obj, landing_t_rotation_deg(world.wind_direction_deg));
    }
}
