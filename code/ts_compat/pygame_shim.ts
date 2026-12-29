/**
 * Minimal pygame stand-in for graphics_2d_pygame.ts and twe.ts.
 *
 * Surfaces are HTML canvases in the browser and dimension-only objects in
 * Node (there is no canvas there, and pixel output is not tested).
 * fill_world_pattern tiles a world-locked texture when a canvas exists and
 * falls back to a flat fill in headless Node.
 * transform.rotate / rotozoom sizes follow pygame 2.6.1: rotate's general
 * case is the truncating corner bound in transform.c, multiples of 90 swap
 * width and height, and rotozoom follows SDL_gfx's half-size ceil (integer
 * width/2 before the zoom). Angle 0 rotozoom is a truncating scale with a
 * minimum of 1 pixel, which is what pygame returns.
 *
 * Not the same as pygame:
 * - Fonts are CSS "Liberation Sans"/"Arial" bold, not freesansbold.ttf.
 *   Widths and the freetype bearing (get_rect y) will differ, so menu
 *   lines can wrap at different columns.
 * - rotate / rotozoom pixels are canvas drawImage (bilinear for rotozoom,
 *   nearest for rotate and scale). The destination size matches pygame;
 *   the samples do not.
 * - Clock.tick(framerate > 0) does not SDL_Delay. The frame loop is
 *   requestAnimationFrame, which is already the vsync wait. The game's
 *   default path is vsync plus tick(0), so the delay is unused there.
 *   A virtual clock (set_virtual_ticks) does advance time, for tests.
 * - get_fps uses pygame 2.6.1's 10-frame window and float32 division.
 *   The first tick only stores the baseline and does not count.
 * - Browser auto-repeat is ignored unless key.set_repeat(delay) is called.
 *   The game does not call it, so get_pressed stays true while a key is
 *   held and KEYDOWN is posted once. After set_repeat, further KEYDOWNs
 *   are scheduled at delay/interval. That timer is not the OS repeat rate.
 * - image.load returns the preloaded surface rather than a fresh copy.
 *   rotozoom does not mutate the source.
 * - Screenshot save downloads a PNG in the browser. Node writes a PNG only
 *   when the surface has a canvas. The dev tools use that same save.
 * - draw.rect's border is a centered canvas stroke. pygame draws the
 *   border inside the rectangle. border_radius uses roundRect.
 * - draw.lines is a canvas polyline, not pygame's pixel-wide segments.
 * - freetype.SysFont is the same Liberation Sans stack as Font. It is not
 *   bold unless the caller asks. render() returns [surface, rect].
 * - display.get_driver() is "canvas" in a browser and "dummy" in Node.
 * - TEXTINPUT is the single character on keydown. IME composition is not
 *   collected. MOUSEWHEEL y is one notch, opposite DOM deltaY, and the
 *   legacy button 4/5 MOUSEBUTTONDOWN is still posted for the game.
 */

import { py_floordiv, py_int } from "./python_semantics.js";
import * as os_shim from "./os_shim.js";

// DOM globals are optional. Node typecheck does not include the DOM lib.
const G: any = globalThis;

export const __file__ = "pygame/__init__.py";

export const QUIT = 256;
export const KEYDOWN = 768;
export const TEXTINPUT = 771;
export const MOUSEMOTION = 1024;
export const MOUSEBUTTONDOWN = 1025;
export const MOUSEBUTTONUP = 1026;
export const MOUSEWHEEL = 1027;

export const FULLSCREEN = -2147483648;
export const DOUBLEBUF = 1073741824;
export const SCALED = 512;
export const RESIZABLE = 16;
// pygame.SRCALPHA. Per-pixel alpha. Canvas surfaces already have it.
export const SRCALPHA = 65536;

// SDL keymod bits. pygame.KMOD_META is the GUI pair, not a separate bit.
export const KMOD_LSHIFT = 1;
export const KMOD_RSHIFT = 2;
export const KMOD_SHIFT = 3;
export const KMOD_LCTRL = 64;
export const KMOD_RCTRL = 128;
export const KMOD_CTRL = 192;
export const KMOD_LALT = 256;
export const KMOD_RALT = 512;
export const KMOD_ALT = 768;
export const KMOD_LMETA = 1024;
export const KMOD_RMETA = 2048;
export const KMOD_META = 3072;

export const K_BACKSPACE = 8;
export const K_TAB = 9;
export const K_RETURN = 13;
export const K_ESCAPE = 27;
export const K_SPACE = 32;
export const K_MINUS = 45;
export const K_0 = 48;
export const K_1 = 49;
export const K_2 = 50;
export const K_3 = 51;
export const K_4 = 52;
export const K_5 = 53;
export const K_6 = 54;
export const K_7 = 55;
export const K_8 = 56;
export const K_9 = 57;
export const K_EQUALS = 61;
export const K_BACKQUOTE = 96;
export const K_a = 97;
export const K_b = 98;
export const K_c = 99;
export const K_d = 100;
export const K_e = 101;
export const K_f = 102;
export const K_g = 103;
export const K_h = 104;
export const K_i = 105;
export const K_j = 106;
export const K_k = 107;
export const K_l = 108;
export const K_m = 109;
export const K_n = 110;
export const K_o = 111;
export const K_p = 112;
export const K_q = 113;
export const K_r = 114;
export const K_s = 115;
export const K_t = 116;
export const K_u = 117;
export const K_v = 118;
export const K_w = 119;
export const K_x = 120;
export const K_y = 121;
export const K_z = 122;
export const K_LEFTBRACKET = 91;
export const K_RIGHTBRACKET = 93;
export const K_RIGHT = 1073741903;
export const K_LEFT = 1073741904;
export const K_DOWN = 1073741905;
export const K_UP = 1073741906;
export const K_LCTRL = 1073742048;
export const K_LSHIFT = 1073742049;
export const K_LALT = 1073742050;
export const K_LMETA = 1073742051;
export const K_RCTRL = 1073742052;
export const K_RSHIFT = 1073742053;
export const K_RALT = 1073742054;
export const K_RMETA = 1073742055;
export const K_HOME = 1073741898;
export const K_PAGEUP = 1073741899;
export const K_END = 1073741901;
export const K_PAGEDOWN = 1073741902;
export const K_KP_ENTER = 1073741912;

