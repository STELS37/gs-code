# AGENTS.md — Pure-GS Zero-Dependency Control Plane (`gs-code`)

If you are a new AI agent connecting to `/srv/projects/gs-code`, read this first. Everything below follows the owner-locked **5-Contour Architecture Doctrine** (2026-12-26).

## 1. 5-Contour Architecture Doctrine & Non-Negotiable Invariants
- **Single directory, direct-to-main**: NO feature branches, NO git worktrees. All agents work directly in `/srv/projects/gs-code` and land atomically on `origin/main` via `flock -x .git/gs-land.lock` + isolated `GIT_INDEX_FILE` (never touch unrelated dirty files owned by parallel agents).
- **Zero new foreign files**: `NEW_PY=0`, `NEW_SH=0`, `NEW_MJS=0`, `NEW_C=0`, zero `.bak*` / `.mcpbackup.*`. Commit only `.gs` sources (and canonical docs); compiled `.elf` binaries live in `.gs-cache/` or `/tmp/` during verification (cleaned afterwards).
- **Preserve `REPO_ELF_COUNT=7`**: only the 7 tracked bootstrap stage ELFs live in Git (`bootstrap/gs-seed.x86_64.elf` + 6 files under `bootstrap/stages/`).
- **Zero libc**: all compiled ELF64 binaries are static `ET_EXEC` x86_64 with `PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`.
- **Sequential low-priority builds**: compile sequentially with `nice -n 10`, clean `/tmp` after verification.

### The 5 Closed Contours
1. **Contour 1 — Transactional Symstore (`gs sym`)**: single-place OCC DAG (`std/symbol_store.gs` + `gs_symstore_dag`) with `gs sym lease|commit|batch-commit|query|health|materialize|gc` and atomic `gs land` projection to `origin/main`.
2. **Contour 2 — S1–S5 v2 Compiler & Chunk Linker**: lifts legacy S1/S5 ceilings (0-arg `fn`, unary `-`, `;`, `let _ = ...`, native bitwise/div/mod, `std/arena`, per-symbol `.o32` chunk cache).
3. **Contour 3 — Unified Native `gs` + `gs mcp` & Zero-Foreign**: collapse `scripts/gs` (44.8 KB, 1,279 LOC POSIX `.sh`) into the **8 orthogonal native commands** (`new | build | run | test | check | sym | cas | doctor`) plus `mcp` and `bootstrap` in one static zero-libc ELF (`std/gs_unified_router.gs`, `std/gs_cli_router.gs`). Zero duplicate symbols across `std/*.gs` (`STD_DUPLICATE_FNS=0`). Canonical byte/buffer/epoll I/O lives in `std/io.gs`.
4. **Contour 4 — Real Byte-Buffer Runtime + Multi-Arch**: `std/arena`, `std/io`, `std/io_contract`, `std/net_contract`, `std/target_{abi,header,layout}.gs` with `DET=2/2`.
5. **Contour 5 — Canonical Repo Topology & Evolution Loop**: flat directories, bounded `.gs` module sizes, generated maps/xrays, continuous dedup (`gs check --dedup`).

## 2. Current Verified Foreign Surface (Remaining to Retire)
- `scripts/gs`: 44,829 B / 1,279 LOC POSIX shell wrapper (50+ subcommands mapped into the 8 orthogonal commands + `mcp` + `bootstrap`).
- `src/mcp-stdio.mjs`: 24,530 LOC (fenced until owner-approved cutover to native `gs mcp`).
- `src/cli.mjs`: 40,743 LOC (fenced via `/usr/local/bin/gs-code` symlink until cutover).
- Remaining C/headers: **9 `.c` + 22 `.h`** (including fenced `selfhost-pure-gs/runtime/gs_driver_p3.c`, `src/native-tensor-cpu.c`, `tools/common/gs_tool_rt.h`).

