"""Time World.update with about 200 active objects.

Writes test/fixtures/bench_world_py.json. test/bench_world.ts times the
same call. Warm-up is not counted. The soldiers walk and the projectiles
fly; target checks and the squad-leader planner are held off so the
timed section is the world loop itself.
"""

import json
import os
import random
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.world_builder as world_builder
from ai.ai_squad import AISquad
from engine.world import World

WARMUP = 5
N_UPDATE = 40
N_HUMANS = 180
N_SHOTS = 20


def build():
    random.seed(92001)
    world = World()
    humans = []
    for i in range(N_HUMANS):
        coords = [(i % 45) * 4, (i // 45) * 4]
        human = world_builder.spawn_object(world, coords, "german_soldier", False)
        human.wo_start()
        humans.append(human)
    shots = []
    for i in range(N_SHOTS):
        shot = world_builder.spawn_object(world, [8000, i * 15], "projectile", False)
        shot.ai.projectile_type = "9mm_124"
        shot.ai.speed = 120
        shot.ai.maxTime = 100
        shot.heading = [1, 0]
        shot.rotation_angle = 90
        shot.wo_start()
        shots.append(shot)
    world.process_add_remove_queue()

    squad = AISquad(world)
    squad.faction = "german"
    squad.faction_tactical = world.tactical_ai["german"]
    for human in humans:
        squad.add_to_squad(human)
        human.ai.switch_task_move_to_location(
            [human.world_coords[0] + 400, human.world_coords[1]], None
        )
        human.ai.memory["task_move_to_location"]["last_think_time"] = 1.0e9
        human.ai.memory["task_move_to_location"]["think_interval"] = 1.0e9
        human.ai.last_target_eval_time = 1.0e9
        human.ai.target_eval_rate = 1.0e9
        human.ai.last_building_check_time = 1.0e9
        human.ai.building_check_rate = 1.0e9
        human.ai.last_terrain_check_time = 1.0e9
        human.ai.terrain_check_rate = 1.0e9
    squad.squad_leader = humans[0]
    world.tactical_ai["german"].squads.append(squad)
    world.player_spawn_faction = "german"
    world.spawn_player()
    return world


def bench(fn, n):
    for _ in range(WARMUP):
        fn()
    start = time.perf_counter()
    for _ in range(n):
        fn()
    return time.perf_counter() - start


def main():
    world = build()
    active = len(world.grid_manager.get_all_wo_update())

    def once():
        world.update(0.05, 60)

    seconds = bench(once, N_UPDATE)
    out = ROOT / "test" / "fixtures" / "bench_world_py.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({
        "warmup": WARMUP,
        "active": active,
        "iterations": {"world.update": N_UPDATE},
        "seconds": {"world.update": seconds},
    }))
    print("active", active, "python_s", round(seconds, 4))


if __name__ == "__main__":
    main()
