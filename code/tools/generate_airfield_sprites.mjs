/**
 * Procedural Eastern Front (1944-45) airfield sprites for TWE.
 *
 * Strict 90-degree orthographic top-down. Scale is 8.0608 px per foot
 * (same grid as generate_building_sprites.mjs). Node built-ins only.
 *
 *   node code/tools/generate_airfield_sprites.mjs
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const PX_PER_FT = 8.0608;
const M_TO_FT = 3.280839895;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = path.join(ROOT, "code", "images");

function ft(n) {
    return n * PX_PER_FT;
}

function meters(n) {
    return ft(n * M_TO_FT);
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

function wrap_noise(x, y, period, seed) {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    const n00 = value_noise(px, py, seed);
    const n10 = value_noise(px - period, py, seed);
    const n01 = value_noise(px, py - period, seed);
    const n11 = value_noise(px - period, py - period, seed);
    const tx = px / period;
    const ty = py / period;
    return lerp(lerp(n00, n10, tx), lerp(n01, n11, tx), ty);
}

function fbm_wrap(x, y, period, seed, octaves = 4) {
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

    fill_circle(cx, cy, radius, rgb, a = 255) {
        const r2 = radius * radius;
        const x0 = Math.floor(cx - radius);
        const y0 = Math.floor(cy - radius);
        const x1 = Math.ceil(cx + radius);
        const y1 = Math.ceil(cy + radius);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = x + 0.5 - cx;
                const dy = y + 0.5 - cy;
                if (dx * dx + dy * dy <= r2) {
                    this.set(x, y, rgb, a);
                }
            }
        }
    }

    blend_circle(cx, cy, radius, rgb, a = 255) {
        const r2 = radius * radius;
        const x0 = Math.floor(cx - radius);
        const y0 = Math.floor(cy - radius);
        const x1 = Math.ceil(cx + radius);
        const y1 = Math.ceil(cy + radius);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = x + 0.5 - cx;
                const dy = y + 0.5 - cy;
                const d2 = dx * dx + dy * dy;
                if (d2 <= r2) {
                    const t = 1 - Math.sqrt(d2) / Math.max(0.001, radius);
                    this.blend(x, y, rgb, Math.round(a * (0.35 + 0.65 * t)));
                }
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

function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) {
        return a;
    }
    if (pb <= pc) {
        return b;
    }
    return c;
}

function decode_png(file_path) {
    const buf = fs.readFileSync(file_path);
    let o = 8;
    const chunks = [];
    while (o < buf.length) {
        const len = buf.readUInt32BE(o);
        const type = buf.toString("ascii", o + 4, o + 8);
        chunks.push({ type, data: buf.subarray(o + 8, o + 8 + len) });
        o += 12 + len;
    }
    const ihdr = chunks.find((c) => c.type === "IHDR").data;
    const w = ihdr.readUInt32BE(0);
    const h = ihdr.readUInt32BE(4);
    const color = ihdr[9];
    const idat = Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.data));
    const raw = zlib.inflateSync(idat);
    let bpp = 4;
    if (color === 2) {
        bpp = 3;
    } else if (color === 3 || color === 0) {
        bpp = 1;
    } else if (color === 4) {
        bpp = 2;
    }
    const stride = w * bpp;
    const canvas = new Canvas(w, h);
    let p = 0;
    let prev = Buffer.alloc(stride);
    for (let y = 0; y < h; y++) {
        const filter = raw[p++];
        const row = Buffer.from(raw.subarray(p, p + stride));
        p += stride;
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? row[i - bpp] : 0;
            const b = prev[i];
            const c = i >= bpp ? prev[i - bpp] : 0;
            if (filter === 1) {
                row[i] = (row[i] + a) & 255;
            } else if (filter === 2) {
                row[i] = (row[i] + b) & 255;
            } else if (filter === 3) {
                row[i] = (row[i] + ((a + b) >> 1)) & 255;
            } else if (filter === 4) {
                row[i] = (row[i] + paeth(a, b, c)) & 255;
            }
        }
        for (let x = 0; x < w; x++) {
            if (color === 6) {
                const i = x * 4;
                canvas.set(x, y, [row[i], row[i + 1], row[i + 2]], row[i + 3]);
            } else if (color === 2) {
                const i = x * 3;
                canvas.set(x, y, [row[i], row[i + 1], row[i + 2]], 255);
            }
        }
        prev = row;
    }
    return canvas;
}

function even_canvas(size) {
    const s = Math.ceil(size);
    return s % 2 === 0 ? s : s + 1;
}

function make_pair(size) {
    return { outside: new Canvas(size, size), inside: new Canvas(size, size), size };
}

function rect_centered(cx, cy, w, h) {
    return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}

function in_rect(x, y, r) {
    return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
}

function dist_to_rect_edge(x, y, r) {
    return Math.min(x - r.x0, r.x1 - x, y - r.y0, r.y1 - y);
}

const PAL = {
    timber: [92, 74, 56],
    timber_dark: [68, 54, 40],
    timber_light: [118, 96, 70],
    plank: [108, 90, 68],
    tar: [52, 50, 48],
    tar_light: [74, 70, 64],
    felt: [62, 60, 56],
    field_gray: [92, 96, 88],
    canvas: [86, 92, 74],
    canvas_dark: [64, 70, 56],
    canvas_fade: [112, 114, 96],
    earth: [112, 90, 64],
    earth_dark: [86, 68, 48],
    earth_light: [132, 108, 78],
    sod: [78, 86, 58],
    grass: [86, 96, 62],
    grass_dark: [64, 74, 48],
    grass_light: [104, 112, 74],
    dirt: [118, 98, 72],
    dirt_dark: [92, 76, 56],
    gravel: [128, 122, 108],
    gravel_dark: [102, 98, 88],
    sandbag: [138, 124, 92],
    sandbag_dark: [108, 96, 70],
    brick: [125, 69, 59],
    brick_dark: [98, 52, 44],
    plaster: [155, 146, 131],
    wood_floor: [122, 96, 68],
    dirt_floor: [112, 92, 68],
    concrete: [122, 120, 112],
    iron: [86, 82, 76],
    steel: [58, 60, 64],
    rust: [124, 70, 40],
    oil: [40, 36, 30],
    glass: [86, 104, 108],
    white: [214, 210, 196],
    white_dirty: [186, 180, 164],
    rope: [92, 82, 62],
    foliage: [62, 78, 46],
    foliage_light: [88, 102, 58],
    foliage_dark: [46, 58, 36],
    drum: [78, 82, 70],
    drum_rust: [112, 78, 48],
    crate: [118, 96, 64],
    crate_dark: [86, 70, 46],
    shadow: [28, 22, 16],
    beam: [74, 58, 42],
    log: [118, 96, 70],
    moss: [78, 86, 62],
    soot: [48, 44, 40],
};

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
        c = mix(c, PAL.tar, 0.28);
    }
    return c;
}

function tar_felt(x, y, seed) {
    const n = fbm(x * 0.04, y * 0.04, seed, 4);
    let c = mix(PAL.felt, PAL.tar, n);
    const seam = ((y % 14) + 14) % 14;
    if (seam < 1.1) {
        c = shade(c, -0.14);
    }
    if (hash2(x, y, seed + 3) > 0.96) {
        c = mix(c, PAL.soot, 0.35);
    }
    return c;
}

function timber_wall(x, y, seed) {
    const n = fbm(x * 0.06, y * 0.1, seed, 3);
    let c = mix(PAL.timber, PAL.timber_dark, n);
    if (((x + y) | 0) % 11 === 0) {
        c = shade(c, -0.08);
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
    }
    if (lx < 1) {
        c = shade(c, -0.16);
    }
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

function concrete_floor(x, y, seed) {
    const n = fbm(x * 0.04, y * 0.04, seed, 3);
    return mix(PAL.concrete, shade(PAL.concrete, (n - 0.5) * 0.16), 0.9);
}

function canvas_tex(x, y, seed) {
    const n = fbm(x * 0.035, y * 0.035, seed, 4);
    let c = mix(PAL.canvas, PAL.canvas_fade, n);
    const weave = ((x + y) % 5 === 0) ? -0.05 : 0.02;
    c = shade(c, weave);
    if (n > 0.62) {
        c = mix(c, PAL.canvas_dark, 0.28);
    }
    return c;
}

function earth_tex(x, y, seed) {
    const n = fbm(x * 0.06, y * 0.06, seed, 4);
    let c = mix(PAL.earth, PAL.earth_dark, n);
    if (n > 0.58) {
        c = mix(c, PAL.sod, 0.35);
    }
    return c;
}

function sod_tex(x, y, seed) {
    const n = fbm(x * 0.07, y * 0.07, seed, 4);
    let c = mix(PAL.sod, PAL.grass, n);
    if (hash2(x, y, seed + 2) > 0.9) {
        c = mix(c, PAL.earth, 0.4);
    }
    return c;
}

function sandbag_tex(x, y, seed) {
    const bw = 11;
    const bh = 7;
    const row = Math.floor(y / bh);
    const ox = (row & 1) * (bw / 2);
    const lx = ((x + ox) % bw + bw) % bw;
    const ly = ((y % bh) + bh) % bh;
    const n = hash2(Math.floor((x + ox) / bw), row, seed);
    let c = mix(PAL.sandbag, shade(PAL.sandbag, (n - 0.5) * 0.18), 0.88);
    if (lx < 1 || ly < 1 || lx > bw - 1.4 || ly > bh - 1.3) {
        c = shade(c, -0.16);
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
    return c;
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

function draw_line(canvas, x0, y0, x1, y1, rgb, a = 255, width = 1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = x0 + dx * t;
        const y = y0 + dy * t;
        for (let oy = -width; oy <= width; oy++) {
            for (let ox = -width; ox <= width; ox++) {
                if (ox * ox + oy * oy <= width * width) {
                    canvas.blend(Math.round(x + ox), Math.round(y + oy), rgb, a);
                }
            }
        }
    }
}

function paint_rect_fill(canvas, r, fn, seed) {
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (in_rect(x + 0.5, y + 0.5, r)) {
                canvas.set(x, y, fn(x, y, seed), 255);
            }
        }
    }
}

function paint_building_shell(canvas, r, wall_t, wall_fn, floor_fn, seed, doors) {
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            let in_door = false;
            for (let i = 0; i < doors.length; i++) {
                if (in_rect(x + 0.5, y + 0.5, doors[i])) {
                    in_door = true;
                    break;
                }
            }
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (edge < wall_t && !in_door) {
                canvas.set(x, y, wall_fn(x, y, seed), 255);
            } else {
                canvas.set(x, y, floor_fn(x, y, seed + 1), 255);
            }
        }
    }
}

function paint_oil(canvas, cx, cy, rx, ry, seed) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const dx = (x + 0.5 - cx) / rx;
            const dy = (y + 0.5 - cy) / ry;
            const d = dx * dx + dy * dy;
            if (d < 1) {
                const n = fbm(x * 0.08, y * 0.08, seed, 3);
                canvas.blend(x, y, PAL.oil, Math.round((1 - d) * (70 + n * 50)));
            }
        }
    }
}

function generate_field_hangar_wooden() {
    const w = meters(45);
    const h = meters(30);
    const size = even_canvas(Math.max(w, h) + 48);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 10;
    const door_w = meters(28);
    const door = {
        x0: cx - door_w / 2,
        y0: r.y1 - wall_t - 1,
        x1: cx + door_w / 2,
        y1: r.y1 + 1,
    };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 10);
    paint_rect_fill(pair.outside, r, (x, y) => plank_roof(x, y, PAL.plank, 21), 21);
    // tar patches and ridge
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const t = (y - r.y0) / h;
            let c = pair.outside.get(x, y);
            let rgb = [c[0], c[1], c[2]];
            rgb = shade(rgb, t < 0.5 ? 0.06 : -0.08);
            if (Math.abs(y - cy) < 2.2) {
                rgb = shade(PAL.tar, 0.04);
            }
            const weather = fbm(x * 0.02, y * 0.02, 22, 3);
            if (weather > 0.64) {
                rgb = mix(rgb, PAL.tar, 0.35);
            }
            pair.outside.set(x, y, rgb, 255);
        }
    }
    // visible roof bracing / truss lines
    for (let i = 1; i < 8; i++) {
        const x = r.x0 + (w * i) / 8;
        draw_line(pair.outside, x, r.y0 + 6, x, r.y1 - 6, PAL.beam, 160, 1);
    }
    for (let i = 1; i < 5; i++) {
        const y = r.y0 + (h * i) / 5;
        draw_line(pair.outside, r.x0 + 6, y, r.x1 - 6, y, PAL.timber_dark, 120, 0);
    }
    // wall lip
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            if (dist_to_rect_edge(x + 0.5, y + 0.5, r) < 4) {
                pair.outside.set(x, y, timber_wall(x, y, 23), 255);
            }
        }
    }
    // wide door opening on the south long side, leaves parked open
    for (let y = Math.floor(r.y1 - 16); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(door.x0); x <= Math.ceil(door.x1); x++) {
            pair.outside.set(x, y, shade(PAL.dirt_floor, -0.08), 255);
        }
    }
    pair.outside.fill_rect(door.x0 - 14, r.y1 - 22, door.x0 + 8, r.y1 + 4, PAL.timber_dark, 255);
    pair.outside.fill_rect(door.x1 - 8, r.y1 - 22, door.x1 + 14, r.y1 + 4, PAL.timber_dark, 255);

    paint_building_shell(pair.inside, r, wall_t, timber_wall, dirt_floor, 24, [door]);
    for (let i = 1; i < 8; i++) {
        const x = Math.round(r.x0 + (w * i) / 8);
        pair.inside.fill_rect(x - 2, r.y0 + wall_t, x + 2, r.y1 - wall_t, PAL.beam, 255);
    }
    paint_oil(pair.inside, cx - 40, cy + 20, 36, 22, 25);
    return pair;
}

function generate_tent_hangar() {
    const w = meters(22);
    const h = meters(18);
    const pad = meters(4.5);
    const size = even_canvas(Math.max(w, h) + pad * 2 + 16);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 8;
    const door = { x0: cx - meters(6), y0: r.y1 - wall_t - 1, x1: cx + meters(6), y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);

    // guy ropes and pegs first so canvas sits on top
    const pegs = [
        [r.x0 - meters(3.2), r.y0 - meters(2.4)],
        [r.x1 + meters(3.2), r.y0 - meters(2.4)],
        [r.x0 - meters(3.2), r.y1 + meters(2.4)],
        [r.x1 + meters(3.2), r.y1 + meters(2.4)],
        [cx, r.y0 - meters(3.4)],
        [cx, r.y1 + meters(3.4)],
        [r.x0 - meters(3.6), cy],
        [r.x1 + meters(3.6), cy],
    ];
    const anchors = [
        [r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1],
        [cx, r.y0], [cx, r.y1], [r.x0, cy], [r.x1, cy],
    ];
    for (const canvas of [pair.outside, pair.inside]) {
        for (let i = 0; i < pegs.length; i++) {
            draw_line(canvas, anchors[i][0], anchors[i][1], pegs[i][0], pegs[i][1], PAL.rope, 210, 0);
            canvas.fill_circle(pegs[i][0], pegs[i][1], 2.4, PAL.timber_dark, 255);
        }
    }

    paint_rect_fill(pair.outside, r, canvas_tex, 31);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const t = (y - r.y0) / h;
            let c = pair.outside.get(x, y);
            pair.outside.set(x, y, shade([c[0], c[1], c[2]], t < 0.5 ? 0.07 : -0.09), 255);
            if (Math.abs(y - cy) < 2) {
                pair.outside.set(x, y, shade(PAL.canvas_dark, 0.05), 255);
            }
            if (dist_to_rect_edge(x + 0.5, y + 0.5, r) < 3.2) {
                pair.outside.set(x, y, shade(PAL.canvas_dark, -0.04), 255);
            }
        }
    }
    // ridge poles
    draw_line(pair.outside, r.x0 + 8, cy, r.x1 - 8, cy, PAL.timber, 180, 1);

    paint_building_shell(pair.inside, r, wall_t, (x, y) => shade(canvas_tex(x, y, 32), -0.08), dirt_floor, 32, [door]);
    pair.inside.fill_circle(cx, cy, 4, PAL.timber, 255);
    return pair;
}

function paint_camo_on_hangar(src) {
    const out = new Canvas(src.w, src.h);
    for (let y = 0; y < src.h; y++) {
        for (let x = 0; x < src.w; x++) {
            const p = src.get(x, y);
            if (p[3] < 8) {
                continue;
            }
            let rgb = [p[0], p[1], p[2]];
            const n = fbm(x * 0.018, y * 0.018, 41, 4);
            const n2 = fbm(x * 0.045, y * 0.04, 42, 3);
            if (n > 0.52) {
                rgb = mix(rgb, [62, 74, 48], 0.55 + (n - 0.52) * 0.5);
            } else if (n < 0.38) {
                rgb = mix(rgb, [92, 72, 48], 0.48);
            }
            if (n2 > 0.66) {
                rgb = mix(rgb, [54, 58, 46], 0.4);
            }
            // keep panel seams readable
            if (Math.abs(p[0] - p[1]) < 8 && p[0] > 140) {
                rgb = mix(rgb, [p[0], p[1], p[2]], 0.25);
            }
            out.set(x, y, rgb, p[3]);
        }
    }
    return out;
}

function generate_hangar_camo() {
    const outside = paint_camo_on_hangar(decode_png(path.join(OUT_DIR, "hangar_outside.png")));
    const inside = paint_camo_on_hangar(decode_png(path.join(OUT_DIR, "hangar_inside.png")));
    return { outside, inside, size: outside.w };
}

function generate_revetment(inner_w_m, inner_h_m, wall_m, seed) {
    const inner_w = meters(inner_w_m);
    const inner_h = meters(inner_h_m);
    const wall = meters(wall_m);
    const outer_w = inner_w + wall * 2;
    const outer_h = inner_h + wall;
    const size = even_canvas(Math.max(outer_w, outer_h) + 28);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2 + wall * 0.15;
    const outer = rect_centered(cx, cy, outer_w, outer_h);
    const inner = {
        x0: outer.x0 + wall,
        y0: outer.y0 + wall,
        x1: outer.x1 - wall,
        y1: outer.y1 + 2,
    };
    draw_eave_shadow(canvas, (x, y) => {
        if (!in_rect(x + 0.5, y + 0.5, outer)) {
            return false;
        }
        if (in_rect(x + 0.5, y + 0.5, inner) && y + 0.5 > inner.y0) {
            return false;
        }
        return true;
    }, 8);

    for (let y = Math.floor(outer.y0); y <= Math.ceil(outer.y1); y++) {
        for (let x = Math.floor(outer.x0); x <= Math.ceil(outer.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, outer)) {
                continue;
            }
            const in_interior = x + 0.5 >= inner.x0 && x + 0.5 <= inner.x1
                && y + 0.5 >= inner.y0;
            if (in_interior) {
                canvas.set(x, y, dirt_floor(x, y, seed), 255);
                continue;
            }
            // sloped earth wall: outer sod, inner cut earth
            const dx_out = Math.min(x - outer.x0, outer.x1 - x);
            const dy_out = y - outer.y0;
            const slope = Math.min(dx_out, dy_out, wall);
            let c = earth_tex(x, y, seed + 1);
            if (slope > wall * 0.55) {
                c = sod_tex(x, y, seed + 2);
            }
            const lip = Math.min(
                Math.abs(x - inner.x0),
                Math.abs(x - inner.x1),
                Math.abs(y - inner.y0),
            );
            if (lip < 3 && y < inner.y1) {
                c = shade(c, -0.12);
            }
            canvas.set(x, y, c, 255);
        }
    }
    // worn tracks into the pen
    for (let y = Math.round(inner.y1 - 8); y < Math.min(size - 2, inner.y1 + 18); y++) {
        for (let x = Math.round(cx - inner_w * 0.18); x < cx + inner_w * 0.18; x++) {
            canvas.blend(x, y, PAL.dirt_dark, 50);
        }
    }
    return { canvas, size, outer, inner, wall };
}

function generate_camo_net() {
    const w = meters(15);
    const h = meters(12);
    const size = even_canvas(Math.max(w, h) + 36);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const poles = [
        [r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1],
        [cx, r.y0], [cx, r.y1], [r.x0, cy], [r.x1, cy], [cx, cy],
    ];
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const n = fbm(x * 0.05, y * 0.05, 51, 4);
            const hole = hash2(x, y, 52);
            if (hole < 0.18) {
                continue;
            }
            let rgb = mix(PAL.foliage, PAL.foliage_light, n);
            if (n < 0.4) {
                rgb = mix(rgb, PAL.foliage_dark, 0.4);
            }
            const a = Math.round(38 + n * 62);
            canvas.blend(x, y, rgb, a);
        }
    }
    // net mesh
    for (let x = r.x0; x <= r.x1; x += 7) {
        draw_line(canvas, x, r.y0, x, r.y1, PAL.rope, 50, 0);
    }
    for (let y = r.y0; y <= r.y1; y += 7) {
        draw_line(canvas, r.x0, y, r.x1, y, PAL.rope, 50, 0);
    }
    for (let i = 0; i < poles.length; i++) {
        canvas.fill_circle(poles[i][0], poles[i][1], 3.2, PAL.timber_dark, 255);
        canvas.fill_circle(poles[i][0], poles[i][1], 1.6, PAL.timber, 255);
    }
    // extra foliage clumps
    for (let i = 0; i < 28; i++) {
        const x = r.x0 + hash2(i, 1, 53) * w;
        const y = r.y0 + hash2(i, 2, 53) * h;
        canvas.blend_circle(x, y, 8 + hash2(i, 3, 53) * 10, PAL.foliage, 90);
    }
    return { canvas, size };
}

function generate_wooden_barracks_hut() {
    const w = meters(30);
    const h = meters(8.1);
    const size = even_canvas(Math.max(w, h) + 40);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 8;
    const door = { x0: cx - 10, y0: r.y1 - wall_t - 1, x1: cx + 10, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    paint_rect_fill(pair.outside, r, tar_felt, 61);
    // module joints
    for (let i = 1; i < 3; i++) {
        const x = r.x0 + (w * i) / 3;
        draw_line(pair.outside, x, r.y0, x, r.y1, PAL.tar, 200, 1);
    }
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (in_rect(x + 0.5, y + 0.5, r) && dist_to_rect_edge(x + 0.5, y + 0.5, r) < 3.5) {
                pair.outside.set(x, y, timber_wall(x, y, 62), 255);
            }
        }
    }
    // chimney
    pair.outside.fill_rect(r.x0 + w * 0.18, cy - 6, r.x0 + w * 0.18 + 10, cy + 6, PAL.brick, 255);
    pair.outside.fill_rect(r.x0 + w * 0.18 + 2, cy - 4, r.x0 + w * 0.18 + 8, cy + 4, PAL.soot, 255);

    const windows = [
        { x0: r.x0 + 28, y0: r.y0, x1: r.x0 + 42, y1: r.y0 + 7 },
        { x0: r.x0 + w * 0.4, y0: r.y0, x1: r.x0 + w * 0.4 + 14, y1: r.y0 + 7 },
        { x0: r.x0 + w * 0.72, y0: r.y0, x1: r.x0 + w * 0.72 + 14, y1: r.y0 + 7 },
        { x0: r.x0 + 28, y0: r.y1 - 7, x1: r.x0 + 42, y1: r.y1 },
        { x0: r.x0 + w * 0.72, y0: r.y1 - 7, x1: r.x0 + w * 0.72 + 14, y1: r.y1 },
    ];
    paint_building_shell(pair.inside, r, wall_t, timber_wall, wood_floor, 63, [door, ...windows]);
    // module partitions
    for (let i = 1; i < 3; i++) {
        const x = r.x0 + (w * i) / 3;
        pair.inside.fill_rect(x - 3, r.y0 + wall_t, x + 3, cy - 10, PAL.timber_dark, 255);
        pair.inside.fill_rect(x - 3, cy + 10, x + 3, r.y1 - wall_t, PAL.timber_dark, 255);
    }
    return pair;
}

function generate_flight_control_hut() {
    const w = meters(12);
    const h = meters(9);
    const size = even_canvas(Math.max(w, h) + meters(6) + 36);
    const pair = make_pair(size);
    const cx = size / 2 - 8;
    const cy = size / 2 + 6;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 8;
    const door = { x0: cx - 9, y0: r.y1 - wall_t - 1, x1: cx + 9, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    paint_rect_fill(pair.outside, r, tar_felt, 71);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (in_rect(x + 0.5, y + 0.5, r) && dist_to_rect_edge(x + 0.5, y + 0.5, r) < 3.4) {
                pair.outside.set(x, y, timber_wall(x, y, 72), 255);
            }
        }
    }
    // observation platform on the north-east roof corner
    const plat = { x0: r.x1 - meters(3.2), y0: r.y0 - meters(1.6), x1: r.x1 + meters(0.4), y1: r.y0 + meters(2.2) };
    paint_rect_fill(pair.outside, plat, (x, y) => plank_roof(x, y, PAL.timber_light, 73), 73);
    pair.outside.fill_rect(plat.x0, plat.y0, plat.x1, plat.y0 + 2, PAL.timber_dark, 255);
    pair.outside.fill_rect(plat.x0, plat.y1 - 2, plat.x1, plat.y1, PAL.timber_dark, 255);
    pair.outside.fill_rect(plat.x0, plat.y0, plat.x0 + 2, plat.y1, PAL.timber_dark, 255);
    pair.outside.fill_rect(plat.x1 - 2, plat.y0, plat.x1, plat.y1, PAL.timber_dark, 255);
    // antenna mast
    const mast_x = plat.x0 + 8;
    const mast_y = plat.y0 + 8;
    pair.outside.fill_circle(mast_x, mast_y, 3.4, PAL.iron, 255);
    pair.outside.fill_circle(mast_x, mast_y, 1.6, PAL.steel, 255);
    draw_line(pair.outside, mast_x, mast_y, mast_x + 16, mast_y - 10, PAL.steel, 220, 0);
    draw_line(pair.outside, mast_x, mast_y, mast_x - 12, mast_y - 8, PAL.steel, 180, 0);

    paint_building_shell(pair.inside, r, wall_t, timber_wall, wood_floor, 74, [
        door,
        { x0: r.x0, y0: cy - 8, x1: r.x0 + 7, y1: cy + 8 },
        { x0: r.x1 - 7, y0: cy - 8, x1: r.x1, y1: cy + 8 },
    ]);
    pair.inside.fill_rect(cx - 16, cy - 10, cx + 16, cy + 8, PAL.timber, 255);
    return pair;
}

function generate_control_building_brick() {
    const w = meters(20);
    const h = meters(12);
    const size = even_canvas(Math.max(w, h) + 48);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 10;
    const door = { x0: cx - 12, y0: r.y1 - wall_t - 1, x1: cx + 12, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 9);
    paint_rect_fill(pair.outside, r, tar_felt, 81);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (in_rect(x + 0.5, y + 0.5, r) && dist_to_rect_edge(x + 0.5, y + 0.5, r) < 5) {
                pair.outside.set(x, y, brick_wall(x, y, 82), 255);
            }
        }
    }
    // glazed tower
    const tw = meters(3.4);
    const tower = rect_centered(cx + meters(3.2), cy - meters(1.4), tw, tw);
    paint_rect_fill(pair.outside, tower, (x, y) => mix(PAL.glass, PAL.field_gray, fbm(x * 0.1, y * 0.1, 83, 2) * 0.3), 83);
    pair.outside.fill_rect(tower.x0, tower.y0, tower.x1, tower.y0 + 2, PAL.iron, 255);
    pair.outside.fill_rect(tower.x0, tower.y1 - 2, tower.x1, tower.y1, PAL.iron, 255);
    pair.outside.fill_rect(tower.x0, tower.y0, tower.x0 + 2, tower.y1, PAL.iron, 255);
    pair.outside.fill_rect(tower.x1 - 2, tower.y0, tower.x1, tower.y1, PAL.iron, 255);
    draw_line(pair.outside, tower.x0, (tower.y0 + tower.y1) / 2, tower.x1, (tower.y0 + tower.y1) / 2, PAL.iron, 220, 0);
    draw_line(pair.outside, (tower.x0 + tower.x1) / 2, tower.y0, (tower.x0 + tower.x1) / 2, tower.y1, PAL.iron, 220, 0);

    paint_building_shell(pair.inside, r, wall_t, brick_wall, wood_floor, 84, [
        door,
        { x0: r.x0 + 24, y0: r.y0, x1: r.x0 + 40, y1: r.y0 + 8 },
        { x0: r.x1 - 40, y0: r.y0, x1: r.x1 - 24, y1: r.y0 + 8 },
        { x0: r.x0, y0: cy - 10, x1: r.x0 + 8, y1: cy + 10 },
    ]);
    pair.inside.fill_rect(cx - 4, r.y0 + wall_t, cx + 4, r.y1 - wall_t, PAL.brick_dark, 255);
    return pair;
}

function generate_landing_t() {
    const span = meters(10);
    const size = even_canvas(span + 16);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2;
    const bar_h = meters(1.6);
    const stem_w = meters(1.6);
    const stem_h = meters(8.2);
    function paint_cloth(x0, y0, x1, y1) {
        for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
            for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
                const n = fbm(x * 0.08, y * 0.08, 91, 3);
                let c = mix(PAL.white, PAL.white_dirty, n * 0.45);
                if (hash2(x, y, 92) > 0.93) {
                    c = mix(c, PAL.dirt, 0.25);
                }
                canvas.set(x, y, c, 255);
            }
        }
    }
    paint_cloth(cx - span / 2, cy - stem_h / 2, cx + span / 2, cy - stem_h / 2 + bar_h);
    paint_cloth(cx - stem_w / 2, cy - stem_h / 2, cx + stem_w / 2, cy + stem_h / 2);
    return { canvas, size };
}

function generate_windsock() {
    const size = even_canvas(meters(6.5));
    const canvas = new Canvas(size, size);
    const cx = size / 2 - meters(1.4);
    const cy = size / 2;
    canvas.fill_circle(cx, cy, 4.2, PAL.iron, 255);
    canvas.fill_circle(cx, cy, 2.2, PAL.steel, 255);
    // sock streaming +X
    for (let i = 0; i < 28; i++) {
        const t = i / 27;
        const x = cx + 6 + t * meters(3.6);
        const half = lerp(7.5, 3.2, t);
        const stripe = (Math.floor(t * 6) % 2) === 0;
        const col = stripe ? [168, 72, 48] : PAL.white_dirty;
        for (let y = cy - half; y <= cy + half; y++) {
            const edge = Math.abs(y - cy) / half;
            canvas.set(Math.round(x), Math.round(y), shade(col, -edge * 0.12), 230);
        }
    }
    return { canvas, size };
}

function generate_flak_pit(inner_d_m, heavy, seed) {
    const inner_r = meters(inner_d_m) / 2;
    const wall = heavy ? meters(2.4) : meters(1.5);
    const outer_r = inner_r + wall;
    const size = even_canvas(outer_r * 2 + 28);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2;
    const gap = heavy ? 0.42 : 0.38;
    draw_eave_shadow(canvas, (x, y) => {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        return dx * dx + dy * dy <= outer_r * outer_r;
    }, 7);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            const d = Math.hypot(dx, dy);
            if (d > outer_r) {
                continue;
            }
            let ang = Math.atan2(dy, dx);
            const in_gap = Math.abs(ang - Math.PI / 2) < gap;
            if (d < inner_r || (in_gap && d < outer_r)) {
                canvas.set(x, y, dirt_floor(x, y, seed), 255);
                continue;
            }
            let c = heavy ? earth_tex(x, y, seed + 1) : sandbag_tex(x, y, seed + 1);
            if (heavy && d > inner_r + wall * 0.45) {
                c = mix(c, sandbag_tex(x, y, seed + 2), 0.45);
            }
            canvas.set(x, y, c, 255);
        }
    }
    if (heavy) {
        // ammo niches
        for (const a of [-0.4, 0.4, Math.PI]) {
            const nx = cx + Math.cos(a) * (inner_r + wall * 0.35);
            const ny = cy + Math.sin(a) * (inner_r + wall * 0.35);
            canvas.fill_circle(nx, ny, meters(0.7), PAL.dirt_dark, 255);
            canvas.fill_rect(nx - 6, ny - 4, nx + 6, ny + 4, PAL.crate, 255);
        }
        // entrance ramp
        for (let y = cy + inner_r - 4; y < cy + outer_r + 10; y++) {
            for (let x = cx - meters(1.3); x < cx + meters(1.3); x++) {
                canvas.set(Math.round(x), Math.round(y), shade(PAL.dirt, -0.04), 255);
            }
        }
    }
    return { canvas, size };
}

function generate_dump(kind) {
    const w = kind === "fuel" ? meters(14) : meters(12);
    const h = kind === "fuel" ? meters(10) : meters(9);
    const size = even_canvas(Math.max(w, h) + 24);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    draw_eave_shadow(canvas, (x, y) => in_rect(x + 0.5, y + 0.5, r), 7);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (edge < meters(1.3)) {
                canvas.set(x, y, earth_tex(x, y, 101), 255);
            } else {
                canvas.set(x, y, dirt_floor(x, y, 102), 255);
            }
        }
    }
    if (kind === "fuel") {
        const drum_r = meters(0.29);
        let n = 0;
        for (let row = 0; row < 5; row++) {
            for (let col = 0; col < 8; col++) {
                const x = r.x0 + meters(2.2) + col * meters(1.25) + (row & 1) * meters(0.4);
                const y = r.y0 + meters(2.0) + row * meters(1.35);
                if (x > r.x1 - meters(1.8) || y > r.y1 - meters(1.8)) {
                    continue;
                }
                const rust = hash2(col, row, 103) > 0.55;
                canvas.fill_circle(x, y, drum_r + 1.2, PAL.shadow, 80);
                canvas.fill_circle(x, y, drum_r, rust ? PAL.drum_rust : PAL.drum, 255);
                canvas.fill_circle(x, y, drum_r * 0.45, shade(rust ? PAL.drum_rust : PAL.drum, 0.12), 255);
                n += 1;
            }
        }
        paint_oil(canvas, cx - 10, cy + 8, 40, 24, 104);
        paint_oil(canvas, cx + 28, cy - 12, 26, 16, 105);
        void n;
    } else {
        for (let i = 0; i < 14; i++) {
            const x = r.x0 + meters(2.0) + (i % 5) * meters(1.7);
            const y = r.y0 + meters(2.0) + Math.floor(i / 5) * meters(1.8);
            canvas.fill_rect(x, y, x + meters(1.4), y + meters(0.9), PAL.crate, 255);
            canvas.fill_rect(x, y, x + meters(1.4), y + 2, PAL.crate_dark, 255);
            canvas.fill_rect(x, y, x + 2, y + meters(0.9), PAL.crate_dark, 255);
        }
        // bomb trolleys
        function trolley(tx, ty) {
            canvas.fill_rect(tx, ty, tx + meters(2.2), ty + meters(0.7), PAL.iron, 255);
            canvas.fill_circle(tx + 4, ty + meters(0.7), 3, PAL.steel, 255);
            canvas.fill_circle(tx + meters(2.2) - 4, ty + meters(0.7), 3, PAL.steel, 255);
            canvas.fill_rect(tx + 6, ty - 5, tx + meters(1.8), ty + 2, [70, 74, 62], 255);
        }
        trolley(r.x0 + meters(2.4), r.y1 - meters(2.6));
        trolley(r.x0 + meters(6.2), r.y1 - meters(2.6));
    }
    return { canvas, size };
}

function generate_slit_trench() {
    const w = meters(12);
    const h = meters(4.2);
    const size_w = even_canvas(w + 16);
    const size_h = even_canvas(h + 16);
    const canvas = new Canvas(size_w, size_h);
    const pts = [];
    const x0 = 10;
    const y_mid = size_h / 2;
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
        const x = x0 + (w * i) / segs;
        const y = y_mid + ((i % 2) === 0 ? -meters(1.1) : meters(1.1));
        pts.push([x, y]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
        draw_line(canvas, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], PAL.earth_dark, 255, 7);
        draw_line(canvas, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], [48, 40, 30], 255, 4);
    }
    // spoil banks
    for (let i = 0; i < pts.length - 1; i++) {
        draw_line(canvas, pts[i][0], pts[i][1] - 8, pts[i + 1][0], pts[i + 1][1] - 8, PAL.earth, 140, 2);
    }
    return { canvas, size: size_w };
}

function generate_barbed_wire_fence() {
    const w = 120;
    const h = 28;
    const canvas = new Canvas(w, h);
    const posts = [8, 40, 72, 104];
    for (let i = 0; i < posts.length; i++) {
        canvas.fill_rect(posts[i] - 2, 4, posts[i] + 2, 24, PAL.timber_dark, 255);
        canvas.fill_rect(posts[i] - 1, 5, posts[i] + 1, 23, PAL.timber, 255);
    }
    for (const y of [8, 14, 20]) {
        draw_line(canvas, 2, y, w - 3, y, PAL.iron, 230, 0);
        for (let x = 4; x < w - 4; x += 6) {
            canvas.set(x, y - 1, PAL.steel, 220);
            canvas.set(x + 1, y + 1, PAL.steel, 220);
        }
    }
    return { canvas, size: w };
}

function generate_soviet_log_shelter() {
    const w = meters(15);
    const h = meters(13);
    const size = even_canvas(Math.max(w, h) + 28);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall = meters(1.4);
    draw_eave_shadow(canvas, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const open_front = y > r.y1 - wall && x > r.x0 + wall && x < r.x1 - wall;
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (open_front) {
                canvas.set(x, y, dirt_floor(x, y, 111), 255);
            } else if (edge < wall) {
                let c = mix(earth_tex(x, y, 112), log_wall(x, y, 113), 0.45);
                canvas.set(x, y, c, 255);
            } else {
                canvas.set(x, y, dirt_floor(x, y, 111), 255);
            }
        }
    }
    // branch-covered net roof, semi open so interior reads
    for (let y = Math.floor(r.y0 + wall); y <= Math.ceil(r.y1 - 4); y++) {
        for (let x = Math.floor(r.x0 + wall); x <= Math.ceil(r.x1 - wall); x++) {
            const n = fbm(x * 0.06, y * 0.06, 114, 3);
            if (hash2(x, y, 115) < 0.22) {
                continue;
            }
            canvas.blend(x, y, mix(PAL.foliage, PAL.timber, n * 0.55), Math.round(110 + n * 80));
        }
    }
    for (let i = 0; i < 18; i++) {
        const x = r.x0 + wall + hash2(i, 1, 116) * (w - wall * 2);
        const y = r.y0 + wall + hash2(i, 2, 116) * (h - wall * 2);
        draw_line(canvas, x, y, x + 10 + hash2(i, 3, 116) * 16, y + (hash2(i, 4, 116) - 0.5) * 10, PAL.timber_dark, 180, 0);
    }
    return { canvas, size };
}

function generate_turf_dugout() {
    const w = meters(8);
    const h = meters(5);
    const size = even_canvas(Math.max(w, h) + 36);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2 - 4;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 9;
    const door = { x0: cx - 8, y0: r.y1 - wall_t - 1, x1: cx + 8, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    paint_rect_fill(pair.outside, r, sod_tex, 121);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (in_rect(x + 0.5, y + 0.5, r) && dist_to_rect_edge(x + 0.5, y + 0.5, r) < 4) {
                pair.outside.set(x, y, earth_tex(x, y, 122), 255);
            }
        }
    }
    // entrance steps
    for (let i = 0; i < 4; i++) {
        pair.outside.fill_rect(cx - 10, r.y1 + i * 3, cx + 10, r.y1 + i * 3 + 2, shade(PAL.earth_dark, -i * 0.04), 255);
        pair.inside.fill_rect(cx - 10, r.y1 + i * 3, cx + 10, r.y1 + i * 3 + 2, shade(PAL.earth_dark, -i * 0.04), 255);
    }
    paint_building_shell(pair.inside, r, wall_t, earth_tex, dirt_floor, 123, [door]);
    pair.inside.fill_rect(r.x0 + 14, cy - 8, r.x0 + 28, cy + 10, PAL.timber, 255);
    return pair;
}

function generate_ground_tile(kind) {
    const size = 80;
    const canvas = new Canvas(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let c;
            if (kind === "airfield_grass") {
                const n = fbm_wrap(x * 0.08, y * 0.08, size * 0.08, 131, 4);
                c = mix(PAL.grass_dark, PAL.grass_light, n);
                const band = Math.sin((y / size) * Math.PI * 4);
                c = shade(c, band * 0.045);
                if (hash2(x, y, 132) > 0.94) {
                    c = mix(c, PAL.dirt, 0.25);
                }
            } else if (kind === "airfield_worn_track") {
                const n = fbm_wrap(x * 0.09, y * 0.07, size * 0.09, 141, 4);
                c = mix(PAL.dirt, PAL.dirt_dark, n);
                const rut = Math.abs(((x + 8) % 28) - 14);
                if (rut < 3) {
                    c = shade(c, -0.10);
                }
                if (hash2(x, y, 142) > 0.92) {
                    c = mix(c, PAL.gravel, 0.3);
                }
            } else {
                const n = fbm_wrap(x * 0.11, y * 0.11, size * 0.11, 151, 4);
                c = mix(PAL.gravel, PAL.gravel_dark, n);
                if (hash2(x, y, 152) > 0.88) {
                    c = shade(c, (hash2(x, y, 153) - 0.5) * 0.2);
                }
            }
            canvas.set(x, y, c, 255);
        }
    }
    return { canvas, size };
}

function write_pair(name, pair) {
    write_png(path.join(OUT_DIR, name + "_outside.png"), pair.outside);
    write_png(path.join(OUT_DIR, name + "_inside.png"), pair.inside);
    console.log(name, pair.size + "x" + pair.size);
}

function write_single(name, canvas) {
    write_png(path.join(OUT_DIR, name + ".png"), canvas);
    console.log(name, canvas.w + "x" + canvas.h);
}

function main() {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    write_pair("field_hangar_wooden", generate_field_hangar_wooden());
    write_pair("tent_hangar", generate_tent_hangar());
    write_pair("hangar_camo", generate_hangar_camo());
    write_pair("wooden_barracks_hut", generate_wooden_barracks_hut());
    write_pair("flight_control_hut", generate_flight_control_hut());
    write_pair("control_building_brick", generate_control_building_brick());
    write_pair("turf_dugout", generate_turf_dugout());

    const fighter = generate_revetment(17, 14, 3.2, 201);
    write_single("revetment_fighter", fighter.canvas);
    const twin = generate_revetment(30, 27, 3.6, 202);
    write_single("revetment_twin", twin.canvas);
    write_single("camo_net", generate_camo_net().canvas);
    write_single("landing_t", generate_landing_t().canvas);
    write_single("windsock", generate_windsock().canvas);
    write_single("flak_pit_light", generate_flak_pit(6, false, 211).canvas);
    write_single("flak_pit_heavy", generate_flak_pit(10, true, 212).canvas);
    write_single("fuel_drum_dump", generate_dump("fuel").canvas);
    write_single("bomb_crate_dump", generate_dump("bomb").canvas);
    const trench = generate_slit_trench();
    write_single("slit_trench", trench.canvas);
    write_single("barbed_wire_fence", generate_barbed_wire_fence().canvas);
    write_single("soviet_log_shelter", generate_soviet_log_shelter().canvas);
    write_single("airfield_grass", generate_ground_tile("airfield_grass").canvas);
    write_single("airfield_worn_track", generate_ground_tile("airfield_worn_track").canvas);
    write_single("airfield_gravel", generate_ground_tile("airfield_gravel").canvas);
}

main();
