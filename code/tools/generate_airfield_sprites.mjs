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

function paint_camo_on_roof(src) {
    const out = new Canvas(src.w, src.h);
    const cx = src.w / 2;
    const cy = src.h / 2;
    for (let y = 0; y < src.h; y++) {
        for (let x = 0; x < src.w; x++) {
            const p = src.get(x, y);
            if (p[3] < 8) {
                continue;
            }
            let rgb = [p[0], p[1], p[2]];
            const roof = Math.abs(x + 0.5 - cx) < 372 && Math.abs(y + 0.5 - cy) < 214;
            if (roof) {
                const wx = x + (fbm(x * 0.018, y * 0.018, 41, 3) - 0.5) * 46;
                const wy = y + (fbm(x * 0.018, y * 0.018, 42, 3) - 0.5) * 46;
                const n1 = fbm(wx * 0.011, wy * 0.013, 43, 4);
                const n2 = fbm(wx * 0.016, wy * 0.014, 47, 3);
                const n3 = fbm(wx * 0.021, wy * 0.019, 53, 3);
                if (n1 > 0.54) {
                    rgb = mix([46, 62, 38], [70, 86, 48], n3);
                } else if (n2 > 0.50) {
                    rgb = mix([92, 70, 42], [118, 90, 54], n3);
                } else if (n3 > 0.62) {
                    rgb = mix(rgb, [58, 56, 40], 0.55);
                }
                const seam = ((y % 28) + 28) % 28;
                if (seam < 1.2) {
                    rgb = shade(rgb, -0.10);
                }
            }
            out.set(x, y, rgb, p[3]);
        }
    }
    return out;
}

