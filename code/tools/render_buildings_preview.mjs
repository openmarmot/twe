/**
 * 1x game-scale preview sheet for the first Eastern Front building batch.
 *
 *   node code/tools/render_buildings_preview.mjs
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = "/opt/cursor/artifacts/new_buildings_preview.png";
const GROUND = [128, 102, 77];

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
    const plte = chunks.find((c) => c.type === "PLTE")?.data;
    const trns = chunks.find((c) => c.type === "tRNS")?.data;
    let bpp = 4;
    if (color === 2) {
        bpp = 3;
    } else if (color === 3 || color === 0) {
        bpp = 1;
    } else if (color === 4) {
        bpp = 2;
    }
    const stride = w * bpp;
    const rows = [];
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
        rows.push(row);
        prev = row;
    }
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const di = (y * w + x) * 4;
            if (color === 6) {
                rgba[di] = rows[y][x * 4];
                rgba[di + 1] = rows[y][x * 4 + 1];
                rgba[di + 2] = rows[y][x * 4 + 2];
                rgba[di + 3] = rows[y][x * 4 + 3];
            } else if (color === 2) {
                rgba[di] = rows[y][x * 3];
                rgba[di + 1] = rows[y][x * 3 + 1];
                rgba[di + 2] = rows[y][x * 3 + 2];
                rgba[di + 3] = 255;
            } else if (color === 3) {
                const idx = rows[y][x];
                rgba[di] = plte[idx * 3];
                rgba[di + 1] = plte[idx * 3 + 1];
                rgba[di + 2] = plte[idx * 3 + 2];
                rgba[di + 3] = trns && idx < trns.length ? trns[idx] : 255;
            } else {
                rgba[di] = rows[y][x];
                rgba[di + 1] = rows[y][x];
                rgba[di + 2] = rows[y][x];
                rgba[di + 3] = 255;
            }
        }
    }
    return { w, h, rgba };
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

function write_png(file_path, w, h, rgba) {
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) {
        const row = y * (w * 4 + 1);
        raw[row] = 0;
        rgba.copy(raw, row + 1, y * w * 4, (y + 1) * w * 4);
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
    fs.mkdirSync(path.dirname(file_path), { recursive: true });
    fs.writeFileSync(file_path, png);
}

class Sheet {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.rgba = Buffer.alloc(w * h * 4);
        for (let i = 0; i < w * h; i++) {
            this.rgba[i * 4] = GROUND[0];
            this.rgba[i * 4 + 1] = GROUND[1];
            this.rgba[i * 4 + 2] = GROUND[2];
            this.rgba[i * 4 + 3] = 255;
        }
    }

    blend(x, y, r, g, b, a) {
        x = x | 0;
        y = y | 0;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) {
            return;
        }
        const i = (y * this.w + x) * 4;
        const sa = a / 255;
        const da = this.rgba[i + 3] / 255;
        const out = sa + da * (1 - sa);
        this.rgba[i] = Math.round((r * sa + this.rgba[i] * da * (1 - sa)) / out);
        this.rgba[i + 1] = Math.round((g * sa + this.rgba[i + 1] * da * (1 - sa)) / out);
        this.rgba[i + 2] = Math.round((b * sa + this.rgba[i + 2] * da * (1 - sa)) / out);
        this.rgba[i + 3] = 255;
    }

    blit(img, dx, dy, rotation = 0) {
        const rad = rotation * Math.PI / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const cx = img.w / 2;
        const cy = img.h / 2;
        const corners = [[-cx, -cy], [cx, -cy], [-cx, cy], [cx, cy]];
        let minx = Infinity;
        let miny = Infinity;
        let maxx = -Infinity;
        let maxy = -Infinity;
        for (const [x, y] of corners) {
            const rx = x * cos - y * sin;
            const ry = x * sin + y * cos;
            minx = Math.min(minx, rx);
            maxx = Math.max(maxx, rx);
            miny = Math.min(miny, ry);
            maxy = Math.max(maxy, ry);
        }
        const out_w = Math.ceil(maxx - minx);
        const out_h = Math.ceil(maxy - miny);
        for (let y = 0; y < out_h; y++) {
            for (let x = 0; x < out_w; x++) {
                const rx = minx + x + 0.5;
                const ry = miny + y + 0.5;
                const sx = rx * cos + ry * sin + cx;
                const sy = -rx * sin + ry * cos + cy;
                const ix = Math.floor(sx);
                const iy = Math.floor(sy);
                if (ix < 0 || iy < 0 || ix >= img.w || iy >= img.h) {
                    continue;
                }
                const si = (iy * img.w + ix) * 4;
                this.blend(dx + x, dy + y, img.rgba[si], img.rgba[si + 1], img.rgba[si + 2], img.rgba[si + 3]);
            }
        }
        return [out_w, out_h];
    }
}

const FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "x": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
    ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
};

function draw_text(sheet, text, x, y, scale = 2, color = [236, 228, 210]) {
    let cx = x;
    const up = text.toUpperCase();
    for (let i = 0; i < up.length; i++) {
        const glyph = FONT[up[i]] || FONT[text[i]] || FONT[" "];
        for (let gy = 0; gy < 7; gy++) {
            for (let gx = 0; gx < 5; gx++) {
                if (glyph[gy][gx] === "1") {
                    for (let sy = 0; sy < scale; sy++) {
                        for (let sx = 0; sx < scale; sx++) {
                            sheet.blend(cx + gx * scale + sx, y + gy * scale + sy, color[0], color[1], color[2], 255);
                        }
                    }
                }
            }
        }
        cx += 6 * scale;
    }
}

function load(rel) {
    return decode_png(path.join(ROOT, rel));
}

function main() {
    const buildings = [
        ["wooden_cottage", "WOODEN COTTAGE  24x18 FT"],
        ["village_house", "VILLAGE HOUSE  34x22 FT"],
        ["barn", "BARN  48x26 FT"],
        ["townhouse_l", "TOWNHOUSE L  42x36 FT"],
        ["village_church", "VILLAGE CHURCH  54x28 FT"],
        ["ruined_house", "RUINED HOUSE  32x22 FT"],
    ];
    const sprites = {};
    for (const [name] of buildings) {
        sprites[name + "_outside"] = load("code/images/" + name + "_outside.png");
        sprites[name + "_inside"] = load("code/images/" + name + "_inside.png");
    }
    sprites.square_out = load("code/images/square_building_outside.png");
    sprites.square_in = load("code/images/square_building_inside.png");
    sprites.t34 = load("code/engine/object_defs/vehicles/soviet/soviet_t34_76/images/t34_chassis.png");
    sprites.road = load("code/images/road_300.png");
    sprites.tree = load("code/images/pinus_sylvestris.png");

    const sheet = new Sheet(2600, 2920);
    draw_text(sheet, "EASTERN FRONT BUILDINGS  1X GAME SCALE", 40, 28, 3);
    draw_text(sheet, "OUTSIDE / INSIDE    SCALE: T-34 AND SQUARE BUILDING", 40, 62, 2);

    const col_x = [40, 1280];
    let col_y = [100, 100];
    for (let i = 0; i < buildings.length; i++) {
        const col = i % 2;
        const [name, label] = buildings[i];
        const out = sprites[name + "_outside"];
        const inn = sprites[name + "_inside"];
        const y = col_y[col];
        draw_text(sheet, label, col_x[col], y, 2);
        sheet.blit(out, col_x[col], y + 24);
        sheet.blit(inn, col_x[col] + 16 + out.w, y + 24);
        col_y[col] += Math.max(out.h, inn.h) + 48;
    }

    draw_text(sheet, "SQUARE BUILDING", 1280, col_y[1], 2);
    sheet.blit(sprites.square_out, 1280, col_y[1] + 24);
    sheet.blit(sprites.square_in, 1450, col_y[1] + 24);
    draw_text(sheet, "T-34 CHASSIS", 1640, col_y[1], 2);
    sheet.blit(sprites.t34, 1640, col_y[1] + 24);

    const vignette_y = 1860;
    draw_text(sheet, "STREET VILLAGE VIGNETTE", 40, vignette_y, 3);
    const road_y = vignette_y + 420;
    for (let i = 0; i < 8; i++) {
        sheet.blit(sprites.road, 80 + i * 300, road_y, 90);
    }
    sheet.blit(sprites["wooden_cottage_outside"], 90, road_y - 270);
    sheet.blit(sprites.tree, 340, road_y - 200);
    sheet.blit(sprites["village_house_outside"], 500, road_y - 320);
    sheet.blit(sprites["townhouse_l_outside"], 860, road_y - 400);
    sheet.blit(sprites.tree, 1280, road_y - 210);
    sheet.blit(sprites["village_church_outside"], 1450, road_y - 470);
    sheet.blit(sprites.tree, 1980, road_y - 200);
    sheet.blit(sprites["barn_outside"], 90, road_y + 160);
    sheet.blit(sprites["ruined_house_outside"], 580, road_y + 180);
    sheet.blit(sprites.tree, 920, road_y + 190);
    sheet.blit(sprites.t34, 1680, road_y + 10, 90);

    write_png(OUT, sheet.w, sheet.h, sheet.rgba);
    console.log("wrote", OUT, sheet.w + "x" + sheet.h);
}

main();
