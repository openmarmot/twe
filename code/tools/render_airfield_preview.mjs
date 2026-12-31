/**
 * 1x game-scale preview sheet for the Eastern Front airfield object batch.
 *
 *   node code/tools/render_airfield_preview.mjs
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = "/opt/cursor/artifacts/airfield_objects_preview.png";
const OUT_ZOOM = "/opt/cursor/artifacts/airfield_props_preview_2x.png";
const OUT_VIGNETTE = "/opt/cursor/artifacts/airfield_vignette_preview.png";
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

    blit_scaled(img, dx, dy, scale) {
        for (let y = 0; y < img.h; y++) {
            for (let x = 0; x < img.w; x++) {
                const si = (y * img.w + x) * 4;
                for (let sy = 0; sy < scale; sy++) {
                    for (let sx = 0; sx < scale; sx++) {
                        this.blend(
                            dx + x * scale + sx,
                            dy + y * scale + sy,
                            img.rgba[si],
                            img.rgba[si + 1],
                            img.rgba[si + 2],
                            img.rgba[si + 3],
                        );
                    }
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

function tile_fill(sheet, img, x0, y0, cols, rows) {
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            sheet.blit(img, x0 + col * img.w, y0 + row * img.h);
        }
    }
}

function main() {
    const buildings = [
        ["field_hangar_wooden", "WOODEN FIELD HANGAR  45x30 M"],
        ["tent_hangar", "TENT HANGAR  22x18 M"],
        ["hangar_camo", "CAMOUFLAGED HANGAR  SAME AS HANGAR"],
        ["wooden_barracks_hut", "WOODEN BARRACKS HUT  30x8.1 M"],
        ["flight_control_hut", "FLIGHT CONTROL HUT  12x9 M"],
        ["control_building_brick", "BRICK CONTROL BUILDING  20x12 M"],
        ["turf_dugout", "TURF DUGOUT  8x5 M"],
    ];
    const props = [
        ["revetment_fighter", "FIGHTER REVETMENT  17x14 M INTERIOR"],
        ["revetment_twin", "TWIN REVETMENT  30x27 M INTERIOR"],
        ["camo_net", "CAMO NET  15x12 M"],
        ["soviet_log_shelter", "SOVIET LOG SHELTER  15x13 M"],
        ["flak_pit_light", "LIGHT FLAK PIT  6 M INNER"],
        ["flak_pit_heavy", "HEAVY FLAK PIT  10 M INNER"],
        ["fuel_drum_dump", "FUEL DRUM DUMP"],
        ["bomb_crate_dump", "BOMB CRATE DUMP"],
        ["landing_t", "LANDING T  10 M"],
        ["windsock", "WINDSOCK"],
        ["slit_trench", "SLIT TRENCH"],
        ["barbed_wire_fence", "BARBED WIRE FENCE"],
        ["airfield_grass", "AIRFIELD GRASS TILE"],
        ["airfield_worn_track", "WORN TRACK TILE"],
        ["airfield_gravel", "AIRFIELD GRAVEL TILE"],
    ];
    const sprites = {};
    for (const [name] of buildings) {
        sprites[name + "_outside"] = load("code/images/" + name + "_outside.png");
        sprites[name + "_inside"] = load("code/images/" + name + "_inside.png");
    }
    for (const [name] of props) {
        sprites[name] = load("code/images/" + name + ".png");
    }
    sprites.hangar_outside = load("code/images/hangar_outside.png");
    sprites.t34 = load("code/engine/object_defs/vehicles/soviet/soviet_t34_76/images/t34_chassis.png");
    sprites.tree = load("code/images/pinus_sylvestris.png");
    sprites.barrel = load("code/images/barrel.png");
    sprites.crate = load("code/images/crate.png");

    const sheet = new Sheet(3600, 10000);
    draw_text(sheet, "EASTERN FRONT AIRFIELD OBJECTS  1X GAME SCALE", 40, 28, 3);
    draw_text(sheet, "OUTSIDE / INSIDE    SCALE: T-34 CHASSIS AND EXISTING HANGAR", 40, 62, 2);

    let y = 100;
    for (let i = 0; i < buildings.length; i++) {
        const [name, label] = buildings[i];
        const out = sprites[name + "_outside"];
        const inn = sprites[name + "_inside"];
        draw_text(sheet, label, 40, y, 2);
        sheet.blit(out, 40, y + 24);
        sheet.blit(inn, 56 + out.w, y + 24);
        y += Math.max(out.h, inn.h) + 48;
    }

    draw_text(sheet, "EXISTING HANGAR", 40, y, 2);
    sheet.blit(sprites.hangar_outside, 40, y + 24);
    draw_text(sheet, "T-34 CHASSIS", 880, y, 2);
    sheet.blit(sprites.t34, 880, y + 24);
    y += sprites.hangar_outside.h + 56;

    let px = 40;
    let py = y;
    let prop_row_h = 0;
    for (let i = 0; i < props.length; i++) {
        const [name, label] = props[i];
        const img = sprites[name];
        if (px + img.w > 3520) {
            px = 40;
            py += prop_row_h + 48;
            prop_row_h = 0;
        }
        draw_text(sheet, label, px, py, 2);
        sheet.blit(img, px, py + 24);
        px += img.w + 36;
        prop_row_h = Math.max(prop_row_h, img.h + 24);
    }
    y = py + prop_row_h + 56;

    draw_text(sheet, "LUFTWAFFE FORWARD FIELD CORNER", 40, y, 3);
    y += 36;
    tile_fill(sheet, sprites.airfield_grass, 40, y, 28, 17);
    for (let i = 0; i < 12; i++) {
        sheet.blit(sprites.airfield_worn_track, 200 + i * 80, y + 1040);
    }
    sheet.blit(sprites.tree, 80, y + 40);
    sheet.blit(sprites.tree, 200, y + 20);
    sheet.blit(sprites.tree, 320, y + 50);
    sheet.blit(sprites.tree, 130, y + 150);
    sheet.blit(sprites["revetment_fighter"], 80, y + 220);
    sheet.blit(sprites.camo_net, 160, y + 280);
    sheet.blit(sprites["revetment_fighter"], 760, y + 220);
    sheet.blit(sprites.camo_net, 840, y + 280);
    sheet.blit(sprites["flight_control_hut_outside"], 1520, y + 80);
    sheet.blit(sprites.landing_t, 1600, y + 420);
    sheet.blit(sprites.windsock, 1900, y + 460);
    sheet.blit(sprites.fuel_drum_dump, 1520, y + 700);
    sheet.blit(sprites.bomb_crate_dump, 2000, y + 720);
    sheet.blit(sprites.flak_pit_light, 80, y + 980);
    sheet.blit(sprites.t34, 440, y + 1040, 20);
    sheet.blit(sprites.barrel, 1940, y + 980);
    sheet.blit(sprites.crate, 2180, y + 980);
    y += 17 * 80 + 40;
    write_png(OUT, sheet.w, sheet.h, sheet.rgba);
    console.log("wrote", OUT, sheet.w + "x" + sheet.h, "content_h", y);

    const vignette = new Sheet(2400, 1500);
    draw_text(vignette, "LUFTWAFFE FORWARD FIELD CORNER", 40, 24, 3);
    const vx = 40;
    const vy = 64;
    tile_fill(vignette, sprites.airfield_grass, vx, vy, 28, 17);
    for (let i = 0; i < 12; i++) {
        vignette.blit(sprites.airfield_worn_track, vx + 160 + i * 80, vy + 1040);
    }
    vignette.blit(sprites.tree, vx + 40, vy + 40);
    vignette.blit(sprites.tree, vx + 160, vy + 20);
    vignette.blit(sprites.tree, vx + 280, vy + 50);
    vignette.blit(sprites.tree, vx + 90, vy + 150);
    vignette.blit(sprites["revetment_fighter"], vx + 40, vy + 220);
    vignette.blit(sprites.camo_net, vx + 120, vy + 280);
    vignette.blit(sprites["revetment_fighter"], vx + 720, vy + 220);
    vignette.blit(sprites.camo_net, vx + 800, vy + 280);
    vignette.blit(sprites["flight_control_hut_outside"], vx + 1480, vy + 80);
    vignette.blit(sprites.landing_t, vx + 1560, vy + 420);
    vignette.blit(sprites.windsock, vx + 1860, vy + 460);
    vignette.blit(sprites.fuel_drum_dump, vx + 1480, vy + 700);
    vignette.blit(sprites.bomb_crate_dump, vx + 1960, vy + 720);
    vignette.blit(sprites.flak_pit_light, vx + 40, vy + 980);
    vignette.blit(sprites.t34, vx + 400, vy + 1040, 20);
    vignette.blit(sprites.barrel, vx + 1900, vy + 980);
    vignette.blit(sprites.crate, vx + 2140, vy + 980);
    write_png(OUT_VIGNETTE, vignette.w, vignette.h, vignette.rgba);
    console.log("wrote", OUT_VIGNETTE, vignette.w + "x" + vignette.h);

    const zoom_items = [
        ["landing_t", "LANDING T"],
        ["windsock", "WINDSOCK"],
        ["barbed_wire_fence", "BARBED WIRE"],
        ["slit_trench", "SLIT TRENCH"],
        ["camo_net", "CAMO NET"],
        ["flak_pit_light", "LIGHT FLAK PIT"],
        ["turf_dugout_outside", "TURF DUGOUT"],
        ["airfield_grass", "GRASS TILE"],
        ["airfield_worn_track", "TRACK TILE"],
        ["airfield_gravel", "GRAVEL TILE"],
    ];
    sprites.turf_dugout_outside = load("code/images/turf_dugout_outside.png");
    const zoom = new Sheet(2200, 2800);
    draw_text(zoom, "AIRFIELD SMALL PROPS  2X CROP", 40, 28, 3);
    let zy = 80;
    let zx = 40;
    let row_h = 0;
    for (let i = 0; i < zoom_items.length; i++) {
        const [name, label] = zoom_items[i];
        const img = sprites[name];
        const zw = img.w * 2;
        const zh = img.h * 2;
        if (zx + zw > 2140) {
            zx = 40;
            zy += row_h + 48;
            row_h = 0;
        }
        draw_text(zoom, label, zx, zy, 2);
        zoom.blit_scaled(img, zx, zy + 24, 2);
        zx += zw + 40;
        row_h = Math.max(row_h, zh + 24);
    }
    write_png(OUT_ZOOM, zoom.w, zoom.h, zoom.rgba);
    console.log("wrote", OUT_ZOOM, zoom.w + "x" + zoom.h);
}

main();
