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

function write_png(file_path, canvas, use_paeth = false) {
    const { w, h, data } = canvas;
    const stride = w * 4;
    const raw = Buffer.alloc((stride + 1) * h);
    const prev = Buffer.alloc(stride);
    for (let y = 0; y < h; y++) {
        const row = y * (stride + 1);
        raw[row] = use_paeth ? 4 : 0;
        for (let x = 0; x < w; x++) {
            const si = (y * w + x) * 4;
            const di = row + 1 + x * 4;
            for (let c = 0; c < 4; c++) {
                const value = data[si + c];
                if (!use_paeth) {
                    raw[di + c] = value;
                    continue;
                }
                const a = x > 0 ? data[si + c - 4] : 0;
                const b = prev[x * 4 + c];
                const d = x > 0 ? prev[x * 4 + c - 4] : 0;
                raw[di + c] = (value - paeth(a, b, d)) & 255;
            }
        }
        for (let i = 0; i < stride; i++) {
            prev[i] = data[y * stride + i];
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
    crate: [118, 96, 64],
    crate_dark: [86, 70, 46],
    shadow: [28, 22, 16],
    beam: [74, 58, 42],
    log: [118, 96, 70],
    moss: [78, 86, 62],
    soot: [48, 44, 40],
};

function plank_roof(x, y, base, seed) {
    const pw = 7;
    const board = 26;
    const lx = ((x % pw) + pw) % pw;
    const ly = ((y % board) + board) % board;
    const n = hash2(Math.floor(x / pw), Math.floor(y / board), seed);
    let c = mix(base, shade(base, (n - 0.5) * 0.16), 0.92);
    if (lx < 1.05) {
        c = shade(c, -0.24);
    } else if (lx > pw - 1.15) {
        c = shade(c, 0.07);
    }
    if (ly < 1.05) {
        c = shade(c, -0.14);
    }
    const grain = Math.sin(y * 0.42 + n * 7) * 0.035;
    c = shade(c, grain);
    if (hash2(Math.floor(x / pw), Math.floor(y / board), seed + 11) > 0.9) {
        c = mix(c, PAL.tar, 0.22);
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
    const n = fbm(x * 0.02, y * 0.02, seed, 3);
    let c = mix(PAL.canvas, PAL.canvas_fade, 0.25 + n * 0.35);
    const weave = ((x % 3) === 0 || (y % 3) === 0) ? -0.035 : 0.015;
    c = shade(c, weave);
    if (n > 0.72) {
        c = mix(c, PAL.canvas_dark, 0.16);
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
    const course = 7;
    const ly = ((y % course) + course) % course;
    const n = hash2(Math.floor(y / course), Math.floor(x / 18), seed);
    let c = mix(PAL.log, shade(PAL.log, (n - 0.5) * 0.22), 0.88);
    if (ly < 1.2) {
        c = shade(c, -0.28);
    } else if (ly < 2.4) {
        c = shade(c, 0.10);
    } else if (ly > course - 1.3) {
        c = shade(c, -0.16);
    }
    if (((x + Math.floor(y / course) * 9) % 22) < 1) {
        c = shade(c, -0.12);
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

function felt_course(x, y, seed) {
    const strip_h = 11;
    const row = Math.floor(y / strip_h);
    const ly = ((y % strip_h) + strip_h) % strip_h;
    const n = hash2(row, Math.floor(x / 28), seed);
    let c = mix(PAL.felt, PAL.tar, 0.35 + n * 0.4);
    if (ly < 1.2) {
        c = shade(c, 0.10);
    } else if (ly > strip_h - 1.6) {
        c = shade(c, -0.18);
    }
    if (((x + row * 7) % 28) < 1) {
        c = shade(c, -0.12);
    }
    const weather = fbm(x * 0.03, y * 0.03, seed + 4, 3);
    if (weather > 0.66) {
        c = mix(c, PAL.soot, 0.22);
    }
    return c;
}

function paint_battend_roof(canvas, r, seed, kind) {
    const ridge_y = (r.y0 + r.y1) / 2;
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            let tex = kind === "plank"
                ? plank_roof(x, y, PAL.plank, seed)
                : felt_course(x, y, seed);
            const t = (y - r.y0) / Math.max(1, r.y1 - r.y0);
            tex = shade(tex, t < 0.5 ? 0.09 : -0.11);
            if (Math.abs(y + 0.5 - ridge_y) < 2.1) {
                tex = shade(PAL.tar, 0.06);
            }
            if (((x - r.x0) % 46) < 1.4) {
                tex = shade(tex, -0.16);
            }
            const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
            if (edge < 3.2) {
                tex = timber_wall(x, y, seed + 2);
            }
            canvas.set(x, y, tex, 255);
        }
    }
}

function paint_crate(canvas, x, y, w, h) {
    canvas.fill_rect(x, y, x + w, y + h, PAL.crate, 255);
    canvas.fill_rect(x, y, x + w, y + 2, PAL.crate_dark, 255);
    canvas.fill_rect(x, y, x + 2, y + h, PAL.crate_dark, 255);
    draw_line(canvas, x + 2, y + h / 2, x + w - 2, y + h / 2, PAL.crate_dark, 180, 0);
}

function paint_bench(canvas, x, y, w, h) {
    canvas.fill_rect(x, y, x + w, y + h, PAL.timber, 255);
    canvas.fill_rect(x, y, x + w, y + 1, PAL.timber_light, 255);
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
    paint_battend_roof(pair.outside, r, 21, "plank");
    for (let y = Math.floor(r.y1 - 18); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(door.x0); x <= Math.ceil(door.x1); x++) {
            pair.outside.set(x, y, shade(PAL.dirt_floor, -0.10), 255);
        }
    }
    pair.outside.fill_rect(door.x0 - 16, r.y1 - 26, door.x0 + 6, r.y1 + 3, PAL.timber_dark, 255);
    pair.outside.fill_rect(door.x1 - 6, r.y1 - 26, door.x1 + 16, r.y1 + 3, PAL.timber_dark, 255);
    for (let y = Math.floor(r.y1 - 14); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(door.x0 + 8); x <= Math.ceil(door.x1 - 8); x++) {
            pair.outside.set(x, y, shade(PAL.dirt_floor, -0.18), 255);
        }
    }

    paint_building_shell(pair.inside, r, wall_t, timber_wall, concrete_floor, 24, [door]);
    for (let i = 1; i < 8; i++) {
        const x = Math.round(r.x0 + (w * i) / 8);
        pair.inside.fill_rect(x - 2, r.y0 + wall_t, x + 2, r.y1 - wall_t, PAL.beam, 255);
    }
    paint_bench(pair.inside, r.x0 + 28, cy - 40, 70, 12);
    paint_bench(pair.inside, r.x0 + 28, cy + 8, 70, 12);
    paint_crate(pair.inside, r.x1 - 90, cy + 24, 32, 20);
    paint_crate(pair.inside, r.x1 - 52, cy + 30, 26, 18);
    paint_crate(pair.inside, r.x1 - 88, cy - 36, 24, 16);
    paint_oil(pair.inside, cx - 40, cy + 20, 42, 26, 25);
    pair.inside.fill_rect(cx - 6, r.y0 + wall_t + 8, cx + 6, r.y1 - wall_t - 8, PAL.beam, 160);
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
    const door_w = meters(12);
    const door = { x0: cx - door_w / 2, y0: r.y1 - wall_t - 1, x1: cx + door_w / 2, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);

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
            draw_line(canvas, anchors[i][0], anchors[i][1], pegs[i][0], pegs[i][1], PAL.rope, 230, 0);
            canvas.fill_circle(pegs[i][0], pegs[i][1], 2.8, PAL.timber_dark, 255);
            canvas.fill_circle(pegs[i][0], pegs[i][1], 1.3, PAL.timber, 255);
        }
    }

    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            const panel = Math.floor((x - r.x0) / 36);
            let c = canvas_tex(x, y, 31 + panel);
            const sag = Math.sin((x - r.x0) * 0.055) * 3.2 + Math.sin((x - r.x0) * 0.13) * 1.1;
            const t = (y - r.y0) / h;
            const ridge = Math.abs(y + 0.5 - cy - sag * 0.25);
            c = shade(c, t < 0.5 ? 0.10 : -0.12);
            c = shade(c, Math.max(0, 1 - ridge / (h * 0.5)) * 0.04);
            if (Math.abs(y + 0.5 - cy - sag) < 2.4) {
                c = shade(PAL.canvas_dark, 0.02);
            }
            if (((x - r.x0) % 36) < 1.6) {
                c = shade(c, -0.20);
            }
            if (dist_to_rect_edge(x + 0.5, y + 0.5, r) < 4.2) {
                c = shade(PAL.canvas_dark, -0.08);
            }
            const in_door = y > r.y1 - 18 && x > door.x0 && x < door.x1;
            if (in_door) {
                c = shade(PAL.dirt_floor, -0.12);
            }
            pair.outside.set(x, y, c, 255);
        }
    }
    pair.outside.fill_rect(door.x0 - 5, r.y1 - 20, door.x0 + 3, r.y1 + 1, PAL.canvas_dark, 255);
    pair.outside.fill_rect(door.x1 - 3, r.y1 - 20, door.x1 + 5, r.y1 + 1, PAL.canvas_dark, 255);

    paint_building_shell(pair.inside, r, wall_t, (x, y) => shade(canvas_tex(x, y, 32), -0.08), dirt_floor, 32, [door]);
    pair.inside.fill_circle(cx, cy, 5, PAL.timber, 255);
    pair.inside.fill_rect(cx - 3, r.y0 + 16, cx + 3, r.y1 - 16, PAL.timber_dark, 220);
    paint_crate(pair.inside, r.x0 + 24, cy + 20, 26, 16);
    paint_crate(pair.inside, r.x0 + 54, cy + 26, 20, 14);
    paint_bench(pair.inside, r.x1 - 80, cy - 10, 42, 9);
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
    const inside = decode_png(path.join(OUT_DIR, "hangar_inside.png"));
    return { outside, inside, size: outside.w };
}

