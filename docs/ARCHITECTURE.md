# GS Core v2 Architecture

**Status:** Live production architecture (salt block `138560..138579`)  
**Repository:** `STELS37/gs-code` (`origin/main`)  
**Runtime Policy:** Zero-libc static ELF64 binaries, deterministic builds (`DET=2/2`), strict moratorium on new `*_gate.gs`, `*_policy.gs`, `*_soak.gs`, `*_verify.gs`, and `*_harness.gs` modules inside `std/`.

## 1. Repository Footprint (Current `origin/main`)

- `std/`: 92 pure `.gs` modules (93 files total; under the `<120` pure-module target)
- `tools/`: 41 pure-GS tool directories
- Tracked files: 838 (excluding `docs/ARCHITECTURE.md` prior to this revision)
- Bootstrap seed: `bootstrap/gs-seed.x86_64.elf` (323,053 B, pinned by `bootstrap/gs-seed.x86_64.elf.sha256`)

## 2. Live Resident Daemons (`systemd` on `de3`)

GS separates the write-path daemon from the read-only RAM symbol atlas sidecar, both running as zero-libc static ELF64 binaries with strict systemd sandboxing:

### `gsd.service` (Write-Path Swarm Daemon)
- **Binary:** `/usr/local/libexec/gs/gsd.elf --xnode`
- **Socket:** `/run/gsd/gsd.sock` (`RuntimeDirectory=gsd`, `RuntimeDirectoryPreserve=yes`, `StateDirectory=gsd`)
- **Hardening:** `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `ReadWritePaths=/var/lib/gsd /run/gsd`, `LimitNOFILE=65536`, `MemoryMax=512M`
- **Control CLI:** `/usr/local/bin/gsd-ctl` (symlink to `/usr/local/libexec/gs/gs_gsd_ctl.elf`, 26 KB; also exposed as `gs-mcp-v2` and `gs-code-mcp`)

### `gsd-ipc.service` & `gsd-ipc.socket` (RAM Symbol Atlas Sidecar)
- **Binary:** `/usr/local/libexec/gs/gsd_resident.elf`
- **Preflight:** `ExecStartPre=/usr/local/libexec/gs/gsd_resident.elf --audit-wal`
- **Socket:** `/run/gsd/gsd-ipc.sock` (`SocketMode=0660`, `Backlog=4096`, `RemoveOnStop=no`)
- **Hardening:** `PrivateNetwork=yes`, `MemoryDenyWriteExecute=yes`, `RestrictAddressFamilies=AF_UNIX`, `CapabilityBoundingSet=`, `IPAddressDeny=any`, `ProtectKernelTunables=yes`, `ProtectKernelModules=yes`, `ProtectControlGroups=yes`, `ProtectProc=invisible`, `ProcSubset=pid`, `UMask=0077`, `LockPersonality=yes`

### Supporting Periodic Units
- `gsd-cas-sync.timer` / `gsd-cas-sync.service`: periodic pure-GS PQC CAS pull sync (60s)
- `gs-entrypoint-guard-sweep.timer`, `gs-unit-drift-check.timer`, `gs-wg-keepalive-check.timer`, `gs-worktree-hygiene-gate.timer`, `gs-om-fleet-preflight.timer`, `gs-tmp-sanitize.timer`, `gs-revolution-cleanup.timer`

## 3. Monolithic `gs` CLI

- **Entrypoint:** `/usr/local/bin/gs` -> `/usr/local/libexec/gs/gs.elf`
- **Source:** `tools/gs-cli/gs_main.gs` (compiled via `./bootstrap/gs-seed.x86_64.elf --det-compile tools/gs-cli/gs_main.gs <out> --cli --regions 0 --scalars 0`)
- **Aux Modules in `tools/gs-cli/`:**
  - `gs_main.gs`: top-level zero-libc multicall dispatcher (`brief`, `status`, `doctor`, `build`, `run`, `test`, `check`, `verify`, `land`, `query`, `patch`, `graph`, `replay`, `help`, plus unified/evolution/sandbox routes)
  - `gs_aux.gs`: auxiliary command implementations (`check`, `lint`, `audit-tree`, `audit-tmp`, `exec-det`)
  - `gs_dep_resolver.gs`: dependency graph resolution for incremental builds
  - `gs_o32_cas_build.gs`: `.o32` CAS incremental build driver
  - `gs_multicall_router.gs`: multicall dispatch tables
  - `gs_surface_lower.gs`: surface syntax lowering (`build-graph`, `dep-hash`)
  - `gs_unified_cli.gs`: numeric contract CLI mode

## 4. `.o32` CAS Incremental Linker

Modular compilation replaces monolithic rebuilds and eliminates legacy `*-parts/` layouts:

- **Backend emitter:** `/usr/local/bin/gs-o32-emit` -> `/usr/local/libexec/gs/gs_o32_backend.elf` (230 KB)
- **CAS build driver:** `/usr/local/libexec/gs/gs_o32_cas_build.elf` (78 KB, built from `tools/gs-cli/gs_o32_cas_build.gs`)
- **Chunk cache & linker:** `/usr/local/bin/gs-o32-link` -> `/usr/local/libexec/gs/gs_chunk_cache.elf` (185 KB)
- **Atlas tool:** `/usr/local/bin/gs-atlas` -> `/usr/local/libexec/gs/gs_atlas.elf` (398 KB)
- **Contract:** Deterministic object emission into content-addressed storage keyed by source and dependency hash; warm link skips recompilation when transitive dependencies are unchanged.

## 5. Structured JSON Diagnostics (`--diag=json` / `--diag-json`)

`tools/gs-cli/gs_main.gs` implements schema v1 structured JSON diagnostics on stderr (`fd 2`), aligned with `src/selfhost/compiler-command.gs` (`cc_diag_json_schema_ver() == 1`):

- **Flags:** `--diag=json` or `--diag-json` accepted in leading (`gs --diag=json <cmd> ...`) or trailing (`gs <cmd> ... --diag=json`) position.
- **Default behavior:** Without either flag, existing plain-text diagnostics (`WHAT/WHY/FIX` and `Unknown command: ...`) are preserved verbatim.
- **Schema v1 payload (unknown option):**
  ```json
  {"schema":1,"severity":"error","code":"E_UNKNOWN_OPTION","exit_code":2,"command":"doctor","arg":"--bogus-flag","what":"unknown doctor option '--bogus-flag'","why":"fail-closed CLI flag check (Invariant #4, rc=2)","fix":"gs doctor --help | gs brief <symbol_or_file>"}
  ```
- **Schema v1 payload (unknown command / subcommand):**
  ```json
  {"schema":1,"severity":"error","code":"E_UNKNOWN_COMMAND","exit_code":2,"what":"unknown command","arg":"--nonexistent","why":"fail-closed CLI routing (Invariant #4, rc=2)","fix":"gs help | gs brief <symbol_or_file>"}
  ```
- **Escaping:** Zero-libc byte escaper (`gm_write_json_esc`) escapes `"`, `\`, `\n`, `\r`, `\t`, and maps control bytes `< 0x20` to `.` in a single bounded `sys_write(2, ...)` call.
- **Seed compiler diagnostics:** `bootstrap/gs-seed.x86_64.elf --det-compile` emits structured JSON status on stdout (`{"mode":"det-compile","status":"PASS|FAIL","bytes":...,"det":...,"zero_libc":...,"sha256":"..."}`) and structured error codes on stderr (e.g., `E_S2_RESOLVE`).

