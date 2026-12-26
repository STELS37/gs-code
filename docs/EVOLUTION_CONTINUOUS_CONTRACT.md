# Unified Continuous Evolution Contract (`ARCH-5a`)

Canonical contract unifying the native zero-Python evolution lifecycle across all **6 application classes** (`game`, `server`, `office`, `cli`, `proxy`, `systems`) on top of `bootstrap/gs-seed.x86_64.elf` CAS switching, hash-chained `receipts.jsonl`, and instant O(1) rollback.

## Audited Components

- **`bootstrap/gs-seed.x86_64.elf`**: native zero-libc commands `activate <cas_sha256> <consumer_dir> <evidence_sha256> [request_id] [--cas-dir <dir>]`, `rollback <consumer_dir>`, `verify-receipts <consumer_dir>`, `pins-list [cas_dir]`, `pins-prune [--dry-run] [cas_dir]`, `cache-stats [cas_dir]`, `cache-gc [--dry-run] [cas_dir]`.
- **`scripts/gs`**: routes `activate`, `rollback`, `verify-receipts`, `pins-list`, `pins-prune`, and `supply-chain-verify` directly to `bootstrap/gs-seed.x86_64.elf` (0 Python).
- **`integration/evolution-core/gs_evolution_unified_gate.gs`**: pure-GS zero-libc SHA256SUMS verifier (`O_NOFOLLOW=0400000`, constant-time compare, `71,874 B`, `det=1`, `zero_libc=1`).
- **`integration/evolution-core/gs_evolve_contract.gs`**: pure-GS zero-libc evolution contract gate (`9,219 B`, `sha256=ea6e8e1e0edb97abd2f44726ee184ee153bfa484294ad10c51ca2b2cf22c004c`, `DET=1`, `zero_libc=1`, `24/24` vectors PASS).
- **Legacy docs**: `docs/EVOLUTION.md` (`node src/cli.mjs evolution` research graph) and `docs/LOCAL_CONTINUOUS_ACTIVATION.md` (`scripts/gs-local-activate.py`) are superseded for runtime activation by the native `gs-seed` contract below.

## 5-Stage Evolution Cycle (`build -> exam -> migrate -> CAS + chain -> rollback`)

All validation runs strictly at **prepare/activate time**. Hot-loop overhead is enforced at **`hot_ns == 0`** (0 ns added to the `16.7 ms` / 60 FPS game loop or server/proxy hot request path).

| Stage | Invariant | Guard Code |
| --- | --- | --- |
| App Class | `0=game, 1=server, 2=office, 3=cli, 4=proxy, 5=systems` | `201` |
| 1. Build | Deterministic bit-exact build (`DET=1`, `zero_libc=1`) | `202` |
| 2. Independent Exam | Domain gate exit status `0` before activation | `203` |
| 3. State Migrate | Conservation invariant (`mig_loss == 0`) | `204` |
| 4. Atomic CAS + Chain | `cas_match == 1 && chain_ok == 1` (`receipts.jsonl` hash-chain) | `205` |
| Hot-Loop Budget | `hot_ns == 0` (zero runtime evolution overhead) | `206` |
| Generation Fence | `prev_gen >= 0 && next_gen == prev_gen + 1` | `207` |
| 5. Rollback Ready | Previous pinned CAS artifact preserved (`rb_ready == 1`) | `208` |

## App Class Coverage

| ID | App Class | Prepare-Time Exam | State Migration | Hot-Loop Overhead |
| --- | --- | --- | --- | --- |
| `0` | `game` | `std/game_loop_contract.gs` + deterministic build | Frame/entity snapshot schema check | `0 ns` (`16.7 ms` / 60 FPS budget) |
| `1` | `server` | `std/phase24_http_kv_gate.gs` + TLS/DNS gates | WAL checkpoint & epoch fence | `0 ns` |
| `2` | `office` | `scripts/gs office-math-gate` (`mode=36`, `961/961`) | Row-conservation & receipt lineage | `0 ns` |
| `3` | `cli` | Zero-libc CLI/schema/self-test contract | Config/store shard compatibility | `0 ns` |
| `4` | `proxy` | TLS 1.3 / HTTP / rate-limit gates | Connection/route config fence | `0 ns` |
| `5` | `systems` | `supply-chain-verify` + seccomp/effect check | Monotonic kernel/runtime state | `0 ns` |

## Native End-to-End Smoke Results (`bootstrap/gs-seed.x86_64.elf`, `env -i PATH=""`)

- `gs_evolve_contract.gs`: `9,219 B`, `sha256=ea6e8e1e0edb97abd2f44726ee184ee153bfa484294ad10c51ca2b2cf22c004c`, `DET=1`, `EV_CONTRACT_ZERO_LIBC=PASS`, `EV_CONTRACT_VECTORS=24/24 (100.0%)`.
- `activate` v1 (`req-v1`): `GS_ACTIVATE=OK` (`9,219 B`, `prev=none`, `new=ea6e8e1e...`).
- `activate` v2 (`req-v2`): `GS_ACTIVATE=OK` (`27 B`, `prev=ea6e8e1e...`, `new=9332e977...`).
- `verify-receipts` (2-line chain): `GS_VERIFY_RECEIPTS=PASS lines=2 head=a50127f3a900488b2343862f96b7cc1e368cb527b1012b86d935aa8156a661a1`.
- `pins-list`: `GS_PINS_LIST=OK total=1 live=1 missing=0`.
- Tampered `prev_receipt_sha256` on line 2: rejected (`TAMPER_REJECTED_RC=1`).
- `rollback` to v1: `GS_ROLLBACK=OK prev=9332e977... new=ea6e8e1e...`.
- `verify-receipts` post-rollback: `GS_VERIFY_RECEIPTS=PASS lines=3 head=9915683a5ba20bd9e8e46e335ced947051aac9933dd208c4b835855304f66f8d`.
- Zero new `.py`/`.sh`/`.mjs`/`.c` files and zero committed derived `.elf`/`.wasm` files.