const CODE_TO_KEY: Record<string, number> = {
    ArrowUp: K_UP,
    ArrowDown: K_DOWN,
    ArrowLeft: K_LEFT,
    ArrowRight: K_RIGHT,
    Escape: K_ESCAPE,
    Tab: K_TAB,
    Space: K_SPACE,
    ControlLeft: K_LCTRL,
    ControlRight: K_RCTRL,
    Backquote: K_BACKQUOTE,
    Minus: K_MINUS,
    Equal: K_EQUALS,
    BracketLeft: K_LEFTBRACKET,
    BracketRight: K_RIGHTBRACKET,
    ShiftLeft: K_LSHIFT,
    ShiftRight: K_RSHIFT,
    AltLeft: K_LALT,
    AltRight: K_RALT,
    MetaLeft: K_LMETA,
    MetaRight: K_RMETA,
    Enter: K_RETURN,
    // Kept as K_RETURN. The 5c browser-key fixture maps NumpadEnter there.
    // The tools also accept K_KP_ENTER, so both values still select a row.
    NumpadEnter: K_RETURN,
    Backspace: K_BACKSPACE,
    Home: K_HOME,
    End: K_END,
    PageUp: K_PAGEUP,
    PageDown: K_PAGEDOWN,
};

const CODE_MOD: Record<string, number> = {
    ShiftLeft: KMOD_LSHIFT,
    ShiftRight: KMOD_RSHIFT,
    ControlLeft: KMOD_LCTRL,
    ControlRight: KMOD_RCTRL,
    AltLeft: KMOD_LALT,
    AltRight: KMOD_RALT,
    MetaLeft: KMOD_LMETA,
    MetaRight: KMOD_RMETA,
};

const PREVENT_CODE: Record<string, boolean> = {
    ArrowUp: true,
    ArrowDown: true,
    ArrowLeft: true,
    ArrowRight: true,
    Space: true,
    Tab: true,
    Backspace: true,
    PageUp: true,
    PageDown: true,
    Home: true,
    End: true,
};

export function browser_key_to_pygame(key: string, code: string): number | null {
    if (code.length === 4 && code.slice(0, 3) === "Key") {
        const letter = code.charCodeAt(3);
        if (letter >= 65 && letter <= 90) {
            return letter + 32;
        }
    }
    if (code.length === 6 && code.slice(0, 5) === "Digit") {
        const digit = code.charCodeAt(5);
        if (digit >= 48 && digit <= 57) {
            return digit;
        }
    }
    if (Object.prototype.hasOwnProperty.call(CODE_TO_KEY, code)) {
        return CODE_TO_KEY[code];
    }
    void key;
    return null;
}

export class Rect {
    x: number;
    y: number;
    w: number;
    h: number;

    constructor(x: number, y: number, w: number, h: number) {
        this.x = py_int(x);
        this.y = py_int(y);
        this.w = py_int(w);
        this.h = py_int(h);
    }

    get width(): number {
        return this.w;
    }

    set width(value: number) {
        this.w = py_int(value);
    }

    get height(): number {
        return this.h;
    }

    // Height grows down. top (y) stays. pygame.Rect.height does the same.
    set height(value: number) {
        this.h = py_int(value);
    }

    get left(): number {
        return this.x;
    }

    set left(value: number) {
        this.x = py_int(value);
    }

    get top(): number {
        return this.y;
    }

    set top(value: number) {
        this.y = py_int(value);
    }

    get right(): number {
        return this.x + this.w;
    }

    set right(value: number) {
        this.x = py_int(value) - this.w;
    }

    get bottom(): number {
        return this.y + this.h;
    }

    set bottom(value: number) {
        this.y = py_int(value) - this.h;
    }

    get centerx(): number {
        return this.x + py_floordiv(this.w, 2);
    }

    set centerx(value: number) {
        this.x = py_int(value) - py_floordiv(this.w, 2);
    }

    get centery(): number {
        return this.y + py_floordiv(this.h, 2);
    }

    set centery(value: number) {
        this.y = py_int(value) - py_floordiv(this.h, 2);
    }

    get center(): number[] {
        return [this.centerx, this.centery];
    }

    set center(value: number[]) {
        this.centerx = value[0];
        this.centery = value[1];
    }

    get topleft(): number[] {
        return [this.x, this.y];
    }

    set topleft(value: number[]) {
        this.x = py_int(value[0]);
        this.y = py_int(value[1]);
    }

    get size(): number[] {
        return [this.w, this.h];
    }

    set size(value: number[]) {
        this.w = py_int(value[0]);
        this.h = py_int(value[1]);
    }

    get midbottom(): number[] {
        return [this.centerx, this.bottom];
    }

    set midbottom(value: number[]) {
        this.centerx = value[0];
        this.bottom = value[1];
    }

    // pygame.Rect.collidepoint(x, y) or collidepoint((x, y)).
    // The right and bottom edges are outside, matching pygame.
    collidepoint(x: any, y?: any): boolean {
        let px = x;
        let py = y;
        if (y === undefined && x != null && typeof x !== "number") {
            px = x[0];
            py = x[1];
        }
        return px >= this.x && px < this.x + this.w && py >= this.y && py < this.y + this.h;
    }
}

function canvas_ctor(onscreen: boolean): any {
    if (onscreen && typeof G.document !== "undefined") {
        return null;
    }
    const offscreen = (globalThis as any).OffscreenCanvas;
    if (typeof offscreen === "function") {
        return offscreen;
    }
    if (typeof G.document !== "undefined") {
        return null;
    }
    return null;
}

function make_canvas(width: number, height: number, onscreen: boolean): any {
    if (width <= 0 || height <= 0) {
        return null;
    }
    if (onscreen && typeof G.document !== "undefined") {
        const canvas = G.document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }
    const Ctor = canvas_ctor(false);
    if (Ctor) {
        return new Ctor(width, height);
    }
    if (typeof G.document !== "undefined") {
        const canvas = G.document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        return canvas;
    }
    return null;
}

export function css_color(color: any): string {
    if (typeof color === "string") {
        return color;
    }
    if (Array.isArray(color)) {
        const r = color[0];
        const g = color[1];
        const b = color[2];
        if (color.length >= 4) {
            return "rgba(" + r + "," + g + "," + b + "," + (color[3] / 255) + ")";
        }
        return "rgb(" + r + "," + g + "," + b + ")";
    }
    return "#000000";
}