## 6. Stage 2 State (GS Core v2 4-Week Plan)

- **Done / Active in Production:**
  - Resident zero-libc `gsd.service` (`/run/gsd/gsd.sock`) and `gsd-ipc.service` (`/run/gsd/gsd-ipc.sock`) live on `de3`
  - Monolithic zero-libc `gs.elf` CLI live at `/usr/local/bin/gs`
  - `.o32` CAS incremental build and chunk-cache linker binaries deployed under `/usr/local/libexec/gs/`
  - `std/` consolidated below 120 modules (92 `.gs` modules currently) with strict moratorium enforced on new gate/policy/soak/verify/harness files
  - Structured JSON diagnostic schema v1 (`--diag=json` / `--diag-json`) wired into `gs_main.gs` CLI error paths (`E_UNKNOWN_OPTION`, `E_UNKNOWN_COMMAND`)
  - Canonical `docs/ARCHITECTURE.md` established from live state
- **In Flight (Separate Parallel Worktrees):**
  - `record-emitter.gs` and compiler `i64` / calling-convention work
  - `spec/multiarch` execution paths
  - Further `std/` cleanup and `*-parts/` consolidation
  - Expanding `--diag=json` emission into lower compiler stages (S1/S2/S3) as those modules converge

## 7. Build & Verification Contract