function generate_revetment(inner_w_m, inner_h_m, wall_m, seed) {
    const inner_w = meters(inner_w_m);
    const inner_h = meters(inner_h_m);
    const wall = meters(wall_m);
    const outer_w = inner_w + wall * 2;
    const outer_h = inner_h + wall;
    const size = even_canvas(Math.max(outer_w, outer_h) + 48);
    const canvas = new Canvas(size, size);
    const cx = size / 2;
    const cy = size / 2;
    const outer = rect_centered(cx, cy, outer_w, outer_h);
    const inner = {
        x0: outer.x0 + wall,
        y0: outer.y0 + wall,
        x1: outer.x1 - wall,
        y1: outer.y1 + 4,
    };
    const corner = wall * 0.95;

    function jag(px, py, s) {
        return (fbm(px * 0.018, py * 0.018, s, 4) - 0.5) * 28
            + (fbm(px * 0.07, py * 0.07, s + 3, 3) - 0.5) * 10;
    }

    function in_outer(x, y) {
        const px = x + 0.5;
        const py = y + 0.5;
        const j = jag(px, py, seed);
        const x0 = outer.x0 - j * 0.35;
        const x1 = outer.x1 + j * 0.35;
        const y0 = outer.y0 - j * 0.25;
        const y1 = outer.y1 + 2;
        if (px < x0 || px > x1 || py < y0 || py > y1) {
            return false;
        }
        if (px < x0 + corner && py < y0 + corner) {
            const dx = px - (x0 + corner);
            const dy = py - (y0 + corner);
            return dx * dx + dy * dy <= (corner + j * 0.4) * (corner + j * 0.4);
        }
        if (px > x1 - corner && py < y0 + corner) {
            const dx = px - (x1 - corner);
            const dy = py - (y0 + corner);
            return dx * dx + dy * dy <= (corner + j * 0.4) * (corner + j * 0.4);
        }
        if (py > y1 - 10) {
            return px >= x0 + 8 && px <= x1 - 8;
        }
        return true;
    }

    function in_interior(x, y) {
        const px = x + 0.5;
        const py = y + 0.5;
        const j = jag(px, py, seed + 9) * 0.55;
        const x0 = inner.x0 + j;
        const x1 = inner.x1 - j;
        const y0 = inner.y0 + j * 0.6;
        if (py < y0) {
            return false;
        }
        if (px < x0 || px > x1) {
            return false;
        }
        if (px < x0 + corner * 0.45 && py < y0 + corner * 0.45) {
            const dx = px - (x0 + corner * 0.45);
            const dy = py - (y0 + corner * 0.45);
            return dx * dx + dy * dy <= (corner * 0.45) * (corner * 0.45);
        }
        if (px > x1 - corner * 0.45 && py < y0 + corner * 0.45) {
            const dx = px - (x1 - corner * 0.45);
            const dy = py - (y0 + corner * 0.45);
            return dx * dx + dy * dy <= (corner * 0.45) * (corner * 0.45);
        }
        return true;
    }

    draw_eave_shadow(canvas, (x, y) => in_outer(x, y) && !in_interior(x, y), 9);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (!in_outer(x, y)) {
                continue;
            }
            if (in_interior(x, y)) {
                canvas.set(x, y, dirt_floor(x, y, seed), 255);
                continue;
            }
            const px = x + 0.5;
            const py = y + 0.5;
            const j = jag(px, py, seed);
            const dist_outer = Math.min(
                px - (outer.x0 - j * 0.35),
                (outer.x1 + j * 0.35) - px,
                py - (outer.y0 - j * 0.25),
                (outer.y1 + 2) - py,
            );
            let dist_inner;
            if (py >= inner.y0) {
                dist_inner = Math.min(px - (inner.x0 + j * 0.4), (inner.x1 - j * 0.4) - px);
            } else {
                dist_inner = (inner.y0 + j * 0.3) - py;
            }
            const crest = Math.min(Math.max(0, dist_outer), Math.max(0, dist_inner)) / Math.max(1, wall * 0.42);
            let c = earth_tex(x, y, seed + 1);
            if (crest > 0.55) {
                c = shade(mix(c, PAL.earth_light, 0.28), 0.10);
            } else if (dist_inner < dist_outer) {
                c = shade(c, -0.22);
            } else {
                c = shade(c, -0.14);
            }
            if (py < outer.y0 + wall * 0.35) {
                c = shade(c, 0.06);
            }
            const sod_patch = fbm(px * 0.038, py * 0.042, seed + 6, 3);
            if (sod_patch > 0.58) {
                c = mix(c, sod_tex(x, y, seed + 7), 0.42 + (sod_patch - 0.58) * 0.6);
            }
            if (hash2(x, y, seed + 5) > 0.94) {
                c = mix(c, PAL.earth_light, 0.32);
            }
            canvas.set(x, y, c, 255);
        }
    }
    for (let i = 0; i < 55; i++) {
        const sx = outer.x0 + hash2(i, 1, seed + 8) * outer_w;
        const sy = outer.y0 + hash2(i, 2, seed + 8) * outer_h;
        if (in_interior(sx, sy) || !in_outer(sx, sy)) {
            continue;
        }
        canvas.blend_circle(sx, sy, 3 + hash2(i, 3, seed) * 6, PAL.earth_dark, 80);
        if (hash2(i, 4, seed) > 0.55) {
            canvas.blend_circle(sx + 4, sy - 3, 4, PAL.sod, 70);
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
    for (let x = r.x0; x <= r.x1; x += 6) {
        draw_line(canvas, x, r.y0, x, r.y1, PAL.rope, 90, 0);
    }
    for (let y = r.y0; y <= r.y1; y += 6) {
        draw_line(canvas, r.x0, y, r.x1, y, PAL.rope, 90, 0);
    }
    for (let i = 0; i < 140; i++) {
        const x = r.x0 + hash2(i, 1, 53) * w;
        const y = r.y0 + hash2(i, 2, 53) * h;
        const rad = 8 + hash2(i, 3, 53) * 16;
        const col = hash2(i, 4, 53) > 0.45 ? PAL.foliage : PAL.foliage_light;
        canvas.blend_circle(x, y, rad, col, 190);
        canvas.blend_circle(x + 3, y - 2, rad * 0.45, PAL.foliage_dark, 140);
    }
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            if (hash2(x, y, 52) < 0.06) {
                continue;
            }
            const n = fbm(x * 0.11, y * 0.11, 51, 3);
            const leaf = hash2(x, y, 54) > 0.82;
            canvas.blend(
                x,
                y,
                leaf ? PAL.foliage_light : mix(PAL.foliage_dark, PAL.foliage, n),
                Math.round(90 + n * 90),
            );
        }
    }
    for (let i = 0; i < poles.length; i++) {
        canvas.fill_circle(poles[i][0], poles[i][1], 3.4, PAL.timber_dark, 255);
        canvas.fill_circle(poles[i][0], poles[i][1], 1.6, PAL.timber, 255);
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
    const door = { x0: cx - 24, y0: r.y1 - wall_t - 1, x1: cx + 24, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    paint_battend_roof(pair.outside, r, 61, "felt");
    pair.outside.fill_rect(door.x0, r.y1 - 12, door.x1, r.y1 + 1, shade(PAL.timber_dark, -0.08), 255);
    pair.outside.fill_rect(door.x0 + 3, r.y1 - 10, door.x1 - 3, r.y1, shade(PAL.dirt_floor, -0.16), 255);
    for (let i = 1; i < 3; i++) {
        const x = r.x0 + (w * i) / 3;
        draw_line(pair.outside, x, r.y0, x, r.y1, PAL.tar, 210, 1);
    }
    pair.outside.fill_rect(r.x0 + w * 0.18, cy - 7, r.x0 + w * 0.18 + 11, cy + 7, PAL.brick, 255);
    pair.outside.fill_rect(r.x0 + w * 0.18 + 2, cy - 5, r.x0 + w * 0.18 + 9, cy + 5, PAL.soot, 255);
    pair.outside.fill_circle(r.x0 + w * 0.62, cy - 2, 4.2, PAL.iron, 255);

    paint_building_shell(pair.inside, r, wall_t, timber_wall, wood_floor, 63, [door]);
    for (let i = 1; i < 3; i++) {
        const x = r.x0 + (w * i) / 3;
        pair.inside.fill_rect(x - 3, r.y0 + wall_t, x + 3, cy - 12, PAL.timber_dark, 255);
        pair.inside.fill_rect(x - 3, cy + 12, x + 3, r.y1 - wall_t, PAL.timber_dark, 255);
    }
    paint_bench(pair.inside, r.x0 + 30, cy - 8, 40, 8);
    paint_bench(pair.inside, r.x0 + w * 0.42, cy - 8, 40, 8);
    paint_crate(pair.inside, r.x1 - 50, cy + 10, 20, 14);
    return pair;
}

function generate_flight_control_hut() {
    const w = meters(12);
    const h = meters(9);
    const size = even_canvas(Math.max(w, h) + meters(6) + 36);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall_t = 8;
    const door = { x0: cx - 24, y0: r.y1 - wall_t - 1, x1: cx + 24, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    paint_battend_roof(pair.outside, r, 71, "felt");
    pair.outside.fill_rect(door.x0, r.y1 - 12, door.x1, r.y1 + 1, shade(PAL.timber_dark, -0.08), 255);
    pair.outside.fill_rect(door.x0 + 3, r.y1 - 10, door.x1 - 3, r.y1, shade(PAL.dirt_floor, -0.16), 255);
    pair.outside.fill_circle(r.x0 + 22, cy, 4.4, PAL.iron, 255);
    const plat = { x0: r.x1 - meters(3.2), y0: r.y0 - meters(1.6), x1: r.x1 + meters(0.4), y1: r.y0 + meters(2.2) };
    paint_rect_fill(pair.outside, plat, (x, y) => plank_roof(x, y, PAL.timber_light, 73), 73);
    pair.outside.fill_rect(plat.x0, plat.y0, plat.x1, plat.y0 + 2, PAL.timber_dark, 255);
    pair.outside.fill_rect(plat.x0, plat.y1 - 2, plat.x1, plat.y1, PAL.timber_dark, 255);
    pair.outside.fill_rect(plat.x0, plat.y0, plat.x0 + 2, plat.y1, PAL.timber_dark, 255);
    pair.outside.fill_rect(plat.x1 - 2, plat.y0, plat.x1, plat.y1, PAL.timber_dark, 255);
    const mast_x = plat.x0 + 8;
    const mast_y = plat.y0 + 8;
    pair.outside.fill_circle(mast_x, mast_y, 3.4, PAL.iron, 255);
    pair.outside.fill_circle(mast_x, mast_y, 1.6, PAL.steel, 255);
    draw_line(pair.outside, mast_x, mast_y, mast_x + 22, mast_y - 14, PAL.steel, 240, 1);
    draw_line(pair.outside, mast_x, mast_y, mast_x - 16, mast_y - 12, PAL.steel, 220, 1);
    draw_line(pair.outside, mast_x, mast_y, mast_x + 4, mast_y - 20, PAL.steel, 230, 1);

    paint_building_shell(pair.inside, r, wall_t, timber_wall, wood_floor, 74, [
        door,
        { x0: r.x0, y0: cy - 8, x1: r.x0 + 7, y1: cy + 8 },
        { x0: r.x1 - 7, y0: cy - 8, x1: r.x1, y1: cy + 8 },
    ]);
    pair.inside.fill_rect(cx - 16, cy - 10, cx + 16, cy + 8, PAL.timber, 255);
    paint_bench(pair.inside, cx - 28, cy + 16, 24, 7);
    return pair;
}

function clay_course(x, y, seed) {
    const tw = 8;
    const th = 6;
    const row = Math.floor(y / th);
    const ox = (row & 1) * (tw / 2);
    const lx = ((x + ox) % tw + tw) % tw;
    const ly = ((y % th) + th) % th;
    const n = hash2(Math.floor((x + ox) / tw), row, seed);
    let c = mix(PAL.brick, shade(PAL.brick, (n - 0.5) * 0.16), 0.85);
    if (ly < 1.1) {
        c = shade(c, 0.10);
    } else if (ly > th - 1.3) {
        c = shade(c, -0.16);
    }
    if (lx < 0.8) {
        c = shade(c, -0.12);
    }
    return c;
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
    const door_half = meters(0.82);
    const door = { x0: cx - door_half, y0: r.y1 - wall_t - 1, x1: cx + door_half, y1: r.y1 + 1 };
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 9);
    for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
        for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
            if (!in_rect(x + 0.5, y + 0.5, r)) {
                continue;
            }
            let c = clay_course(x, y, 81);
            const t = (y - r.y0) / h;
            c = shade(c, t < 0.5 ? 0.07 : -0.09);
            if (Math.abs(y - cy) < 1.8) {
                c = shade(PAL.brick_dark, -0.04);
            }
            if (dist_to_rect_edge(x + 0.5, y + 0.5, r) < 5) {
                c = brick_wall(x, y, 82);
            }
            if (y > r.y1 - 9 && x > door.x0 && x < door.x1) {
                c = shade([48, 32, 26], (x - cx) / door_half * 0.04);
            }
            pair.outside.set(x, y, c, 255);
        }
    }
    const tw = meters(3.6);
    const tcx = cx + meters(3.2);
    const tcy = cy - meters(1.4);
    const tower_r = tw / 2;
    for (let y = Math.floor(tcy - tower_r - 3); y <= Math.ceil(tcy + tower_r + 3); y++) {
        for (let x = Math.floor(tcx - tower_r - 3); x <= Math.ceil(tcx + tower_r + 3); x++) {
            const d = Math.hypot(x + 0.5 - tcx, y + 0.5 - tcy);
            if (d <= tower_r) {
                const pane = mix(PAL.glass, [156, 176, 172], fbm(x * 0.07, y * 0.07, 83, 2) * 0.28);
                pair.outside.set(x, y, shade(pane, d > tower_r - 4 ? -0.08 : 0.04), 255);
            } else if (d <= tower_r + 2.4) {
                pair.outside.set(x, y, PAL.iron, 255);
            }
        }
    }
    for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        draw_line(
            pair.outside,
            tcx,
            tcy,
            tcx + Math.cos(ang) * (tower_r - 1),
            tcy + Math.sin(ang) * (tower_r - 1),
            PAL.iron,
            230,
            0,
        );
    }
    pair.outside.fill_circle(tcx, tcy, 3.2, PAL.steel, 255);
    for (let a = 0; a < 64; a++) {
        const ang = (a / 64) * Math.PI * 2;
        pair.outside.set(
            Math.round(tcx + Math.cos(ang) * (tower_r + 4.4)),
            Math.round(tcy + Math.sin(ang) * (tower_r + 4.4)),
            PAL.steel,
            255,
        );
    }
    for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        pair.outside.fill_circle(
            tcx + Math.cos(ang) * (tower_r + 4.4),
            tcy + Math.sin(ang) * (tower_r + 4.4),
            1.5,
            PAL.iron,
            255,
        );
    }

    paint_building_shell(pair.inside, r, wall_t, brick_wall, wood_floor, 84, [
        door,
        { x0: r.x0 + 24, y0: r.y0, x1: r.x0 + 40, y1: r.y0 + 8 },
        { x0: r.x1 - 40, y0: r.y0, x1: r.x1 - 24, y1: r.y0 + 8 },
        { x0: r.x0, y0: cy - 10, x1: r.x0 + 8, y1: cy + 10 },
    ]);
    pair.inside.fill_rect(cx - 4, r.y0 + wall_t, cx + 4, r.y1 - wall_t, PAL.brick_dark, 255);
    paint_bench(pair.inside, r.x0 + 28, cy + 18, 36, 8);
    paint_crate(pair.inside, r.x1 - 48, cy - 20, 22, 16);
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
                if (((x - x0) % 18) < 1.1 || ((y - y0) % 16) < 1.1) {
                    c = shade(c, -0.12);
                }
                canvas.set(x, y, c, 255);
            }
        }
    }
    paint_cloth(cx - span / 2, cy - stem_h / 2, cx + span / 2, cy - stem_h / 2 + bar_h);
    paint_cloth(cx - stem_w / 2, cy - stem_h / 2, cx + stem_w / 2, cy + stem_h / 2);
    const pegs = [
        [cx - span / 2, cy - stem_h / 2],
        [cx + span / 2, cy - stem_h / 2],
        [cx - span / 2, cy - stem_h / 2 + bar_h],
        [cx + span / 2, cy - stem_h / 2 + bar_h],
        [cx, cy + stem_h / 2],
        [cx - stem_w / 2, cy],
        [cx + stem_w / 2, cy],
    ];
    for (let i = 0; i < pegs.length; i++) {
        canvas.fill_circle(pegs[i][0], pegs[i][1], 2.2, PAL.timber_dark, 255);
    }
    return { canvas, size };
}