export class Surface {
    width: number;
    height: number;
    canvas: any;
    _ctx: any;
    _clip: Rect | null;
    _flags: number;

    constructor(size: any, height?: number) {
        this._flags = 0;
        if (Array.isArray(size)) {
            this.width = py_int(size[0]);
            this.height = py_int(size[1]);
            // pygame.Surface((w, h), flags). SRCALPHA / DOUBLEBUF.
            if (typeof height === "number") {
                this._flags = height | 0;
            }
        } else {
            this.width = py_int(size);
            this.height = py_int(height || 0);
        }
        this._clip = null;
        this.canvas = make_canvas(this.width, this.height, false);
        this._ctx = this.canvas ? this.canvas.getContext("2d", { willReadFrequently: true }) : null;
    }

    get_size(): number[] {
        return [this.width, this.height];
    }

    get_width(): number {
        return this.width;
    }

    get_height(): number {
        return this.height;
    }

    convert(): Surface {
        return this;
    }

    convert_alpha(): Surface {
        return this;
    }

    get_rect(attrs?: any): Rect {
        const rect = new Rect(0, 0, this.width, this.height);
        if (attrs) {
            const names = Object.keys(attrs);
            for (const name of names) {
                (rect as any)[name] = attrs[name];
            }
        }
        return rect;
    }

    get_opaque_bounds(alpha_min: number = 8): number[] {
        const fallback = [0, 0, Math.max(1, this.width), Math.max(1, this.height)];
        if (!this._ctx || typeof this._ctx.getImageData !== "function") {
            return fallback;
        }
        try {
            const image = this._ctx.getImageData(0, 0, this.width, this.height);
            const data = image && image.data ? image.data : null;
            if (data == null) {
                return fallback;
            }
            const w = this.width;
            const h = this.height;
            const min_alpha = Math.max(1, Number(alpha_min) || 8);
            let min_x = w;
            let min_y = h;
            let max_x = -1;
            let max_y = -1;
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const alpha = data[(y * w + x) * 4 + 3];
                    if (alpha < min_alpha) {
                        continue;
                    }
                    if (x < min_x) {
                        min_x = x;
                    }
                    if (y < min_y) {
                        min_y = y;
                    }
                    if (x > max_x) {
                        max_x = x;
                    }
                    if (y > max_y) {
                        max_y = y;
                    }
                }
            }
            if (max_x < min_x || max_y < min_y) {
                return fallback;
            }
            return [min_x, min_y, max_x - min_x + 1, max_y - min_y + 1];
        } catch (_err) {
            return fallback;
        }
    }

    set_clip(rect: Rect | null): void {
        this._clip = rect;
    }

    _clip_is_active(): boolean {
        // A missing clip, or a clip that already covers the whole surface,
        // does not change drawImage output. Callers that mutate fill/stroke/
        // font/transform still go through _use so those properties reset.
        if (!this._clip) {
            return false;
        }
        return !(
            this._clip.x <= 0
            && this._clip.y <= 0
            && this._clip.x + this._clip.w >= this.width
            && this._clip.y + this._clip.h >= this.height
        );
    }

    _use(draw: (ctx: any) => void): void {
        if (!this._ctx) {
            return;
        }
        this._ctx.save();
        if (this._clip) {
            this._ctx.beginPath();
            this._ctx.rect(this._clip.x, this._clip.y, this._clip.w, this._clip.h);
            this._clip && this._ctx.clip();
        }
        draw(this._ctx);
        this._ctx.restore();
    }

    fill(color: any): void {
        this._use((ctx) => {
            ctx.fillStyle = css_color(color);
            ctx.fillRect(0, 0, this.width, this.height);
        });
    }

    fill_world_pattern(
        texture: Surface | null,
        scale: number,
        tx: number,
        ty: number,
        fallback: any
    ): void {
        // One fill per frame. Pattern space is world units: texture pixel
        // (0, 0) sits on world (0, 0), then camera scale and translation
        // lock the tile to the same pan/zoom as world objects.
        if (
            !this._ctx
            || texture == null
            || !texture.canvas
            || typeof this._ctx.createPattern !== "function"
            || !(scale > 0)
        ) {
            this.fill(fallback);
            return;
        }
        const pattern = this._ctx.createPattern(texture.canvas, "repeat");
        if (!pattern) {
            this.fill(fallback);
            return;
        }
        const matrix = world_pattern_transform(scale, tx, ty);
        if (typeof pattern.setTransform === "function") {
            const DOMMatrixCtor = (globalThis as any).DOMMatrix;
            if (typeof DOMMatrixCtor === "function") {
                pattern.setTransform(new DOMMatrixCtor(matrix));
            } else {
                pattern.setTransform({
                    a: matrix[0],
                    b: matrix[1],
                    c: matrix[2],
                    d: matrix[3],
                    e: matrix[4],
                    f: matrix[5],
                });
            }
        }
        this._use((ctx) => {
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, this.width, this.height);
        });
    }

    blit(source: Surface, dest: any): Rect {
        let x = 0;
        let y = 0;
        if (dest && typeof dest.x === "number") {
            x = dest.x;
            y = dest.y;
        } else if (dest) {
            x = dest[0];
            y = dest[1];
        }
        const dx = py_int(x);
        const dy = py_int(y);
        if (source && source.canvas && this._ctx) {
            // drawImage does not mutate fill/stroke/font/alpha/transform, so an
            // unclipped blit can skip save/restore. Zoomed-out frames issue
            // thousands of these. Clipped blits still save, clip, and restore.
            if (this._clip_is_active()) {
                this._use((ctx) => {
                    ctx.drawImage(source.canvas, dx, dy);
                });
            } else {
                this._ctx.drawImage(source.canvas, dx, dy);
            }
        }
        const sw = source ? source.width : 0;
        const sh = source ? source.height : 0;
        return new Rect(dx, dy, sw, sh);
    }
}

export function world_pattern_transform(
    scale: number, tx: number, ty: number
): number[] {
    // Canvas pattern user space -> screen: [scale 0 0 scale tx ty]
    return [scale, 0, 0, scale, tx, ty];
}

export const surface = { Surface };

function c_fmod(value: number, divisor: number): number {
    return value - Math.trunc(value / divisor) * divisor;
}