All binaries are built locally from git source only using the pinned bootstrap seed:

```sh
./bootstrap/gs-seed.x86_64.elf --det-compile <entry.gs> <out.elf> --cli --regions 0 --scalars 0
```

Verification requirements before landing on `origin/main`:
1. `DET=2/2` (two independent compiles yield identical SHA-256)
2. Zero-libc (`zero_libc: 1`, no `PT_INTERP` / `PT_DYNAMIC`)
3. Clean execution under `env -i PATH=""`
4. No new `*_gate.gs` / `*_policy.gs` / `*_soak.gs` / `*_verify.gs` / `*_harness.gs` in `std/`

## Entry-Point Effect Contract

Standalone executables built with `gs-seed --det-compile` without `--cli` must declare an `effect(...)` annotation on `fn main` (for example `effect(write)` or `effect(mmap, write)`). Without `--cli`, an effectless (pure) `fn main` compiles as an 8-byte stdin/stdout numeric filter binary that exits with code `2` on EOF or short read (whereas `gs build` passes `--cli --regions 0 --scalars 0` and emits a 1-line stderr warning on effectless `fn main`).

## 8. Canonical `global_goals[]` & North Star Pillars (`GS-AUTO-OPT-P4-ATLAS-CANON`)

GS Code tracks an ordered multi-goal list (`global_goals[]`, read from `evolution/global-goals.tsv` with backward-compatible fallback to legacy single-string `goal.txt` and `evolution/north-star.txt`):

- **Goal #1 (`global_goals[0]`):** Deliver GS Code as a strictly boxed, cross-platform product installable on ANY system (deterministic zero-libc runtime, hermetic packaging, zero host leaks).

All GS Code optimization, automation, gating, and Atlas decisions enforce four supporting pillars:

1. **Maximum runtime speed of compiled programs** — optimize end-to-end latency, throughput, and syscall/memory footprint of zero-libc ELF64 outputs under strict `DET=2/2` determinism.
2. **Maximum speed and throughput of agents** — eliminate manual optimization loops, redundant rebuilds, and repeated full-repo scans via incremental `.o32` CAS builds, scoped leases (`gs-fn-lease`), and automated gating.
3. **Minimal defect/bug risk via fail-closed gates** — enforce static, W^X (`PT_LOAD=2`, `RW=1`, `RE=1`, `RWE=0`), `DOC_COV=100.0%`, `DEBT_TAGS=0`, parity, cold-vs-warm divergence, and regression-rejection gates by default (`--no-verify` forbidden).
4. **Maximum ergonomics for developing any program on GS Code** — provide unified CLI discovery, structured JSON diagnostics, clean filesystem hygiene, deterministic packaging, and automatic rollback on regression.

## 9. Unified `atlas-auto-opt-v1` Telemetry & Automation Contract

The `atlas-auto-opt-v1` contract links profiling, ROI classification, decoupled benchmarking, fail-closed promotion, and PQC fleet rollout into a single pipeline with zero manual crutches:

- **Hook identifier:** `"atlas_hook": "atlas-auto-opt-v1"`
- **Pipeline stages:**
  1. **Profile & Divergence Detection (`gs-auto-optimizer`):** Pure-GS zero-libc profiling, ELF64 W^X inspection, ROI-gated scoring, fail-fast regression reject, and `226960` cold-vs-warm `dep_resolver` divergence detection.
  2. **ROI Classification (`gs-roi-gate`):** Classifies candidates across Tier A/B (`--category`, `--base-bytes`/`--cand-bytes`, `--base-syscalls`/`--cand-syscalls`, `--loadavg`, `--quiet-load-max`, `--json --strict`).
  3. **Decoupled Benchmark (`gs-decoupled-bench`):** Two-phase gate separating static/W^X validation (`phase1 --bin BIN --json`) from load-aware runtime benchmark gating (`phase2 --roi-verdict ... --check-only --json`).
  4. **Fail-Closed Promotion (`gs-ship`):** Acquires lease, runs `gs-critic-gate` and `gs-decoupled-bench phase1`, backs up the prior binary, promotes atomically, runs post-promotion `--selftest` and `strace` (`BRKS=0`), releases lease, and rolls back automatically on failure.
  5. **PQC Fleet Rollout (`gs-fleet-autoupdate`):** Packages, transfers, verifies SHA-256/manifest/W^X, rejects tampered artifacts, activates atomically with selftest/JSON reporting, and auto-rolls back across cluster nodes (`ru1` excluded).
