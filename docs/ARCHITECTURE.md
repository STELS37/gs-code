> **DEPRECATION NOTICE (GS Core v2, 2026-12-26):** This historical document contains legacy benchmark and runtime references. For current LLM-facing language rules, register ABI, and live native CLI commands, use [`docs/LLM_SPEC.md`](LLM_SPEC.md).

# GS Code Architecture (Pure-GS Zero-Libc Core v2)

GS Code is a self-hosted, deterministic, zero-libc systems language and agent-native execution platform. Every production binary compiles to a static Linux ELF64 executable (`PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0`) with reproducible bit-exact builds (`DET=2/2`) and capability-enforced `effect(...)` sandboxing.

## 1. Execution & Bootstrap Stack
- **Trusted Seed (`bootstrap/gs-seed.x86_64.elf`):** Unified zero-libc multicall driver (`gs` / `gs-seed`) supporting `--det-compile`, `--check-elf64`, `build`, `run`, `test`, `query`, `patch`, `dedup`, `activate`, `rollback`, `verify-receipts`, and CAS cache management.
- **Immutable Bootstrap Stages (`bootstrap/stages/`):** 6 pinned zero-libc ELFs (`native-source-inventory-builder`, `resolver`, `projector`, `emitter`, `elf-linker`, `gs_launcher_p2`), verified by `bootstrap/stages/SHA256SUMS` (the sole tracked SHA256SUMS manifest in the repository; all source integrity uses Merkle `TREE_HEAD`).
- **Installed Fleet Toolchain (`de3`):** `/usr/local/bin/gs` and `/usr/local/bin/gs-seed` point to `/usr/local/libexec/gs/bootstrap/gs-seed.x86_64.elf`; `/usr/local/bin/gs-spec` emits the compiler-extracted `<2,000`-token language specification.

## 2. Resident Control Plane (`gsd.service`)
- **Source:** `tools/gs-swarm-daemon/gsd_resident.gs` (installed as `/usr/local/libexec/gs/gsd.elf`, managed by `gsd.service`).
- **Transport:** Persistent `AF_UNIX` stream socket at `/run/gsd/gsd.sock` (`<0.1 ms` p50, ~48 KiB RSS, zero FD leaks).
- **State & Durability:** 64-shard OCC state table with incremental 62-bit FNV-1a `TREE_HEAD`, backed by append-only 16-byte binary WAL at `/var/lib/gsd/gsd.wal` with bit-exact replay across restarts.
- **Protocol:** `PING`, `STATUS`, `TX <shard> <val>`, `FLUSH` (fail-closed `ERR bad_cmd` on malformed input).
- **Git Snapshot Export:** Agents land commits via lock-free Git object-plumbing directly to `origin/main` without mutating shared working trees.

## 3. Standard Library & Modular Linking (`std/` & `tools/gs-gso-linker/`)
- **Pure-GS `std/`:** Zero-libc networking (`net_tcp`, `tls13`, `http`, `http2`, `dns`), cryptography (`sha256`, `hmac`, `aes-gcm`, `x25519`), storage (`wal`, `kv`, `sqlite`), framing (`frame-abi`, `frame-envelope`), and multi-arch target emitters (`target_abi`, `target_header`, `target_layout`).
- **Core v2 Direction:** Default incremental `.o32` CAS relinking (`<10 ms`), retirement of manual `*-parts/` file splits, native `i64`/`div`/`mod` and ABI arity lifting, strict separation of tests/gates from `std/`, and live execution for `aarch64` and `wasm32` targets.

## 4. Mandatory Verification Invariants
- `DET=2/2` deterministic ELF64 builds under `env -i PATH=""`.
- `PT_INTERP=0`, `PT_DYNAMIC=0`, `DT_NEEDED=0` (strict zero-libc).
- `REPO_ELF_COUNT=7` (only the 7 immutable bootstrap ELFs are tracked in Git).
- `ci/mandatory-checks.json` and `evolution/ci-mandatory-catalog.json` kept in 100% alignment (`GS_DAG=PASS`).

## Live Pure-GS Core Baseline (2026-12-26)

- **Actual `origin/main` file invariants**: `PY=0`, `MJS=0`, `SH=0`, `C=1` (sole C file: `src/native-tensor-cpu.c`), `ELF=7` (strictly zero-libc static ELF64s under the 1 MiB cap), `MD=17`.
- **Mandatory CI catalogs**: both `ci/mandatory-checks.json` and `evolution/ci-mandatory-catalog.json` enforced via pure-GS `gs_catalog_gate` (`disc=0`).
- **Live multi-arch seccomp-BPF**: `95/95` live negative/positive probes verified on real ARM64 Linux `6.12.107` (`aarch64_kernel_61_runner.gs` / `GSBF` `mode=6` unified auto-BPF pipeline).
- **Compute worker & transport**: `GSSR0002` with streaming `cmd_export` (no 4 MiB cap) and `6 MiB` roundtrip verified across `de2`/`de3` fleet nodes.
- **Owner-approved strategy (`2026-12-26`)**: moratorium on new `*_gate.gs` / test files inside `std/`; rule "fix/delete old first — only then add new"; course toward unified `gs` CLI, live `gsd.service`, and GS Core v2.
- **Legacy `scripts/SH_CAPACITY_BLOCKERS.tsv`**: retained strictly as historical audit record; live `origin/main` now has `SH=0`.