export function rotate_size(width: number, height: number, angle: number): [number, number] {
    const w = width | 0;
    const h = height | 0;
    if (w < 1 || h < 1) {
        return [w, h];
    }
    const a = Math.fround(angle);
    if (c_fmod(a, 90) === 0) {
        let turns = Math.trunc(a / 90) % 4;
        if (turns < 0) {
            turns += 4;
        }
        if (turns % 2 === 0) {
            return [w, h];
        }
        return [h, w];
    }
    const rad = a * 0.01745329251994329;
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const cx = c * w;
    const cy = c * h;
    const sx = s * w;
    const sy = s * h;
    const nx = Math.trunc(Math.max(
        Math.abs(cx + sy), Math.abs(cx - sy), Math.abs(-cx + sy), Math.abs(-cx - sy)
    ));
    const ny = Math.trunc(Math.max(
        Math.abs(sx + cy), Math.abs(sx - cy), Math.abs(-sx + cy), Math.abs(-sx - cy)
    ));
    return [nx, ny];
}

export function rotozoom_size(width: number, height: number, angle: number, scale: number): [number, number] {
    const w = width | 0;
    const h = height | 0;
    const sc = Math.fround(scale);
    if (sc === 0 || w === 0 || h === 0) {
        return [0, 0];
    }
    const a = Math.fround(angle);
    if (a === 0) {
        let dw = Math.trunc(w * sc);
        let dh = Math.trunc(h * sc);
        if (dw < 1) {
            dw = 1;
        }
        if (dh < 1) {
            dh = 1;
        }
        return [dw, dh];
    }
    const rad = a * Math.PI / 180;
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const x = sc * Math.trunc(w / 2);
    const y = sc * Math.trunc(h / 2);
    const cx = c * x;
    const cy = c * y;
    const sx = s * x;
    const sy = s * y;
    const dw = Math.max(Math.ceil(Math.max(
        Math.abs(cx + sy), Math.abs(cx - sy), Math.abs(-cx + sy), Math.abs(-cx - sy)
    )), 1);
    const dh = Math.max(Math.ceil(Math.max(
        Math.abs(sx + cy), Math.abs(sx - cy), Math.abs(-sx + cy), Math.abs(-sx - cy)
    )), 1);
    return [dw * 2, dh * 2];
}

function paint_transformed(src: Surface, dst: Surface, angle: number, scale_x: number, scale_y: number, smooth: boolean): void {
    if (!src.canvas || !dst._ctx) {
        return;
    }
    dst._use((ctx) => {
        ctx.imageSmoothingEnabled = smooth;
        ctx.translate(dst.width / 2, dst.height / 2);
        ctx.rotate(-angle * Math.PI / 180);
        ctx.scale(scale_x, scale_y);
        ctx.drawImage(src.canvas, -src.width / 2, -src.height / 2);
    });
}

export const transform = {
    rotate(src: Surface, angle: number): Surface {
        if (src.width < 1 || src.height < 1) {
            return src;
        }
        const size = rotate_size(src.width, src.height, angle);
        const dst = new Surface(size);
        paint_transformed(src, dst, angle, 1, 1, false);
        return dst;
    },

    rotozoom(src: Surface, angle: number, scale: number): Surface {
        const size = rotozoom_size(src.width, src.height, angle, scale);
        const dst = new Surface(size);
        paint_transformed(src, dst, angle, scale, scale, true);
        return dst;
    },

    scale(src: Surface, size: number[]): Surface {
        const w = py_int(size[0]);
        const h = py_int(size[1]);
        if (w < 0 || h < 0) {
            throw new Error("ValueError: Cannot scale to negative size");
        }
        const dst = new Surface([w, h]);
        if (src.canvas && dst._ctx && w > 0 && h > 0) {
            dst._use((ctx) => {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(src.canvas, 0, 0, w, h);
            });
        }
        return dst;
    },

    flip(src: Surface, flip_x: boolean, flip_y: boolean): Surface {
        const dst = new Surface([src.width, src.height]);
        if (src.canvas && dst._ctx) {
            dst._use((ctx) => {
                ctx.translate(flip_x ? dst.width : 0, flip_y ? dst.height : 0);
                ctx.scale(flip_x ? -1 : 1, flip_y ? -1 : 1);
                ctx.drawImage(src.canvas, 0, 0);
            });
        }
        return dst;
    },
};

export const draw = {
    line(target: Surface, color: any, start: number[], end: number[], width: number = 1): void {
        target._use((ctx) => {
            ctx.strokeStyle = css_color(color);
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(start[0], start[1]);
            ctx.lineTo(end[0], end[1]);
            ctx.stroke();
        });
    },

    circle(target: Surface, color: any, center: number[], radius: number, width: number = 0): void {
        target._use((ctx) => {
            ctx.beginPath();
            ctx.arc(center[0], center[1], radius, 0, Math.PI * 2);
            if (width) {
                ctx.strokeStyle = css_color(color);
                ctx.lineWidth = width;
                ctx.stroke();
            } else {
                ctx.fillStyle = css_color(color);
                ctx.fill();
            }
        });
    },

    // width 0 fills. The 5th arg is border_radius (tools pass it positionally).
    rect(target: Surface, color: any, area: any, width: number = 0, border_radius: number = 0): void {
        const box = rect_box(area);
        const x = box[0];
        const y = box[1];
        const w = box[2];
        const h = box[3];
        const radius = border_radius > 0 ? border_radius : 0;
        target._use((ctx) => {
            ctx.beginPath();
            if (radius && typeof ctx.roundRect === "function") {
                ctx.roundRect(x, y, w, h, radius);
            } else {
                ctx.rect(x, y, w, h);
            }
            if (width) {
                ctx.strokeStyle = css_color(color);
                ctx.lineWidth = width;
                ctx.stroke();
            } else {
                ctx.fillStyle = css_color(color);
                ctx.fill();
            }
        });
    },

    lines(target: Surface, color: any, closed: boolean, points: any[], width: number = 1): void {
        if (!points || points.length < 2) {
            return;
        }
        target._use((ctx) => {
            ctx.beginPath();
            ctx.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i++) {
                const point = points[i];
                ctx.lineTo(point[0], point[1]);
            }
            if (closed) {
                ctx.closePath();
            }
            ctx.strokeStyle = css_color(color);
            ctx.lineWidth = width || 1;
            ctx.stroke();
        });
    },
};

