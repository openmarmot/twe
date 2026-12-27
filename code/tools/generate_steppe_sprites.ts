/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : procedural Eastern Front steppe ground, forest-floor plates,
 * meadow patches, and small grass / scrub cover. Node built-ins only.
 *
 * Run from the repo root after compile:
 *   npx tsc --noEmit
 *   npm run build && node ts_build/code/tools/generate_steppe_sprites.js
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import {
    FOREST_DUFF_SIZE,
    FOREST_FLOOR_SIZE,
    GRASS_TUFT_SIZE,
    LOW_SCRUB_SIZE,
    MEADOW_PATCH_SIZE,
    STEPPE_GROUND_COLOR,
    STEPPE_TILE_SIZE,
} from "../engine/ground_identities.js";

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

function fbm_wrap(x: number, y: number, period: number, seed: number, octaves: number): number {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += wrap_noise(x * freq, y * freq, period * freq, seed + i * 19) * amp;
        norm += amp;
        amp *= 0.52;
        freq *= 2.03;
    }
    return sum / norm;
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

function set_pixel(
    rgba: Buffer, w: number, h: number, x: number, y: number,
    r: number, g: number, b: number, a: number
): void {
    if (x < 0 || y < 0 || x >= w || y >= h) {
        return;
    }
    const i = (y * w + x) * 4;
    rgba[i] = clamp_byte(r);
    rgba[i + 1] = clamp_byte(g);
    rgba[i + 2] = clamp_byte(b);
    rgba[i + 3] = clamp_byte(a);
}

function blend_pixel(
    rgba: Buffer, w: number, h: number, x: number, y: number,
    r: number, g: number, b: number, a: number
): void {
    if (x < 0 || y < 0 || x >= w || y >= h || a <= 0) {
        return;
    }
    const i = (y * w + x) * 4;
    const src_a = Math.min(255, a) / 255;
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

function wrap_set(
    rgba: Buffer, size: number, x: number, y: number,
    r: number, g: number, b: number, a: number
): void {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    blend_pixel(rgba, size, size, wx, wy, r, g, b, a);
}

function organic_cover(
    x: number, y: number, size: number, seed: number, inset: number
): number {
    const cx = (size - 1) * 0.5;
    const cy = (size - 1) * 0.5;
    const nx = (x + 0.5 - cx) / (cx - inset);
    const ny = (y + 0.5 - cy) / (cy - inset);
    const ang = Math.atan2(ny, nx);
    const wobble = 0.74
        + 0.16 * value_noise(Math.cos(ang) * 2.4 + 8, Math.sin(ang) * 2.4 + 8, seed)
        + 0.08 * value_noise(nx * 3.1 + 3, ny * 3.1 + 5, seed + 11)
        + 0.05 * Math.sin(ang * 5.0 + seed * 0.01);
    const r = Math.hypot(nx, ny);
    const d = wobble - r;
    if (d <= 0) {
        return 0;
    }
    return smoothstep(d / 0.11);
}

function paint_steppe_pixel(x: number, y: number): [number, number, number] {
    const period = STEPPE_TILE_SIZE;
    const n = fbm_wrap(x * 0.018, y * 0.018, period * 0.018, 17, 4);
    const n2 = fbm_wrap(x * 0.055, y * 0.051, period * 0.055, 41, 3);
    const n3 = wrap_noise(x * 0.21, y * 0.19, period * 0.21, 73);
    const grain = hash2(x, y, 91);
    let r = 126 + n * 10 - n2 * 6;
    let g = 101 + n * 8 - n2 * 4;
    let b = 76 + n * 6 - n2 * 3;
    if (n2 > 0.58) {
        r = mix(r, 118, 0.28);
        g = mix(g, 108, 0.30);
        b = mix(b, 72, 0.22);
    } else if (n2 < 0.40) {
        r = mix(r, 136, 0.24);
        g = mix(g, 108, 0.22);
        b = mix(b, 80, 0.18);
    }
    r += (grain - 0.5) * 11;
    g += (grain - 0.5) * 9;
    b += (grain - 0.5) * 7;
    if (n3 > 0.86) {
        r -= 9;
        g -= 7;
        b -= 5;
    } else if (n3 < 0.12) {
        r += 7;
        g += 6;
        b += 4;
    }
    const blade = hash2(x, y, 131);
    if (blade > 0.972) {
        r = mix(r, 112, 0.45);
        g = mix(g, 108, 0.50);
        b = mix(b, 70, 0.40);
    }
    return [r, g, b];
}

function make_steppe_ground(): Buffer {
    const size = STEPPE_TILE_SIZE;
    const rgba = Buffer.alloc(size * size * 4);
    let sum_r = 0;
    let sum_g = 0;
    let sum_b = 0;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const rgb = paint_steppe_pixel(x, y);
            set_pixel(rgba, size, size, x, y, rgb[0], rgb[1], rgb[2], 255);
            sum_r += rgb[0];
            sum_g += rgb[1];
            sum_b += rgb[2];
        }
    }
    const count = size * size;
    const dr = STEPPE_GROUND_COLOR[0] - sum_r / count;
    const dg = STEPPE_GROUND_COLOR[1] - sum_g / count;
    const db = STEPPE_GROUND_COLOR[2] - sum_b / count;
    for (let i = 0; i < rgba.length; i += 4) {
        rgba[i] = clamp_byte(rgba[i] + dr);
        rgba[i + 1] = clamp_byte(rgba[i + 1] + dg);
        rgba[i + 2] = clamp_byte(rgba[i + 2] + db);
    }

    const pebbles = 420;
    for (let i = 0; i < pebbles; i++) {
        const px = Math.floor(hash2(i, 3, 201) * size);
        const py = Math.floor(hash2(i, 7, 209) * size);
        const rad = 0.6 + hash2(i, 11, 217) * 1.5;
        const shade = hash2(i, 13, 223);
        const pr = 108 + shade * 28;
        const pg = 86 + shade * 20;
        const pb = 62 + shade * 14;
        for (let oy = -2; oy <= 2; oy++) {
            for (let ox = -2; ox <= 2; ox++) {
                const d = Math.hypot(ox, oy);
                if (d > rad) {
                    continue;
                }
                wrap_set(rgba, size, px + ox, py + oy, pr, pg, pb, 150 * (1 - d / (rad + 0.2)));
            }
        }
    }

    const needles = 260;
    for (let i = 0; i < needles; i++) {
        const px = hash2(i, 5, 301) * size;
        const py = hash2(i, 9, 307) * size;
        const ang = hash2(i, 15, 313) * Math.PI * 2;
        const len = 3 + hash2(i, 19, 317) * 5;
        const dry = hash2(i, 21, 331);
        const nr = 118 + dry * 22;
        const ng = 104 + dry * 10;
        const nb = 68 + dry * 8;
        for (let t = 0; t < len; t++) {
            wrap_set(
                rgba, size,
                Math.round(px + Math.cos(ang) * t),
                Math.round(py + Math.sin(ang) * t),
                nr, ng, nb, 120
            );
        }
    }
    return rgba;
}