function generate_windsock() {
    const size = even_canvas(meters(6.5));
    const canvas = new Canvas(size, size);
    const cx = size / 2 - 37;
    const cy = size / 2;
    canvas.fill_circle(cx, cy, 7.5, PAL.earth_dark, 180);
    canvas.fill_circle(cx, cy, 5.2, PAL.iron, 255);
    canvas.fill_circle(cx, cy, 2.4, PAL.steel, 255);
    const sock_len = meters(3.6);
    for (let i = 0; i <= sock_len; i++) {
        const t = i / sock_len;
        const x = cx + 7 + i;
        const half = lerp(8.2, 3.4, t);
        const stripe = (Math.floor(t * 6) % 2) === 0;
        const col = stripe ? [168, 72, 48] : PAL.white_dirty;
        for (let y = Math.floor(cy - half); y <= Math.ceil(cy + half); y++) {
            const edge = Math.abs(y + 0.5 - cy) / half;
            if (edge <= 1) {
                canvas.set(Math.round(x), y, shade(col, -edge * 0.14), 240);
            }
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
            const ang = Math.atan2(dy, dx);
            const in_gap = Math.abs(ang - Math.PI / 2) < gap;
            if (d < inner_r || (in_gap && d < outer_r)) {
                canvas.set(x, y, dirt_floor(x, y, seed), 255);
            } else if (heavy) {
                canvas.set(x, y, earth_tex(x, y, seed + 1), 255);
            }
        }
    }
    const rings = heavy ? 3 : 2;
    for (let ring = 0; ring < rings; ring++) {
        const rr = inner_r + 6 + ring * 9;
        const count = Math.round((Math.PI * 2 * rr) / 11);
        for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + ring * 0.12;
            if (Math.abs(ang - Math.PI / 2) < gap) {
                continue;
            }
            const sx = cx + Math.cos(ang) * rr;
            const sy = cy + Math.sin(ang) * rr;
            const shade_amt = Math.sin(ang) * 0.10;
            const tx = -Math.sin(ang);
            const ty = Math.cos(ang);
            canvas.fill_circle(sx, sy, 5.8, shade(PAL.sandbag_dark, shade_amt - 0.04), 255);
            canvas.fill_circle(sx + tx * 2.2, sy + ty * 2.2, 4.4, shade(PAL.sandbag_dark, shade_amt), 255);
            canvas.fill_circle(sx - tx * 2.0, sy - ty * 2.0, 4.6, shade(PAL.sandbag, 0.04 + shade_amt), 255);
            canvas.fill_circle(sx - 1.1, sy - 1.1, 2.2, shade(PAL.sandbag, 0.16 + shade_amt), 255);
        }
    }
    if (heavy) {
        for (const a of [-0.4, 0.4, Math.PI]) {
            const nx = cx + Math.cos(a) * (inner_r + wall * 0.35);
            const ny = cy + Math.sin(a) * (inner_r + wall * 0.35);
            canvas.fill_circle(nx, ny, meters(0.7), PAL.dirt_dark, 255);
            paint_crate(canvas, nx - 6, ny - 4, 12, 8);
        }
        for (let y = cy + inner_r - 4; y < cy + outer_r + 10; y++) {
            for (let x = cx - meters(1.3); x < cx + meters(1.3); x++) {
                canvas.set(Math.round(x), Math.round(y), shade(PAL.dirt, -0.04), 255);
            }
        }
    }
    return { canvas, size };
}