function rect_box(area: any): number[] {
    if (Array.isArray(area)) {
        return [py_int(area[0]), py_int(area[1]), py_int(area[2]), py_int(area[3])];
    }
    const w = area.w !== undefined ? area.w : area.width;
    const h = area.h !== undefined ? area.h : area.height;
    return [py_int(area.x), py_int(area.y), py_int(w), py_int(h)];
}

const loaded_images = new Map<string, Surface>();

function png_size(bytes: Uint8Array): [number, number] {
    if (bytes.length < 24) {
        throw new Error("not a png");
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return [view.getUint32(16, false), view.getUint32(20, false)];
}

function image_key(filepath: string): string {
    return os_shim.path.abspath(String(filepath));
}

export const image = {
    load(filepath: string): Surface {
        const key = image_key(filepath);
        const found = loaded_images.get(key);
        if (found) {
            return found;
        }
        const bytes = os_shim.read_bytes(filepath);
        if (!bytes) {
            throw new Error("pygame.image.load: image was not preloaded: " + filepath);
        }
        const size = png_size(bytes);
        const surf = new Surface(size);
        loaded_images.set(key, surf);
        return surf;
    },

    remember(filepath: string, surf: Surface): void {
        loaded_images.set(image_key(filepath), surf);
    },

    async preload(filepath: string): Promise<void> {
        const key = image_key(filepath);
        if (loaded_images.has(key)) {
            return;
        }
        if (os_shim.is_node()) {
            image.load(filepath);
            return;
        }
        const url = os_shim.browser_fetch_url(key);
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error("image fetch failed " + url);
        }
        const blob = await response.blob();
        const bitmap = await G.createImageBitmap(blob);
        const surf = new Surface([bitmap.width, bitmap.height]);
        if (surf._ctx) {
            surf._ctx.drawImage(bitmap, 0, 0);
        }
        if (typeof bitmap.close === "function") {
            bitmap.close();
        }
        loaded_images.set(key, surf);
    },

    save(surf: Surface, filepath: string): void {
        if (typeof G.document !== "undefined" && surf.canvas && typeof surf.canvas.toBlob === "function") {
            const name = String(filepath).split(/[/\\]/).pop() || "twe.png";
            surf.canvas.toBlob((blob: any) => {
                if (!blob) {
                    return;
                }
                const link = G.document.createElement("a");
                link.href = URL.createObjectURL(blob);
                link.download = name;
                link.click();
                URL.revokeObjectURL(link.href);
            }, "image/png");
            return;
        }
        if (surf.canvas && typeof surf.canvas.convertToBlob === "function") {
            return;
        }
        console.log("pygame.image.save skipped (no canvas pixels): " + filepath);
    },
};

let measure_ctx: any = null;

function measure_context(): any {
    if (measure_ctx) {
        return measure_ctx;
    }
    const canvas = make_canvas(8, 8, false);
    measure_ctx = canvas ? canvas.getContext("2d") : null;
    return measure_ctx;
}

export class Font {
    path: string;
    size: number;
    bold: boolean;

    // Game fonts are freesansbold. bold defaults on so those metrics stay.
    constructor(font_path: string, size: number, bold: boolean = true) {
        this.path = font_path;
        this.size = size;
        this.bold = bold;
    }

    css_font(): string {
        const weight = this.bold ? "bold " : "";
        return weight + this.size + "px \"Liberation Sans\", Arial, \"Nimbus Sans\", \"Helvetica Neue\", sans-serif";
    }

    get_rect(text: string): Rect {
        const value = text == null ? "" : String(text);
        const ctx = measure_context();
        if (!ctx) {
            return new Rect(0, 0, value.length * this.size * 0.5, this.size);
        }
        ctx.font = this.css_font();
        const metrics = ctx.measureText(value);
        const ascent = metrics.fontBoundingBoxAscent != null ? metrics.fontBoundingBoxAscent : this.size * 0.8;
        const descent = metrics.fontBoundingBoxDescent != null ? metrics.fontBoundingBoxDescent : this.size * 0.2;
        const width = metrics.width;
        const height = ascent + descent;
        return new Rect(0, 0, width, height || this.size);
    }

    render_to(target: Surface, dest: any, text: string, fgcolor: any): Rect {
        const x = dest && typeof dest.x === "number" ? dest.x : dest[0];
        const y = dest && typeof dest.y === "number" ? dest.y : dest[1];
        const value = text == null ? "" : String(text);
        target._use((ctx) => {
            ctx.font = this.css_font();
            ctx.fillStyle = css_color(fgcolor);
            ctx.textBaseline = "top";
            ctx.fillText(value, x, y);
        });
        const rect = this.get_rect(value);
        rect.x = py_int(x);
        rect.y = py_int(y);
        return rect;
    }

    // pygame.freetype.Font.render -> (Surface, Rect). Tools index [0].
    render(text: string, fgcolor: any, bgcolor?: any): [Surface, Rect] {
        const value = text == null ? "" : String(text);
        const measured = this.get_rect(value);
        const w = Math.max(1, Math.ceil(measured.width || 0));
        const h = Math.max(1, Math.ceil(measured.height || this.size));
        const surf = new Surface([w, h]);
        if (bgcolor != null) {
            surf.fill(bgcolor);
        }
        if (value) {
            this.render_to(surf, [0, 0], value, fgcolor);
        }
        return [surf, new Rect(0, 0, w, h)];
    }
}

export const freetype = {
    Font,
    init(): void {
    },
    // name None picks a default. The tools pass None or get_default_font().
    SysFont(name: any, size: number, bold: boolean = false, italic: boolean = false): Font {
        void italic;
        const label = name == null ? "" : String(name);
        return new Font(label, size, !!bold);
    },
};

export const font = {
    get_default_font(): string {
        return "freesansbold.ttf";
    },
};

// pygame.error. image_tool catches this around rotozoom.
export class error extends Error {
    constructor(message?: string) {
        super(message === undefined ? "" : String(message));
        this.name = "pygame.error";
    }
}

export class Event {
    type: number;
    key: number;
    button: number;
    pos: number[];
    text: string;
    mod: number;
    x: number;
    y: number;
    rel: number[];
    dict: any;

