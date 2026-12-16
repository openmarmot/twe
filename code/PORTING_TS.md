# TWE on the typescript-port branch

This branch is the TypeScript game. The Python sources under `code/` were removed on December 16 2026. `master` still has them, and git history on this branch still has them, so the reference implementation is not gone. Do not treat a missing `.py` file here as a missing feature.

Files that were never a translation of a Python module are the stand-ins in `code/ts_compat/`, the exported tables `code/data/game_data.ts` and `code/data/sqlite_data.ts`, and the side-effect import lists `code/engine/object_defs/humans/register_humans.ts` and `code/engine/object_defs/vehicles/register_vehicles.ts`.

## Layout and names

- One module per former Python file, same base name, same folder (`code/engine/math_2d.ts`).
- Function, class, method, and variable names stay in `snake_case` so the TypeScript can still be compared with the Python on `master`.
- Loose types. `tsconfig.json` has `strict` and `noImplicitAny` off. `any` is fine when a world object is only duck-typed. Add a simple type when it is obvious (`number`, `string`, `number[]`).
- Imports use a `.js` suffix (`import * as math_2d from "./math_2d.js"`). TypeScript's `NodeNext` resolver wants the extension the compiled file will have. `tsc` writes that to `ts_build/`, not into `code/`.
- `null` stands in for `None`.

## Toolchain

From the repo root. Node 22. No Python.

```bash
npm run typecheck   # tsc --noEmit
npm run build       # tsc, output in ts_build/
npm test            # build, then the Node tests that do not need Python
npm run bench       # time the TypeScript hot paths
```

`package.json` and `tsconfig.json` live at the repo root. `ts_build/`, `node_modules/`, and `/logs/` are gitignored.

`npm test` checks TypeScript behavior on its own: rounding and `float("inf")` in `test/ts_semantics.test.ts`, and the developer tools, the canvas shim, and the read-only SQL guard in `test/chunk_5d_phase2.test.ts`. The old parity suite compared those modules to Python-generated fixtures. That suite, the generators, and the fixtures were removed with the Python. They remain on `master` and in git history.

## Running

From the repo root:

```bash
npm run build && npm run serve
```

`npm run serve` compiles with `tsc` and then runs `node web/serve.mjs`. It listens on http://127.0.0.1:8080/ and serves `web/index.html`, a launcher with links to the game and the dev tools. The game is http://127.0.0.1:8080/play.html (`web/play.html`), which loads `ts_build/code/twe.js`.

Developer tools are the game page with a query:

- http://127.0.0.1:8080/play.html?tool=squad_data_tool
- http://127.0.0.1:8080/play.html?tool=projectile_data_tool
- http://127.0.0.1:8080/play.html?tool=image_tool&object=german_stug_iii_ausf_g

Those tools read `data/data.sqlite` with `POST /__sql`. The server allows `SELECT` and `PRAGMA query_only` only. The squad tool also reads the TypeScript object definitions under `code/engine/object_defs/` for display names and gear.

Headless, after `npm run build`:

```bash
node ts_build/code/twe.js
node ts_build/code/twe.js --screen-size 1280x720
node ts_build/code/twe.js --ai-test civilian 3
```

The game page takes the same flags as a query: `/play.html?screen-size=1280x720`, `/play.html?quick-battle=civilian&option=2`, `/play.html?ai-test=civilian&seconds=3`.

## Runtime stand-ins

These live in `code/ts_compat/`. They reproduce behavior the game used to get from the Python standard library and from pygame.

| Module | What it covers |
|---|---|
| `random.ts` | CPython 3.12 Mersenne Twister. `seed` of an int, bool, `str`, or `bytes` matches `random.Random`. `seed(null)` uses OS entropy. A non-integer float seed throws. |
| `math.ts` | `sqrt`, `sin`, `cos`, `floor`, `ceil`, `atan2`, `radians`, `degrees`, `log`, `pi`, `tau`. |
| `copy.ts` | `copy` and `deepcopy` for lists, plain objects, and class instances. Cycles are kept. |
| `python_semantics.ts` | `py_round`, `py_round_int`, `py_mod`, `py_floordiv`, `py_int`, `py_try_int`, `py_bool`, `dict_get`, `dict_has`, `py_range`. |
| `pygame_shim.ts` | The canvas stand-in for display, events, surfaces, and fonts. |

`random.ts` covers `random`, `randint` (inclusive), `randrange`, `choice`, `choices`, `uniform`, `shuffle`, `sample` (including a `PyRange`), `getrandbits`, and `gauss`. Module-level functions share one generator.

## Behavior JavaScript does not share

Use the helpers. The operators are not interchangeable.