function generate_slit_trench() {
    const w = meters(12);
    const h = meters(4.2);
    const size_w = even_canvas(w + 28);
    const size_h = even_canvas(h + 36);
    const canvas = new Canvas(size_w, size_h);
    const pts = [];
    const x0 = 16;
    const y_mid = size_h / 2;
    const segs = 6;
    for (let i = 0; i <= segs; i++) {
        const x = x0 + (w * i) / segs;
        const y = y_mid + ((i % 2) === 0 ? -meters(1.1) : meters(1.1));
        pts.push([x, y]);
    }
    function dist_to_trench(px, py) {
        let best = 1e9;
        for (let i = 0; i < pts.length - 1; i++) {
            const x1 = pts[i][0];
            const y1 = pts[i][1];
            const x2 = pts[i + 1][0];
            const y2 = pts[i + 1][1];
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len2 = dx * dx + dy * dy;
            let t = ((px - x1) * dx + (py - y1) * dy) / len2;
            t = clamp(t, 0, 1);
            const d = Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
            if (d < best) {
                best = d;
            }
        }
        return best;
    }
    for (let y = 0; y < size_h; y++) {
        for (let x = 0; x < size_w; x++) {
            const d = dist_to_trench(x + 0.5, y + 0.5);
            const n = fbm(x * 0.08, y * 0.08, 161, 3);
            if (d < 5.2) {
                canvas.set(x, y, shade([34, 28, 22], (n - 0.5) * 0.08), 255);
            } else if (d < 8.4) {
                const timber = ((Math.floor(x + y) % 5) === 0) ? PAL.timber_dark : PAL.timber;
                canvas.set(x, y, shade(timber, -0.06), 255);
            } else if (d < 16 + n * 4) {
                const berm = mix(PAL.earth_light, PAL.earth, n);
                canvas.set(x, y, shade(berm, d < 11 ? 0.06 : -0.04), Math.round(210 - (d - 8) * 8));
            }
        }
    }
    return { canvas, size: size_w };
}