    constructor(type: number, attrs?: any) {
        this.type = type;
        this.key = 0;
        this.button = 0;
        this.pos = [0, 0];
        this.text = "";
        this.mod = 0;
        this.x = 0;
        this.y = 0;
        this.rel = [0, 0];
        this.dict = attrs || null;
        if (attrs) {
            if (attrs.key != null) {
                this.key = attrs.key;
            }
            if (attrs.button != null) {
                this.button = attrs.button;
            }
            if (attrs.pos) {
                this.pos = attrs.pos;
            }
            if (attrs.text != null) {
                this.text = attrs.text;
            }
            if (attrs.mod != null) {
                this.mod = attrs.mod;
            }
            if (attrs.x != null) {
                this.x = attrs.x;
            }
            if (attrs.y != null) {
                this.y = attrs.y;
            }
            if (attrs.rel) {
                this.rel = attrs.rel;
            }
        }
    }
}

const event_queue: Event[] = [];
const pressed = new Map<number, boolean>();
let mouse_pos: [number, number] = [0, 0];
let listening = false;
let mods = 0;
let repeat_delay = 0;
let repeat_interval = 0;
const repeat_timers = new Map<number, { delay: any, interval: any }>();

function set_mod(code: string, down: boolean): void {
    const bit = CODE_MOD[code];
    if (!bit) {
        return;
    }
    if (down) {
        mods |= bit;
    } else {
        mods &= ~bit;
    }
}

function text_of(ev: any): string {
    if (!ev || ev.ctrlKey || ev.metaKey || ev.altKey) {
        return "";
    }
    const value = ev.key || "";
    if (value.length !== 1) {
        return "";
    }
    return value;
}

function stop_repeat(key_code: number): void {
    const timer = repeat_timers.get(key_code);
    if (!timer) {
        return;
    }
    if (timer.delay) {
        clearTimeout(timer.delay);
    }
    if (timer.interval) {
        clearInterval(timer.interval);
    }
    repeat_timers.delete(key_code);
}

function stop_all_repeats(): void {
    for (const key_code of repeat_timers.keys()) {
        stop_repeat(key_code);
    }
}

function start_repeat(key_code: number, text: string): void {
    stop_repeat(key_code);
    if (repeat_delay <= 0) {
        return;
    }
    const slot: { delay: any, interval: any } = { delay: null, interval: null };
    slot.delay = setTimeout(() => {
        const tick = () => {
            if (!pressed.get(key_code)) {
                stop_repeat(key_code);
                return;
            }
            event_queue.push(new Event(KEYDOWN, { key: key_code, mod: mods }));
            if (text) {
                event_queue.push(new Event(TEXTINPUT, { text: text }));
            }
        };
        tick();
        slot.interval = setInterval(tick, repeat_interval || repeat_delay);
    }, repeat_delay);
    repeat_timers.set(key_code, slot);
}

function canvas_mouse(ev: any): [number, number] {
    const canvas = visible_canvas;
    if (!canvas || typeof canvas.getBoundingClientRect !== "function") {
        return [py_int(ev.clientX || 0), py_int(ev.clientY || 0)];
    }
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width ? canvas.width / rect.width : 1;
    const sy = rect.height ? canvas.height / rect.height : 1;
    return [
        py_int((ev.clientX - rect.left) * sx),
        py_int((ev.clientY - rect.top) * sy),
    ];
}

function on_keydown(ev: any): void {
    set_mod(ev.code || "", true);
    const key = browser_key_to_pygame(ev.key || "", ev.code || "");
    const text = text_of(ev);
    // OS key-repeat is ignored. set_repeat schedules its own KEYDOWNs.
    // Default delay is 0, which is the game's behavior (one KEYDOWN).
    if (key !== null) {
        pressed.set(key, true);
        if (!ev.repeat) {
            event_queue.push(new Event(KEYDOWN, { key, mod: mods }));
            start_repeat(key, text);
        }
    }
    if (text && !ev.repeat) {
        event_queue.push(new Event(TEXTINPUT, { text: text }));
    }
    if (PREVENT_CODE[ev.code]) {
        ev.preventDefault();
    }
}

function on_keyup(ev: any): void {
    set_mod(ev.code || "", false);
    const key = browser_key_to_pygame(ev.key || "", ev.code || "");
    if (key === null) {
        return;
    }
    pressed.set(key, false);
    stop_repeat(key);
}

function on_mousedown(ev: any): void {
    mouse_pos = canvas_mouse(ev);
    const button = (ev.button || 0) + 1;
    event_queue.push(new Event(MOUSEBUTTONDOWN, { button, pos: mouse_pos.slice() }));
}

function on_mouseup(ev: any): void {
    mouse_pos = canvas_mouse(ev);
    const button = (ev.button || 0) + 1;
    event_queue.push(new Event(MOUSEBUTTONUP, { button, pos: mouse_pos.slice() }));
}

function on_mousemove(ev: any): void {
    mouse_pos = canvas_mouse(ev);
    event_queue.push(new Event(MOUSEMOTION, { pos: mouse_pos.slice(), rel: [ev.movementX || 0, ev.movementY || 0] }));
}

function pointer_on_visible_canvas(ev: any): boolean {
    const canvas = visible_canvas;
    if (!canvas || typeof canvas.getBoundingClientRect !== "function") {
        return true;
    }
    if (ev && ev.target === canvas) {
        return true;
    }
    const rect = canvas.getBoundingClientRect();
    const x = ev && ev.clientX != null ? ev.clientX : 0;
    const y = ev && ev.clientY != null ? ev.clientY : 0;
    return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
}

function on_wheel(ev: any): void {
    // Side panels such as the image tool studio scroll with the wheel.
    // Swallowing every wheel event made those panels unreachable.
    if (!pointer_on_visible_canvas(ev)) {
        return;
    }
    const pos = canvas_mouse(ev);
    mouse_pos = pos;
    const dy = ev.deltaY || 0;
    const dx = ev.deltaX || 0;
    // Legacy buttons stay. The game zooms on button 4 and 5.
    if (dy !== 0) {
        const button = dy < 0 ? 4 : 5;
        event_queue.push(new Event(MOUSEBUTTONDOWN, { button, pos: pos.slice() }));
    }
    let y = 0;
    let x = 0;
    if (dy < 0) {
        y = 1;
    } else if (dy > 0) {
        y = -1;
    }
    if (dx < 0) {
        x = 1;
    } else if (dx > 0) {
        x = -1;
    }
    if (x !== 0 || y !== 0) {
        event_queue.push(new Event(MOUSEWHEEL, { x: x, y: y, pos: pos.slice() }));
    }
    if (typeof ev.preventDefault === "function") {
        ev.preventDefault();
    }
}

