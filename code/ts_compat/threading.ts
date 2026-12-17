/**
 * The bits of Python's threading that graphics_2d_pygame.ts uses.
 *
 * There is no second OS thread in the browser or in this Node process.
 * Thread.start() runs target synchronously, then is_alive() is false.
 * graphics_2d_pygame still polls is_alive() in its loading loop, so a
 * worker that finishes before the first poll behaves the same: one pass
 * over the event queue, then the result is used. The pump must not block
 * after that. The worker is already done, and waiting on a completion
 * signal that was sent before the wait starts never wakes (the process
 * sits at 0% CPU). A thrown error is printed and the thread dies, which
 * is what threading.Thread does.
 */

export class Thread {
    target: any;
    args: any[];
    _alive: boolean;

    constructor(options: { target?: any; args?: any[] } = {}) {
        this.target = options.target;
        this.args = options.args ? options.args : [];
        this._alive = false;
    }

    start(): void {
        this._alive = true;
        try {
            this.target.apply(null, this.args);
        } catch (err) {
            console.error(err);
        } finally {
            this._alive = false;
        }
    }

    is_alive(): boolean {
        return this._alive;
    }
}
