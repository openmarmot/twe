/**
 * Top-down previews of generated Eastern Front airfields.
 *
 *   npm run build && node ts_build/code/tools/render_airfield_map_preview.js
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import * as random from "../ts_compat/random.js";
import { generate_map } from "../engine/map_generator.js";

type Img = { w: number; h: number; rgba: Buffer };

const GROUND = [128, 102, 77];
function find_repo_root(): string {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
        path.resolve(here, "..", ".."),
        path.resolve(here, "..", "..", ".."),
        path.resolve(here, "..", "..", "..", ".."),
        path.resolve(here, "..", "..", "..", "..", "twe"),
    ];
    for (let i = 0; i < candidates.length; i++) {
        if (fs.existsSync(path.join(candidates[i], "package.json"))) {
            return candidates[i];
        }
    }
    return candidates[1];
}

const SCREENSHOT_DIR = path.join(find_repo_root(), "screenshots");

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
    out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
    return out;
}

function encode_png(img: Img): Buffer {
    const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
    for (let y = 0; y < img.h; y++) {
        raw[y * (img.w * 4 + 1)] = 0;
        img.rgba.copy(raw, y * (img.w * 4 + 1) + 1, y * img.w * 4, (y + 1) * img.w * 4);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(img.w, 0);
    ihdr.writeUInt32BE(img.h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
        chunk("IEND", Buffer.alloc(0)),
    ]);
}

function decode_png(file_path: string): Img {
    const buf = fs.readFileSync(file_path);
    let off = 8;
    let w = 0;
    let h = 0;
    let color = 6;
    const idats: Buffer[] = [];
    while (off < buf.length) {
        const len = buf.readUInt32BE(off);
        off += 4;
        const type = buf.toString("ascii", off, off + 4);
        off += 4;
        const data = buf.subarray(off, off + len);
        off += len + 4;
        if (type === "IHDR") {
            w = data.readUInt32BE(0);
            h = data.readUInt32BE(4);
            color = data[9];
        } else if (type === "IDAT") {
            idats.push(Buffer.from(data));
        } else if (type === "IEND") {
            break;
        }
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const bpp = color === 6 ? 4 : 3;
    const stride = w * bpp;
    const pixels = Buffer.alloc(h * stride);
    let src = 0;
    for (let y = 0; y < h; y++) {
        const filter = raw[src++];
        const row = raw.subarray(src, src + stride);
        src += stride;
        const dest = y * stride;
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? pixels[dest + x - bpp] : 0;
            const b = y > 0 ? pixels[dest - stride + x] : 0;
            const c = (x >= bpp && y > 0) ? pixels[dest - stride + x - bpp] : 0;
            let v = row[x];
            if (filter === 1) {
                v = (v + a) & 255;
            } else if (filter === 2) {
                v = (v + b) & 255;
            } else if (filter === 3) {
                v = (v + Math.floor((a + b) / 2)) & 255;
            } else if (filter === 4) {
                const p = a + b - c;
                const pa = Math.abs(p - a);
                const pb = Math.abs(p - b);
                const pc = Math.abs(p - c);
                const pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
                v = (v + pr) & 255;
            }
            pixels[dest + x] = v;
        }
    }
    const rgba = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
        if (color === 6) {
            rgba[i * 4] = pixels[i * 4];
            rgba[i * 4 + 1] = pixels[i * 4 + 1];
            rgba[i * 4 + 2] = pixels[i * 4 + 2];
            rgba[i * 4 + 3] = pixels[i * 4 + 3];
        } else {
            rgba[i * 4] = pixels[i * 3];
            rgba[i * 4 + 1] = pixels[i * 3 + 1];
            rgba[i * 4 + 2] = pixels[i * 3 + 2];
            rgba[i * 4 + 3] = 255;
        }
    }
    return { w: w, h: h, rgba: rgba };
}

function find_image_dir(): string {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
        path.resolve(here, "..", "images"),
        path.resolve(here, "..", "..", "..", "code", "images"),
    ];
    for (let i = 0; i < candidates.length; i++) {
        if (fs.existsSync(candidates[i])) {
            return candidates[i];
        }
    }
    return candidates[1];
}

function fill_ground(dest: Img): void {
    for (let i = 0; i < dest.w * dest.h; i++) {
        dest.rgba[i * 4] = GROUND[0];
        dest.rgba[i * 4 + 1] = GROUND[1];
        dest.rgba[i * 4 + 2] = GROUND[2];
        dest.rgba[i * 4 + 3] = 255;
    }
}

function blit_rotated(
    dest: Img, src: Img, cx: number, cy: number, rotation: number, scale: number
): void {
    const rad = rotation * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = src.w / 2;
    const hh = src.h / 2;
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;
    for (let i = 0; i < corners.length; i++) {
        const x = corners[i][0];
        const y = corners[i][1];
        const rx = x * cos + y * sin;
        const ry = -x * sin + y * cos;
        const dx = cx + rx * scale;
        const dy = cy + ry * scale;
        if (dx < min_x) min_x = dx;
        if (dx > max_x) max_x = dx;
        if (dy < min_y) min_y = dy;
        if (dy > max_y) max_y = dy;
    }
    const x0 = Math.max(0, Math.floor(min_x) - 1);
    const x1 = Math.min(dest.w - 1, Math.ceil(max_x) + 1);
    const y0 = Math.max(0, Math.floor(min_y) - 1);
    const y1 = Math.min(dest.h - 1, Math.ceil(max_y) + 1);
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const dx = (x - cx) / scale;
            const dy = (y - cy) / scale;
            const sx = dx * cos - dy * sin + hw;
            const sy = dx * sin + dy * cos + hh;
            const ix = Math.floor(sx);
            const iy = Math.floor(sy);
            if (ix < 0 || iy < 0 || ix >= src.w || iy >= src.h) {
                continue;
            }
            const si = (iy * src.w + ix) * 4;
            const a = src.rgba[si + 3] / 255;
            if (a <= 0.01) {
                continue;
            }
            const di = (y * dest.w + x) * 4;
            dest.rgba[di] = Math.round(src.rgba[si] * a + dest.rgba[di] * (1 - a));
            dest.rgba[di + 1] = Math.round(src.rgba[si + 1] * a + dest.rgba[di + 1] * (1 - a));
            dest.rgba[di + 2] = Math.round(src.rgba[si + 2] * a + dest.rgba[di + 2] * (1 - a));
            dest.rgba[di + 3] = 255;
        }
    }
}

function sprite_loader(): (name: string) => Img | null {
    const image_dir = find_image_dir();
    const cache: Record<string, Img> = {};
    return function sprite(name: string): Img | null {
        if (cache[name] !== undefined) {
            return cache[name];
        }
        const p = path.join(image_dir, name + ".png");
        if (!fs.existsSync(p)) {
            cache[name] = null as any;
            return null;
        }
        cache[name] = decode_png(p);
        return cache[name];
    };
}

function image_name(identity: string): string {
    const outside = [
        "hangar", "hangar_camo", "field_hangar_wooden", "tent_hangar",
        "wooden_barracks_hut", "flight_control_hut", "control_building_brick",
        "turf_dugout", "soviet_log_shelter",
    ];
    if (outside.indexOf(identity) !== -1) {
        return identity + "_outside";
    }
    return identity;
}

const DRAW_ORDER = [
    "meadow_patch", "grass_tuft", "low_scrub",
    "field_plowed", "field_stubble", "field_pasture",
    "main_road", "main_road_end", "main_road_t", "main_road_cross",
    "dirt_road", "dirt_road_end", "dirt_road_t", "dirt_road_cross", "dirt_road_join",
    "country_track", "country_track_end", "country_track_join",
    "airfield_grass", "airfield_grass_b", "airfield_grass_c",
    "airfield_gravel", "airfield_gravel_b", "airfield_gravel_c",
    "airfield_worn_track", "airfield_worn_track_b", "airfield_worn_track_c",
    "concrete_square", "landing_t", "slit_trench",
    "country_track",
    "barbed_wire_fence",
    "revetment_fighter", "revetment_twin",
    "flak_pit_light", "flak_pit_heavy",
    "55_gallon_drum", "german_fuel_can", "german_mg_ammo_can", "vehicle_fuel_tank",
    "bomb_sc250", "bomb_fab100", "bomb_fab250", "bomb_fab500",
    "crate", "small_crate", "crate_random_consumables",
    "windsock",
    "turf_dugout", "soviet_log_shelter",
    "wooden_barracks_hut", "flight_control_hut", "control_building_brick",
    "tent_hangar", "field_hangar_wooden", "hangar", "hangar_camo",
    "pinus_sylvestris", "betula_pendula", "picea_abies", "abies_alba",
    "camo_net",
];

function render_field(field_type: string, seed: number, sprite: (name: string) => Img | null): Img {
    random.seed(seed);
    const objects = generate_map(
        ["airport"],
        field_type === "soviet_strip" ? "soviet" : "german",
        field_type,
    );
    let origin = [0, 0];
    for (let i = 0; i < objects.length; i++) {
        if (
            objects[i].world_builder_identity === "world_area_airport"
            && objects[i].name === "airport"
        ) {
            origin = objects[i].world_coords;
            break;
        }
    }
    // Whole field plus the nearby farms, roads, and tree lines.
    const view = 11000;
    let min_x = origin[0] - view;
    let max_x = origin[0] + view;
    let min_y = origin[1] - view;
    let max_y = origin[1] + view;
    const pad = 700;
    min_x -= pad;
    max_x += pad;
    min_y -= pad;
    max_y += pad;
    const span_x = Math.max(1, max_x - min_x);
    const span_y = Math.max(1, max_y - min_y);
    const max_side = 1960;
    const scale = Math.min(max_side / span_x, max_side / span_y);
    const dest: Img = {
        w: Math.ceil(span_x * scale) + 16,
        h: Math.ceil(span_y * scale) + 16,
        rgba: Buffer.alloc(1),
    };
    dest.rgba = Buffer.alloc(dest.w * dest.h * 4);
    fill_ground(dest);
    const origin_x = (min_x + max_x) / 2;
    const origin_y = (min_y + max_y) / 2;
    const cx = dest.w / 2;
    const cy = dest.h / 2;
    for (let pass = 0; pass < DRAW_ORDER.length; pass++) {
        const want = DRAW_ORDER[pass];
        const img = sprite(image_name(want));
        if (img === null) {
            continue;
        }
        for (let i = 0; i < objects.length; i++) {
            if (objects[i].world_builder_identity !== want) {
                continue;
            }
            const sx = cx + (objects[i].world_coords[0] - origin_x) * scale;
            const sy = cy + (objects[i].world_coords[1] - origin_y) * scale;
            blit_rotated(dest, img, sx, sy, objects[i].rotation, scale);
        }
    }
    for (let i = 0; i < objects.length; i++) {
        if (objects[i].world_builder_identity !== "world_area_airport") {
            continue;
        }
        const sx = cx + (objects[i].world_coords[0] - origin_x) * scale;
        const sy = cy + (objects[i].world_coords[1] - origin_y) * scale;
        mark_area(dest, sx, sy, Math.max(8, 1500 * scale));
    }
    return dest;
}

function mark_area(dest: Img, cx: number, cy: number, radius: number): void {
    const steps = Math.max(24, Math.round(radius * 4));
    for (let s = 0; s < steps; s++) {
        const ang = (s / steps) * Math.PI * 2;
        const x = Math.round(cx + Math.cos(ang) * radius);
        const y = Math.round(cy + Math.sin(ang) * radius);
        if (x < 0 || y < 0 || x >= dest.w || y >= dest.h) {
            continue;
        }
        const o = (y * dest.w + x) * 4;
        dest.rgba[o] = 220;
        dest.rgba[o + 1] = 40;
        dest.rgba[o + 2] = 40;
        dest.rgba[o + 3] = 255;
    }
}

function main(): void {
    const sprite = sprite_loader();
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });
    const fields = [
        ["luftwaffe_forward", 11, "airfield_map_luftwaffe_forward.png"],
        ["fliegerhorst", 23, "airfield_map_fliegerhorst.png"],
        ["soviet_strip", 37, "airfield_map_soviet_strip.png"],
    ];
    for (let i = 0; i < fields.length; i++) {
        const img = render_field(fields[i][0] as string, fields[i][1] as number, sprite);
        const name = fields[i][2] as string;
        const shot = path.join(SCREENSHOT_DIR, name);
        fs.writeFileSync(shot, encode_png(img));
        fs.writeFileSync(path.join("/opt/cursor/artifacts", name), encode_png(img));
        console.log("wrote " + shot + " " + img.w + "x" + img.h);
    }
}

main();