function generate_hangar_camo() {
    const outside = paint_camo_on_roof(decode_png(path.join(OUT_DIR, "hangar_outside.png")));
    const inside = decode_png(path.join(OUT_DIR, "hangar_inside.png"));
    const cx = inside.w / 2;
    const cy = inside.h / 2;
    paint_bench(inside, cx - 210, cy - 40, 70, 12);
    paint_bench(inside, cx - 210, cy + 10, 70, 12);
    paint_crate(inside, cx + 160, cy - 50, 32, 22);
    paint_crate(inside, cx + 198, cy - 42, 26, 18);
    paint_crate(inside, cx + 150, cy + 36, 28, 20);
    paint_oil(inside, cx - 20, cy + 30, 48, 28, 88);
    inside.fill_rect(cx - 8, cy - 150, cx + 8, cy + 150, shade(PAL.concrete, -0.08), 180);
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
    const door = { x0: cx - 18, y0: r.y1 - wall_t - 1, x1: cx + 18, y1: r.y1 + 1 };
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
            canvas.set(x, y, edge < meters(1.3) ? earth_tex(x, y, 101) : dirt_floor(x, y, 102), 255);
        }
    }
    if (kind === "fuel") {
        const drum_r = meters(0.29);
        for (let i = 0; i < 34; i++) {
            const x = r.x0 + meters(2.0) + hash2(i, 1, 103) * (w - meters(4.2));
            const y = r.y0 + meters(1.8) + hash2(i, 2, 103) * (h - meters(3.8));
            const fallen = hash2(i, 3, 103) > 0.82;
            const rust = hash2(i, 4, 103) > 0.55;
            const col = rust ? PAL.drum_rust : PAL.drum;
            if (fallen) {
                canvas.fill_rect(x, y, x + drum_r * 2.4, y + drum_r * 1.3, col, 255);
                canvas.fill_circle(x, y + drum_r * 0.65, drum_r * 0.7, shade(col, 0.1), 255);
            } else {
                canvas.fill_circle(x, y, drum_r + 1.1, PAL.shadow, 70);
                canvas.fill_circle(x, y, drum_r, col, 255);
                canvas.fill_circle(x, y, drum_r * 0.42, shade(col, 0.12), 255);
            }
        }
        paint_oil(canvas, cx - 10, cy + 8, 40, 24, 104);
        paint_oil(canvas, cx + 28, cy - 12, 26, 16, 105);
    } else {
        for (let i = 0; i < 12; i++) {
            const x = r.x0 + meters(1.8) + (i % 4) * meters(1.8) + hash2(i, 1, 106) * 6;
            const y = r.y0 + meters(1.8) + Math.floor(i / 4) * meters(1.7);
            paint_crate(canvas, x, y, meters(1.35), meters(0.85));
        }
        function bomb(bx, by, len) {
            const body = [62, 70, 54];
            canvas.fill_rect(bx, by - 6.2, bx + len * 0.70, by + 6.2, body, 255);
            canvas.fill_circle(bx + len * 0.70, by, 6.4, body, 255);
            canvas.fill_circle(bx + len * 0.82, by, 3.4, shade(body, 0.12), 255);
            canvas.fill_rect(bx - 8, by - 9.5, bx + 3, by - 3.4, PAL.iron, 255);
            canvas.fill_rect(bx - 8, by + 3.4, bx + 3, by + 9.5, PAL.iron, 255);
            canvas.fill_rect(bx + len * 0.30, by - 7.2, bx + len * 0.38, by + 7.2, [168, 148, 62], 255);
            canvas.fill_rect(bx + 4, by - 2.2, bx + len * 0.55, by - 0.6, shade(body, 0.16), 255);
        }
        function trolley(tx, ty) {
            canvas.fill_rect(tx, ty - 5, tx + meters(2.6), ty + 5, PAL.iron, 255);
            canvas.fill_rect(tx + 3, ty - 3.2, tx + meters(2.6) - 3, ty + 3.2, PAL.steel, 255);
            canvas.fill_circle(tx + 6, ty - 7, 4.2, [36, 36, 38], 255);
            canvas.fill_circle(tx + 6, ty + 7, 4.2, [36, 36, 38], 255);
            canvas.fill_circle(tx + meters(2.6) - 6, ty - 7, 4.2, [36, 36, 38], 255);
            canvas.fill_circle(tx + meters(2.6) - 6, ty + 7, 4.2, [36, 36, 38], 255);
            canvas.fill_circle(tx + 6, ty - 7, 1.6, PAL.steel, 255);
            canvas.fill_circle(tx + meters(2.6) - 6, ty + 7, 1.6, PAL.steel, 255);
            bomb(tx + 12, ty, meters(2.1));
        }
        trolley(r.x0 + meters(1.8), r.y1 - meters(2.5));
        trolley(r.x0 + meters(6.4), r.y1 - meters(2.3));
        bomb(r.x0 + meters(1.8), r.y0 + meters(6.55), meters(2.0));
        bomb(r.x0 + meters(5.0), r.y0 + meters(6.85), meters(1.9));
        bomb(r.x0 + meters(8.2), r.y0 + meters(6.45), meters(1.8));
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
    for (let y = Math.floor(r.y0 + wall); y <= Math.ceil(r.y0 + h * 0.62); y++) {
        for (let x = Math.floor(r.x0 + wall); x <= Math.ceil(r.x1 - wall); x++) {
            const n = fbm(x * 0.06, y * 0.06, 114, 3);
            if (hash2(x, y, 115) < 0.18) {
                continue;
            }
            pair.outside.blend(x, y, mix(PAL.foliage, PAL.timber, n * 0.4), Math.round(120 + n * 70));
        }
    }
    for (let i = 0; i < 36; i++) {
        const x = r.x0 + wall + hash2(i, 1, 116) * (w - wall * 2);
        const y = r.y0 + wall + hash2(i, 2, 116) * (h * 0.52);
        const len = 16 + hash2(i, 3, 116) * 28;
        draw_line(pair.outside, x, y, x + len, y + (hash2(i, 4, 116) - 0.5) * 12, PAL.timber_dark, 230, 1);
        draw_line(pair.outside, x + 4, y + 2, x + len * 0.6, y + 6, PAL.timber, 180, 0);
    }
    paint_crate(pair.inside, r.x0 + 28, cy, 22, 14);
    return pair;
}

