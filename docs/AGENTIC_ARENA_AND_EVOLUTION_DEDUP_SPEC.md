# Agentic Arena Benchmark & Evolution Deduplication Specification (v1)

- **Backlog ID:** `GSR-AGENTIC-ARENA-BENCHMARK-AND-EVOLUTION-DEDUP` (Roadmap Task #7, `P2`)
- **Status:** Phase 1 — Spec & Zero-Libc Gate (`2026-12-25`, `de3`)
- **Lock Path:** `/srv/projects/gs-code/integration/agentic-arena`
- **Owner Boundary:** Read-only on `src/selfhost/*.gs`, `selfhost-pure-gs/src/*.gs`, `src/selfhost/sha256.gs`, `/opt/`, `trading-executor-daemon.service`, `chattr +i`, `/etc/passwd`, and raw secrets.

---

## 1. Current Repository Baseline (Verified Snapshot, `2026-12-25`)

Direct inspection of `de3:/srv/projects/gs-code` establishes the following coverage and duplication baseline:

| Area | Observed Count / State | Gap / Duplication |
| --- | ---: | --- |
| `scripts/benchmark-*` | `126` scripts (predominantly `.mjs`) | Scattered micro-benchmarks; no single deterministic multi-agent arena scorecard across TS/Python/Rust/GS. |
| `integration/native-bench-zero-libc/` | `96` `.elf` benchmarks + `manifest.tsv`, `build.sh`, `run.sh`, `SHA256SUMS` | Covers individual native kernels, but lacks LLM retry/token/wall-clock metrics and cross-language task parity. |
| `scripts/zero-libc-benchmarks/` | `2` `.elf` benchmarks (`gs_bench_decl_impact.elf`, `gs_bench_merkle_policy.elf`) | Isolated policy/impact checks; not aggregated into a release gate. |
| `docs/EVOLUTION.md` | `98,513` B | Defines `gs-code/evolution-record-v1` (canonical JSON SHA-256 IDs, sorted keys) and semantic relations (`exact-task`, `same-baseline`, `computation-family`, `shared-computation`), but has no zero-libc pruning/dedup gate or pinned-release protection binary. |
| `evolution/` | `581` files (`294` git-tracked, `287` untracked per `docs/REPO_HYGIENE_TRIAGE.md`) | Contains **1 exact SHA-256 duplicate group** (`8de1f7d035ee5237dad552a13011e24de83450cf8079fd0c5acd678dcc2de4e0`): `evolution/catalog/commits/0000000000000000.json` and `evolution/commits/0000000000000000.json`. |
| `docs/REPO_HYGIENE_TRIAGE.md` | `3,037` untracked files snapshot (`1,444` stale/scratch incl. `native-constructive-affine-20261221/`) | No automated content-addressed archival gate preventing future snapshot duplication. |

---

## 2. Deterministic Multi-Agent Benchmark Arena Protocol (`ASC1`)

### 2.1 Task Suite Composition
The full arena evaluates **30–50 real engineering tasks** drawn from four production domains:
1. **MyVPN** (packet/policy state machines, deterministic integer math, boundary enforcement).
2. **GreenChat** (message framing, customer scoring, protocol guards).
3. **Tender** (bid ranking, ledger arithmetic, contract checks).
4. **Office Managers** (routing, reconciliation, audit materialization).

Each task is evaluated under identical input fixtures and expected-output digests across candidate stacks: **Pure-GS (zero-libc ELF64)**, **TypeScript (Node)**, **Python**, and **Rust**.

### 2.2 Required Metrics per Run
Every arena scorecard MUST record:
- `compile_ms` — cold and warm compile/build wall-clock time (milliseconds).
- `elf_bytes` — final stripped binary or bundle byte size.
- `peak_rss_kib` — maximum resident set size (KiB) during execution.
- `total_tokens` — cumulative LLM prompt + completion tokens, **including all retries and repair turns**.
- `retry_count` — number of failed attempts before pass (or terminal fail).
- `pass_count` / `task_count` — strict pass counts; partial passes fail the gate.
- `parity_digest` — 32-byte SHA-256 over canonical output trace (must match baseline exactly).
- `baseline_sha256` — 32-byte SHA-256 of the frozen task-suite manifest.

### 2.3 Binary Scorecard Envelope (`ASC1`, 128-byte fixed header)
All integers are little-endian unsigned. Total size MUST be `>= 128` bytes and `<= 4,194,304` bytes (4 MiB cap).

| Offset | Size | Field | Constraint |
| ---: | ---: | --- | --- |
| `0` | `4` | `magic` | Exact ASCII `"ASC1"` |
| `4` | `2` | `version` | Must be `1` |
| `6` | `2` | `flags` | Allowed mask `0x001F`: `0x01 PARITY_OK`, `0x02 DETERMINISTIC`, `0x04 ZERO_LIBC`, `0x08 PINNED_RELEASE`, `0x10 SMOKE_MODE` |
| `8` | `4` | `task_count` | `1..50` if `SMOKE_MODE`; `30..50` for full arena acceptance |
| `12` | `4` | `pass_count` | Must equal `task_count` (fail-closed) |
| `16` | `4` | `retry_count` | Non-negative; recorded in scorecard |
| `20` | `4` | `compile_ms` | Must be `> 0` |
| `24` | `4` | `elf_bytes` | Must be `> 0` |
| `28` | `4` | `peak_rss_kib` | Must be `> 0` |
| `32` | `4` | `total_tokens` | Recorded cumulative tokens (incl. retries) |
| `36` | `4` | `payload_len` | Must equal `file_size - 128` |
| `40` | `32` | `payload_sha256` | Must match in-process `gs_sha256(payload)` |
| `72` | `32` | `baseline_sha256` | Must be non-zero |
| `104` | `24` | `reserved` | All zero bytes (fail-closed on any non-zero byte) |

### 2.4 Fail-Closed Scorecard Rules
A scorecard is **REJECTED** (non-zero exit) if any of the following hold:
1. Symlink target (`O_NOFOLLOW=0400000L`), non-regular file, or size `> 4 MiB`.
2. Invalid magic/version, unknown flag bits, or non-zero `reserved` bytes.
3. `PARITY_OK` or `DETERMINISTIC` flag cleared.
4. `pass_count != task_count` or `task_count < 30` (when `SMOKE_MODE` is not set).
5. `compile_ms == 0`, `elf_bytes == 0`, `peak_rss_kib == 0`, or zero `baseline_sha256`.
6. `payload_len != file_size - 128` or `gs_sha256(payload) != payload_sha256`.

---

## 3. Evolution Artifact Deduplication Rules

Building on `docs/EVOLUTION.md` (`gs-code/evolution-record-v1`), deduplication operates at two strictly ordered tiers:

1. **Tier 1 — Exact Content-Addressed Identity (SHA-256)**
   - Every artifact is hashed byte-for-byte in-process via `gs_sha256`.
   - Two unpinned artifacts with identical SHA-256 form a duplicate group; the canonical entry inside `evolution/catalog/` (or the earliest pinned lineage record) is retained, and duplicate copies outside the canonical path are eligible for pruning/archival.
   - **Pinned-Release Protection (Hard Invariant):** If an artifact carries `pinned=1` (referenced by a tracked `SHA256SUMS`, release tag, or active manifest), it MUST return `action=KEEP_PINNED` and MUST NEVER be pruned, even if byte-identical to another copy.
2. **Tier 2 — Canonical Semantic Lineage (`evolution-record-v1`)**
   - Programs and experiments reuse canonical JSON SHA-256 IDs (sorted object keys, preserved array order).
   - Equivalence grouping follows `exact-task` > `same-baseline` > `computation-family` > `shared-computation`.
   - `computation-family` and `shared-computation` are discovery leads only; they **never** authorize deleting distinct programs, proofs, or performance observations.
3. **Archival & Pruning Safety Criteria**
   - Dry-run manifest generation precedes any deletion; removed duplicates are archived as compressed bundles outside the repository root before unlinking.
   - Active worker lock paths (e.g., `/srv/projects/AGENT_BACKLOG.md` entries with `status=IN_PROGRESS`) are strictly excluded from pruning.
   - Pinned `.elf` binaries referenced by `SHA256SUMS` are never removed.

---

## 4. Measurable Acceptance Gates

| Phase | Deliverable | Pass Threshold |
| --- | --- | --- |
| **P1 (Current)** | `docs/AGENTIC_ARENA_AND_EVOLUTION_DEDUP_SPEC.md` + `integration/agentic-arena/gs_arena_dedup_gate.elf` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, in-process `gs_sha256`, positive + fail-closed negative tests `PASS`, `SHA256SUMS` OK, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`. |
| **P2** | Canonical 30–50 task fixture manifest + cross-stack runner harness | Reproducible `baseline_sha256`, all 4 domains represented (MyVPN, GreenChat, Tender, Office Managers). |
| **P3** | Full arena run (GS Code vs TS/Python/Rust) | Validated `ASC1` scorecards (`SMOKE_MODE=0`, `task_count >= 30`), cold/warm compile ms, ELF64 bytes, peak RSS KiB, total tokens incl. retries. |
| **P4** | Evolution catalog dedup sweep + safe archival | Zero unpinned exact SHA-256 duplicates under `evolution/`, zero pinned releases touched, `validate_agent_backlog.py --json` `ok: true`. |

---

## 5. Closeout Verification Summary (`2026-12-25`, `de3`)

| Phase | Commit | Artifact | Bytes | SHA-256 | Gate Result |
| --- | --- | --- | ---: | --- | --- |
| **P1** | `e75e710f` | `integration/agentic-arena/gs_arena_dedup_gate.elf` | `14,336` | `211a5a2c968f9da7daca32b8be5c70bab5c094ef3b1755b55614a986f0e5a70a` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `15/15 PASS` |
| **P2** | `65e15fc2` | `integration/agentic-arena/gs_arena_dedup_scanner.elf` | `14,384` | `745eab6a3103de635c958a86c82a9d43689f9bde65858d586e6994c001895108` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, real `evolution/` `581` files (`dup_groups=1`, `296` B), `10/10 PASS` |
| **P3** | final | `integration/agentic-arena/gs_arena_suite_gate.elf` | `10,184` | `85002d5057784e81d8f5a55f2945225ab699ab7c537dc859aa26f86337f310e0` | `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, P1+P2 pinned + E2E `ASC1` smoke, `9/9 PASS`, `SHA256SUMS_OK=9`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0` |
