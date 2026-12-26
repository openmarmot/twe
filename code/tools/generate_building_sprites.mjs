/**
 * Procedural Eastern Front (1945) building sprites for TWE.
 *
 * Strict 90-degree orthographic top-down. Scale is 8.0608 px per foot
 * (GIMP 8 px/ft grid). Node built-ins only.
 *
 *   node code/tools/generate_building_sprites.mjs
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const PX_PER_FT = 8.0608;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = path.join(ROOT, "code", "images");

function ft(n) {
    return n * PX_PER_FT;
}

function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function mix(c0, c1, t) {
    return [
        Math.round(lerp(c0[0], c1[0], t)),
        Math.round(lerp(c0[1], c1[1], t)),
        Math.round(lerp(c0[2], c1[2], t)),
    ];
}

function shade(c, amt) {
    if (amt >= 0) {
        return mix(c, [255, 255, 255], amt);
    }
    return mix(c, [0, 0, 0], -amt);
}

function hash2(x, y, seed) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
    return t * t * (3 - 2 * t);
}

function value_noise(x, y, seed) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = fade(x - x0);
    const fy = fade(y - y0);
    const v00 = hash2(x0, y0, seed);
    const v10 = hash2(x0 + 1, y0, seed);
    const v01 = hash2(x0, y0 + 1, seed);
    const v11 = hash2(x0 + 1, y0 + 1, seed);
    return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbm(x, y, seed, octaves = 4) {
    let amp = 0.5;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += amp * value_noise(x * freq, y * freq, seed + i * 19);
        norm += amp;
        amp *= 0.5;
        freq *= 2;
    }
    return sum / norm;
}

class Canvas {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.data = new Uint8ClampedArray(w * h * 4);
    }

    idx(x, y) {
        return (y * this.w + x) * 4;
    }

    in_bounds(x, y) {
        return x >= 0 && y >= 0 && x < this.w && y < this.h;
    }

    get(x, y) {
        if (!this.in_bounds(x, y)) {
            return [0, 0, 0, 0];
        }
        const i = this.idx(x, y);
        return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
    }

    set(x, y, rgb, a = 255) {
        x = x | 0;
        y = y | 0;
        if (!this.in_bounds(x, y) || a <= 0) {
            return;
        }
        const i = this.idx(x, y);
        this.data[i] = rgb[0];
        this.data[i + 1] = rgb[1];
        this.data[i + 2] = rgb[2];
        this.data[i + 3] = a;
    }

    blend(x, y, rgb, a = 255) {
        x = x | 0;
        y = y | 0;
        if (!this.in_bounds(x, y) || a <= 0) {
            return;
        }
        const i = this.idx(x, y);
        const da = this.data[i + 3] / 255;
        const sa = a / 255;
        const out_a = sa + da * (1 - sa);
        if (out_a <= 0) {
            return;
        }
        this.data[i] = Math.round((rgb[0] * sa + this.data[i] * da * (1 - sa)) / out_a);
        this.data[i + 1] = Math.round((rgb[1] * sa + this.data[i + 1] * da * (1 - sa)) / out_a);
        this.data[i + 2] = Math.round((rgb[2] * sa + this.data[i + 2] * da * (1 - sa)) / out_a);
        this.data[i + 3] = Math.round(out_a * 255);
    }

    fill_rect(x0, y0, x1, y1, rgb, a = 255) {
        const xa = Math.max(0, Math.floor(Math.min(x0, x1)));
        const ya = Math.max(0, Math.floor(Math.min(y0, y1)));
        const xb = Math.min(this.w - 1, Math.ceil(Math.max(x0, x1)));
        const yb = Math.min(this.h - 1, Math.ceil(Math.max(y0, y1)));
        for (let y = ya; y <= yb; y++) {
            for (let x = xa; x <= xb; x++) {
                this.set(x, y, rgb, a);
            }
        }
    }
}

function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        c ^= buf[i];
        for (let k = 0; k < 8; k++) {
            c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
        }
    }
    return (c ^ 0xffffffff) >>> 0;
}

function png_chunk(type, data) {
    const type_buf = Buffer.from(type, "ascii");
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc_buf = Buffer.alloc(4);
    crc_buf.writeUInt32BE(crc32(Buffer.concat([type_buf, data])), 0);
    return Buffer.concat([len, type_buf, data, crc_buf]);
}

function write_png(file_path, canvas) {
    const { w, h, data } = canvas;
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) {
        const row = y * (w * 4 + 1);
        raw[row] = 0;
        for (let x = 0; x < w; x++) {
            const si = (y * w + x) * 4;
            const di = row + 1 + x * 4;
            raw[di] = data[si];
            raw[di + 1] = data[si + 1];
            raw[di + 2] = data[si + 2];
            raw[di + 3] = data[si + 3];
        }
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        png_chunk("IHDR", ihdr),
        png_chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
        png_chunk("IEND", Buffer.alloc(0)),
    ]);
    fs.writeFileSync(file_path, png);
}

function even_canvas(size) {
    const s = Math.ceil(size);
    return s % 2 === 0 ? s : s + 1;
}

const PAL = {
    clay: [154, 86, 64],
    clay_dark: [126, 68, 52],
    clay_light: [176, 108, 82],
    ridge: [118, 62, 48],
    slate: [78, 84, 90],
    slate_dark: [62, 68, 74],
    slate_light: [98, 104, 110],
    shingle: [107, 91, 74],
    shingle_dark: [82, 70, 56],
    thatch: [92, 78, 58],
    timber: [92, 74, 56],
    timber_dark: [68, 54, 40],
    log: [118, 96, 70],
    plaster: [155, 146, 131],
    brick: [125, 69, 59],
    brick_dark: [98, 52, 44],
    stone: [132, 126, 114],
    stone_dark: [96, 92, 84],
    wood_floor: [122, 96, 68],
    dirt_floor: [112, 92, 68],
    flagstone: [128, 122, 110],
    cobble: [118, 112, 102],
    chimney: [125, 69, 59],
    flue: [42, 38, 36],
    moss: [78, 86, 62],
    soot: [48, 44, 40],
    char: [36, 30, 26],
    rubble: [118, 86, 70],
    shadow: [28, 22, 16],
    step: [138, 128, 112],
    beam: [74, 58, 42],
};

function clay_tile(x, y, base, seed) {
    const tw = 8;
    const th = 6;
    const row = Math.floor(y / th);
    const ox = (row & 1) * (tw / 2);
    const lx = ((x + ox) % tw + tw) % tw;
    const ly = ((y % th) + th) % th;
    const col = Math.floor((x + ox) / tw);
    const n = hash2(col, row, seed);
    let c = mix(base, shade(base, n > 0.5 ? 0.08 : -0.08), Math.abs(n - 0.5) * 1.4);
    if (ly < 1.1) {
        c = shade(c, 0.10);
    } else if (ly > th - 1.4) {
        c = shade(c, -0.16);
    }
    if (lx < 0.8 || lx > tw - 1.1) {
        c = shade(c, -0.12);
    }
    const weather = fbm(x * 0.045, y * 0.045, seed + 3, 3);
    if (weather > 0.62) {
        c = mix(c, PAL.moss, (weather - 0.62) * 0.55);
    }
    if (weather < 0.28) {
        c = mix(c, PAL.soot, (0.28 - weather) * 0.45);
    }
    return c;
}

function slate_tile(x, y, base, seed) {
    const tw = 9;
    const th = 7;
    const row = Math.floor(y / th);
    const ox = (row & 1) * 4;
    const lx = ((x + ox) % tw + tw) % tw;
    const ly = ((y % th) + th) % th;
    const col = Math.floor((x + ox) / tw);
    const n = hash2(col, row, seed);
    let c = mix(base, shade(base, (n - 0.5) * 0.22), 0.85);
    if (ly < 1) {
        c = shade(c, 0.08);
    }
    if (ly > th - 1.3 || lx < 0.7) {
        c = shade(c, -0.14);
    }
    const grain = fbm(x * 0.08, y * 0.08, seed + 7, 3);
    c = mix(c, shade(c, (grain - 0.5) * 0.18), 0.7);
    return c;
}

function shingle_tile(x, y, base, seed) {
    const tw = 7;
    const th = 5;
    const row = Math.floor(y / th);
    const ox = (row & 1) * 3;
    const lx = ((x + ox) % tw + tw) % tw;
    const ly = ((y % th) + th) % th;
    const col = Math.floor((x + ox) / tw);
    const n = hash2(col, row, seed);
    let c = mix(base, shade(base, (n - 0.5) * 0.28), 0.8);
    if (ly > th - 1.2) {
        c = shade(c, -0.18);
    }
    if (lx < 0.6) {
        c = shade(c, -0.10);
    }
    const grain = Math.sin((x + n * 8) * 0.7) * 0.04;
    c = shade(c, grain);
    return c;
}

function plank_roof(x, y, base, seed) {
    const pw = 6;
    const lx = ((x % pw) + pw) % pw;
    const n = hash2(Math.floor(x / pw), Math.floor(y / 18), seed);
    let c = mix(base, shade(base, (n - 0.5) * 0.2), 0.85);
    if (lx < 0.8) {
        c = shade(c, -0.16);
    }
    const grain = fbm(x * 0.12, y * 0.03, seed + 2, 3);
    c = mix(c, shade(c, (grain - 0.5) * 0.16), 0.65);
    if (hash2(Math.floor(x / 22), Math.floor(y / 16), seed + 11) > 0.82) {
        c = mix(c, PAL.slate_dark, 0.35);
    }
    return c;
}

function wood_floor(x, y, seed) {
    const plank_h = 6;
    const plank_w = 34;
    const row = Math.floor(y / plank_h);
    const offset = (row * 13) % plank_w;
    const ly = ((y % plank_h) + plank_h) % plank_h;
    const lx = ((x + offset) % plank_w + plank_w) % plank_w;
    const n = hash2(row, Math.floor((x + offset) / plank_w), seed);
    let c = mix(PAL.wood_floor, shade(PAL.wood_floor, (n - 0.5) * 0.26), 0.88);
    if (ly < 1) {
        c = shade(c, -0.22);
    } else if (ly > plank_h - 1.2) {
        c = shade(c, 0.06);
    }
    if (lx < 1) {
        c = shade(c, -0.16);
    }
    const grain = Math.sin(x * 0.55 + n * 9) * 0.045 + Math.sin(x * 0.13 + row) * 0.03;
    c = shade(c, grain);
    const wear = fbm(x * 0.025, y * 0.04, seed + 5, 3);
    c = mix(c, shade(c, -0.14), wear * 0.4);
    return c;
}

function dirt_floor(x, y, seed) {
    const n = fbm(x * 0.05, y * 0.05, seed, 4);
    let c = mix(PAL.dirt_floor, shade(PAL.dirt_floor, (n - 0.5) * 0.28), 0.9);
    if (hash2(x, y, seed + 4) > 0.93) {
        c = shade(c, -0.18);
    }
    return c;
}

function flagstone_floor(x, y, seed) {
    const tw = 11;
    const th = 9;
    const col = Math.floor(x / tw);
    const row = Math.floor(y / th);
    const lx = ((x % tw) + tw) % tw;
    const ly = ((y % th) + th) % th;
    const n = hash2(col, row, seed);
    let c = mix(PAL.flagstone, shade(PAL.flagstone, (n - 0.5) * 0.2), 0.85);
    if (lx < 1 || ly < 1) {
        c = shade(c, -0.18);
    }
    return c;
}

function cobble_floor(x, y, seed) {
    const tw = 8;
    const th = 7;
    const row = Math.floor(y / th);
    const ox = (row & 1) * 4;
    const col = Math.floor((x + ox) / tw);
    const lx = ((x + ox) % tw + tw) % tw;
    const ly = ((y % th) + th) % th;
    const n = hash2(col, row, seed);
    let c = mix(PAL.cobble, shade(PAL.cobble, (n - 0.5) * 0.24), 0.85);
    const dx = lx - tw / 2;
    const dy = ly - th / 2;
    if (dx * dx / 16 + dy * dy / 12 > 1) {
        c = shade(c, -0.2);
    }
    return c;
}

function brick_wall(x, y, seed) {
    const tw = 8;
    const th = 4;
    const row = Math.floor(y / th);
    const ox = (row & 1) * 4;
    const lx = ((x + ox) % tw + tw) % tw;
    const ly = ((y % th) + th) % th;
    const n = hash2(Math.floor((x + ox) / tw), row, seed);
    let c = mix(PAL.brick, shade(PAL.brick, (n - 0.5) * 0.18), 0.85);
    if (lx < 0.8 || ly < 0.7) {
        c = mix(c, PAL.plaster, 0.35);
    }
    return c;
}

function stone_wall(x, y, seed) {
    const n = fbm(x * 0.08, y * 0.08, seed, 3);
    let c = mix(PAL.stone, PAL.stone_dark, n);
    if (hash2(Math.floor(x / 9), Math.floor(y / 6), seed) > 0.7) {
        c = shade(c, 0.06);
    }
    return c;
}

function log_wall(x, y, seed) {
    const course = 6;
    const ly = ((y % course) + course) % course;
    const n = hash2(Math.floor(y / course), Math.floor(x / 20), seed);
    let c = mix(PAL.log, shade(PAL.log, (n - 0.5) * 0.18), 0.85);
    if (ly < 1 || ly > course - 1.2) {
        c = shade(c, -0.2);
    }
    const grain = Math.sin(x * 0.4 + n * 5) * 0.05;
    return shade(c, grain);
}

function timber_wall(x, y, seed) {
    const n = fbm(x * 0.06, y * 0.1, seed, 3);
    let c = mix(PAL.timber, PAL.timber_dark, n);
    if (((x + y) | 0) % 11 === 0) {
        c = shade(c, -0.08);
    }
    return c;
}

function in_rect(x, y, r) {
    return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
}

function dist_to_rect_edge(x, y, r) {
    const dx = Math.min(x - r.x0, r.x1 - x);
    const dy = Math.min(y - r.y0, r.y1 - y);
    return Math.min(dx, dy);
}

function point_in_poly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0];
        const yi = poly[i][1];
        const xj = poly[j][0];
        const yj = poly[j][1];
        const hit = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
        if (hit) {
            inside = !inside;
        }
    }
    return inside;
}

function draw_eave_shadow(canvas, contains, pad) {
    const w = canvas.w;
    const h = canvas.h;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (contains(x, y)) {
                continue;
            }
            let nearest = pad + 1;
            for (let oy = -pad; oy <= pad; oy++) {
                for (let ox = -pad; ox <= pad; ox++) {
                    if (contains(x + ox, y + oy)) {
                        const d = Math.sqrt(ox * ox + oy * oy);
                        if (d < nearest) {
                            nearest = d;
                        }
                    }
                }
            }
            if (nearest <= pad) {
                const t = 1 - nearest / pad;
                canvas.blend(x, y, PAL.shadow, Math.round(70 * t * t));
            }
        }
    }
}

function paint_roof_rect(canvas, r, opts) {
    const ridge_horizontal = (r.x1 - r.x0) >= (r.y1 - r.y0);
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            let tex;
            if (opts.kind === "clay") {
                tex = clay_tile(x, y, opts.base, opts.seed);
            } else if (opts.kind === "slate") {
                tex = slate_tile(x, y, opts.base, opts.seed);
            } else if (opts.kind === "shingle") {
                tex = shingle_tile(x, y, opts.base, opts.seed);
            } else {
                tex = plank_roof(x, y, opts.base, opts.seed);
            }
            let light = 0;
            if (ridge_horizontal) {
                const t = (y - r.y0) / Math.max(1, r.y1 - r.y0);
                light = t < 0.5 ? 0.10 : -0.12;
                if (Math.abs(y - cy) < 1.6) {
                    tex = opts.kind === "clay" ? PAL.ridge : shade(opts.base, -0.18);
                    light = 0.02;
                }
            } else {
                const t = (x - r.x0) / Math.max(1, r.x1 - r.x0);
                light = t < 0.5 ? 0.10 : -0.12;
                if (Math.abs(x - cx) < 1.6) {
                    tex = opts.kind === "clay" ? PAL.ridge : shade(opts.base, -0.18);
                    light = 0.02;
                }
            }
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (edge < 2.2) {
                light -= 0.10;
            }
            canvas.set(x, y, shade(tex, light), 255);
        }
    }
}

function paint_hip_cap(canvas, r, opts) {
    const cx = (r.x0 + r.x1) / 2;
    const cy = (r.y0 + r.y1) / 2;
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            let tex = opts.kind === "slate"
                ? slate_tile(x, y, opts.base, opts.seed)
                : clay_tile(x, y, opts.base, opts.seed);
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            let light = 0.02;
            if (Math.abs(dx) > Math.abs(dy)) {
                light = dx < 0 ? 0.12 : -0.14;
            } else {
                light = dy < 0 ? 0.10 : -0.12;
            }
            // diagonal hip ridges
            if (Math.abs(Math.abs(dx) - Math.abs(dy)) < 1.35) {
                tex = shade(opts.base, -0.18);
                light = 0.0;
            }
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (edge < 2.4) {
                light -= 0.10;
            }
            canvas.set(x, y, shade(tex, light), 255);
        }
    }
}

function paint_chimney(canvas, x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
            canvas.set(xx, yy, brick_wall(xx, yy, 21), 255);
        }
    }
    canvas.fill_rect(x, y, x + w - 1, y, shade(PAL.brick, 0.08), 255);
    canvas.fill_rect(x, y + h - 1, x + w - 1, y + h - 1, shade(PAL.brick, -0.16), 255);
    canvas.fill_rect(x + 3, y + 3, x + w - 4, y + h - 4, PAL.flue, 255);
    canvas.blend(x + w, y + 1, PAL.shadow, 40);
    canvas.blend(x + 1, y + h, PAL.shadow, 55);
}

function punch_opening(canvas, x0, y0, x1, y1, floor, seed) {
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
            canvas.set(x, y, floor(x, y, seed), 255);
        }
    }
}

function paint_step(canvas, x, y, w, h) {
    for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
            const n = hash2(xx, yy, 9);
            canvas.set(xx, yy, shade(PAL.step, (n - 0.5) * 0.12), 255);
        }
    }
    canvas.fill_rect(x, y, x + w - 1, y, shade(PAL.step, 0.12), 255);
}

function paint_dormer(canvas, x, y, w, h, kind, base, seed) {
    paint_roof_rect(canvas, { x0: x, y0: y, x1: x + w, y1: y + h }, { kind, base, seed });
    canvas.fill_rect(x + 2, y + h - 4, x + w - 3, y + h - 2, [48, 52, 58], 255);
}

function wall_fn(kind) {
    if (kind === "log") {
        return log_wall;
    }
    if (kind === "timber") {
        return timber_wall;
    }
    if (kind === "stone") {
        return stone_wall;
    }
    return brick_wall;
}

function floor_fn(kind) {
    if (kind === "dirt") {
        return dirt_floor;
    }
    if (kind === "flag") {
        return flagstone_floor;
    }
    if (kind === "cobble") {
        return cobble_floor;
    }
    return wood_floor;
}

function paint_interior_rect(canvas, r, opts) {
    const wall = wall_fn(opts.wall);
    const floor = floor_fn(opts.floor);
    const t = opts.thickness;
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (edge < t) {
                let skip = false;
                if (opts.doors) {
                    for (const d of opts.doors) {
                        if (in_rect(x + 0.5, y + 0.5, d)) {
                            skip = true;
                            break;
                        }
                    }
                }
                if (!skip) {
                    let c = wall(x, y, opts.seed);
                    if (edge < 1.2) {
                        c = shade(c, -0.12);
                    }
                    canvas.set(x, y, c, 255);
                    continue;
                }
            }
            canvas.set(x, y, floor(x, y, opts.seed + 4), 255);
        }
    }
    if (opts.windows) {
        for (const w of opts.windows) {
            canvas.fill_rect(w.x0, w.y0, w.x1, w.y1, shade(wall(w.x0, w.y0, opts.seed), -0.22), 255);
            canvas.fill_rect(w.x0 + 1, w.y0 + 1, w.x1 - 1, w.y1 - 1, [58, 62, 66], 255);
        }
    }
    if (opts.partitions) {
        for (const p of opts.partitions) {
            for (let y = Math.floor(p.y0); y <= Math.ceil(p.y1); y++) {
                for (let x = Math.floor(p.x0); x <= Math.ceil(p.x1); x++) {
                    if (!in_rect(x + 0.5, y + 0.5, p)) {
                        continue;
                    }
                    let doorway = false;
                    if (p.door) {
                        doorway = in_rect(x + 0.5, y + 0.5, p.door);
                    }
                    if (!doorway) {
                        canvas.set(x, y, shade(wall(x, y, opts.seed + 2), -0.04), 255);
                    }
                }
            }
        }
    }
}

function make_pair(canvas_size) {
    return {
        outside: new Canvas(canvas_size, canvas_size),
        inside: new Canvas(canvas_size, canvas_size),
        size: canvas_size,
    };
}

function rect_centered(cx, cy, w, h) {
    return {
        x0: cx - w / 2,
        y0: cy - h / 2,
        x1: cx + w / 2,
        y1: cy + h / 2,
    };
}

function generate_wooden_cottage() {
    const fw = ft(24);
    const fh = ft(18);
    const size = even_canvas(Math.max(fw, fh) + 48);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, fw, fh);
    const contains = (x, y) => in_rect(x + 0.5, y + 0.5, r);
    draw_eave_shadow(pair.outside, contains, 8);
    paint_roof_rect(pair.outside, r, { kind: "shingle", base: PAL.shingle, seed: 11 });
    paint_chimney(pair.outside, Math.round(cx + fw * 0.16), Math.round(cy - fh * 0.28), 14, 16);
    paint_step(pair.outside, Math.round(cx - 10), Math.round(r.y1), 20, 8);

    const door = { x0: cx - 8, y0: r.y1 - 10, x1: cx + 8, y1: r.y1 + 1 };
    paint_interior_rect(pair.inside, r, {
        wall: "log",
        floor: "wood",
        thickness: 8,
        seed: 11,
        doors: [door],
        windows: [
            { x0: r.x0 + 18, y0: r.y0, x1: r.x0 + 30, y1: r.y0 + 7 },
            { x0: r.x1 - 30, y0: r.y0, x1: r.x1 - 18, y1: r.y0 + 7 },
            { x0: r.x0, y0: cy - 8, x1: r.x0 + 7, y1: cy + 8 },
        ],
        partitions: [{
            x0: cx - 4, y0: r.y0 + 8, x1: cx + 4, y1: r.y1 - 8,
            door: { x0: cx - 5, y0: cy - 9, x1: cx + 5, y1: cy + 9 },
        }],
    });
    paint_step(pair.inside, Math.round(cx - 10), Math.round(r.y1), 20, 8);
    return pair;
}

function generate_village_house() {
    const fw = ft(34);
    const fh = ft(22);
    const size = even_canvas(Math.max(fw, fh) + 52);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, fw, fh);
    const contains = (x, y) => in_rect(x + 0.5, y + 0.5, r);
    draw_eave_shadow(pair.outside, contains, 9);
    paint_roof_rect(pair.outside, r, { kind: "clay", base: PAL.clay, seed: 23 });
    paint_dormer(pair.outside, Math.round(cx - 16), Math.round(r.y1 - 28), 32, 20, "clay", PAL.clay_dark, 24);
    paint_chimney(pair.outside, Math.round(cx - fw * 0.30), Math.round(cy - 10), 15, 17);
    paint_step(pair.outside, Math.round(cx - 12), Math.round(r.y1), 24, 9);

    const door = { x0: cx - 9, y0: r.y1 - 11, x1: cx + 9, y1: r.y1 + 1 };
    paint_interior_rect(pair.inside, r, {
        wall: "brick",
        floor: "wood",
        thickness: 9,
        seed: 23,
        doors: [door],
        windows: [
            { x0: r.x0 + 22, y0: r.y0, x1: r.x0 + 36, y1: r.y0 + 8 },
            { x0: r.x1 - 36, y0: r.y0, x1: r.x1 - 22, y1: r.y0 + 8 },
            { x0: r.x0, y0: cy - 10, x1: r.x0 + 8, y1: cy + 10 },
            { x0: r.x1 - 8, y0: cy - 10, x1: r.x1, y1: cy + 10 },
        ],
        partitions: [{
            x0: cx - 5, y0: r.y0 + 9, x1: cx + 5, y1: r.y1 - 9,
            door: { x0: cx - 6, y0: cy - 10, x1: cx + 6, y1: cy + 10 },
        }],
    });
    paint_step(pair.inside, Math.round(cx - 12), Math.round(r.y1), 24, 9);
    return pair;
}

function generate_barn() {
    const fw = ft(48);
    const fh = ft(26);
    const size = even_canvas(Math.max(fw, fh) + 56);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, fw, fh);
    const contains = (x, y) => in_rect(x + 0.5, y + 0.5, r);
    draw_eave_shadow(pair.outside, contains, 10);
    paint_roof_rect(pair.outside, r, { kind: "plank", base: PAL.timber, seed: 37 });
    // wide double doors on the long (south) side
    canvas_door_hint(pair.outside, cx, r.y1, 46);
    paint_step(pair.outside, Math.round(cx - 24), Math.round(r.y1), 48, 8);

    const door = { x0: cx - 24, y0: r.y1 - 12, x1: cx + 24, y1: r.y1 + 1 };
    paint_interior_rect(pair.inside, r, {
        wall: "timber",
        floor: "dirt",
        thickness: 10,
        seed: 37,
        doors: [door],
        windows: [
            { x0: r.x0, y0: cy - 8, x1: r.x0 + 8, y1: cy + 8 },
            { x0: r.x1 - 8, y0: cy - 8, x1: r.x1, y1: cy + 8 },
        ],
        partitions: [
            { x0: r.x0 + 10, y0: cy - 28, x1: r.x0 + 78, y1: cy - 22 },
            { x0: r.x1 - 78, y0: cy - 28, x1: r.x1 - 10, y1: cy - 22 },
            { x0: r.x0 + 10, y0: cy + 22, x1: r.x0 + 78, y1: cy + 28 },
            { x0: r.x1 - 78, y0: cy + 22, x1: r.x1 - 10, y1: cy + 28 },
            { x0: r.x0 + 72, y0: r.y0 + 10, x1: r.x0 + 78, y1: cy - 22 },
            { x0: r.x1 - 78, y0: r.y0 + 10, x1: r.x1 - 72, y1: cy - 22 },
            { x0: r.x0 + 72, y0: cy + 22, x1: r.x0 + 78, y1: r.y1 - 10 },
            { x0: r.x1 - 78, y0: cy + 22, x1: r.x1 - 72, y1: r.y1 - 10 },
        ],
    });
    // plank strip down the threshing floor
    for (let y = Math.round(r.y0 + 18); y < r.y1 - 18; y++) {
        for (let x = Math.round(cx - 28); x < cx + 28; x++) {
            pair.inside.set(x, y, wood_floor(x, y, 41), 255);
        }
    }
    paint_step(pair.inside, Math.round(cx - 24), Math.round(r.y1), 48, 8);
    return pair;
}

function canvas_door_hint(canvas, cx, y1, width) {
    const x0 = Math.round(cx - width / 2);
    const x1 = Math.round(cx + width / 2);
    canvas.fill_rect(x0, Math.round(y1 - 5), x1, Math.round(y1), PAL.timber_dark, 255);
    canvas.fill_rect(Math.round(cx - 1), Math.round(y1 - 5), Math.round(cx + 1), Math.round(y1), PAL.beam, 255);
}

function generate_townhouse_l() {
    const bw = ft(42);
    const bh = ft(36);
    const size = even_canvas(Math.max(bw, bh) + 56);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const x0 = cx - bw / 2;
    const y0 = cy - bh / 2;
    const wing_w = ft(18);
    const wing_h = ft(18);
    const main = { x0: x0, y0: y0, x1: x0 + bw, y1: y0 + wing_h };
    const side = { x0: x0, y0: y0 + wing_h, x1: x0 + wing_w, y1: y0 + bh };
    const court = { x0: x0 + wing_w, y0: y0 + wing_h, x1: x0 + bw, y1: y0 + bh };
    const contains = (x, y) => in_rect(x + 0.5, y + 0.5, main) || in_rect(x + 0.5, y + 0.5, side);
    draw_eave_shadow(pair.outside, contains, 9);
    paint_roof_rect(pair.outside, main, { kind: "slate", base: PAL.slate, seed: 51 });
    paint_roof_rect(pair.outside, side, { kind: "slate", base: shade(PAL.slate, -0.04), seed: 52 });
    // valley darkening
    for (let y = Math.round(main.y1 - 6); y <= Math.round(main.y1 + 6); y++) {
        for (let x = Math.round(side.x1 - 6); x <= Math.round(side.x1 + 6); x++) {
            if (contains(x, y)) {
                pair.outside.blend(x, y, PAL.shadow, 50);
            }
        }
    }
    paint_chimney(pair.outside, Math.round(x0 + bw * 0.62), Math.round(y0 + 10), 12, 14);
    paint_step(pair.outside, Math.round(x0 + bw * 0.55), Math.round(main.y1 - 1), 22, 8);

    // courtyard cobbles
    for (let y = Math.floor(court.y0); y <= Math.ceil(court.y1); y++) {
        for (let x = Math.floor(court.x0); x <= Math.ceil(court.x1); x++) {
            if (in_rect(x + 0.5, y + 0.5, court)) {
                pair.inside.set(x, y, cobble_floor(x, y, 55), 255);
                pair.outside.set(x, y, cobble_floor(x, y, 55), 255);
            }
        }
    }

    const door = { x0: x0 + bw * 0.52, y0: main.y1 - 10, x1: x0 + bw * 0.52 + 18, y1: main.y1 + 1 };
    paint_interior_rect(pair.inside, main, {
        wall: "brick",
        floor: "wood",
        thickness: 8,
        seed: 51,
        doors: [door, { x0: side.x0 + 28, y0: main.y1 - 10, x1: side.x0 + 48, y1: main.y1 + 1 }],
        windows: [
            { x0: main.x0 + 20, y0: main.y0, x1: main.x0 + 34, y1: main.y0 + 7 },
            { x0: main.x1 - 34, y0: main.y0, x1: main.x1 - 20, y1: main.y0 + 7 },
        ],
        partitions: [{
            x0: x0 + bw * 0.48, y0: main.y0 + 8, x1: x0 + bw * 0.48 + 6, y1: main.y1 - 8,
            door: {
                x0: x0 + bw * 0.48 - 1,
                y0: (main.y0 + main.y1) / 2 - 10,
                x1: x0 + bw * 0.48 + 7,
                y1: (main.y0 + main.y1) / 2 + 10,
            },
        }],
    });
    paint_interior_rect(pair.inside, side, {
        wall: "brick",
        floor: "wood",
        thickness: 8,
        seed: 52,
        doors: [
            { x0: side.x1 - 10, y0: side.y0 + 16, x1: side.x1 + 1, y1: side.y0 + 34 },
            { x0: side.x0 + 28, y0: side.y0 - 1, x1: side.x0 + 48, y1: side.y0 + 10 },
        ],
        windows: [
            { x0: side.x0, y0: side.y0 + 28, x1: side.x0 + 7, y1: side.y0 + 42 },
        ],
        partitions: [],
    });
    punch_opening(
        pair.inside,
        side.x0 + 28, main.y1 - 10, side.x0 + 50, side.y0 + 10,
        wood_floor, 51
    );
    paint_step(pair.inside, Math.round(x0 + bw * 0.55), Math.round(main.y1 - 1), 22, 8);
    return pair;
}

function generate_village_church() {
    const fw = ft(54);
    const fh = ft(28);
    const size = even_canvas(Math.max(fw, fh) + 60);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const x0 = cx - fw / 2;
    const y0 = cy - fh / 2;
    const tower_w = ft(16);
    const nave = { x0: x0 + tower_w - 4, y0: y0 + 6, x1: x0 + fw, y1: y0 + fh - 6 };
    const tower = { x0: x0, y0: cy - tower_w / 2, x1: x0 + tower_w, y1: cy + tower_w / 2 };
    const contains = (x, y) => in_rect(x + 0.5, y + 0.5, nave) || in_rect(x + 0.5, y + 0.5, tower);
    draw_eave_shadow(pair.outside, contains, 10);
    paint_roof_rect(pair.outside, nave, { kind: "slate", base: PAL.slate_dark, seed: 67 });
    paint_hip_cap(pair.outside, tower, { kind: "slate", base: PAL.slate, seed: 68 });
    // buttress hints
    for (let i = 0; i < 5; i++) {
        const bx = nave.x0 + 18 + i * 28;
        pair.outside.fill_rect(bx, nave.y0 - 4, bx + 6, nave.y0 + 2, PAL.stone_dark, 255);
        pair.outside.fill_rect(bx, nave.y1 - 2, bx + 6, nave.y1 + 4, PAL.stone_dark, 255);
    }
    paint_step(pair.outside, Math.round(tower.x0 + tower_w / 2 - 12), Math.round(tower.y1), 24, 8);

    const door = {
        x0: tower.x0 + tower_w / 2 - 10,
        y0: tower.y1 - 12,
        x1: tower.x0 + tower_w / 2 + 10,
        y1: tower.y1 + 1,
    };
    paint_interior_rect(pair.inside, tower, {
        wall: "stone",
        floor: "flag",
        thickness: 11,
        seed: 68,
        doors: [door, { x0: tower.x1 - 12, y0: cy - 12, x1: tower.x1 + 1, y1: cy + 12 }],
        windows: [],
        partitions: [],
    });
    paint_interior_rect(pair.inside, nave, {
        wall: "stone",
        floor: "flag",
        thickness: 12,
        seed: 67,
        doors: [{ x0: nave.x0 - 1, y0: cy - 12, x1: nave.x0 + 12, y1: cy + 12 }],
        windows: [
            { x0: nave.x0 + 30, y0: nave.y0, x1: nave.x0 + 42, y1: nave.y0 + 8 },
            { x0: nave.x0 + 70, y0: nave.y0, x1: nave.x0 + 82, y1: nave.y0 + 8 },
            { x0: nave.x0 + 30, y0: nave.y1 - 8, x1: nave.x0 + 42, y1: nave.y1 },
            { x0: nave.x0 + 70, y0: nave.y1 - 8, x1: nave.x0 + 82, y1: nave.y1 },
            { x0: nave.x1 - 8, y0: cy - 10, x1: nave.x1, y1: cy + 10 },
        ],
        partitions: [],
    });
    punch_opening(pair.inside, tower.x1 - 14, cy - 14, nave.x0 + 14, cy + 14, flagstone_floor, 67);
    paint_step(pair.inside, Math.round(tower.x0 + tower_w / 2 - 12), Math.round(tower.y1), 24, 8);
    return pair;
}

function generate_ruined_house() {
    const fw = ft(32);
    const fh = ft(22);
    const size = even_canvas(Math.max(fw, fh) + 52);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, fw, fh);
    const contains_wall = (x, y) => {
        if (!in_rect(x + 0.5, y + 0.5, r)) {
            return false;
        }
        const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
        return edge < 11;
    };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);

    for (const canvas of [pair.outside, pair.inside]) {
        for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
            for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
                if (!in_rect(x + 0.5, y + 0.5, r)) {
                    continue;
                }
                const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
                const jag = fbm(x * 0.09, y * 0.09, 80, 3);
                const wall_t = 8 + jag * 6;
                const collapsed = (x > r.x0 + fw * 0.55 && y > r.y0 + fh * 0.45 && edge < 14 && jag > 0.55);
                if (edge < wall_t && !collapsed) {
                    let c = brick_wall(x, y, 79);
                    if (jag > 0.62) {
                        c = mix(c, PAL.plaster, 0.4);
                    }
                    if (jag < 0.32) {
                        c = mix(c, PAL.char, 0.35);
                    }
                    canvas.set(x, y, c, 255);
                } else {
                    canvas.set(x, y, dirt_floor(x, y, 81), 255);
                }
            }
        }
        // charred beams
        for (let i = 0; i < 6; i++) {
            const y = Math.round(r.y0 + 22 + i * 18);
            const x0b = Math.round(r.x0 + 18 + hash2(i, 1, 82) * 16);
            const x1b = Math.round(r.x1 - 18 - hash2(i, 2, 82) * 20);
            const gap0 = Math.round(lerp(x0b, x1b, 0.35 + hash2(i, 8, 82) * 0.2));
            const gap1 = gap0 + 10 + Math.floor(hash2(i, 9, 82) * 16);
            for (let x = x0b; x < x1b; x++) {
                if (x >= gap0 && x <= gap1) {
                    continue;
                }
                canvas.set(x, y, PAL.char, 255);
                canvas.set(x, y + 1, shade(PAL.beam, -0.28), 255);
                canvas.set(x, y + 2, PAL.char, 255);
            }
        }
        // rubble and shattered tiles
        for (let i = 0; i < 160; i++) {
            const rx = Math.round(r.x0 + 10 + hash2(i, 3, 84) * (fw - 20));
            const ry = Math.round(r.y0 + 10 + hash2(i, 4, 84) * (fh - 20));
            const rw = 2 + Math.floor(hash2(i, 5, 84) * 6);
            const rh = 2 + Math.floor(hash2(i, 6, 84) * 4);
            const col = hash2(i, 7, 84) > 0.5 ? PAL.rubble : (hash2(i, 8, 84) > 0.5 ? PAL.clay_dark : PAL.brick);
            canvas.fill_rect(rx, ry, rx + rw, ry + rh, shade(col, (hash2(i, 9, 84) - 0.5) * 0.2), 255);
        }
    }

    // remaining roof clinging to the north-west corner, broken at the edges
    const roof = { x0: r.x0, y0: r.y0, x1: r.x0 + fw * 0.46, y1: r.y0 + fh * 0.52 };
    paint_roof_rect(pair.outside, roof, { kind: "clay", base: PAL.clay_dark, seed: 79 });
    for (let y = Math.floor(roof.y0); y <= Math.ceil(roof.y1); y++) {
        for (let x = Math.floor(roof.x0); x <= Math.ceil(roof.x1); x++) {
            const jag = fbm(x * 0.11, y * 0.11, 90, 3);
            const near_break = (x > roof.x1 - 18 || y > roof.y1 - 16);
            if (near_break && jag > 0.48) {
                pair.outside.set(x, y, dirt_floor(x, y, 81), 255);
            }
        }
    }
    return pair;
}

const BUILDINGS = [
    ["wooden_cottage", generate_wooden_cottage],
    ["village_house", generate_village_house],
    ["barn", generate_barn],
    ["townhouse_l", generate_townhouse_l],
    ["village_church", generate_village_church],
    ["ruined_house", generate_ruined_house],
];

function main() {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    for (const [name, gen] of BUILDINGS) {
        const pair = gen();
        const outside = path.join(OUT_DIR, name + "_outside.png");
        const inside = path.join(OUT_DIR, name + "_inside.png");
        write_png(outside, pair.outside);
        write_png(inside, pair.inside);
        console.log(name, pair.size + "x" + pair.size);
    }
}

main();
