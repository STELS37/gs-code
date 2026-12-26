# AGENTS.md — Canonical Engineering Constitution (`STELS37/gs-code`)

> **Single Source of Truth for ALL AI agents** (`AGENTS.md`, symlinked from `CLAUDE.md` and `GEMINI.md`).
> Read this entire file before making any edit. Every rule below is mechanically enforced by `.githooks/pre-commit` and `tools/gs-canon/gs_canon.gs`.

## 1. Zero Foreign-Language Dependency Mandate (HARD FREEZE)
- **FORBIDDEN to add ANY new `.py`, `.mjs`, `.js`, `.ts`, `.cjs`, `.c`, `.cpp`, `.rs`, `.go`, or `.sh` files.**
- **ALL new code, tools, verifiers, apps, libraries, and tests MUST be pure `.gs`** compiled to static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=1`, 2-run bit-exact parity under `env -i PATH=""`).
- Existing legacy `.py` / `.mjs` / `.c` / `.sh` / `.md` files are **burn-down only** (`ratchet -> 0`). Never raise a ratchet ceiling; only retire dead legacy files and tighten ceilings.

## 2. Universal Platform Architecture & `2+ Independent Contexts` Rule
- GS is a **universal AI software development platform** — NOT an Office/ERP DSL. It targets games (`60 fps / 16.7 ms` budget, deterministic fixed-step `world_state + input_events + dt -> next_state -> render_cmds/audio_cmds`), interactive/web apps, mobile/desktop apps, servers/DBs, distributed systems, and low-level system code across Linux, Windows, macOS, Android, iOS, Web/WASM, x86-64, and ARM64.
- **Core Admission Rule (`2+ Contexts`)**: A new compiler/core/std primitive is admitted ONLY if it removes a real blocker, serves **at least 2 independent domains**, does not regress existing programs, and never embeds app-specific logic in the compiler.
- **Explicit Capabilities & Host Boundary**: Programs declare required capabilities explicitly (`effect(...)` + capability manifest). Unsupported target capabilities must **fail closed** with an exact reason. Thin platform adapters bridge OS/devices without re-implementing app rules.

## 3. Self-Contained Bootstrap & Strict `ELF_COUNT=7` (`eo=0`)
- The **ONLY** `.elf` binaries allowed in Git are the 7 bootstrap binaries under `bootstrap/` (`bootstrap/gs-seed.x86_64.elf` + 6 files in `bootstrap/stages/`, total `< 1 MiB`).
- **NEVER commit derived `.elf` binaries anywhere outside `bootstrap/`** (not in `examples/`, `integration/`, `tools/`, or `selfhost-pure-gs/`). Compile on-the-fly to `/tmp/` or `.gs-cache/cas/` during tests and clean up on exit.
- Any edit to `src/selfhost/*.gs` MUST re-converge `bootstrap/stages/*.elf` + `bootstrap/stages/SHA256SUMS` until both `--fixed-point` (`5/5_PASS`) and `--bootstrap` (`ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5`) pass bit-exact.

## 4. Phase 0 Kill-List Moratorium
- **FORBIDDEN**: new `*-hdr-pure-gs` micro-validators, `gs_coreutils_elim_wN.gs` wave gates, `cores-bundle-*`, `SCORECARD_*.md`, `.bak`/`.mcpbackup` clutter, or manual gate sprawl in `.github/workflows/ci.yml` (`<= 40` lines) / `.githooks/pre-commit` (`<= 45` lines).
- Register new declarative checks in `ci/mandatory-checks.json` and `evolution/ci-mandatory-catalog.json` (never hand-wire steps into `ci.yml`).

## 5. Branchless Fast-Forward & Clean Isolation
- **Branchless direct-to-main**: push via `git push origin HEAD:main` (zero feature branches, zero `git worktree`).
- **NEVER touch dirty `/srv/projects/gs-code`**. Always work in an isolated `/tmp/<task>` `--depth 1` clone, verify all gates, push fast-forward, and `rm -rf` your temp directory.
- **Single Continuous Evolution Model**: `Proposed -> Verified -> Accepted -> Built (CAS) -> Admitted -> Activated (hash-chained receipt) -> Usage Confirmed | HOLD/Rollback`. Active sessions keep their prior revision; new sessions get the fresh revision; replay is idempotent; incompatible state requires verified migration.

## 6. Exact Live Commands (Run in Order)
1. **Doctor & Supply-Chain (`7/7` ELFs, `< 1 MiB`)**:
   ```sh
   ./bootstrap/gs-seed.x86_64.elf --doctor .
   ```
2. **Self-Host Fixed-Point & Double-Bootstrap (`5/5_PASS`)**:
   ```sh
   ./bootstrap/gs-seed.x86_64.elf --fixed-point
   ./bootstrap/gs-seed.x86_64.elf --bootstrap
   ```
3. **Compile Pure `.gs` Deterministically (into `/tmp`, never into Git)**:
   ```sh
   env -i PATH="" ./bootstrap/gs-seed.x86_64.elf --det-compile <src.gs> /tmp/<out>.elf --cli --regions 0 --scalars 0
   ```
4. **Canonical Hygiene & Moratorium Gate (MUST PASS BEFORE PUSH)**:
   ```sh
   sh .githooks/pre-commit
   sh scripts/check-phase0-moratorium.sh
   ```
5. **Full Dynamic Test Suite**:
   ```sh
   sh scripts/gs-test-all.sh --jobs auto
   ```

## 7. Live Repository Map
- `bootstrap/` — Self-contained zero-libc seed (`gs-seed.x86_64.elf`) + 5 compiler stages + launcher (`stages/`).
- `src/selfhost/` — Canonical S1–S5 compiler sources (`source-inventory-builder`, `source-inventory-resolver`, `record-projector`, `record-emitter`, `record-elf-linker`).
- `std/` — Shared pure-GS standard library (`schema_engine`, `session_loop`, `game_loop_contract`, `frame_abi_contract_core`, `dns`, `x509_tbs`, `sha256`, `http`, etc.).
- `tools/gs-canon/gs_canon.gs` — Unified pure-GS zero-libc canonical control plane & dev engine v2 (`new`, `build`, `verify`, `lint`, `doctor`, `audit-tree`, `audit-tmp`, `exec-det`, `--selftest` 22/22); wired directly into `scripts/gs` (`scripts/gs new|build|verify|lint|canon|doctor --fast|audit-tree|audit-tmp|exec-det`, cached in `.gs-cache/cas/gs_canon_v2.elf`, 0 Python) and `scripts/gs-init.sh`.
- `examples/` — Independent vertical exams (`universal-game-exam/`, `servers-session-worker/`, `interactive-app-session/`).
- `ci/mandatory-checks.json` & `evolution/ci-mandatory-catalog.json` — Declarative mandatory CI catalogs.
- `docs/UNIVERSAL_PLATFORM_MATRIX.md`, `docs/RUNTIME_PRIMITIVES_AUDIT.md`, `docs/ROADMAP.md` — Active architecture & readiness maps.

## Continuation & Handoff Protocol (`CONTINUATION.jsonl`)
- **Single source of truth for multi-agent continuity**: `CONTINUATION.jsonl` tracks every active pure-GS project (`apps/pure-gs/*`, `exam-game-60fps`), core workstream, and engineering `idea` (`id`, `kind`, `status`, `path`, `last_state`, `next_step`, `ideas`, `verify`).
- **On session start**: Read `CONTINUATION.jsonl` (or run pure-GS verifier: `./bootstrap/gs-seed.x86_64.elf --det-compile tools/gs-canon/gs_continuation.gs /tmp/gs_cont.elf --cli --regions 0 --scalars 0 && env -i PATH="" /tmp/gs_cont.elf next CONTINUATION.jsonl && rm -f /tmp/gs_cont.elf`) so you immediately see all active workstreams, projects, and next steps.
- **Before stopping or pushing**: Update the relevant entry's `last_state` and `next_step` in `CONTINUATION.jsonl` (or append a new `kind:"idea"` / `"project"` / `"workstream"` line) so no engineering progress, architecture note, or idea is ever lost when another agent takes over. Verified automatically by `.githooks/pre-commit`.
## 8. Pure-GS Golden Test & Control-Plane Python Replacement Map
- **Rule**: Write every new test/script in pure `.gs` and run via `./scripts/gs test` or `./scripts/gs run`. One-off external oracle cross-checks stay strictly inside `.gs-cache/.oracle/`; only `.tsv` vectors + `.gs` go into Git. Do NOT add new `.py`/`.sh`/`.md` files.

### Golden 23-Line Pure-GS Test (`DET=1`, zero-libc, `env -i PATH=""`)
```gs
// Golden pure-GS test template (zero-libc, DET=1, env -i PATH="")
// Usage: ./scripts/gs run <file.gs>  (or compile via bootstrap/gs-seed.x86_64.elf)
fn check_add(a:int, b:int, want:int) -> int =
  ((a + b) == want) ? 1 : 0;

fn check_clamp(x:int, lo:int, hi:int) -> int =
  (x < lo) ? lo : ((x > hi) ? hi : x);

fn check_hash_step(h:int, b:int) -> int =
  ((h * 131) + b) % 1000000007;

fn run_tests() -> int =
  let t1 = check_add(20, 22, 42) in
  let t2 = check_add(-5, 5, 0) in
  let t3 = (check_clamp(-10, 0, 100) == 0) ? 1 : 0 in
  let t4 = (check_clamp(150, 0, 100) == 100) ? 1 : 0 in
  let t5 = (check_clamp(42, 0, 100) == 42) ? 1 : 0 in
  let t6 = (check_hash_step(0, 65) == 65) ? 1 : 0 in
  let t7 = (check_hash_step(65, 66) == 8581) ? 1 : 0 in
  let passed = t1 + t2 + t3 + t4 + t5 + t6 + t7 in
  (passed == 7) ? 0 : (100 + passed);

fn main() -> int = run_tests();
```

### 4-Script Control-Plane Replacement Map (`ci/mandatory-checks.json` -> `dependencies: []`)
| Python Script | Lines | Required `std/kit` / Runtime Primitives | Pure-GS Target |
| --- | ---: | --- | --- |
| `scripts/verify-mandatory-catalog.py` | 525 | `std/json` (parse/emit), `std/os-fs` (glob/read/atomic-write+flock), `std/proc` (`EF_PROC` exec), `std/sha256` | `tools/gs-canon/gs_mandatory_catalog.gs` |
| `scripts/test-std-schema.py` | 702 | `std/schema_engine`, `std/sha256` (`SHA256SUMS`), `std/os-fs` (walk/read TSV), `std/proc` (`det-compile` 2-run + ELF check) | `tools/gs-canon/gs_schema_gate.gs` |
| `scripts/gs-local-activate.py` | 374 | `std/sha256` (file digest), `std/os-fs` (atomic `rename`/symlink switch + JSON receipt), `std/proc` (confirm cmd), `EF_TIME` | `tools/gs-canon/gs_local_activate.gs` |
| `scripts/gs-ci-catalog.py` | 442 | `std/json` (catalog parse), graph topo-sort + cycle check (pure GS), `std/os-fs`, `std/proc` (run `.gs` gates) | `tools/gs-canon/gs_ci_catalog.gs` |