- `//` floors toward negative infinity. `(-5) // 2` is `-3`. Use `py_floordiv`.
- `%` takes the sign of the divisor. `(-5) % 3` is `1`, and `(-1) % 360` is `359`. JavaScript's `%` keeps the sign of the dividend. Use `py_mod`.
- `round(x, ndigits)` is half-to-even on the decimal value of the float, not `Math.round`. `round(2.675, 2)` is `2.67` because `2.675` is not that decimal in binary. `round(x)` with ndigits omitted is `py_round_int`. `round(1.5)` is `2`, `round(2.5)` is `2`.
- `int(x)` truncates toward zero. `int(-1.9)` is `-1`. `py_try_int` is the `try/except (TypeError, ValueError)` used by the battlegroup code.
- Empty containers are false. In JavaScript an empty array is true. `py_bool` treats `null`, `undefined`, `false`, `0`, `""`, empty arrays, and empty plain objects as false. Class instances stay true even with no fields.
- `dict.get` returns a stored `null`. It does not fall through to the default. `dict_has` is `key in mapping`. It treats `null` as missing.
- Dict order is insertion order. String keys keep that order in JS. Integer keys on a plain object are enumerated in numeric order.
- `in` on a list of world objects is identity. Use `indexOf` / `===`, not a deep compare.
- Division by zero on a float is `Infinity` in JS. `get_normalized([0, 0])` catches that and returns `[0, 0]`. `AIOptic.get_dispersion_multiplier` throws when magnification and quality are still 0 at 500 m or more (issue #244).

## Import cycle

`world_builder` imports the AI classes. Those classes import `world_builder` back. Object definitions are static imports so registration still happens at load. Weapons, terrain, and the other early definitions are listed from `world_builder.ts`. Humans are listed from `register_humans.ts` and vehicles from `register_vehicles.ts`. There is no filesystem walk and no `await import()`.

ES module bindings are live. A cycle loads if neither side reads the other's exports while that module is still evaluating. `spawn_object` is called from methods and from `create()`, not from the top of the file.

## SQLite

`data/data.sqlite` holds four static tables: `names`, `projectile_data`, `squad_data`, `scenario_data`. The game reads them through `code/data/game_data.ts`, which is already committed. It does not update them. `strategic_map` writes a separate save file and opens it with `sqlite_connect` in `code/ts_compat/io.ts`.

The developer tools open `data/data.sqlite` through `code/ts_compat/tools_db.ts`. In the browser that posts to `POST /__sql`. There is no native addon and no WASM.

## Benchmark

`npm run bench` times the TypeScript hot paths (math, penetration, the grid, projectiles, vehicles, soldier AI, and `World.update`). It does not compare against Python. The old side-by-side numbers were machine-specific and were not kept.

## What was ported

Every former `.py` under `code/` has a `.ts`. The file-by-file table used to live in this document and was generated by `test/analyze_imports.py`. That script and the table were removed with the Python. The previous revision of this file, and `master`, still list every module.

The chunks, in merge order:

- #242, chunk 1: toolchain, `code/ts_compat`, and the first leaves (`math_2d`, battlegroup generator, orders, crew-action enum, small helpers).
- #245, chunk 2: static game data exported from `data.sqlite`, `penetration_calculator`, `name_gen`, `spawn_object`, and the coffee-grinder cycle.
- #248, chunk 3A: object definitions for batteries, buildings, components, consumables, containers, effects, wearables, optics, radio, terrain, and vehicle engines, plus the matching AIs.
- #252, chunk 3B: the world grid, `vehicle_diagnostics`, `tools/armor_thickness`, and the simple AIs.
- #255, chunk 3C: projectile, gun, grenade, and turret AI, and the weapon definitions.
- #258, chunk 4A: vehicles and vehicle AI.
- #265, chunk 4B: `ai_human` and the human object definitions.
- #259, chunk 4C: the menus, `squad_builder`, and the faction AI.
- #267, chunk 5A: `engine/world`.
- #269, chunk 5B: `map_generator`, `strategic_map`, and the rest of `world_builder`.
- #272, chunk 5D phase 1: the developer tools and `data/query_check`.
- #273, chunk 5C: graphics, `twe.ts`, the canvas pygame shim, `web/`, and CI.
- #274: squad-leader engage, and `int` / `float` text.
- #275, chunk 5D phase 2: the developer tools in the browser, and `POST /__sql`.

`engine/log.ts` uses `node:fs`. Importing it creates `logs/<timestamp>/` in the process working directory. A Node run from the repo root writes `/logs/`, which is gitignored.

## Behavior that is easy to miss

These are preserved, not "fixed".

- `calculate_acceleration` builds a `results` dict and returns only the number. `GRAVITY` is `-9.8`. The `g` argument of `calculate_acceleration` defaults to `+9.81` because rolling resistance uses the magnitude.
- `get_vector_rotation` swaps the axes of a normal rotation matrix so it matches in-game coordinates. `get_rotation` calls `atan2(delta_x, delta_y)`, not `atan2(delta_y, delta_x)`.
- `get_normalized_angle` quantizes to 0.01 degrees via `round(degrees % 360, 2)`.
- `regress_to_zero` uses `if / elif`. A positive value that steps past zero is clamped to 0. A negative value with a large `time_passed` is increased by the whole step and, if it lands past the dead zone, stays positive. `regress_to_zero(-0.1, 1)` returns `0.9`. Issue #243.
- `AIOptic.get_dispersion_multiplier` throws when magnification and quality are still 0 and distance is 500 or more. Issue #244.
- `get_optimal_column_count` returns `1` for `amount <= 0`. The ceiling division is `-(-amount // columns)`.
- `calculate_penetration` at exactly `max_distance` (5000) still takes the interpolation branch, which asks for the column `5500`. That column is not in the table. The port raises `KeyError`.
- `get_column_coords` computes a row count and a remainder and never reads them.
- `get_random_constrained_coords_v2` prints, grows `max_size` by 1000, and raises `ValueError` after 10 tries.
- `cache_check` in `math_2d` is unused.
- `world_radio.add_radio` removes that radio from every channel first, so a radio sits on one frequency. Empty channel lists are left behind. `send_message` on a frequency that was never used raises `KeyError` (a missing property read in TS).
- `engine/_init_.ts` is not a package index. Nothing imports it.
- `world_builder` imports the AI classes and `map_generator`, and those import `world_builder` back. Humans load through `register_humans.ts` and vehicles through `register_vehicles.ts`.
