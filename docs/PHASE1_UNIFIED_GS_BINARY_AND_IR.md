# Phase 1: Unified Multicall `gs` Binary & Single AST/SSA/Region IR

> Status: Phase 1 architectural specification (`GS-REV-PHASE1-UNIFIED-GS-CLI-AND-BACKLOG-FIX`).
> Moratorium (Phase 0): **0 derived `.elf` binaries committed to Git**; source `.gs` and `.md` only.

## 1. Live Repository Inventory (`origin/main` snapshot, `de3:/srv/projects/gs-code`)

| Metric | Count | Breakdown / Notes |
| --- | ---: | --- |
| Tracked files | 10,403 | Full `git ls-files` |
| `src/*.mjs` (`*.mjs` total) | 35 (54) | Core monolith + adapters (`cli.mjs`, `evolution.mjs`, `mcp-stdio.mjs`, `native-*.mjs`, `selfhost/*.mjs`) |
| `*.c` | 128 | `test: 93`, `integration: 20`, `examples: 3`, `scripts: 3`, `tools: 3`, `selfhost-pure-gs: 2`, `std: 2`, `benchmarks: 1`, `src: 1` |
| `*.py` | 44 | `test: 28`, `src: 12`, `docs: 2`, `benchmarks: 1`, `integration: 1` |
| `scripts/*.sh` (`*.sh` total) | 74 (647) | `integration: 291`, `selfhost-pure-gs: 135`, `test: 120`, `scripts: 74`, `examples: 13`, `tools: 8`, `benchmarks: 4`, `pillar5: 2` |
| Tracked `*.elf` | 2,642 | `tools/: 16`, `scripts/pure-gs/: 20`, remainder in `integration/`, `test/`, `selfhost-pure-gs/` (frozen under Phase 0 moratorium) |
| `std/*.gs` | 233 | Pure-GS standard library modules |

### Live Debt Found in `scripts/gs`
- `scripts/gs:254`: invokes `sh "$_sb_gen"` on ELF64 binary `scripts/pure-gs/gs_cap_bpf_gen.elf` and shells out to `gcc` for `examples/cap-io-service/gs_cap_bpf_run.c`. Must be replaced by direct ELF64 invocation + pure-GS seccomp loader in Phase 1/2.
- `scripts/gs:144`: `init` falls back to `scripts/gs-init.sh` (94 LOC).
- `scripts/gs:177`: `anticopy` falls back to `scripts/gs-anticopy-gate.sh` (177 LOC; `PREEXIST_RC1` in `scripts/SH_CAPACITY_BLOCKERS.tsv`).
- `scripts/gs:111`: `contracts` falls back to `scripts/gs-contracts.sh` (309 LOC; `PREEXIST_RC1` in `scripts/SH_CAPACITY_BLOCKERS.tsv`).

## 2. Unified Multicall `gs` Binary Architecture

Replace ~25+ standalone CLI executables (`scripts/pure-gs/gs_*.elf`, `tools/*/*.elf`, and `scripts/*.sh` launchers) with **one** deterministic zero-libc multicall ELF64 binary: **`gs`** (dispatched on `argv[1]`, sharing a single IR/arena/runtime).

| Subcommand Group | Current Targets Replaced | Unified Handler |
| --- | --- | --- |
| `gs build` (`--incremental`) | `gs_build.elf`, `gs_incremental_build.elf`, `gs_build_cli.elf`, `gs-selfhost-compile.sh` | `cmd_build` |
| `gs run` (`--sandboxed`) | `gs-run.sh`, `gs_cap_bpf_gen.elf`, `gs_cap_bpf_run.c` | `cmd_run` |
| `gs test` | `gs-self-test.sh`, `gs_cli_sweep_check.elf`, `test-arena-evolution.sh`, `test-*.sh` | `cmd_test` |
| `gs query` / `gs patch` / `gs dedup` | `gs_query.elf`, `gs_patch.elf`, `gs_std_dedup.elf`, `gs_std_dedup_check.elf` | `cmd_sym` |
| `gs map` / `gs xray` / `gs impact` / `gs replay` | `gs_map.elf`, `gs_xray_cli.elf`, `gs_impact_cli.elf`, `gs_replay_cli.elf`, `gs_trace_replay.elf` | `cmd_graph` |
| `gs verify` / `gs seal` / `gs doctor` / `gs contracts` | `gs_verify_all.elf`, `gs_seal_native_runtime.elf`, `gs_release_seal.elf`, `gs_verify_zero_deps_cli.elf`, `gs-doctor.sh`, `gs-contracts.sh`, `gs-anticopy-gate.sh` | `cmd_verify` |
| `gs semantic` (`lower`/`diff`/`export`/`suite`/`law`/`topology`/`machine`) | `gs_record_lower_cli.elf`, `gs_semantic_lower_cli.elf`, `gs_semantic_diff.elf`, `gs_semantic_export.elf`, `gs_semantic_suite.elf`, `gs_law_check_cli.elf`, `gs_law_verify.elf`, `gs_topology_prove.elf`, `gs_machine_prove.elf` | `cmd_semantic` |
| `gs effect` (`check`/`bpf`) / `gs cap` | `gs_effect_bpf_cli.elf`, `tools/gs-cap-runtime/gs_cap.elf` | `cmd_cap` |
| `gs autofix` / `gs arena` | `tools/gs-native-authoring/gs_autofix.elf`, `tools/gs-arena/gs_arena.elf` | `cmd_author` |
| `gs mcp` | `integration/native-mcp-zero-libc/gs-mcp-stdio.elf` | `cmd_mcp` |

