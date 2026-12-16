"""Time the Python world-grid calls that sit on the per-frame path.

Writes test/fixtures/bench_grid_py.json. test/bench_grid.ts times the same
calls. Warm-up is not included. Iteration counts match the TypeScript file.
"""

import os
import sys
import json
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

from engine.world_grid_manager import WorldGridManager

WARMUP = 2000
N_LOOKUP = 200000
N_UPDATE = 20000


def bench(fn, n):
    for _ in range(WARMUP):
        fn()
    start = time.perf_counter()
    for _ in range(n):
        fn()
    return time.perf_counter() - start


def main():
    manager = WorldGridManager(1000)
    # one square already resident, the usual case after the map has been touched
    manager.get_grid_square_for_world_coords([-50.5, 2500.25])
    mover = SimpleNamespace(
        world_coords=[-50.5, 2500.25],
        name="mover",
        world_builder_identity="mover",
        no_update=False,
        is_human=True,
        is_building=False,
        is_vehicle=False,
        is_gun_magazine=False,
        is_gun=False,
        is_container=False,
        is_radio=False,
        is_furniture=False,
        grid_square=None,
    )
    manager.update_wo_object_square(mover)
    # a handful of updating objects so the per-frame concat is not empty
    for i in range(30):
        other = SimpleNamespace(
            world_coords=[(i % 5) * 1000 + 10, (i // 5) * 1000 + 10],
            name="o%d" % i,
            world_builder_identity="o",
            no_update=False,
            is_human=False,
            is_building=False,
            is_vehicle=True,
            is_gun_magazine=False,
            is_gun=False,
            is_container=False,
            is_radio=False,
            is_furniture=False,
            grid_square=None,
            ai=SimpleNamespace(current_speed=1),
        )
        manager.update_wo_object_square(other)
    square = mover.grid_square
    square.compute_terrain_values()

    jobs = [
        ("get_grid_square_for_world_coords", N_LOOKUP, lambda: manager.get_grid_square_for_world_coords([-50.5, 2500.25])),
        ("get_terrain_type", N_LOOKUP, lambda: square.get_terrain_type([-10.0, 2520.0])),
        ("update_wo_object_square", N_UPDATE, lambda: manager.update_wo_object_square(mover)),
        ("get_all_wo_update", N_UPDATE, lambda: manager.get_all_wo_update()),
    ]
    seconds = {}
    iterations = {}
    for name, n, fn in jobs:
        seconds[name] = bench(fn, n)
        iterations[name] = n
    out = ROOT / "test" / "fixtures" / "bench_grid_py.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"warmup": WARMUP, "seconds": seconds, "iterations": iterations}), encoding="utf-8")
    print("wrote %s" % out)


if __name__ == "__main__":
    main()
