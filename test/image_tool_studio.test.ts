/**
 * Image tool picking, smoke offsets, and crash recovery. These sit next
 * to the studio UI: canvas clicks go through pick_object, and inspector
 * nudges write the same local offsets the panel displays.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { ImageTool } from "../code/tools/image_tool.js";
import { pygame } from "../code/ts_compat/tools_pygame.js";

function load_vehicle(identity: string): ImageTool {
    const tool = new ImageTool([1200, 900]);
    assert.equal(tool.load_object_def(identity), true);
    tool.fit_view();
    tool.render();
    return tool;
}

test("Rect.collidepoint accepts a pair and misses the outer edges", () => {
    const rect = pygame.Rect(10, 20, 30, 40);
    assert.equal(typeof rect.collidepoint, "function");
    assert.equal(rect.collidepoint([10, 20]), true);
    assert.equal(rect.collidepoint(25, 40), true);
    assert.equal(rect.collidepoint([40, 20]), false);
    assert.equal(rect.collidepoint([10, 60]), false);
    assert.equal(rect.collidepoint([9, 20]), false);
});

test("canvas pick hits the hull and muzzle smoke without throwing", () => {
    const tool = load_vehicle("soviet_su_76");
    const hull = tool.base_object;
    assert.ok(hull);
    const picked_hull = tool.pick_object(hull.screen_coords);
    assert.ok(picked_hull);
    tool.handle_mouse_down({ button: 1, pos: hull.screen_coords });
    assert.equal(tool.selected_object, picked_hull);

    const smoke = tool.image_objects.find((obj: any) => obj.kind === "smoke");
    assert.ok(smoke);
    const picked_smoke = tool.pick_object(smoke.screen_coords);
    assert.equal(picked_smoke, smoke);
    tool.handle_mouse_down({ button: 1, pos: smoke.screen_coords });
    assert.equal(tool.selected_object, smoke);
    pygame.key.set_repeat(0);
});

test("smoke nudges update SU-76 and M4A2 offsets, pending changes, and undo", () => {
    for (const identity of ["soviet_su_76", "soviet_m4a2"]) {
        const tool = load_vehicle(identity);
        const smoke = tool.image_objects.find((obj: any) => obj.kind === "smoke");
        assert.ok(smoke, identity);
        const original = smoke.local_offset.slice();
        const world_before = smoke.world_coords.slice();
        tool.select_part(smoke.part_id);
        tool.nudge_selected_offset(5, 0);
        assert.deepEqual(smoke.local_offset, [original[0] + 5, original[1]]);
        assert.notDeepEqual(smoke.world_coords, world_before);
        const pending = tool.pending_changes();
        assert.equal(pending.length, 1);
        assert.equal(pending[0].field, "offset");
        tool.set_selected_pair("offset", original[0] + 1.5, original[1] - 2);
        assert.deepEqual(smoke.local_offset, [original[0] + 1.5, original[1] - 2]);
        tool.undo_change(tool.pending_changes()[0].id);
        assert.deepEqual(smoke.local_offset, original);
        tool.nudge_selected_offset(0, 5);
        tool.undo_all();
        assert.deepEqual(smoke.local_offset, original);
        assert.equal(tool.pending_changes().length, 0);
    }
    pygame.key.set_repeat(0);
});

test("other part types accept inspector offsets and record pending changes", () => {
    const tool = load_vehicle("soviet_m4a2");
    const kinds = ["track", "turret", "bound_circle"];
    for (let i = 0; i < kinds.length; i++) {
        const part = tool.image_objects.find((obj: any) => obj.kind === kinds[i]);
        assert.ok(part, kinds[i]);
        tool.select_part(part.part_id);
        const before = part.local_offset.slice();
        tool.nudge_selected_offset(1, -1);
        assert.deepEqual(part.local_offset, [before[0] + 1, before[1] - 1]);
    }
    const turret = tool.image_objects.find((obj: any) => obj.kind === "turret");
    tool.select_part(turret.part_id);
    tool.set_selected_pivot_values(2, 4);
    assert.deepEqual(turret.image_rotation_offset, [2, 4]);
    assert.ok(tool.pending_changes().length >= 4);
    tool.undo_all();
    assert.equal(tool.pending_changes().length, 0);
    pygame.key.set_repeat(0);
});

test("a click handler exception is reported and does not stop later updates", () => {
    const tool = load_vehicle("soviet_su_76");
    const smoke = tool.image_objects.find((obj: any) => obj.kind === "smoke");
    tool.select_part(smoke.part_id);
    const original_pick = tool.pick_object.bind(tool);
    tool.pick_object = () => {
        throw new Error("pick failed");
    };
    pygame.event.post(new pygame.event.Event(pygame.MOUSEBUTTONDOWN, { button: 1, pos: [100, 100] }));
    tool.handleInput();
    assert.match(String(tool.last_error), /pick failed/);
    const logged = tool.activity_log.filter((line: string) => line.indexOf("pick failed") !== -1).length;
    tool.report_tool_error(new Error("pick failed"));
    tool.report_tool_error(new Error("pick failed"));
    assert.equal(tool.activity_log.filter((line: string) => line.indexOf("pick failed") !== -1).length, logged);
    tool.pick_object = original_pick;
    tool.nudge_selected_offset(5, 0);
    tool.clear_tool_error();
    assert.equal(smoke.local_offset[0], -35);
    assert.equal(tool.last_error, "");
    tool.update();
    tool.render();
    pygame.key.set_repeat(0);
});

test("bounding circle labels include the circle index", () => {
    const tool = load_vehicle("soviet_su_76");
    const labels = tool.image_objects
        .filter((obj: any) => obj.kind === "bound_circle")
        .map((obj: any) => obj.label);
    assert.deepEqual(labels, ["bound #1 r37", "bound #2 r37", "bound #3 r37", "bound #4 r37"]);
    pygame.key.set_repeat(0);
});