function paint_duff_base(
    x: number, y: number, seed: number, moss_bias: number
): [number, number, number] {
    const n = value_noise(x * 0.045, y * 0.045, seed);
    const n2 = value_noise(x * 0.13, y * 0.12, seed + 8);
    const grain = hash2(x, y, seed + 21);
    let r = 70 + n * 16 - n2 * 6;
    let g = 58 + n * 12 + n2 * 4;
    let b = 38 + n * 8;
    r += (grain - 0.5) * 10;
    g += (grain - 0.5) * 8;
    b += (grain - 0.5) * 6;
    if (n2 > 0.62 + moss_bias) {
        r = mix(r, 72, 0.40);
        g = mix(g, 86, 0.46);
        b = mix(b, 48, 0.34);
    }
    return [r, g, b];
}

function stamp_needles(
    rgba: Buffer, size: number, seed: number, count: number, cover_fn: (x: number, y: number) => number
): void {
    for (let i = 0; i < count; i++) {
        const px = hash2(i, 2, seed) * size;
        const py = hash2(i, 4, seed + 3) * size;
        const cover = cover_fn(px, py);
        if (cover < 0.18) {
            continue;
        }
        const ang = hash2(i, 6, seed + 5) * Math.PI * 2;
        const len = 4 + hash2(i, 8, seed + 7) * 8;
        const tone = hash2(i, 10, seed + 9);
        const r = 92 + tone * 28;
        const g = 70 + tone * 16;
        const b = 40 + tone * 10;
        for (let t = 0; t < len; t++) {
            const x = Math.round(px + Math.cos(ang) * t);
            const y = Math.round(py + Math.sin(ang) * t);
            const c = cover_fn(x, y);
            if (c <= 0.05) {
                continue;
            }
            blend_pixel(rgba, size, size, x, y, r, g, b, 170 * c);
        }
    }
}

function stamp_twigs(
    rgba: Buffer, size: number, seed: number, count: number, cover_fn: (x: number, y: number) => number
): void {
    for (let i = 0; i < count; i++) {
        const px = hash2(i, 12, seed) * size;
        const py = hash2(i, 14, seed + 2) * size;
        if (cover_fn(px, py) < 0.25) {
            continue;
        }
        const ang = hash2(i, 16, seed + 4) * Math.PI * 2;
        const len = 8 + hash2(i, 18, seed + 6) * 14;
        for (let t = 0; t < len; t++) {
            const x = Math.round(px + Math.cos(ang) * t);
            const y = Math.round(py + Math.sin(ang) * t);
            const c = cover_fn(x, y);
            if (c <= 0.08) {
                continue;
            }
            blend_pixel(rgba, size, size, x, y, 68, 50, 32, 210 * c);
            blend_pixel(rgba, size, size, x, y + 1, 52, 38, 24, 90 * c);
        }
    }
}