## 3. Canonical `gs sym` & Agent Workflow
1. **Locate & inspect symbols** instead of rewriting large files:
   - `gs sym query <symbol>` / `gs sym map` / `gs sym health --strict`
   - Driver direct check: `./selfhost-pure-gs/bin/gs_driver_p3.elf query <file.gs> <symbol>`
2. **Compile & verify deterministically** (sequentially with `nice -n 10`, output to `/tmp/`):
   - `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> /tmp/<name>.a.elf [flags...]`
   - `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> /tmp/<name>.b.elf [flags...]`
   - Confirm identical SHA-256 (`DET=2/2`) and `./selfhost-pure-gs/bin/gs_driver_p3.elf --check-elf64 /tmp/<name>.a.elf`.
3. **Run & test**:
   - Feed scalar inputs via regular file redirection (`< input.txt`), not multi-process pipes.
   - Clean `/tmp/<workdir>` before finishing.
4. **Land directly on `origin/main`**:
   - Acquire `flock -x .git/gs-land.lock`, build commit with an isolated `GIT_INDEX_FILE` containing only your verified paths, push to `origin/main`.
   - Record exact SHA and verified counts in `/srv/projects/AGENT_BACKLOG.md` under `fcntl.flock`.

## 4. Universal Platform Law (`NO-PER-PROJECT-KERNELS`)
- Do **not** create monolithic per-project kernels under `apps/pure-gs/`.
- Reuse shared modules in `std/` (canonical `std/io.gs`, `std/io_contract.gs`, `std/arena.gs`, `std/symbol_store.gs`, `std/gs_unified_router.gs`, `std/gs_cli_router.gs`) and `selfhost-pure-gs/subsystems/`.
- Keep `std/*.gs` strictly collision-free (`STD_DUPLICATE_FNS=0`). Prefix module-internal helpers (`se_*` in `schema_engine.gs`, `pp_*` in `probe_proc.gs`, `ks_*` in `kit_selftest.gs`, `p24_*` in `phase24_http_kv_gate.gs`, `std_io_*` in `io.gs`, `gur_*` in `gs_unified_router.gs`).

## 5. Golden Pure-GS Module Template
```gs
// Minimal pure-GS module template (zero-libc, DET=2/2, collision-free prefix)
import std/io_contract

fn ex_add_checked(a:int, b:int) -> int = a + b;

fn ex_selftest(seed:int) -> int =
  let z = seed & 0 in
  let c0 = ex_add_checked(2 + z, 3) == 5 ? 0 : 1 in
  let c1 = ex_add_checked(10, -4) == 6 ? 0 : 2 in
  c0 | c1;

fn main(x:int) -> int = ex_selftest(x);
```
> Note: Only keep `(_tok & 0)` chains where strictly required to prevent DCE from dropping side-effectful syscall/buffer calls (as documented in `tests/std/kit_selftest.gs`); pure arithmetic expressions do not need them.

## 6. Compiler & Runtime Notes (Verified Reality)
- Current self-hosted driver: `selfhost-pure-gs/bin/gs_driver_p3.elf` (supports `--det-compile`, `--check-elf64`, `--list-deps`, `--doctor`, `build|run|test|query|patch|dedup`).
- Always verify `DET=2/2` and `PT_INTERP=0 / PT_DYNAMIC=0 / DT_NEEDED=0`.
- When passing `stdin` to zero-libc scalar ELFs, use regular file redirection (`< file`).
- Remote shell tools may strip `${...}` braces in inline strings — prefer structured file-write tools for multi-line files.

## 7. Safety Fences (Never Touch Without Owner Approval)
- Live `/opt/` deployments and `/etc/systemd/system/*.service`
- Fenced binaries/files: `src/mcp-stdio.mjs`, `/usr/local/bin/gs-code`, `src/selfhost/sha256.gs`, `selfhost-pure-gs/runtime/gs_driver_p3.c`, `src/native-tensor-cpu.c`, `tools/common/gs_tool_rt.h`
- Active MyVPN production traffic (`ru1`/`ru2`/`de2`) and `trading-executor-daemon.service`
