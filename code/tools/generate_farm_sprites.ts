/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : procedural Eastern Front farm field, fence, and haystack sprites.
 * Node built-ins only.
 *
 * Run from the repo root after compile:
 *   npx tsc --noEmit
 *   npm run build && node ts_build/code/tools/generate_farm_sprites.js
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import {
    FENCE_LENGTH,
    FENCE_WIDTH,
    FIELD_FEATHER,
    FIELD_TILE_SIZE,
    HAYSTACK_SIZE,
} from "../engine/farm_identities.js";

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

function wrap_noise(x: number, y: number, period: number, seed: number): number {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    const n00 = value_noise(px, py, seed);
    const n10 = value_noise(px - period, py, seed);
    const n01 = value_noise(px, py - period, seed);
    const n11 = value_noise(px - period, py - period, seed);
    const tx = px / period;
    const ty = py / period;
    const nx0 = n00 + (n10 - n00) * tx;
    const nx1 = n01 + (n11 - n01) * tx;
    return nx0 + (nx1 - nx0) * ty;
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

function smoothstep(t: number): number {
    if (t <= 0) {
        return 0;
    }
    if (t >= 1) {
        return 1;
    }
    return t * t * (3 - 2 * t);
}

function edge_coverage(x: number, y: number, size: number, feather: number): number {
    const dx = Math.min(x + 0.5, size - (x + 0.5));
    const dy = Math.min(y + 0.5, size - (y + 0.5));
    const d = Math.min(dx, dy);
    if (d >= feather) {
        return 1;
    }
    if (d <= 0) {
        return 0;
    }
    return smoothstep(d / feather);
}

function set_pixel(
    rgba: Buffer, w: number, x: number, y: number,
    r: number, g: number, b: number, a: number
): void {
    if (x < 0 || y < 0 || x >= w) {
        return;
    }
    const i = (y * w + x) * 4;
    if (i < 0 || i + 3 >= rgba.length) {
        return;
    }
    rgba[i] = clamp_byte(r);
    rgba[i + 1] = clamp_byte(g);
    rgba[i + 2] = clamp_byte(b);
    rgba[i + 3] = clamp_byte(a);
}

function paint_plowed(x: number, y: number): [number, number, number] {
    const n = wrap_noise(x * 0.035, y * 0.035, FIELD_TILE_SIZE * 0.035, 11);
    const n2 = wrap_noise(x * 0.11, y * 0.09, FIELD_TILE_SIZE * 0.11, 29);
    const furrow = Math.sin((y + n * 6) * (Math.PI * 2 / 12));
    const ridge = furrow * 0.5 + 0.5;
    let r = 92 + n * 16 + n2 * 8;
    let g = 70 + n * 12 + n2 * 6;
    let b = 50 + n * 8 + n2 * 4;
    r = mix(r, 78, ridge * 0.35);
    g = mix(g, 58, ridge * 0.35);
    b = mix(b, 42, ridge * 0.32);
    r = mix(r, 108, (1 - ridge) * 0.28);
    g = mix(g, 84, (1 - ridge) * 0.26);
    b = mix(b, 60, (1 - ridge) * 0.22);
    const clod = hash2(x, y, 41);
    if (clod > 0.965) {
        r -= 10;
        g -= 8;
        b -= 6;
    } else if (clod < 0.03) {
        r += 8;
        g += 6;
        b += 4;
    }
    return [r, g, b];
}

function paint_stubble(x: number, y: number): [number, number, number] {
    const n = wrap_noise(x * 0.03, y * 0.03, FIELD_TILE_SIZE * 0.03, 17);
    const n2 = wrap_noise(x * 0.14, y * 0.12, FIELD_TILE_SIZE * 0.14, 37);
    const row = Math.sin((y + n * 4) * (Math.PI * 2 / 9));
    const band = row * 0.5 + 0.5;
    let r = 150 + n * 14 + n2 * 8;
    let g = 128 + n * 12 + n2 * 6;
    let b = 78 + n * 8 + n2 * 4;
    r = mix(r, 132, band * 0.32);
    g = mix(g, 112, band * 0.30);
    b = mix(b, 68, band * 0.26);
    r = mix(r, 168, (1 - band) * 0.22);
    g = mix(g, 146, (1 - band) * 0.20);
    b = mix(b, 90, (1 - band) * 0.16);
    const thatch = hash2(x, y, 53);
    if (thatch > 0.94) {
        r += 12;
        g += 10;
        b += 4;
    } else if (thatch < 0.05) {
        r -= 10;
        g -= 8;
        b -= 5;
    }
    return [r, g, b];
}

function paint_pasture(x: number, y: number): [number, number, number] {
    const n = wrap_noise(x * 0.022, y * 0.022, FIELD_TILE_SIZE * 0.022, 23);
    const n2 = wrap_noise(x * 0.08, y * 0.07, FIELD_TILE_SIZE * 0.08, 47);
    const n3 = wrap_noise(x * 0.19, y * 0.17, FIELD_TILE_SIZE * 0.19, 61);
    let r = 118 + n * 14 - n2 * 6;
    let g = 106 + n * 12 + n2 * 4;
    let b = 74 + n * 8;
    const patch = n2;
    if (patch > 0.58) {
        r = mix(r, 110, 0.32);
        g = mix(g, 112, 0.34);
        b = mix(b, 72, 0.28);
    } else if (patch < 0.38) {
        r = mix(r, 126, 0.30);
        g = mix(g, 104, 0.28);
        b = mix(b, 76, 0.22);
    }
    const track = Math.abs(Math.sin((x * 0.018 + n * 1.4)));
    if (track > 0.92) {
        r = mix(r, 120, 0.28);
        g = mix(g, 98, 0.28);
        b = mix(b, 72, 0.22);
    }
    if (n3 > 0.78) {
        r -= 6;
        g -= 4;
        b -= 3;
    }
    return [r, g, b];
}

function make_field(kind: string): Buffer {
    const size = FIELD_TILE_SIZE;
    const rgba = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let rgb: [number, number, number];
            if (kind === "field_plowed") {
                rgb = paint_plowed(x, y);
            } else if (kind === "field_stubble") {
                rgb = paint_stubble(x, y);
            } else {
                rgb = paint_pasture(x, y);
            }
            const cov = edge_coverage(x, y, size, FIELD_FEATHER);
            set_pixel(rgba, size, x, y, rgb[0], rgb[1], rgb[2], cov * 255);
        }
    }
    return rgba;
}