function attach_input(): void {
    if (listening || typeof G.window === "undefined") {
        return;
    }
    listening = true;
    G.window.addEventListener("keydown", on_keydown);
    G.window.addEventListener("keyup", on_keyup);
    G.window.addEventListener("mousedown", on_mousedown);
    G.window.addEventListener("mouseup", on_mouseup);
    G.window.addEventListener("mousemove", on_mousemove);
    G.window.addEventListener("wheel", on_wheel, { passive: false });
    G.window.addEventListener("contextmenu", (ev: any) => ev.preventDefault());
}

export const event = {
    Event,
    get(): Event[] {
        const out = event_queue.slice();
        event_queue.length = 0;
        return out;
    },
    post(item: Event): void {
        event_queue.push(item);
    },
    pump(): void {
    },
    _reset(): void {
        event_queue.length = 0;
        pressed.clear();
        mouse_pos = [0, 0];
        mods = 0;
        stop_all_repeats();
    },
};

export const key = {
    get_pressed(): any {
        const out: any = {};
        for (const pair of pressed) {
            if (pair[1]) {
                out[pair[0]] = 1;
            }
        }
        return out;
    },

    // delay 0, or no args, turns repeat off. interval defaults to delay.
    set_repeat(delay?: number, interval?: number): void {
        stop_all_repeats();
        if (!delay) {
            repeat_delay = 0;
            repeat_interval = 0;
            return;
        }
        repeat_delay = delay;
        repeat_interval = interval == null ? delay : interval;
    },

    get_mods(): number {
        return mods;
    },
};

export const mouse = {
    get_pos(): [number, number] {
        return [mouse_pos[0], mouse_pos[1]];
    },
    set_pos(x: number, y: number): void {
        mouse_pos = [x, y];
    },
};

let visible_canvas: any = null;
let screen_surface: Surface | null = null;
let vsync_requested = false;
let window_size: [number, number] = [0, 0];
let minimum_size: [number, number] = [0, 0];
let fullscreen_css = false;
let test_desktops: number[][] | null = null;
let caption = "";

function apply_window_style(): void {
    if (!visible_canvas || !visible_canvas.style) {
        return;
    }
    if (fullscreen_css) {
        visible_canvas.style.width = "100vw";
        visible_canvas.style.height = "100vh";
    } else {
        visible_canvas.style.width = window_size[0] + "px";
        visible_canvas.style.height = window_size[1] + "px";
    }
    if (minimum_size[0] || minimum_size[1]) {
        visible_canvas.style.minWidth = minimum_size[0] + "px";
        visible_canvas.style.minHeight = minimum_size[1] + "px";
    }
    visible_canvas.style.display = "block";
    visible_canvas.style.background = "#000";
    visible_canvas.style.outline = "none";
    visible_canvas.style.border = "none";
}

function ensure_visible(width: number, height: number): void {
    if (typeof G.document === "undefined") {
        visible_canvas = null;
        return;
    }
    if (!visible_canvas) {
        visible_canvas = G.document.createElement("canvas");
        visible_canvas.setAttribute("tabindex", "0");
        const host = G.document.getElementById("twe") || G.document.body;
        host.appendChild(visible_canvas);
    }
    visible_canvas.width = width;
    visible_canvas.height = height;
    apply_window_style();
}

function flag_set(flags: number, bit: number): boolean {
    return (flags & bit) !== 0;
}

export class WindowHandle {
    get size(): number[] {
        return [window_size[0], window_size[1]];
    }

    set size(value: number[]) {
        window_size = [py_int(value[0]), py_int(value[1])];
        apply_window_style();
    }

    get minimum_size(): number[] {
        return [minimum_size[0], minimum_size[1]];
    }

    set minimum_size(value: number[]) {
        minimum_size = [py_int(value[0]), py_int(value[1])];
        apply_window_style();
    }
}

const window_handle = new WindowHandle();

export const Window = {
    from_display_module(): WindowHandle {
        return window_handle;
    },
};

