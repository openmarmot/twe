# AGENTS.md
## For AI assistants working on TWE (To Whatever End)

TypeScript WW2 tactical simulation on the `typescript-port` branch. Simulates individual soldiers and vehicles with realistic physics, AI, and penetration mechanics. The Python sources are on `master` and in git history. Do not look for `.py` files under `code/` on this branch.

---

## Quick Commands

```bash
# AI testing - runs quick battle and exits after N seconds (excellent for smoke-testing vehicle/AI changes):
npm run build && node ts_build/code/twe.js --ai-test civilian 3

# Typecheck and tests
npm run typecheck
npm test

# Benchmarks (TypeScript timings only)
npm run bench

# Browser
npm run serve
# http://127.0.0.1:8080/           launcher
# http://127.0.0.1:8080/play.html  game

# Effective armor
node ts_build/code/tools/armor_thickness.js 20 60
```

**Controls**: WASD move, F fire, TAB menu, ~ debug (vehicle diagnostics), [ ] zoom

**Vehicle/AI debugging tip**: Use `--ai-test` and the ~ debug overlay for rotation/throttle/brake issues. Heavy vehicles and casemates frequently exercise the ROTATING path.

---

## Code Structure

```
code/
  twe.ts              # Entry point (npm run serve, or node ts_build/code/twe.js)
  engine/             # Core game + world_builder.ts (vehicle defs)
  ai/                 # AI modules: ai_human.ts, ai_vehicle.ts (physics), ai_human_vehicle_*.ts (crew)
  data/               # game_data.ts (sole source of static names, projectiles, squads, scenarios)
  tools/              # armor_thickness.ts, image_tool.ts, squad and projectile tools
  ts_compat/          # random, math, copy, and the canvas pygame shim
```

**Key Files**:
- `engine/world.ts` - Main simulation loop
- `engine/graphics_2d_pygame.ts` - Rendering
- `engine/world_builder.ts` - Vehicle/turret/engine/wheel definitions (weight, max_engine_force, rotation_speed, turret rotation_range, etc.)
- `ai/ai_human.ts` - Human AI (task dispatch via `self.task_map`)
- `ai/ai_vehicle.ts` - Vehicle physics (throttle/brake/wheel_steering, update_physics, rolling resistance by terrain, rotation gate)
- `ai/ai_human_vehicle_driver.ts`, `ai/ai_human_vehicle_gunner.ts`, `ai/ai_human_vehicle.ts` - Crew role coordination
- `ai/ai_human_vehicle_crew_action.ts` - VehicleCrewAction enum (DRIVING, ROTATING, WAITING_FOR_ROTATE, etc.)
- `engine/vehicle_diagnostics.ts` - Vehicle debug screens

---

## Code Style

### Imports
```typescript
import * as random from "../ts_compat/random.js";

import { Graphics_2D_Pygame } from "./engine/graphics_2d_pygame.js";
import * as math_2d from "./engine/math_2d.js";
```
- Imports use a `.js` suffix. Group the stand-ins, then the game modules. No `from` of a `.py` file.

### Naming
- `snake_case`: vars/functions (`world_coords`, `update_task_engage_enemy`)
- `PascalCase`: classes (`AIHuman`, `World`)
- `lower` abbreviations: `ai`, `wo` (WorldObject)

### Formatting
- 4-space indent, 40-char line for long conditionals OK
- 1 blank line between funcs/classes
- Double quotes for strings, single for dict keys

### Patterns
- **AI State**: `self.memory = {}` dict, dispatch via `self.task_map['task_name']()`
- **Queues**: `add_queue`, `remove_queue` for thread-safe world ops
- **Coords**: `world_coords` = `[x, y]` list; `screen_coords` for display
- **Long methods OK**: `update()` can be 100-500+ lines (AI dispatchers)

### Error Handling
- Minimal try/except. Prefer centralized logging:
  ```typescript
  log.add_data('error', 'msg', true);
  ```
- Avoid throwing for ordinary misses. Validate early: `if (obj === null) return;`

### Comments
- Module headers: triple-quoted with "repo :" URL and notes section
- Inline comments used for explanations, section dividers, and notes (e.g. `# note - ...`)

---

## Key Conventions

### AI Task Dispatch
```typescript
this.memory["current_task"] = task_name;
this.memory[task_name] = task_details;
// ...
if (this.memory["current_task"] in this.task_map) {
    this.task_map[this.memory["current_task"]]();
}
```

### Vehicle/Magazine Access
```typescript
// Check ammo (in ai_human.ts)
const [ammo_gun, ammo_inventory, magazine_count] = this.check_ammo(weapon, vehicle);

// Compatible magazines: vehicle.ai.inventory + vehicle.ai.ammo_rack
// Filter by: magazine.is_gun_magazine and weapon.world_builder_identity in magazine.ai.compatible_guns
```

### Vehicle Crew Coordination (Driver / Gunner / ROTATING)
- Crew roles use `VehicleCrewAction` enum (`ai_human_vehicle_crew_action.ts`).
- Key states for hull rotation: driver `ROTATING`, gunner `WAITING_FOR_ROTATE`.
- Loose coordination: each role reads the other's `memory["task_vehicle_crew"]["current_action"]`.
- Driver `action()` (runs frequently) mutates `vehicle.ai.throttle`, `brake_power`, `wheel_steering` directly.
- `action()` most frames; `think()` on `think_interval`.
- Rotation in `ai_vehicle.ts` only applies if `current_speed > ~0.05` **or** `wheel_steering` is commanded. Combined with terrain `rolling_resistance_coeff` (0.3 on trees) and vehicle weight/engine force from world_builder, this commonly causes heavy casemates (Elefant etc.) to get stuck in ROTATING.
- Vehicles with narrow `rotation_range` on their turret (world_builder) depend heavily on this system.

### World Object Properties
- `is_vehicle`, `is_human`, `is_gun_magazine`
- `ai.inventory`, `ai.ammo_rack` (vehicles)
- `ai.projectiles` (magazine contents)
- `ai.projectile_type` (projectile categorization)

---

## Post-Edit Workflow
1. Typecheck: `npm run typecheck`.
2. Tests: `npm test`.
3. Smoke test: `npm run build && node ts_build/code/twe.js --ai-test civilian 4`.
4. Manual test: `npm run serve`, then http://127.0.0.1:8080/play.html . Use `~` for vehicle diagnostics when debugging throttle/brake/rotation states. Pay special attention to heavy vehicles and casemates on tree/vegetation tiles.

---

## TypeScript

This branch is TypeScript only. Conventions and the `code/ts_compat/` stand-ins are in `code/PORTING_TS.md`. The Python game is on `master`.

```bash
npm run typecheck
npm run build
npm test
```

## Git
- `main`: stable, `dev`: active development
- **NEVER commit/push without explicit request**