function make_haystack(): Buffer {
    const size = HAYSTACK_SIZE;
    const rgba = Buffer.alloc(size * size * 4);
    const cx = size / 2;
    const cy = size / 2;
    const rx = size * 0.46;
    const ry = size * 0.40;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = (x + 0.5 - cx) / rx;
            const dy = (y + 0.5 - cy) / ry;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d >= 1.04) {
                continue;
            }
            const n = value_noise(x * 0.18, y * 0.18, 71);
            const n2 = value_noise(x * 0.42, y * 0.38, 89);
            const ring = Math.sin(d * 18 + n * 2);
            let r = 158 + n * 16 + ring * 8;
            let g = 132 + n * 12 + ring * 6;
            let b = 72 + n * 8;
            const shade = Math.max(0, dx * 0.35 + dy * 0.55);
            r -= shade * 28;
            g -= shade * 24;
            b -= shade * 14;
            if (n2 > 0.72) {
                r += 10;
                g += 8;
            }
            let a = 255;
            if (d > 0.88) {
                a = 255 * (1 - smoothstep((d - 0.88) / 0.16));
            }
            set_pixel(rgba, size, x, y, r, g, b, a);
        }
    }
    return rgba;
}

function blend_pixel(
    rgba: Buffer, w: number, h: number, x: number, y: number,
    r: number, g: number, b: number, a: number
): void {
    if (x < 0 || y < 0 || x >= w || y >= h || a <= 0) {
        return;
    }
    const i = (y * w + x) * 4;
    const src_a = Math.max(0, Math.min(255, a)) / 255;
    const dst_a = rgba[i + 3] / 255;
    const out_a = src_a + dst_a * (1 - src_a);
    if (out_a <= 0) {
        return;
    }
    rgba[i] = clamp_byte((r * src_a + rgba[i] * dst_a * (1 - src_a)) / out_a);
    rgba[i + 1] = clamp_byte((g * src_a + rgba[i + 1] * dst_a * (1 - src_a)) / out_a);
    rgba[i + 2] = clamp_byte((b * src_a + rgba[i + 2] * dst_a * (1 - src_a)) / out_a);
    rgba[i + 3] = clamp_byte(out_a * 255);
}