export const display = {
    set_caption(text: string): void {
        caption = text;
        if (typeof G.document !== "undefined") {
            G.document.title = text;
        }
    },

    get_caption(): string {
        return caption;
    },

    Info(): any {
        const sizes = display.get_desktop_sizes();
        const best = sizes.length ? sizes[0] : [1920, 1080];
        return { current_w: best[0], current_h: best[1] };
    },

    get_desktop_sizes(): number[][] {
        if (test_desktops) {
            return test_desktops;
        }
        const screen_obj = (globalThis as any).screen;
        if (screen_obj && screen_obj.width && screen_obj.height) {
            return [[screen_obj.width, screen_obj.height]];
        }
        return [[1920, 1080]];
    },

    set_desktop_sizes(sizes: number[][] | null): void {
        test_desktops = sizes;
    },

    set_mode(size: number[], flags: number = 0, _depth: number = 0, _display: number = 0, vsync: number = 0): Surface {
        const width = py_int(size[0]);
        const height = py_int(size[1]);
        vsync_requested = !!vsync;
        fullscreen_css = flag_set(flags, FULLSCREEN);
        window_size = [width, height];
        screen_surface = new Surface([width, height]);
        ensure_visible(width, height);
        attach_input();
        if (fullscreen_css && typeof G.document !== "undefined" && G.document.documentElement.requestFullscreen) {
            const requested = G.document.documentElement.requestFullscreen();
            if (requested && typeof requested.catch === "function") {
                requested.catch(() => {
                    // Fullscreen needs a user gesture in most browsers.
                });
            }
        }
        return screen_surface;
    },

    flip(): void {
        if (!visible_canvas || !screen_surface || !screen_surface.canvas) {
            return;
        }
        const ctx = visible_canvas.getContext("2d");
        if (!ctx) {
            return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.clearRect(0, 0, visible_canvas.width, visible_canvas.height);
        ctx.drawImage(screen_surface.canvas, 0, 0);
    },

    update(): void {
        display.flip();
    },

    is_vsync(): boolean {
        return vsync_requested && typeof G.requestAnimationFrame === "function";
    },

    get_surface(): Surface | null {
        return screen_surface;
    },

    get_driver(): string {
        if (typeof G.document !== "undefined" && G.document.createElement) {
            return "canvas";
        }
        return "dummy";
    },
};

let virtual_ticks: { now: number } | null = null;

function current_ticks(): number {
    if (virtual_ticks) {
        return virtual_ticks.now | 0;
    }
    if (typeof performance !== "undefined" && performance.now) {
        return Math.trunc(performance.now());
    }
    return Math.trunc(Date.now());
}

export function set_virtual_ticks(now: number | null): void {
    if (now === null) {
        virtual_ticks = null;
    } else {
        virtual_ticks = { now: now | 0 };
    }
}

export class Clock {
    last_tick: number;
    fps_count: number;
    fps_tick: number;
    fps: number;
    timepassed: number;
    rawpassed: number;

    constructor() {
        this.fps_tick = 0;
        this.timepassed = 0;
        this.rawpassed = 0;
        this.last_tick = current_ticks();
        this.fps = 0;
        this.fps_count = 0;
    }

    tick(framerate: number = 0): number {
        const rate = Math.fround(framerate || 0);
        if (rate) {
            const endtime = Math.trunc(Math.fround(Math.fround(1) / rate) * Math.fround(1000));
            this.rawpassed = current_ticks() - this.last_tick;
            const delay = endtime - this.rawpassed;
            if (delay > 0 && virtual_ticks) {
                virtual_ticks.now += delay;
            }
        }
        const nowtime = current_ticks();
        this.timepassed = nowtime - this.last_tick;
        this.fps_count += 1;
        this.last_tick = nowtime;
        if (!rate) {
            this.rawpassed = this.timepassed;
        }
        if (!this.fps_tick) {
            this.fps_count = 0;
            this.fps_tick = nowtime;
        } else if (this.fps_count >= 10) {
            const dt = Math.fround(Math.fround(nowtime - this.fps_tick) / Math.fround(1000));
            this.fps = Math.fround(Math.fround(this.fps_count) / dt);
            this.fps_count = 0;
            this.fps_tick = nowtime;
        }
        return this.timepassed | 0;
    }

    get_fps(): number {
        return this.fps;
    }
}

export const time = {
    Clock,
    get_ticks(): number {
        return current_ticks();
    },
    set_virtual_ticks,
};

export class Vector2 {
    x: number;
    y: number;

    constructor(x: any = 0, y: number = 0) {
        if (Array.isArray(x)) {
            this.x = x[0];
            this.y = x[1];
        } else {
            this.x = x;
            this.y = y;
        }
    }

    rotate(angle: number): Vector2 {
        const a = Math.fround(angle);
        const turns = a / 90;
        if (turns === Math.trunc(turns)) {
            let n = Math.trunc(turns) % 4;
            if (n < 0) {
                n += 4;
            }
            if (n === 0) {
                return new Vector2(this.x, this.y);
            }
            if (n === 1) {
                return new Vector2(-this.y, this.x);
            }
            if (n === 2) {
                return new Vector2(-this.x, -this.y);
            }
            return new Vector2(this.y, -this.x);
        }
        const rad = a * Math.PI / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        return new Vector2(this.x * c - this.y * s, this.x * s + this.y * c);
    }
}

export const math = { Vector2 };

let initialized = false;

export function init(): void {
    initialized = true;
    attach_input();
}

export function get_init(): boolean {
    return initialized;
}

export function request_frame(callback: () => void): void {
    if (typeof G.requestAnimationFrame === "function") {
        G.requestAnimationFrame(() => callback());
    } else {
        setTimeout(callback, 0);
    }
}

// The object the dev tools import. The game uses the named exports above
// (`import * as pygame`), so Surface/Rect/Clock stay classes there and
// `new` keeps working. Python calls them without `new`, so these wrappers
// return the same instances either way.
export const pygame: any = {
    init,
    get_init,
    error,
    Rect(x: any, y: any, w: any, h: any): Rect {
        return new Rect(x, y, w, h);
    },
    Surface(size: any, flags?: any): Surface {
        return new Surface(size, flags);
    },
    display,
    draw,
    event,
    key,
    mouse,
    image,
    transform,
    math,
    font,
    freetype,
    surface: {
        Surface(size: any, flags?: any): Surface {
            return new Surface(size, flags);
        },
    },
    time: {
        Clock(): Clock {
            return new Clock();
        },
        get_ticks(): number {
            return time.get_ticks();
        },
        set_virtual_ticks,
    },
    request_frame,
    QUIT,
    KEYDOWN,
    TEXTINPUT,
    MOUSEMOTION,
    MOUSEBUTTONDOWN,
    MOUSEBUTTONUP,
    MOUSEWHEEL,
    FULLSCREEN,
    DOUBLEBUF,
    SCALED,
    RESIZABLE,
    SRCALPHA,
    KMOD_LSHIFT,
    KMOD_RSHIFT,
    KMOD_SHIFT,
    KMOD_LCTRL,
    KMOD_RCTRL,
    KMOD_CTRL,
    KMOD_LALT,
    KMOD_RALT,
    KMOD_ALT,
    KMOD_LMETA,
    KMOD_RMETA,
    KMOD_META,
    K_BACKSPACE,
    K_TAB,
    K_RETURN,
    K_ESCAPE,
    K_SPACE,
    K_MINUS,
    K_0,
    K_1,
    K_2,
    K_3,
    K_4,
    K_5,
    K_6,
    K_7,
    K_8,
    K_9,
    K_EQUALS,
    K_BACKQUOTE,
    K_a,
    K_b,
    K_c,
    K_d,
    K_e,
    K_f,
    K_g,
    K_h,
    K_i,
    K_j,
    K_k,
    K_l,
    K_m,
    K_n,
    K_o,
    K_p,
    K_q,
    K_r,
    K_s,
    K_t,
    K_u,
    K_v,
    K_w,
    K_x,
    K_y,
    K_z,
    K_LEFTBRACKET,
    K_RIGHTBRACKET,
    K_RIGHT,
    K_LEFT,
    K_DOWN,
    K_UP,
    K_HOME,
    K_END,
    K_PAGEUP,
    K_PAGEDOWN,
    K_KP_ENTER,
    K_LCTRL,
    K_LSHIFT,
    K_LALT,
    K_LMETA,
    K_RCTRL,
    K_RSHIFT,
    K_RALT,
    K_RMETA,
};
