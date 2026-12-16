"""Time AIHuman.update on a walking soldier and on the think loop.

Writes test/fixtures/bench_ai_human_py.json. test/bench_ai_human.ts times
the same calls. Iteration counts must match. Warm-up is not counted.

world.py is not ported. The fake world below is the stand-in both sides use.
"""

import json
import os
import random
import sys
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.math_2d as math_2d
import engine.world_builder as world_builder
from ai.ai_squad import AISquad

WARMUP = 200
N_WALK = 20000
N_THINK = 8000


class BenchWorld(object):
    def __init__(self):
        self.world_seconds = 10
        self.time_passed_seconds = 0.05
        self.add_queue = []
        self.remove_queue = []
        self.text_queue = []
        self.world_areas = []
        self.scale = 1
        self.helmet_bounces = 0
        self.body_armor_bounces = 0
        self.friendly_fire = False
        self.weapon_use = {}
        self.player = SimpleNamespace(world_coords=[100000, 100000])
        self.grid_manager = self
        self.world_menu = SimpleNamespace(active_menu=None, menu_state="none")
        self.grid = SimpleNamespace(
            last_gun_fired=-1000,
            terrain=0,
            wo_objects_building=[],
            wo_objects_gun=[],
            wo_objects_vehicle=[],
            wo_objects_container=[],
            wo_objects_furniture=[],
            wo_objects_human=[],
            get_terrain_type=lambda coords: 0,
        )

    def generate_ignore_list(self, obj):
        if obj is None:
            return []
        return [obj]

    def check_object_exists(self, obj):
        return obj is not None

    def get_closest_vehicle(self, human, max_distance):
        return None

    def get_closest_object(self, coords, candidates, max_distance):
        return None

    def get_objects_within_range(self, coords, objects, max_distance):
        return []

    def get_grid_squares_near_world_coords(self, coords, distance):
        return []

    def get_objects_from_grid_squares_near_world_coords(self, coords, distance, humans, vehicles):
        return []

    def get_objects_from_all_grid_squares(self, humans, vehicles):
        return []


def make_human(seed, kind):
    random.seed(seed)
    world = BenchWorld()
    human = world_builder.spawn_object(world, [0, 0], kind, False)
    human.grid_square = world.grid
    squad = AISquad(world)
    squad.faction = "german"
    squad.faction_tactical = SimpleNamespace(
        hostile_factions=["soviet"],
        allied_humans=[],
        spawn_location=[0, 0],
        squads=[],
    )
    squad.members.append(human)
    human.ai.squad = squad
    squad.squad_leader = human
    return human


def bench(fn, n):
    for _ in range(WARMUP):
        fn()
    start = time.perf_counter()
    for _ in range(n):
        fn()
    return time.perf_counter() - start


def main():
    walker = make_human(91001, "german_kar98k")
    walker.ai.switch_task_move_to_location([5000, 0], None)
    walker.ai.memory["task_move_to_location"]["last_think_time"] = 1.0e9
    thinker = make_human(91002, "german_kar98k")

    def walk_once():
        walker.world.world_seconds += 0.05
        walker.ai.update()

    def think_once():
        thinker.world.world_seconds += 0.05
        thinker.ai.update()

    jobs = [
        ("ai_human.update_walk", N_WALK, walk_once),
        ("ai_human.update_think", N_THINK, think_once),
    ]
    seconds = {}
    iterations = {}
    for name, n, fn in jobs:
        seconds[name] = bench(fn, n)
        iterations[name] = n
    out = ROOT / "test" / "fixtures" / "bench_ai_human_py.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({
        "warmup": WARMUP,
        "seconds": seconds,
        "iterations": iterations,
    }), encoding="utf-8")
    print("wrote %s" % out)
    for name in seconds:
        print(name, iterations[name], round(seconds[name], 4))


if __name__ == "__main__":
    main()