- **Verdict & `gs_ship_action` contract:**
  - `ROI_PASS` (`rc=0`) -> `gs_ship_action`: `PROMOTE` (eligible for `gs-ship` atomic promotion)
  - `ROI_PARKED` -> `gs_ship_action`: `HOLD_PARKED` (parked when gain is below promotion threshold) or `HOLD_NOISY` (held when host load exceeds quiet window)
  - `REJECT_REGRESSION` (`rc=12`, `revert_required=true`) -> `gs_ship_action`: `DISCARD` (fail-fast reject; revert required)
  - Cold-vs-warm `226960` divergence (`rc=13`, `detected=true`, e.g. `cold_deps=0 warm_deps=1`) -> `gs_ship_action`: `FIX_CACHE_LOCK` (fail-closed cache lock remediation required)
- **Verification gates enforced by Atlas:** `DET=2/2`, `PT_LOAD=2 RW+RE`, `RWE=0`, `NEEDED=0`, `INTERP=0`, `DYNAMIC=0`, `DOC_COV=100.0%`, `DUP_FNS=0`, `DEBT_TAGS=0`, `STRACE BRKS=0 FD_DELTA=0`, `SOAK64 BAD=0/64`, and `FWD_LIFO_REV=PASS DIRTY_AFTER_REV=0`.

## 10. Live Pure-GS Automation Binary Registry (`de3`)

| Binary | Live Path | Size (B) | SHA-256 Prefix (Full) | Role |
| :--- | :--- | ---: | :--- | :--- |
| `gs-roi-gate` | `/usr/local/bin/gs-roi-gate` | 63424 | `48511ecaf1e39378` (`48511ecaf1e39378643f2ae31ec0ce12208a7a99660791171a3f6971d70e8714`) | ROI tier & noise classification gate |
| `gs-ship` | `/usr/local/bin/gs-ship` | 23710 | `ce8132e07546de86` (`ce8132e07546de86e292d2d68bfa38c3f636897512dcbbfb9ad460df2b70f554`) | Fail-closed atomic promotion & rollback wrapper |
| `gs-auto-optimizer` | `/usr/local/bin/gs-auto-optimizer` | 31968 | `97dc6724487795fa` (`97dc6724487795fa7d1be1ad6be47db8e895da0edc8828649023d4fb1109cde1`) | Automated profiling, ROI scoring & `226960` detector |
| `gs-fleet-autoupdate` | `/usr/local/bin/gs-fleet-autoupdate` | 43990 | `47ff0a98c9061741` (`47ff0a98c9061741145b74d2bd5c2c33b42f9bbfd330cec4ba7e711c6c49d18d`) | Signed PQC fleet packaging, verify & auto-rollback |
| `gs-canon-fs-clean` | `/usr/local/bin/gs-canon-fs-clean` | 20578 | `1b71221d17cffc9b` (`1b71221d17cffc9bbabe19286a54e58b1e8fca4665650ea35a7c18f328e448f2`) | Canonical filesystem & scratch hygiene cleaner |
| `gs_dep_resolver.elf` | `/usr/local/libexec/gs/gs_dep_resolver.elf` | 92576 | `b5ef3a99b523b467` (`b5ef3a99b523b467682469fb22ab95598d5d01fe7d55480d053842f9d195fef5`) | Transitive `.d`-sidecar dependency graph resolver |
| `gs-roadmap-queue` | `/usr/local/bin/gs-roadmap-queue` | 31604 | `c8eb1d8c75d1331e` (`c8eb1d8c75d1331e1ff101566b076612582f23f4f793d0cdf335a2c1279b12fd`) | Roadmap queue discovery & dedup status CLI |
| `gs-decoupled-bench` | `/usr/local/bin/gs-decoupled-bench` | 47418 | `f2cb81e50d2b09ba` (`f2cb81e50d2b09baef1f490900bd2c55e89e679be3fe68fb98d99a732baef5c9`) | Two-phase decoupled W^X & runtime bench gate |
| `gs-auto-pipeline-check` | `/usr/local/bin/gs-auto-pipeline-check` | 15041 | `229679147db4fcda` (`229679147db4fcdac0f085ac4b2b98994e88d48c8f0005bab5504020bb23e8d6`) | Canonical 9-stage automation contract checker |
| `gs-critic-gate` | `/usr/local/bin/gs-critic-gate` | 68754 | `ddc1f305bef13ffe` (`ddc1f305bef13ffe15a74ad3543a6d4d9a69c190a405168a276f3580919b3f61`) | Static/ELF/patch/LIFO-revert fail-closed critic gate |
| `gs-atlas-fed-sync` | `/usr/local/bin/gs-atlas-fed-sync` | 40488 | `3e431ae5795add14` (`3e431ae5795add14919bead0a9dc500989e8fed6790d3c02cf31c489abc18564`) | Federated PQC Atlas roadmap & index sync |
| `gs-priv-cache-exec` | `/usr/local/bin/gs-priv-cache-exec` | 36576 | `bc49021ae60c25c5` (`bc49021ae60c25c5ff49a7a392f9b823953f69264151147bb4079b5c22fa923f`) | Isolated bind-mount cache runner for pre-commit gates |
| `gs-live-pin` | `/usr/local/bin/gs-live-pin` | 44349 | `a6f1079346c59b03` (`a6f1079346c59b039e746ffbb63c7f53dbdf8bcaf61910a713b178e263159b98`) | Single-trunk live binary pin verifier |
| `gs-fn-lease` | `/usr/local/bin/gs-fn-lease` | 39290 | `15224d4412d7a42e` (`15224d4412d7a42e003770570a71271ab3a165b62030fe44f74032b8a803b2a2`) | Scoped function-level lease manager |
| `gs-commit-train` | `/usr/local/bin/gs-commit-train` | 101760 | `ee6d604854ebb3f7` (`ee6d604854ebb3f7449416751396d201b8e9869a9ef651679c73dbd9611b2f6d`) | Integration train packaging & verification driver |

