/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : 1x farm sprite sheet plus a generated multi-town overview.
 *
 *   npm run build && node ts_build/code/tools/render_farm_preview.js
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import * as map_generator from "../engine/map_generator.js";
import * as random from "../ts_compat/random.js";
import {
    FENCE_LENGTH,
    FIELD_TILE_SIZE,
    FIELD_TILE_STEP,
    is_field_identity,
} from "../engine/farm_identities.js";
import {
    wooden_fence_rotation_for_edge,
    wooden_fence_world_axis,
} from "../engine/farm_fields.js";

type Img = { w: number; h: number; rgba: Buffer };

const GROUND = [128, 102, 77];
const OUT = "/opt/cursor/artifacts/farmers_fields_preview.png";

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
    let palette: Buffer | null = null;
    let trns: Buffer | null = null;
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
        } else if (type === "PLTE") {
            palette = Buffer.from(data);
        } else if (type === "tRNS") {
            trns = Buffer.from(data);
        } else if (type === "IDAT") {
            idats.push(Buffer.from(data));
        } else if (type === "IEND") {
            break;
        }
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const bpp = color === 6 ? 4 : color === 2 ? 3 : 1;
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
        } else if (color === 2) {
            rgba[i * 4] = pixels[i * 3];
            rgba[i * 4 + 1] = pixels[i * 3 + 1];
            rgba[i * 4 + 2] = pixels[i * 3 + 2];
            rgba[i * 4 + 3] = 255;
        } else if (color === 3 && palette !== null) {
            const idx = pixels[i];
            rgba[i * 4] = palette[idx * 3];
            rgba[i * 4 + 1] = palette[idx * 3 + 1];
            rgba[i * 4 + 2] = palette[idx * 3 + 2];
            rgba[i * 4 + 3] = trns !== null && idx < trns.length ? trns[idx] : 255;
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
    // Match pygame.transform.rotozoom(+rotation): CCW in y-down space.
    // A +X sprite axis maps to [cos(rotation), -sin(rotation)].
    const rad = rotation * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = src.w / 2;
    const hh = src.h / 2;
    const corners = [
        [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
    ];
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

function make_t34(): Img {
    // T-34-76 is about 21.9 ft long and 9.8 ft wide at 8.06 px/ft.
    const w = 176;
    const h = 80;
    const img: Img = { w: w, h: h, rgba: Buffer.alloc(w * h * 4) };
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const hull = x >= 10 && x <= 158 && y >= 12 && y <= 68;
            const track_l = x >= 8 && x <= 162 && y >= 8 && y <= 18;
            const track_r = x >= 8 && x <= 162 && y >= 62 && y <= 72;
            const turret = (x - 78) * (x - 78) + (y - 40) * (y - 40) <= 22 * 22;
            const gun = x >= 96 && x <= 168 && y >= 37 && y <= 43;
            if (gun) {
                img.rgba[i] = 62;
                img.rgba[i + 1] = 68;
                img.rgba[i + 2] = 52;
                img.rgba[i + 3] = 255;
            } else if (turret) {
                img.rgba[i] = 78;
                img.rgba[i + 1] = 86;
                img.rgba[i + 2] = 62;
                img.rgba[i + 3] = 255;
            } else if (track_l || track_r) {
                img.rgba[i] = 48;
                img.rgba[i + 1] = 46;
                img.rgba[i + 2] = 40;
                img.rgba[i + 3] = 255;
            } else if (hull) {
                img.rgba[i] = 86;
                img.rgba[i + 1] = 92;
                img.rgba[i + 2] = 64;
                img.rgba[i + 3] = 255;
            }
        }
    }
    return img;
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
            return null;
        }
        cache[name] = decode_png(p);
        return cache[name];
    };
}

function image_name(identity: string): string {
    if (
        identity === "wooden_cottage" || identity === "village_house"
        || identity === "barn" || identity === "townhouse_l"
        || identity === "village_church" || identity === "ruined_house"
        || identity === "factory_hall" || identity === "machine_shop"
        || identity === "freight_depot" || identity === "grain_mill"
        || identity === "ruined_factory"
    ) {
        return identity + "_outside";
    }
    return identity;
}

