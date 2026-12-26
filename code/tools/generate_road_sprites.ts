/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : procedural Eastern Front road sprites. Node built-ins only.
 *
 * Run from the repo root after compile:
 *   npx tsc --noEmit
 *   npm run build && node ts_build/code/tools/generate_road_sprites.js
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const SEGMENT = 300;
const FEATHER = 16;
const END_FADE = 96;

type RoadPaint = {
    id: string;
    width: number;
    surface: [number, number, number];
    rut: [number, number, number];
    center: [number, number, number] | null;
    grain: number;
    rut_half: number;
    rut_offset: number;
    rut_wear: number;
    center_mix: number;
};

const PAINTS: RoadPaint[] = [
    {
        id: "main_road",
        width: 138,
        surface: [146, 136, 116],
        rut: [128, 118, 100],
        center: null,
        grain: 9,
        rut_half: 7,
        rut_offset: 28,
        rut_wear: 0.72,
        center_mix: 0,
    },
    {
        id: "dirt_road",
        width: 110,
        surface: [122, 97, 73],
        rut: [96, 74, 54],
        center: null,
        grain: 11,
        rut_half: 8,
        rut_offset: 24,
        rut_wear: 0.72,
        center_mix: 0,
    },
    {
        // Worn two-track cart path. Dusty earth close to ground (128, 102, 77).
        id: "country_track",
        width: 86,
        surface: [127, 102, 77],
        rut: [105, 82, 60],
        center: [134, 110, 85],
        grain: 8,
        rut_half: 6,
        rut_offset: 19,
        rut_wear: 0.58,
        center_mix: 0.40,
    },
];

function hash2(x: number, y: number, seed: number): number {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function value_noise(x: number, y: number, seed: number): number {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = hash2(x0, y0, seed);
    const n10 = hash2(x0 + 1, y0, seed);
    const n01 = hash2(x0, y0 + 1, seed);
    const n11 = hash2(x0 + 1, y0 + 1, seed);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
}

function wrap_y(y: number): number {
    const m = y % SEGMENT;
    return m < 0 ? m + SEGMENT : m;
}

function clamp_byte(v: number): number {
    if (v < 0) {
        return 0;
    }
    if (v > 255) {
        return 255;
    }
    return v | 0;
}

function mix(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function coverage_across(dist: number, half: number): number {
    const inner = half - FEATHER;
    if (dist <= inner) {
        return 1;
    }
    if (dist >= half) {
        return 0;
    }
    const t = (dist - inner) / FEATHER;
    return 1 - t * t * (3 - 2 * t);
}

function paint_surface(
    paint: RoadPaint, across: number, along: number, seed: number
): [number, number, number] {
    const n = value_noise(across * 0.085, wrap_y(along) * 0.085, seed);
    const n2 = value_noise(across * 0.21, wrap_y(along) * 0.17, seed + 19);
    const g = (n - 0.5) * paint.grain * 2 + (n2 - 0.5) * paint.grain;
    let r = paint.surface[0] + g;
    let gc = paint.surface[1] + g * 0.92;
    let b = paint.surface[2] + g * 0.8;

    const rut_d = Math.min(
        Math.abs(across - paint.rut_offset),
        Math.abs(across + paint.rut_offset)
    );
    if (rut_d < paint.rut_half + 3) {
        const t = 1 - Math.min(1, rut_d / (paint.rut_half + 3));
        const wear = t * t;
        r = mix(r, paint.rut[0], wear * paint.rut_wear);
        gc = mix(gc, paint.rut[1], wear * paint.rut_wear);
        b = mix(b, paint.rut[2], wear * paint.rut_wear);
    }

    if (paint.center !== null && Math.abs(across) < paint.rut_offset - paint.rut_half) {
        const packed = paint.center_mix + 0.12 * n;
        r = mix(r, paint.center[0], packed);
        gc = mix(gc, paint.center[1], packed);
        b = mix(b, paint.center[2], packed);
    }

    return [r, gc, b];
}

function set_pixel(
    rgba: Buffer, w: number, x: number, y: number,
    r: number, g: number, b: number, a: number
): void {
    if (x < 0 || y < 0 || x >= w || y >= w) {
        return;
    }
    const i = (y * w + x) * 4;
    const src_a = a / 255;
    const dst_a = rgba[i + 3] / 255;
    const out_a = src_a + dst_a * (1 - src_a);
    if (out_a <= 0) {
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
        rgba[i + 3] = 0;
        return;
    }
    rgba[i] = clamp_byte((r * src_a + rgba[i] * dst_a * (1 - src_a)) / out_a);
    rgba[i + 1] = clamp_byte((g * src_a + rgba[i + 1] * dst_a * (1 - src_a)) / out_a);
    rgba[i + 2] = clamp_byte((b * src_a + rgba[i + 2] * dst_a * (1 - src_a)) / out_a);
    rgba[i + 3] = clamp_byte(out_a * 255);
}

function draw_vertical_strip(
    rgba: Buffer, paint: RoadPaint, seed: number,
    y0: number, y1: number, fade_south: boolean, feather_ends: boolean = false,
    join_paint: RoadPaint | null = null
): void {
    const cx = (SEGMENT - 1) / 2;
    const half = paint.width / 2 + FEATHER * 0.35;
    for (let y = 0; y < SEGMENT; y++) {
        if (y < y0 || y > y1) {
            continue;
        }
        let along_alpha = 1;
        let half_here = half;
        if (fade_south && y > SEGMENT - END_FADE) {
            const t = (y - (SEGMENT - END_FADE)) / END_FADE;
            along_alpha = 1 - t * t * (3 - 2 * t);
            half_here = half * (1 - 0.28 * t);
        } else if (join_paint !== null && y > SEGMENT - END_FADE) {
            const t = (y - (SEGMENT - END_FADE)) / END_FADE;
            along_alpha = 1 - 0.15 * t;
            half_here = half * (1 + 0.18 * t);
        }
        if (feather_ends) {
            const edge = 28;
            if (y < edge) {
                along_alpha *= y / edge;
            } else if (y > SEGMENT - 1 - edge) {
                along_alpha *= (SEGMENT - 1 - y) / edge;
            }
        }
        for (let x = 0; x < SEGMENT; x++) {
            const across = x - cx;
            const cov = coverage_across(Math.abs(across), half_here) * along_alpha;
            if (cov <= 0.01) {
                continue;
            }
            let rgb = paint_surface(paint, across, y, seed);
            if (join_paint !== null && y > SEGMENT - END_FADE) {
                const t = (y - (SEGMENT - END_FADE)) / END_FADE;
                const other = paint_surface(join_paint, across, y, seed + 3);
                rgb = [
                    mix(rgb[0], other[0], t),
                    mix(rgb[1], other[1], t),
                    mix(rgb[2], other[2], t),
                ];
            }
            set_pixel(rgba, SEGMENT, x, y, rgb[0], rgb[1], rgb[2], cov * 255);
        }
    }
}

function draw_horizontal_strip(
    rgba: Buffer, paint: RoadPaint, seed: number,
    x0: number, x1: number
): void {
    const cy = (SEGMENT - 1) / 2;
    const half = paint.width / 2 + FEATHER * 0.35;
    for (let y = 0; y < SEGMENT; y++) {
        const across = y - cy;
        const cov_across = coverage_across(Math.abs(across), half);
        if (cov_across <= 0.01) {
            continue;
        }
        for (let x = 0; x < SEGMENT; x++) {
            if (x < x0 || x > x1) {
                continue;
            }
            const rgb = paint_surface(paint, across, x, seed + 7);
            set_pixel(rgba, SEGMENT, x, y, rgb[0], rgb[1], rgb[2], cov_across * 255);
        }
    }
}

function make_straight(paint: RoadPaint): Buffer {
    const rgba = Buffer.alloc(SEGMENT * SEGMENT * 4);
    const feather = paint.id !== "main_road";
    draw_vertical_strip(rgba, paint, 11, 0, SEGMENT - 1, false, feather);
    return rgba;
}

function make_join(paint: RoadPaint, parent: RoadPaint): Buffer {
    const rgba = Buffer.alloc(SEGMENT * SEGMENT * 4);
    draw_vertical_strip(rgba, paint, 11, 0, SEGMENT - 1, false, false, parent);
    return rgba;
}

function make_end(paint: RoadPaint): Buffer {
    const rgba = Buffer.alloc(SEGMENT * SEGMENT * 4);
    draw_vertical_strip(rgba, paint, 11, 0, SEGMENT - 1, true);
    return rgba;
}

function make_t(paint: RoadPaint): Buffer {
    const rgba = Buffer.alloc(SEGMENT * SEGMENT * 4);
    draw_vertical_strip(rgba, paint, 11, 0, SEGMENT - 1, false);
    const cx = Math.floor(SEGMENT / 2);
    draw_horizontal_strip(rgba, paint, 11, cx, SEGMENT - 1);
    return rgba;
}

function make_cross(paint: RoadPaint): Buffer {
    const rgba = Buffer.alloc(SEGMENT * SEGMENT * 4);
    draw_vertical_strip(rgba, paint, 11, 0, SEGMENT - 1, false);
    draw_horizontal_strip(rgba, paint, 11, 0, SEGMENT - 1);
    return rgba;
}

function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        c ^= buf[i];
        for (let k = 0; k < 8; k++) {
            c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
        }
    }
    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 4, "ascii");
    data.copy(out, 8);
    const crc_src = Buffer.concat([Buffer.from(type, "ascii"), data]);
    out.writeUInt32BE(crc32(crc_src), 8 + data.length);
    return out;
}

