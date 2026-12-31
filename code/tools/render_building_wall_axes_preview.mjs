/**
 * Overlay each village/industrial building sprite with its wall circles.
 *
 *   node code/tools/render_building_wall_axes_preview.mjs before
 *   node code/tools/render_building_wall_axes_preview.mjs after
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import { World } from "../../ts_build/code/engine/world.js";
import * as math_2d from "../../ts_build/code/engine/math_2d.js";
import * as world_builder from "../../ts_build/code/engine/world_builder.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const GROUND = [46, 52, 42];
const BUILDINGS = [
    "barn",
    "factory_hall",
    "freight_depot",
    "grain_mill",
    "hangar",
    "machine_shop",
    "ruined_factory",
    "ruined_house",
    "townhouse_l",
    "village_church",
    "village_house",
    "wooden_cottage",
];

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
    let offset = 8;
    const idats = [];
    let w = 0;
    let h = 0;
    while (offset < buf.length) {
        const len = buf.readUInt32BE(offset);
        const type = buf.toString("ascii", offset + 4, offset + 8);
        if (type === "IHDR") {
            w = buf.readUInt32BE(offset + 8);
            h = buf.readUInt32BE(offset + 12);
        } else if (type === "IDAT") {
            idats.push(buf.subarray(offset + 8, offset + 8 + len));
        }
        offset += 12 + len;
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const stride = w * 4;
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        const filter = raw[y * (stride + 1)];
        const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let i = 0; i < stride; i++) {
            const left = i >= 4 ? rgba[y * stride + i - 4] : 0;
            const up = y > 0 ? rgba[(y - 1) * stride + i] : 0;
            const ul = (y > 0 && i >= 4) ? rgba[(y - 1) * stride + i - 4] : 0;
            let v = src[i];
            if (filter === 1) {
                v = (v + left) & 255;
            } else if (filter === 2) {
                v = (v + up) & 255;
            } else if (filter === 3) {
                v = (v + Math.floor((left + up) / 2)) & 255;
            } else if (filter === 4) {
                v = (v + paeth(left, up, ul)) & 255;
            }
            rgba[y * stride + i] = v;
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
        if (out <= 0) {
            return;
        }
        this.rgba[i] = Math.round((r * sa + this.rgba[i] * da * (1 - sa)) / out);
        this.rgba[i + 1] = Math.round((g * sa + this.rgba[i + 1] * da * (1 - sa)) / out);
        this.rgba[i + 2] = Math.round((b * sa + this.rgba[i + 2] * da * (1 - sa)) / out);
        this.rgba[i + 3] = 255;
    }

    blit(img, dx, dy) {
        for (let y = 0; y < img.h; y++) {
            for (let x = 0; x < img.w; x++) {
                const si = (y * img.w + x) * 4;
                this.blend(dx + x, dy + y, img.rgba[si], img.rgba[si + 1], img.rgba[si + 2], img.rgba[si + 3]);
            }
        }
    }

    circle(cx, cy, radius, r, g, b, a) {
        const minx = Math.floor(cx - radius - 1);
        const maxx = Math.ceil(cx + radius + 1);
        const miny = Math.floor(cy - radius - 1);
        const maxy = Math.ceil(cy + radius + 1);
        for (let y = miny; y <= maxy; y++) {
            for (let x = minx; x <= maxx; x++) {
                const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
                if (d <= radius) {
                    this.blend(x, y, r, g, b, a);
                }
            }
        }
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
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

function draw_text(sheet, text, x, y, scale = 2, color = [236, 228, 210]) {
    let cx = x;
    const up = text.toUpperCase();
    for (let i = 0; i < up.length; i++) {
        const glyph = FONT[up[i]] || FONT[" "];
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

function main() {
    const label = (process.argv[2] || "after").toLowerCase();
    const world = new World();
    const cell = 860;
    const cols = 4;
    const rows = 3;
    const sheet = new Sheet(cols * cell, 70 + rows * cell);
    draw_text(sheet, "BUILDING WALL CIRCLES  " + label.toUpperCase() + "  ROTATION 0", 24, 22, 3);

    for (let i = 0; i < BUILDINGS.length; i++) {
        const identity = BUILDINGS[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const origin_x = col * cell;
        const origin_y = 70 + row * cell;
        const img = decode_png(path.join(ROOT, "code", "images", identity + "_outside.png"));
        const obj = world_builder.spawn_object(world, [0, 0], identity, false);
        obj.rotation_angle = 0;
        const dx = origin_x + Math.floor((cell - img.w) / 2);
        const dy = origin_y + 28 + Math.floor((cell - 40 - img.h) / 2);
        sheet.blit(img, dx, dy);
        const cx = dx + img.w / 2;
        const cy = dy + img.h / 2;
        for (let c = 0; c < obj.bounding_circles.length; c++) {
            const circle = obj.bounding_circles[c];
            const world_pos = math_2d.calculate_relative_position(
                obj.world_coords,
                obj.rotation_angle,
                circle[0],
            );
            sheet.circle(cx + world_pos[0], cy + world_pos[1], circle[1], 220, 48, 48, 110);
        }
        draw_text(sheet, identity.replaceAll("_", " "), origin_x + 16, origin_y + 8, 2);
    }

    const out = path.join(ROOT, "screenshots", "building_wall_axes_" + label + ".png");
    write_png(out, sheet.w, sheet.h, sheet.rgba);
    console.log("wrote", out, sheet.w + "x" + sheet.h);
}

main();