function render_closeup(dest: Img, sprite: (name: string) => Img | null): void {
    const fields = ["field_plowed", "field_stubble", "field_pasture"];
    for (let i = 0; i < fields.length; i++) {
        const img = sprite(fields[i]);
        if (img === null) {
            continue;
        }
        const x = 280 + i * 500;
        blit_rotated(dest, img, x, 280, 0, 1);
        blit_rotated(dest, img, x + FIELD_TILE_STEP, 280, 0, 1);
        blit_rotated(dest, img, x, 280 + FIELD_TILE_STEP, 0, 1);
        blit_rotated(dest, img, x + FIELD_TILE_STEP, 280 + FIELD_TILE_STEP, 0, 1);
    }
    const fence = sprite("wooden_fence");
    if (fence !== null) {
        for (let i = 0; i < 6; i++) {
            blit_rotated(dest, fence, 180 + i * FENCE_LENGTH, 820, 0, 1);
        }
        for (let i = 0; i < 4; i++) {
            blit_rotated(dest, fence, 980, 180 + i * FENCE_LENGTH, 90, 1);
        }
    }
    const hay = sprite("haystack");
    if (hay !== null) {
        blit_rotated(dest, hay, 860, 360, 12, 1);
        blit_rotated(dest, hay, 980, 470, 40, 1);
        blit_rotated(dest, hay, 900, 560, 80, 1);
    }
    const birch = sprite("betula_pendula");
    const pine = sprite("pinus_sylvestris");
    if (birch !== null) {
        blit_rotated(dest, birch, 70, 180, 20, 1);
        blit_rotated(dest, birch, 70, 310, 80, 1);
        blit_rotated(dest, birch, 70, 440, 140, 1);
    }
    if (pine !== null) {
        blit_rotated(dest, pine, 70, 580, 10, 1);
        blit_rotated(dest, pine, 70, 720, 200, 1);
    }
    blit_rotated(dest, make_t34(), 1280, 820, 18, 1);
}

function render_overview(
    dest: Img, panel_y: number, panel_h: number,
    sprite: (name: string) => Img | null
): void {
    random.seed(19);
    const map_objects = map_generator.generate_map(["town", "town", "town"]);
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;
    for (let i = 0; i < map_objects.length; i++) {
        const id = map_objects[i].world_builder_identity;
        if (id !== "world_area_town") {
            continue;
        }
        const x = map_objects[i].world_coords[0];
        const y = map_objects[i].world_coords[1];
        if (x < min_x) min_x = x;
        if (x > max_x) max_x = x;
        if (y < min_y) min_y = y;
        if (y > max_y) max_y = y;
    }
    const pad = 4800;
    min_x -= pad;
    max_x += pad;
    min_y -= pad;
    max_y += pad;
    const span_x = Math.max(1, max_x - min_x);
    const span_y = Math.max(1, max_y - min_y);
    const scale = Math.min((dest.w - 24) / span_x, (panel_h - 24) / span_y);
    const origin_x = (min_x + max_x) / 2;
    const origin_y = (min_y + max_y) / 2;
    const cx = dest.w / 2;
    const cy = panel_y + panel_h / 2;

    const order: string[] = [
        "field_plowed", "field_stubble", "field_pasture",
        "forest_floor", "forest_duff", "meadow_patch",
        "grass_tuft", "low_scrub",
        "main_road", "main_road_t", "main_road_cross", "main_road_end",
        "dirt_road", "dirt_road_t", "dirt_road_cross", "dirt_road_end", "dirt_road_join",
        "country_track", "country_track_t", "country_track_cross", "country_track_end",
        "country_track_join",
        "wooden_fence", "haystack",
        "wooden_cottage", "village_house", "barn",
        "townhouse_l", "village_church", "ruined_house",
        "factory_hall", "machine_shop", "freight_depot",
        "grain_mill", "ruined_factory",
        "betula_pendula", "populus_tremula", "pinus_sylvestris", "picea_abies",
        "abies_alba", "quercus_robur", "quercus_robur_dead", "pinus_sylvestris_dead",
    ];
    for (let pass = 0; pass < order.length; pass++) {
        const want = order[pass];
        for (let i = 0; i < map_objects.length; i++) {
            const obj = map_objects[i];
            if (obj.world_builder_identity !== want) {
                continue;
            }
            const img = sprite(image_name(want));
            if (img === null) {
                continue;
            }
            const sx = cx + (obj.world_coords[0] - origin_x) * scale;
            const sy = cy + (obj.world_coords[1] - origin_y) * scale;
            if (sx < -40 || sx > dest.w + 40 || sy < panel_y - 40 || sy > panel_y + panel_h + 40) {
                continue;
            }
            blit_rotated(dest, img, sx, sy, obj.rotation, scale);
        }
    }
}