function make_forest_plate(size: number, seed: number, moss_bias: number): Buffer {
    const rgba = Buffer.alloc(size * size * 4);
    const cover_fn = (x: number, y: number): number => organic_cover(x, y, size, seed, 10);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const cover = cover_fn(x, y);
            if (cover <= 0.01) {
                continue;
            }
            const rgb = paint_duff_base(x, y, seed, moss_bias);
            set_pixel(rgba, size, size, x, y, rgb[0], rgb[1], rgb[2], cover * 248);
        }
    }
    stamp_needles(rgba, size, seed + 40, Math.floor(size * 3.4), cover_fn);
    stamp_twigs(rgba, size, seed + 80, Math.floor(size * 0.18), cover_fn);
    for (let i = 0; i < Math.floor(size * 0.22); i++) {
        const px = Math.floor(hash2(i, 22, seed + 90) * size);
        const py = Math.floor(hash2(i, 24, seed + 92) * size);
        const cover = cover_fn(px, py);
        if (cover < 0.3) {
            continue;
        }
        const rad = 2 + hash2(i, 26, seed + 94) * 5;
        for (let oy = -6; oy <= 6; oy++) {
            for (let ox = -6; ox <= 6; ox++) {
                const d = Math.hypot(ox, oy);
                if (d > rad) {
                    continue;
                }
                const c = cover_fn(px + ox, py + oy);
                blend_pixel(
                    rgba, size, size, px + ox, py + oy,
                    70, 84, 46, 90 * c * (1 - d / (rad + 0.3))
                );
            }
        }
    }
    return rgba;
}

function make_meadow_patch(): Buffer {
    const size = MEADOW_PATCH_SIZE;
    const seed = 501;
    const rgba = Buffer.alloc(size * size * 4);
    const cover_fn = (x: number, y: number): number => organic_cover(x, y, size, seed, 12);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const cover = cover_fn(x, y);
            if (cover <= 0.01) {
                continue;
            }
            const n = value_noise(x * 0.04, y * 0.038, 511);
            const n2 = value_noise(x * 0.12, y * 0.11, 523);
            const grain = hash2(x, y, 541);
            let r = 126 + n * 16 - n2 * 12;
            let g = 108 + n * 12 + n2 * 5;
            let b = 72 + n * 8;
            r += (grain - 0.5) * 16;
            g += (grain - 0.5) * 13;
            b += (grain - 0.5) * 9;
            if (n2 > 0.6) {
                r = mix(r, 116, 0.30);
                g = mix(g, 114, 0.32);
                b = mix(b, 68, 0.24);
            } else if (n2 < 0.38) {
                r = mix(r, 136, 0.28);
                g = mix(g, 112, 0.22);
                b = mix(b, 76, 0.18);
            }
            set_pixel(rgba, size, size, x, y, r, g, b, cover * 250);
        }
    }
    const blades = 1680;
    for (let i = 0; i < blades; i++) {
        const px = hash2(i, 3, 551) * size;
        const py = hash2(i, 5, 557) * size;
        const cover = cover_fn(px, py);
        if (cover < 0.16) {
            continue;
        }
        const ang = -Math.PI * 0.5 + (hash2(i, 7, 563) - 0.5) * 1.4;
        const len = 3 + hash2(i, 9, 569) * 6;
        const dry = hash2(i, 11, 571);
        const r = 118 + dry * 24;
        const g = 108 + dry * 12;
        const b = 64 + dry * 10;
        for (let t = 0; t < len; t++) {
            const x = Math.round(px + Math.cos(ang) * t);
            const y = Math.round(py + Math.sin(ang) * t);
            const c = cover_fn(x, y);
            if (c <= 0.04) {
                continue;
            }
            blend_pixel(rgba, size, size, x, y, r, g, b, 210 * c);
        }
    }
    return rgba;
}