function generate_barbed_wire_fence() {
    const w = 120;
    const h = 36;
    const canvas = new Canvas(w, h);
    const posts = [10, 42, 74, 106];
    for (const y of [12, 18, 24]) {
        draw_line(canvas, 2, y, w - 3, y, PAL.iron, 240, 0);
        for (let x = 5; x < w - 5; x += 6) {
            canvas.set(x, y - 1, PAL.steel, 230);
            canvas.set(x + 2, y + 1, PAL.steel, 210);
        }
    }
    for (let i = 0; i < posts.length; i++) {
        canvas.fill_rect(posts[i] - 3, 15, posts[i] + 3, 21, PAL.timber_dark, 255);
        canvas.fill_rect(posts[i] - 2, 16, posts[i] + 2, 20, PAL.timber, 255);
        canvas.set(posts[i], 18, PAL.timber_light, 255);
    }
    for (let i = 0; i < 5; i++) {
        const ox = 20 + i * 20;
        for (let a = 0; a < 28; a++) {
            const ang = (a / 28) * Math.PI * 2;
            const wobble = Math.sin(ang * 3 + i) * 0.8;
            canvas.set(
                Math.round(ox + Math.cos(ang) * (7.2 + wobble)),
                Math.round(18 + Math.sin(ang) * (6.4 + wobble)),
                PAL.iron,
                230,
            );
        }
    }
    return { canvas, size: w };
}