function render_fence_preview(sprite: (name: string) => Img | null): void {
    const dest: Img = {
        w: 1180,
        h: 1040,
        rgba: Buffer.alloc(1180 * 1040 * 4),
    };
    fill_ground(dest);
    const field = sprite("field_stubble");
    const fence = sprite("wooden_fence");
    const origin_x = 220;
    const origin_y = 200;
    const field_bottom = origin_y + FIELD_TILE_STEP + FIELD_TILE_SIZE / 2;
    const field_right = origin_x + FIELD_TILE_STEP + FIELD_TILE_SIZE / 2;
    if (field !== null) {
        for (let iy = 0; iy < 2; iy++) {
            for (let ix = 0; ix < 2; ix++) {
                blit_rotated(
                    dest, field,
                    origin_x + ix * FIELD_TILE_STEP,
                    origin_y + iy * FIELD_TILE_STEP,
                    0, 1
                );
            }
        }
    }
    if (fence !== null) {
        const plot_rotation = 0;
        // At plot rotation 0, local_to_world puts edges 1/3 along world X
        // and edges 0/2 along world Y.
        const south_rot = wooden_fence_rotation_for_edge(plot_rotation, 1);
        const edge_y = field_bottom + 16;
        const start_x = origin_x - FIELD_TILE_SIZE / 2;
        for (let i = 0; i < 6; i++) {
            blit_rotated(
                dest, fence,
                start_x + (i + 0.5) * FENCE_LENGTH,
                edge_y,
                south_rot, 1
            );
        }
        const east_rot = wooden_fence_rotation_for_edge(plot_rotation, 2);
        const edge_x = field_right + 16;
        const east_start_y = origin_y - FIELD_TILE_SIZE / 2;
        for (let i = 0; i < 6; i++) {
            blit_rotated(
                dest, fence,
                edge_x,
                east_start_y + (i + 0.5) * FENCE_LENGTH,
                east_rot, 1
            );
        }
        // 4x inset so the top-down rail, posts, and shadow are readable.
        blit_rotated(dest, fence, 250, 56, 0, 4);
        blit_rotated(dest, fence, 250 + FENCE_LENGTH * 4, 56, 0, 4);
        blit_rotated(dest, fence, 1040, 280, 90, 4);
    }
    blit_rotated(dest, make_t34(), 360, field_bottom + 88, 8, 1);
    const hay = sprite("haystack");
    if (hay !== null) {
        blit_rotated(dest, hay, 620, field_bottom + 94, 18, 1);
    }
    const out = "/opt/cursor/artifacts/wooden_fence_preview.png";
    fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });
    fs.writeFileSync(out, encode_png(dest));
    console.log("wrote " + out);
}

function main(): void {
    const sprite = sprite_loader();
    const dest: Img = {
        w: 1680,
        h: 2480,
        rgba: Buffer.alloc(1680 * 2480 * 4),
    };
    fill_ground(dest);
    render_closeup(dest, sprite);
    for (let y = 980; y < 996; y++) {
        for (let x = 0; x < dest.w; x++) {
            const i = (y * dest.w + x) * 4;
            dest.rgba[i] = 48;
            dest.rgba[i + 1] = 40;
            dest.rgba[i + 2] = 32;
        }
    }
    render_overview(dest, 996, 1484, sprite);
    fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });
    fs.writeFileSync(OUT, encode_png(dest));
    console.log("wrote " + OUT);
    render_fence_preview(sprite);
}

main();