### Multicall Dispatch Rules
1. Single bump-allocated arena (`sys_mmap_rw`) initialized once in `main(argc_in)`.
2. Zero shell invocation (`execve` only for user target programs and optional `gs_driver_p3.elf` backend during transition).
3. Shared `gs_ir` buffer format across `query`, `patch`, `map`, `impact`, `replay`, `effect`, and `semantic` — eliminates 25+ duplicate `.gs` parsers.
4. `argv[1]` dispatch table with exact exit codes: `0=PASS`, `1=FAIL`, `2=USAGE`, `3=BLOCKED`.

## 3. Single AST / SSA / Region IR Specification

One flat, arena-indexed, deterministic binary IR shared by compiler, analyzer, and tooling (little-endian, 0 pointers outside arena offsets, `sha256`-addressable):

### 3.1 IR Table Layout

| Section Tag | Record Size | Fields | Domain Constructs |
| --- | ---: | --- | --- |
| `STR` (string pool) | var | `len:u32`, `utf8[len]`, NUL pad | Identifiers, paths, literals |
| `MOD` (module) | 32 B | `name_off:u32`, `path_off:u32`, `hash_off:u32`, `fn_start:u32`, `fn_count:u32`, `flags:u32`, `pad:u64` | Single-source module graph |
| `TYP` (type/layout) | 32 B | `kind:u32` (scalar/record/view/enum/bitfield), `size_b:u32`, `align_b:u32`, `field_start:u32`, `field_count:u32`, `mask_hi:u32`, `mask_lo:u32`, `flags:u32` | `record`/`view`, `enum`/`match` |
| `SYM` (fn/law/machine) | 48 B | `name_off:u32`, `mod_id:u32`, `kind:u32` (fn/machine/law/witness), `arity:u32`, `ret_typ:u32`, `ssa_start:u32`, `ssa_count:u32`, `effect_mask:u64`, `reg_mask:u32`, `flags:u32` | `fn`, `machine`, `law`/`witness`, `effect(...)` |
| `SSA` (node) | 24 B | `op:u16`, `typ:u16`, `dst:u32`, `a:u32`, `b:u32`, `c:u32`, `aux:u32` | Pure expressions, `match`, calls, `iterate`, syscalls |
| `REG` (region) | 24 B | `reg_id:u32`, `cap_b:u32`, `align_b:u32`, `lifetime_fn:u32`, `flags:u32`, `pad:u32` | Zero-GC region lifetimes & bounds |
| `TOP` (topology edge) | 24 B | `src_sym:u32`, `dst_sym:u32`, `edge_kind:u32` (call/msg/cap/law), `cap_mask:u64`, `flags:u32` | `topology`, call-graph `impact`, `effect` propagation |
| `SEC` (seccomp/cap rule) | 16 B | `syscall_nr:u32`, `action:u32` (allow/deny/trap), `arg0_mask:u32`, `arg0_val:u32` | `effect(...)` -> deterministic BPF emitter |

### 3.2 Determinism & Deduplication Guarantees
- Topological canonical ordering of `MOD`, `SYM`, `TOP` by `(name, path)` — identical IR bytes across hosts.
- Content-addressed `hash_off` per `SYM` body (alpha-normalized) feeds `gs dedup` directly without re-parsing source.
- Lowering of `record`/`view`, `enum`/`match`, `machine`, `topology`, and `law`/`witness` happens **once** into `TYP`/`SYM`/`SSA`/`TOP` before codegen or analysis.
- Single `effect_mask:u64` bitmask drives both static `gs effect check` and BPF emission (`SEC` table), removing divergence between `gs_effect_bpf_cli.elf` and `gs_cap.elf`.

## 4. Phase 2 Foundation: `std/io_contract.gs`

Added pure-GS contract module `std/io_contract.gs` (0 duplicate functions, `<= 6` params per function, no derived `.elf` committed):
- Validated Linux x86_64 constants for `fd`, `read`/`write`, `epoll_ctl` (`ADD=1`, `DEL=2`, `MOD=3`), event flags (`EPOLLIN=1`, `EPOLLOUT=4`, `EPOLLERR=8`, `EPOLLHUP=16`, `EPOLLET=2147483648`), `EINTR=4`, `EAGAIN=11`, `ETIMEDOUT=110`.
- Pure precondition/postcondition validators (`io_valid_fd`, `io_valid_buf_op`, `io_valid_timeout_ms`, `io_valid_epoll_op`, `io_classify_errno`, `io_rw_progress`).
- Deterministic 12-byte `struct epoll_event` pack/unpack helpers (`io_pack_epoll_events`, `io_pack_epoll_data`, `io_unpack_epoll_events`).
- Self-test entry (`io_contract_selftest() == 0`) verified by compiling to temporary `/tmp/gs_io_contract.elf` (removed after check).

## 5. Exit Criteria for Phase 1 & Phase 2 Transition
1. `docs/PHASE1_UNIFIED_GS_BINARY_AND_IR.md` and `std/io_contract.gs` landed on `origin/main` with **0 `.elf` files added**.
2. `std/io_contract.gs` compiles cleanly with `gs_driver_p3.elf --det-compile` and selftest exits `0`.
3. Next implementation step: stand up single `gs` multicall source entrypoint (`src/gs_main.gs`) starting with `build`/`query`/`map`/`effect`/`cap`, then wire `std/io_contract.gs` into Phase 2 non-blocking `epoll` runtime.