function generate_soviet_log_shelter() {
    const w = meters(15);
    const h = meters(13);
    const size = even_canvas(Math.max(w, h) + 28);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const r = rect_centered(cx, cy, w, h);
    const wall = meters(1.4);
    const door = meters(3.2);
    draw_eave_shadow(pair.outside, (x, y) => in_rect(x + 0.5, y + 0.5, r), 8);
    for (const canvas of [pair.outside, pair.inside]) {
        for (let y = Math.floor(r.y0); y <= Math.ceil(r.y1); y++) {
            for (let x = Math.floor(r.x0); x <= Math.ceil(r.x1); x++) {
                if (!in_rect(x + 0.5, y + 0.5, r)) {
                    continue;
                }
                const open_front = y > r.y1 - wall && x > cx - door && x < cx + door;
                const edge = dist_to_rect_edge(x + 0.5, y + 0.5, r);
                if (open_front) {
                    canvas.set(x, y, dirt_floor(x, y, 111), 255);
                } else if (edge < wall) {
                    canvas.set(x, y, log_wall(x, y, 113), 255);
                } else {
                    canvas.set(x, y, dirt_floor(x, y, 111), 255);
                }
            }
        }
    }
    const cover_x0 = r.x0 + wall;
    const cover_y0 = r.y0 + wall;
    const cover_x1 = r.x1 - wall;
    const cover_y1 = r.y1 - wall - 6;
    for (let y = Math.floor(cover_y0); y <= Math.ceil(cover_y1); y++) {
        for (let x = Math.floor(cover_x0); x <= Math.ceil(cover_x1); x++) {
            const nx = (x - cx) / (w * 0.42);
            const ny = (y - (cy - h * 0.08)) / (h * 0.46);
            const ragged = fbm(x * 0.035, y * 0.035, 114, 4);
            const lobe = fbm(x * 0.09, y * 0.08, 118, 3);
            const reach = 0.78 + ragged * 0.34 + lobe * 0.16;
            const d = Math.hypot(nx * 0.92, ny);
            if (d > reach) {
                continue;
            }
            const fade = clamp((reach - d) / 0.22, 0, 1);
            const n = fbm(x * 0.07, y * 0.07, 115, 3);
            if (hash2(x, y, 117) < 0.10 + (1 - fade) * 0.35) {
                continue;
            }
            const alpha = Math.round((90 + n * 80) * fade);
            pair.outside.blend(x, y, mix(PAL.foliage, PAL.timber, n * 0.45), alpha);
            if (hash2(x, y, 119) > 0.93) {
                pair.outside.blend(x, y, PAL.foliage_dark, Math.round(70 * fade));
            }
        }
    }
    for (let i = 0; i < 52; i++) {
        const ang = hash2(i, 1, 116) * Math.PI * 2;
        const rad = Math.sqrt(hash2(i, 2, 116)) * 0.78;
        const x = cx + Math.cos(ang) * rad * (w * 0.34);
        const y = (cy - h * 0.08) + Math.sin(ang) * rad * (h * 0.34);
        if (x < cover_x0 + 4 || x > cover_x1 - 4 || y < cover_y0 + 2 || y > cover_y1 - 8) {
            continue;
        }
        const len = 14 + hash2(i, 3, 116) * 26;
        const tilt = (hash2(i, 4, 116) - 0.5) * 16;
        draw_line(pair.outside, x, y, x + len, y + tilt, PAL.timber_dark, 220, 1);
        draw_line(pair.outside, x + 3, y + 2, x + len * 0.62, y + tilt * 0.4 + 5, PAL.timber, 170, 0);
        if (hash2(i, 5, 116) > 0.45) {
            pair.outside.blend_circle(x + len * 0.3, y + 2, 3.2, PAL.foliage, 90);
        }
    }
    paint_crate(pair.inside, r.x0 + 28, cy, 22, 14);
    return pair;
}