function encode_png(w: number, h: number, rgba: Buffer): Buffer {
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) {
        raw[y * (w * 4 + 1)] = 0;
        rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const idat = zlib.deflateSync(raw, { level: 9 });
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", idat),
        chunk("IEND", Buffer.alloc(0)),
    ]);
}

function write_sprite(dir: string, name: string, rgba: Buffer): void {
    const png = encode_png(SEGMENT, SEGMENT, rgba);
    fs.writeFileSync(path.join(dir, name + ".png"), png);
}

function main(): void {
    const here = path.dirname(fileURLToPath(import.meta.url));
    let image_dir = path.resolve(here, "..", "images");
    if (!fs.existsSync(image_dir)) {
        image_dir = path.resolve(here, "..", "..", "..", "code", "images");
    }
    fs.mkdirSync(image_dir, { recursive: true });
    for (let i = 0; i < PAINTS.length; i++) {
        const paint = PAINTS[i];
        write_sprite(image_dir, paint.id, make_straight(paint));
        write_sprite(image_dir, paint.id + "_t", make_t(paint));
        write_sprite(image_dir, paint.id + "_cross", make_cross(paint));
        write_sprite(image_dir, paint.id + "_end", make_end(paint));
        if (paint.id === "dirt_road") {
            write_sprite(image_dir, paint.id + "_join", make_join(paint, PAINTS[0]));
        } else if (paint.id === "country_track") {
            write_sprite(image_dir, paint.id + "_join", make_join(paint, PAINTS[1]));
        }
    }
    console.log("wrote road sprites to " + image_dir);
}

const entry = process.argv[1];
if (entry !== undefined && path.resolve(entry) === fileURLToPath(import.meta.url)) {
    main();
}

export { main as generate_road_sprites };