function make_grass_tuft(): Buffer {
    const size = GRASS_TUFT_SIZE;
    const rgba = Buffer.alloc(size * size * 4);
    const cx = (size - 1) * 0.5;
    const cy = (size - 1) * 0.52;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy - 1.2);
            if (d < 9.0) {
                const a = (1 - d / 9.0) * 78;
                blend_pixel(rgba, size, size, x, y, 42, 32, 22, a);
            }
        }
    }
    const blades = 16;
    for (let i = 0; i < blades; i++) {
        const ang = (i / blades) * Math.PI * 2 + hash2(i, 1, 601) * 0.35;
        const len = 10 + hash2(i, 3, 607) * 9;
        const dry = hash2(i, 5, 613);
        const r = 92 + dry * 22;
        const g = 84 + dry * 14;
        const b = 48 + dry * 10;
        const lean = (hash2(i, 7, 617) - 0.5) * 0.4;
        for (let t = 0; t < len; t++) {
            const x = Math.round(cx + Math.cos(ang + lean) * t * 0.72);
            const y = Math.round(cy + Math.sin(ang + lean) * t * 0.72);
            const fade = 1 - t / (len + 0.4);
            blend_pixel(rgba, size, size, x, y, r, g, b, 245 * fade);
            blend_pixel(rgba, size, size, x + 1, y, r - 10, g - 8, b - 6, 140 * fade);
        }
    }
    blend_pixel(rgba, size, size, Math.round(cx), Math.round(cy), 78, 66, 40, 240);
    return rgba;
}

function make_low_scrub(): Buffer {
    const size = LOW_SCRUB_SIZE;
    const rgba = Buffer.alloc(size * size * 4);
    const cx = (size - 1) * 0.5;
    const cy = (size - 1) * 0.52;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const d = Math.hypot((x + 0.5 - cx) / 1.15, y + 0.5 - cy - 1.4);
            if (d < 8.5) {
                blend_pixel(rgba, size, size, x, y, 36, 28, 18, (1 - d / 8.5) * 110);
            }
        }
    }
    const clumps = 9;
    for (let i = 0; i < clumps; i++) {
        const ox = (hash2(i, 2, 701) - 0.5) * 16;
        const oy = (hash2(i, 4, 707) - 0.5) * 14;
        const rad = 4.8 + hash2(i, 6, 713) * 5.0;
        const tone = hash2(i, 8, 719);
        const r = 72 + tone * 20;
        const g = 76 + tone * 16;
        const b = 44 + tone * 10;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const d = Math.hypot(x + 0.5 - (cx + ox), y + 0.5 - (cy + oy));
                if (d > rad) {
                    continue;
                }
                const edge = 1 - d / rad;
                const grain = hash2(x, y, 733 + i);
                blend_pixel(
                    rgba, size, size, x, y,
                    r + (grain - 0.5) * 12,
                    g + (grain - 0.5) * 10,
                    b + (grain - 0.5) * 8,
                    230 * edge
                );
            }
        }
    }
    const twigs = 7;
    for (let i = 0; i < twigs; i++) {
        const ang = hash2(i, 10, 741) * Math.PI * 2;
        const len = 6 + hash2(i, 12, 747) * 8;
        for (let t = 0; t < len; t++) {
            const x = Math.round(cx + Math.cos(ang) * t);
            const y = Math.round(cy + Math.sin(ang) * t);
            blend_pixel(rgba, size, size, x, y, 64, 50, 32, 220);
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
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name + ".png"), encode_png(w, h, rgba));
}

function main(): void {
    const here = path.dirname(fileURLToPath(import.meta.url));
    let image_dir = path.resolve(here, "..", "images");
    if (!fs.existsSync(image_dir)) {
        image_dir = path.resolve(here, "..", "..", "..", "code", "images");
    }
    fs.mkdirSync(image_dir, { recursive: true });
    const terrain_dir = path.join(image_dir, "terrain");
    write_sprite(terrain_dir, "steppe_ground", STEPPE_TILE_SIZE, STEPPE_TILE_SIZE, make_steppe_ground());
    write_sprite(image_dir, "forest_floor", FOREST_FLOOR_SIZE, FOREST_FLOOR_SIZE, make_forest_plate(FOREST_FLOOR_SIZE, 101, -0.04));
    write_sprite(image_dir, "forest_duff", FOREST_DUFF_SIZE, FOREST_DUFF_SIZE, make_forest_plate(FOREST_DUFF_SIZE, 211, 0.06));
    write_sprite(image_dir, "meadow_patch", MEADOW_PATCH_SIZE, MEADOW_PATCH_SIZE, make_meadow_patch());
    write_sprite(image_dir, "grass_tuft", GRASS_TUFT_SIZE, GRASS_TUFT_SIZE, make_grass_tuft());
    write_sprite(image_dir, "low_scrub", LOW_SCRUB_SIZE, LOW_SCRUB_SIZE, make_low_scrub());
    console.log("wrote steppe ground sprites to " + image_dir);
}

const entry = process.argv[1];
if (entry !== undefined && path.resolve(entry) === fileURLToPath(import.meta.url)) {
    main();
}

export { main as generate_steppe_sprites };
