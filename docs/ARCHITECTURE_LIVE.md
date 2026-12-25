# GS Code Live Architecture (`origin/main`)

Snapshot verified live on `de3:/srv/projects/gs-code/` (`2026-12-25`).  
Replaces scattered historical status snapshots (`ZERO_NODE_*.md`, `wave17/18-*.md`). See [`docs/ROADMAP.md`](ROADMAP.md) for the canonical 5-pillar roadmap and [`docs/PY_CLOSURE_AUDIT.md`](PY_CLOSURE_AUDIT.md) for the Python closure matrix.

## Canonical Live Metrics

| Subsystem / Metric | Live Value | Grounding Commit / Gate |
|---|---|---|
| **Self-hosted compiler (S1–S5)** | **`383,739 B`** (`9,477 B` headroom), `ABI v2` bits `9..11` (`--wide-rpc`/`--sys-fs-dir`/`--sys-crypto`) | `99f8e915` (plus `--cli` bit `8` / `6ab62d96`, `cbb534a9`) |
| **ABI v2 (wide RPC u64/u128, CLI/env, sys)** | **21/21 PASS** conformance gate + `ABI_V2_UNLOCK_SUMMARY.md` | `80cff8b4`, `e6d608c4`, `118b8d74` |
| **Zero-MD Ecosystem Graph (3/3)** | **`332` files, `5,416` symbols, `7,014` edges** | Live `gs map` / `gs impact` topology index across 3/3 repos |
| **Pillar 5 Master Gate** | **PASS `10/10`, `wall_ms=1707`** (JSON `1844`) | `366c10d2` (`selfhost-pure-gs/gates/pillar5-master-gate.sh`, `PILLAR5_STATUS.md`) |
| **Pillar 5 Machine Conformance** | **PASS `63/63`** (`E_P5_MACH_* -501..-507`, `MyVpnSession`, `BillingOrder`) | `91c8804d` (`pillar5-machine-conformance/verify_machine_conformance.sh`) |
| **Pillar 5 Replay Benchmark** | **PASS `223/223`, `wall_ms=176`** (`myvpn=111`, `billing=112`) | `selfhost-pure-gs/gates/pillar5-machine-replay/run_replay_bench.sh` |
| **Symbol Store (`gs-symstore-build.sh`)** | **`verify PASS` (`64` modules)** | Live `scripts/gs-symstore-build.sh verify` |
| **All-Trees CI Gate** | **`52/52 PASS`** (`manifest_rc=0`) | `GS_ALL_TREES_CI_GATE pass=52 fail=0 total=52` (`6ab62d96`, `cbb534a9`) |
| **Zero-Libc Security Gate** | **`PASS` (`files=399`, `violations=0`)** | `o_nofollow=0400000 env=empty sock_fail=0 wx_fail=0 openat_fail=0` |
| **Provenance Receipts** | **`9/9 OK`** | `sha256sum -c selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` |
| **Remaining `.c` files (repo-wide)** | **`652`** (C-FREEZE active: zero new `.c`) | `118b8d74` (`ABI_V2_UNLOCK_SUMMARY.md`), down from `781 → 757 → 735 → 703 → 676 → 652` |
| **Legacy archive (`scripts/legacy-archive/`)** | **`90` files** | `d3544bd1` |
| **Remaining `src/*.mjs` (top-level)** | **`135`** (`<=149`; `152` recursive incl. subdirs) | Verified live via `find src -maxdepth 1 -name '*.mjs'` |
| **Remaining `.py` (non-venv on disk)** | **`39`** (`0` dead, `26` pinned, `13` fenced) | `2c3a2e7d` ([`docs/PY_CLOSURE_AUDIT.md`](PY_CLOSURE_AUDIT.md)) |
| **Agentic Arena** | **`276`** | `dc82fbb5` (up from v2 `52/52` `04f928e6`) |

## Pillar 5 CLI Smoke Health (Live)

- `scripts/gs map --selftest`: `GS_MAP_SELFTEST=PASS text=OK json=OK missing=FAIL_CLOSED symlink=REJECTED`
- `scripts/gs impact --selftest`: `GS_IMPACT_SELFTEST=PASS callers=OK callees=OK laws=OK effects=OK json=OK missing=FAIL_CLOSED symlink=REJECTED`
- `scripts/gs law-check --selftest`: `GS_LAW_CHECK_SELFTEST=PASS passed=5 total=5`
- `scripts/gs replay` (`myvpn_session_machine.elf`): `GS_REPLAY=PASS total=16 passed=16 failed=0 latency_ms=27.14`

## Five Architectural Pillars (Live Status)

1. **Pillar 1 — Zero-Libc Native Runtime & `ABI v2`**: S1–S5 `383,739 B` (`99f8e915`, `9,477 B` headroom), `--cli` bit `8` (`256`) + `ABI v2` bits `9..11` (`--wide-rpc`/`--sys-fs-dir`/`--sys-crypto`), unified `fs_ro`/`fs_rw`/`time`/`net_*` effect aliases, `51/51` `greenchat-mjs-zero-libc` flipped to `--cli` ELFs.
2. **Pillar 2 — Record / View / Bitfield & Zero-Copy Frame ABI**: Live in S1 (`record-elf-linker.gs`), `ABI v2` wide RPC (`80cff8b4`, `e6d608c4`, `118b8d74`).
3. **Pillar 3 — Effect System, Seccomp-BPF & `O_NOFOLLOW` Hygiene**: `GS_ZERO_LIBC_SEC_GATE=PASS` (`violations=0`, `o_nofollow=0400000`, `env=empty`).
4. **Pillar 4 — Unified CLI, Agentic Arena & Self-Evolution**: `scripts/gs` wired with `map`/`impact`/`replay`/`law-check`; `gs-symstore-build.sh verify PASS` (`64` modules); Arena `276` (`dc82fbb5`).
5. **Pillar 5 — Zero-MD Semantic Layer**: `pillar5-master-gate.sh` (`10/10 PASS`, `1707 ms` human / `1844 ms` JSON, `366c10d2`), `pillar5-machine-conformance/` (`63/63 PASS`, `91c8804d`), `myvpn_zero_md_mirror.gs` (`hi3` `-57 lines`), `gamedev_ecs_zero_md.gs`, `ui_layout_zero_md.gs`, `pillar5-law-gate/`, `pillar5-machine-replay/`.

## Documentation Audit Summary (`docs/*.md`, `51 -> 52` files)

- **Kept intact (referenced by scripts/tests/manifests)**: `VISION.md` (7 refs), `ARCHITECTURE.md` (4 refs), `ZERO_COPY_FRAME_ABI_SPEC.md` (3 refs), `src-root-mjs-zero-libc-plan.md` (3 refs), `ROADMAP.md` (3 refs), `ZERO_NODE_STATUS.md` (2 refs), `NATIVE_AUTHORING_KERNEL_V2_SPEC.md` (2 refs), `EVOLUTION.md` (2 refs), `EFFECT_SYSCALLS_AND_SECCOMP_BPF_SPEC.md` (2 refs), `AGENTIC_ARENA_RESULTS.md` (2 refs), plus 6 single-ref specs.
- **Marked superseded (0 script/test refs, historical snapshots retained for audit trail)**: `ZERO_NODE_MIGRATION_STATUS.md`, `ZERO_NODE_FINAL_STATUS.md`, `ZERO_NODE_GENERATED_AUDIT.md`, `ZERO_NODE_SRC_CLASSIFICATION.md`.
- **Untouched / pinned**: `docs/provenance/{cold,verify}.py` (`RECEIPTS_SHA256SUMS 9/9 OK`).