function generate_turf_dugout() {
    const w = meters(8);
    const h = meters(5);
    const size = even_canvas(Math.max(w, h) + 48);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2;
    const rx = w / 2;
    const ry = h / 2;
    const wall_t = 9;
    draw_eave_shadow(pair.outside, (x, y) => {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        return dx * dx + dy * dy <= 1.08;
    }, 8);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = (x + 0.5 - cx) / rx;
            const dy = (y + 0.5 - cy) / ry;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d > 1.06) {
                continue;
            }
            const n = fbm(x * 0.07, y * 0.07, 121, 4);
            const tuft = fbm(x * 0.18, y * 0.16, 124, 3);
            let c = mix([62, 74, 40], [108, 118, 68], 0.30 + n * 0.45);
            c = mix(c, [86, 98, 54], tuft * 0.28);
            if (hash2(x, y, 125) > 0.88) {
                c = mix(c, PAL.earth, 0.22);
            }
            const crown = clamp(1 - d, 0, 1);
            c = shade(c, -0.20 + crown * 0.28);
            if (d > 0.90) {
                c = mix(c, earth_tex(x, y, 122), (d - 0.90) / 0.16);
            }
            const alpha = d > 1.00 ? Math.round(255 * (1.06 - d) / 0.06) : 255;
            pair.outside.set(x, y, c, alpha);
        }
    }
    for (let i = 0; i < 36; i++) {
        const ang = hash2(i, 1, 126) * Math.PI * 2;
        const rad = Math.sqrt(hash2(i, 2, 126)) * 0.72;
        stamp_grass_tuft(
            pair.outside,
            cx + Math.cos(ang) * rad * rx,
            cy + Math.sin(ang) * rad * ry * 0.85,
            127 + i,
            size,
            false,
        );
    }
    const stair_w = 16;
    const stair_top = cy + ry - 18;
    for (let y = Math.floor(stair_top - 6); y <= Math.ceil(stair_top + 24); y++) {
        for (let x = Math.floor(cx - stair_w - 3); x <= Math.ceil(cx + stair_w + 3); x++) {
            const dx = (x + 0.5 - cx) / rx;
            const dy = (y + 0.5 - cy) / ry;
            if (dx * dx + dy * dy > 1.10 && y < cy + ry + 4) {
                continue;
            }
            const side = Math.abs(x + 0.5 - cx);
            if (side > stair_w + 2) {
                continue;
            }
            if (side > stair_w) {
                pair.outside.set(x, y, shade(PAL.earth, -0.16), 255);
                continue;
            }
            const local = y - stair_top;
            const on_tread = local >= 0 && (local % 4) < 1.6;
            const depth = clamp(local / 22, 0, 1);
            let c = on_tread ? [92, 74, 52] : [24, 18, 14];
            if (local < 0) {
                c = [14, 11, 9];
            }
            c = shade(c, -depth * 0.22);
            pair.outside.set(x, y, c, 255);
            pair.inside.set(x, y, c, 255);
        }
    }
    const r = rect_centered(cx, cy, w * 0.86, h * 0.78);
    const door = { x0: cx - 18, y0: r.y1 - wall_t - 1, x1: cx + 18, y1: r.y1 + 1 };
    paint_building_shell(pair.inside, r, wall_t, earth_tex, dirt_floor, 123, [door]);
    paint_bench(pair.inside, r.x0 + 16, cy - 6, 22, 7);
    return pair;
}

const GROUND_TILE = 256;
const GROUND_VARIANTS = ["", "_b", "_c"];

function ground_noise(x, y, size, scale, seed, octaves) {
    return fbm_wrap(x * scale, y * scale, size * scale, seed, octaves);
}

function wrap_coord(v, size) {
    return ((v % size) + size) % size;
}

function wrap_blend(canvas, x, y, rgb, a) {
    canvas.blend(wrap_coord(x, canvas.w), wrap_coord(y, canvas.h), rgb, a);
}

function wrap_set(canvas, x, y, rgb) {
    canvas.set(wrap_coord(x, canvas.w), wrap_coord(y, canvas.h), rgb, 255);
}

function stamp_grass_tuft(canvas, cx, cy, seed, size, wrap = true) {
    const blades = 5 + Math.floor(hash2(Math.round(cx), Math.round(cy), seed) * 4);
    for (let i = 0; i < blades; i++) {
        const ang = -1.2 + hash2(i, seed, Math.round(cx + cy)) * 2.4;
        const len = 3 + hash2(i, Math.round(cx), seed + 4) * 5;
        const tone = hash2(i, Math.round(cy), seed + 8);
        const col = mix([58, 72, 38], [118, 126, 74], 0.25 + tone * 0.6);
        for (let t = 0; t < len; t++) {
            const x = Math.round(cx + Math.sin(ang) * t);
            const y = Math.round(cy - Math.cos(ang) * t * 0.85);
            if (wrap) {
                wrap_blend(canvas, x, y, col, 150 + Math.round(tone * 70));
            } else if (canvas.in_bounds(x, y) && canvas.get(x, y)[3] > 40) {
                canvas.blend(x, y, col, 150 + Math.round(tone * 70));
            }
        }
    }
}

function stamp_pebble(canvas, cx, cy, rad, tone, size) {
    const base = mix([92, 88, 78], [168, 160, 142], tone);
    const hi = shade(base, 0.16);
    const lo = shade(base, -0.18);
    const r = Math.ceil(rad + 1);
    for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
            const d = Math.hypot(ox, oy);
            if (d > rad) {
                continue;
            }
            let c = base;
            if (ox + oy < -rad * 0.3) {
                c = hi;
            } else if (ox + oy > rad * 0.35) {
                c = lo;
            }
            wrap_set(canvas, cx + ox, cy + oy, c);
        }
    }
}

function paint_grass_pixel(x, y, size, seed) {
    const clump = ground_noise(x, y, size, 0.038, seed, 3);
    const tuft = ground_noise(x, y, size, 0.095, seed + 5, 3);
    const blade = ground_noise(x, y, size, 0.24, seed + 9, 2);
    const bare = ground_noise(x, y, size, 0.028, seed + 14, 2);
    const t = clamp(
        0.48 + (clump - 0.5) * 0.70 + (tuft - 0.5) * 0.46 + (blade - 0.5) * 0.34,
        0.06,
        0.94,
    );
    let c = mix([54, 68, 36], [112, 122, 70], t);
    if (bare > 0.70) {
        c = mix(c, [124, 104, 68], Math.min(0.78, (bare - 0.70) * 2.6));
    }
    const fleck = hash2(x, y, seed + 21);
    if (fleck > 0.90) {
        c = shade(c, 0.10);
    } else if (fleck < 0.08) {
        c = shade(c, -0.12);
    }
    return c;
}