function generate_turf_dugout() {
    const w = meters(8);
    const h = meters(5);
    const size = even_canvas(Math.max(w, h) + 40);
    const pair = make_pair(size);
    const cx = size / 2;
    const cy = size / 2 - 4;
    const rx = w / 2;
    const ry = h / 2;
    const wall_t = 9;
    draw_eave_shadow(pair.outside, (x, y) => {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        return dx * dx + dy * dy <= 1.05;
    }, 8);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = (x + 0.5 - cx) / rx;
            const dy = (y + 0.5 - cy) / ry;
            const d = dx * dx + dy * dy;
            if (d > 1.05) {
                continue;
            }
            let c = d > 0.72 ? earth_tex(x, y, 122) : sod_tex(x, y, 121);
            c = shade(c, dy < 0 ? 0.07 : -0.08);
            pair.outside.set(x, y, c, 255);
        }
    }
    for (let i = 0; i < 5; i++) {
        pair.outside.fill_rect(cx - 12, cy + ry - 4 + i * 3, cx + 12, cy + ry - 2 + i * 3, shade([42, 34, 26], -i * 0.03), 255);
        pair.inside.fill_rect(cx - 12, cy + ry - 4 + i * 3, cx + 12, cy + ry - 2 + i * 3, shade([42, 34, 26], -i * 0.03), 255);
    }
    const r = rect_centered(cx, cy, w * 0.86, h * 0.78);
    const door = { x0: cx - 18, y0: r.y1 - wall_t - 1, x1: cx + 18, y1: r.y1 + 1 };
    paint_building_shell(pair.inside, r, wall_t, earth_tex, dirt_floor, 123, [door]);
    paint_bench(pair.inside, r.x0 + 16, cy - 6, 22, 7);
    return pair;
}

function generate_ground_tile(kind) {
    const size = kind === "airfield_gravel" ? 160 : 80;
    const canvas = new Canvas(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let c;
            if (kind === "airfield_grass") {
                const n = fbm_wrap(x * 0.07, y * 0.07, size * 0.07, 131, 4);
                c = mix(PAL.grass_dark, PAL.grass_light, n);
                const pass = Math.sin((y / size) * Math.PI * 2);
                c = shade(c, pass * 0.018);
                if (hash2(x, y, 132) > 0.96) {
                    c = mix(c, PAL.dirt, 0.18);
                }
            } else if (kind === "airfield_worn_track") {
                const n = fbm_wrap(x * 0.08, y * 0.06, size * 0.08, 141, 4);
                const edge = fbm_wrap(x * 0.05, y * 0.05, size * 0.05, 143, 3);
                const dirt = mix(PAL.dirt, PAL.dirt_dark, n);
                const grass = mix(PAL.grass_dark, PAL.grass, n);
                const blend = clamp((edge - 0.34) * 1.8, 0, 1);
                c = mix(grass, dirt, blend);
                const rut = fbm_wrap(x * 0.04, y * 0.11, size * 0.04, 144, 2);
                if (blend > 0.6 && rut > 0.62) {
                    c = shade(c, -0.05);
                }
            } else {
                const n = fbm_wrap(x * 0.09, y * 0.09, size * 0.09, 151, 4);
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
    write_single("fuel_drum_dump", generate_dump("fuel").canvas);
    write_single("bomb_crate_dump", generate_dump("bomb").canvas);
    const trench = generate_slit_trench();
    write_single("slit_trench", trench.canvas);
    write_single("barbed_wire_fence", generate_barbed_wire_fence().canvas);
    write_single("airfield_grass", generate_ground_tile("airfield_grass").canvas);
    write_single("airfield_worn_track", generate_ground_tile("airfield_worn_track").canvas);
    write_single("airfield_gravel", generate_ground_tile("airfield_gravel").canvas);
}

main();