## Foundational Operating Invariant
- Zero manual confirmations: proceed autonomously within scoped gates and emit fail-closed errors (`WHAT|WHY|FIX`).
- Zero wasted agent slots on fluffy reports, checklists, doc-refreshes, or empty audits.
- 100% focus on code, verified strict W^X zero-libc gates (`DET=2/2`, `rwe=0`, `interp=0`, `needed=0`, `iterate() nargs <= 6`), and closing live Atlas rows.
- Canonical retention: export verified release patches and `SHA256SUMS` to `0700 /var/lib/gsd/releases/` (never rely on ephemeral `/tmp`).


## Strict Merge/Parity Order & Anti-Spin Scheduler Contract

### Strict Merge/Parity Order (`GS-ANTISPIN-PARITY-ORDER`)
All cross-component merge and parity promotions MUST follow the strict monotonic stage sequence below (recomputing Atlas and passports once via `GS-AST-EDIT-P4`, never per-branch):

1. `o32` (rank `1`) — backend/codegen parity first.
2. `chunk_cache` (rank `2`) — `GR3B v2` / `GSCIDX01` chunk-cache index parity.
3. `passport_integrity` (rank `3`) — `.vb3` (`3367542`) passport integrity gate.
4. `arch_ext` (rank `4`) — architecture extensions and helper modules.
5. `atlas_recompute` (rank `5`) — single incremental Atlas/passport recomputation via `GS-AST-EDIT-P4` (`atlas_recompute_once=1`; duplicate or out-of-order recomputes are rejected).

Upstream dependencies verified `DONE`: `GS-ANTISPIN-SEED-SINGLE-ROOT`, `GS-AST-EDIT-P4`.

### Anti-Spin Autodetect Scheduler (`GS-ANTISPIN-AUTODETECT-SCHEDULER`)
- **Repeated-blocker detection (`detect_repeat_sig>=2`):** when `>= 2` branches emit the same error signature, pause local retries and promote a single root-fix task (`PAUSE_LOCAL_RETRIES_DISPATCH_SINGLE_ROOT_FIX`).
- **Dependency-graph ordering (`dep_order=1`):** validate DAG ordering via Kahn indegree topological traversal and fail closed on cycles.
- **External-failure quarantine (`ext_quarantine=1`):** isolate external errors (e.g. HTTP 500, worker-cap limits) into an exponential-backoff quarantine lane so local agent loops never spin.
- **Upstream dependencies verified `DONE`:** `GS-ANTISPIN-EXT-GATED-ISOLATION`; remaining roadmap dependency: `GS-ANTISPIN-PARITY-ORDER` (addressed by this section and gate).
- **Pure-GS gate:** `tools/gs-atlas/gs_antispin_sched_gate.gs` (zero-libc, zero-heap, strict W^X, `DET=2/2`, complements live Python helper `/usr/local/bin/gs-antispin-sched`).