function paint_track_pixel(x, y, size, seed) {
    const grain = ground_noise(x, y, size, 0.11, seed, 3);
    const fine = ground_noise(x, y, size, 0.27, seed + 6, 2);
    let c = mix([108, 86, 58], [148, 122, 84], clamp(0.46 + (grain - 0.5) * 0.7 + (fine - 0.5) * 0.4, 0.08, 0.92));
    const wander = (ground_noise(18, y, size, 0.035, seed + 3, 2) - 0.5) * 14;
    const rut_a = size * 0.38 + wander;
    const rut_b = size * 0.62 + wander * 0.85;
    const da = Math.abs(x - rut_a);
    const db = Math.abs(x - rut_b);
    const rut = Math.min(da, db);
    if (rut < 7.5) {
        c = mix(c, [78, 60, 40], 0.55 * (1 - rut / 7.5));
        const tread = hash2(x, Math.floor(y / 2), seed + 17);
        if (tread > 0.62 && rut < 4.2) {
            c = shade(c, -0.10);
        }
    }
    const skid = ground_noise(x, y, size, 0.05, seed + 19, 2);
    if (skid > 0.68 && x > size * 0.28 && x < size * 0.72) {
        c = mix(c, [86, 68, 46], (skid - 0.68) * 1.6);
    }
    const edge = Math.min(x, size - 1 - x);
    const encroach = 18 + ground_noise(x, y, size, 0.07, seed + 23, 3) * 22;
    if (edge < encroach) {
        const g = paint_grass_pixel(x, y, size, seed + 40);
        const t = clamp(1 - edge / encroach, 0, 1);
        c = mix(c, g, 0.25 + t * 0.7);
    }
    return c;
}

function paint_gravel_pixel(x, y, size, seed) {
    const mid = ground_noise(x, y, size, 0.07, seed, 3);
    const fine = ground_noise(x, y, size, 0.22, seed + 8, 2);
    const t = clamp(0.48 + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.36, 0.1, 0.9);
    return mix([98, 94, 84], [142, 136, 120], t);
}

function generate_ground_tile(kind, variant) {
    const size = GROUND_TILE;
    const canvas = new Canvas(size, size);
    const seed = 310 + variant * 29
        + (kind === "airfield_grass" ? 0 : kind === "airfield_worn_track" ? 70 : 140);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let c;
            if (kind === "airfield_grass") {
                c = paint_grass_pixel(x, y, size, seed);
            } else if (kind === "airfield_worn_track") {
                c = paint_track_pixel(x, y, size, seed);
            } else {
                c = paint_gravel_pixel(x, y, size, seed);
            }
            canvas.set(x, y, c, 255);
        }
    }
    if (kind === "airfield_grass") {
        const tufts = 110 + variant * 8;
        for (let i = 0; i < tufts; i++) {
            const x = hash2(i, 3, seed) * size;
            const y = hash2(i, 7, seed) * size;
            stamp_grass_tuft(canvas, x, y, seed + i, size);
        }
        for (let i = 0; i < 7; i++) {
            const px = hash2(i, 4, seed + 30) * size;
            const py = hash2(i, 8, seed + 30) * size;
            const rad = 7 + hash2(i, 12, seed + 30) * 8;
            for (let oy = -Math.ceil(rad); oy <= Math.ceil(rad); oy++) {
                for (let ox = -Math.ceil(rad); ox <= Math.ceil(rad); ox++) {
                    const d = Math.hypot(ox, oy) / rad;
                    if (d > 1) {
                        continue;
                    }
                    wrap_blend(canvas, Math.round(px + ox), Math.round(py + oy), [126, 106, 70], Math.round((1 - d) * 90));
                }
            }
        }
    } else if (kind === "airfield_worn_track") {
        for (let i = 0; i < 28; i++) {
            const side = hash2(i, 2, seed) > 0.5 ? 1 : 0;
            const x = side ? size - 4 - hash2(i, 4, seed) * 28 : 4 + hash2(i, 4, seed) * 28;
            const y = hash2(i, 8, seed) * size;
            stamp_grass_tuft(canvas, x, y, seed + 50 + i, size);
        }
        for (let i = 0; i < 18; i++) {
            const x = size * 0.30 + hash2(i, 5, seed + 2) * size * 0.40;
            const y = hash2(i, 9, seed + 2) * size;
            const len = 10 + hash2(i, 11, seed) * 18;
            const ang = (hash2(i, 13, seed) - 0.5) * 0.7;
            for (let t = 0; t < len; t++) {
                wrap_blend(
                    canvas,
                    Math.round(x + Math.sin(ang) * t),
                    Math.round(y + t),
                    [72, 56, 38],
                    90,
                );
            }
        }
    } else {
        const pebbles = 520 + variant * 30;
        for (let i = 0; i < pebbles; i++) {
            const x = Math.floor(hash2(i, 3, seed) * size);
            const y = Math.floor(hash2(i, 7, seed) * size);
            const rad = 1.1 + hash2(i, 11, seed) * 2.4;
            stamp_pebble(canvas, x, y, rad, hash2(i, 13, seed), size);
        }
        for (let i = 0; i < 28; i++) {
            const x = Math.floor(hash2(i, 5, seed + 4) * size);
            const y = Math.floor(hash2(i, 9, seed + 4) * size);
            stamp_pebble(canvas, x, y, 3.2 + hash2(i, 15, seed) * 1.6, hash2(i, 17, seed), size);
        }
    }
    return { canvas, size };
}

function write_pair(name, pair) {
    write_png(path.join(OUT_DIR, name + "_outside.png"), pair.outside);
    write_png(path.join(OUT_DIR, name + "_inside.png"), pair.inside);
    console.log(name, pair.size + "x" + pair.size);
}

function write_single(name, canvas, use_paeth = false) {
    write_png(path.join(OUT_DIR, name + ".png"), canvas, use_paeth);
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
    write_pair("soviet_log_shelter", generate_soviet_log_shelter());

    const fighter = generate_revetment(17, 14, 3.2, 201);
    write_single("revetment_fighter", fighter.canvas);
    const twin = generate_revetment(30, 27, 3.6, 202);
    write_single("revetment_twin", twin.canvas);
    write_single("camo_net", generate_camo_net().canvas);
    write_single("landing_t", generate_landing_t().canvas);
    write_single("windsock", generate_windsock().canvas);
    write_single("flak_pit_light", generate_flak_pit(6, false, 211).canvas);
    write_single("flak_pit_heavy", generate_flak_pit(10, true, 212).canvas);
    const trench = generate_slit_trench();
    write_single("slit_trench", trench.canvas);
    write_single("barbed_wire_fence", generate_barbed_wire_fence().canvas);
    for (const kind of ["airfield_grass", "airfield_worn_track", "airfield_gravel"]) {
        for (let variant = 0; variant < GROUND_VARIANTS.length; variant++) {
            write_single(kind + GROUND_VARIANTS[variant], generate_ground_tile(kind, variant).canvas, true);
        }
    }
}

main();