function make_fence(): Buffer {
    // Strict top-down: one thin rail along +X, square post tops, and a
    // soft ground shadow cast down-right from the game's top-left light.
    const w = FENCE_LENGTH;
    const h = FENCE_WIDTH;
    const rgba = Buffer.alloc(w * h * 4);
    const cy = (h - 1) / 2;
    const post_xs = [6, 33, 60, 87, 114];
    const shadow_dx = 2;
    const shadow_dy = 2;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const rail_dy = Math.abs(y + 0.5 - cy);
            let cover = 0;
            if (rail_dy <= 1.7) {
                cover = 1 - smoothstep((rail_dy - 0.7) / 1.0);
            }
            for (let i = 0; i < post_xs.length; i++) {
                const dx = Math.abs(x + 0.5 - post_xs[i]);
                const dy = Math.abs(y + 0.5 - cy);
                const post = Math.max(dx, dy);
                if (post <= 3.1) {
                    const post_cover = 1 - smoothstep((post - 2.2) / 0.9);
                    if (post_cover > cover) {
                        cover = post_cover;
                    }
                }
            }
            if (cover <= 0.02) {
                continue;
            }
            blend_pixel(
                rgba, w, h, x + shadow_dx, y + shadow_dy,
                28, 22, 16, cover * 92
            );
        }
    }

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const n = hash2(x, y, 97);
            const n2 = hash2(x, y, 131);
            const rail_dy = Math.abs(y + 0.5 - cy);
            if (rail_dy <= 1.65) {
                const edge = smoothstep((rail_dy - 0.55) / 1.1);
                let r = 132 + n * 16 - edge * 22;
                let g = 102 + n * 12 - edge * 16;
                let b = 64 + n * 8 - edge * 10;
                if (n2 > 0.82) {
                    r -= 14;
                    g -= 10;
                    b -= 6;
                }
                const a = 245 * (1 - edge * 0.35);
                blend_pixel(rgba, w, h, x, y, r, g, b, a);
            }
            for (let i = 0; i < post_xs.length; i++) {
                const dx = x + 0.5 - post_xs[i];
                const dy = y + 0.5 - cy;
                const post = Math.max(Math.abs(dx), Math.abs(dy));
                if (post > 3.05) {
                    continue;
                }
                const edge = smoothstep((post - 2.15) / 0.9);
                let r = 108 + n * 14 - edge * 18;
                let g = 82 + n * 10 - edge * 12;
                let b = 50 + n * 8 - edge * 8;
                if (dx < -0.4 && dy < -0.4) {
                    r += 16;
                    g += 12;
                    b += 8;
                } else if (dx > 0.6 || dy > 0.6) {
                    r -= 12;
                    g -= 9;
                    b -= 6;
                }
                const a = 250 * (1 - edge * 0.4);
                blend_pixel(rgba, w, h, x, y, r, g, b, a);
            }
        }
    }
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

function write_sprite(dir: string, name: string, w: number, h: number, rgba: Buffer): void {
    fs.writeFileSync(path.join(dir, name + ".png"), encode_png(w, h, rgba));
}

function main(): void {
    const here = path.dirname(fileURLToPath(import.meta.url));
    let image_dir = path.resolve(here, "..", "images");
    if (!fs.existsSync(image_dir)) {
        image_dir = path.resolve(here, "..", "..", "..", "code", "images");
    }
    fs.mkdirSync(image_dir, { recursive: true });
    write_sprite(image_dir, "field_plowed", FIELD_TILE_SIZE, FIELD_TILE_SIZE, make_field("field_plowed"));
    write_sprite(image_dir, "field_stubble", FIELD_TILE_SIZE, FIELD_TILE_SIZE, make_field("field_stubble"));
    write_sprite(image_dir, "field_pasture", FIELD_TILE_SIZE, FIELD_TILE_SIZE, make_field("field_pasture"));
    write_sprite(image_dir, "haystack", HAYSTACK_SIZE, HAYSTACK_SIZE, make_haystack());
    write_sprite(image_dir, "wooden_fence", FENCE_LENGTH, FENCE_WIDTH, make_fence());
    console.log("wrote farm sprites to " + image_dir);
}

const entry = process.argv[1];
if (entry !== undefined && path.resolve(entry) === fileURLToPath(import.meta.url)) {
    main();
}

export { main as generate_farm_sprites };
