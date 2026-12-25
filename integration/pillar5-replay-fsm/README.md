# Pillar 5 Standalone Replay & FSM Reachability Engines (Pure-GS Zero-Libc)

Deterministic zero-libc pure-GS ELF64 engines built with zero edits to `src/selfhost/*.gs`:
- Compiler: `/srv/projects/gs-code/scripts/gs-build.sh --ordinal -1 --regions 0 --scalars <N> --scalar-result`
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`

## Engines

| File | Size (B) | SHA-256 | Scalars | Parity |
|---|---:|---|---:|---:|
| `gs_replay_store_engine.elf` | 8835 | `10c9021692b12cb3f13576d7c4e9fb0d0ac8b4c18b3d3383a0dbb7f2a7c8df65` | 6 | 16/16 |
| `gs_fsm_reachability_engine.elf` | 11971 | `9f6f42d9f6fad84f3adbb60797487f5ae05f0c8e9021194029729ebdc1ba9ba8` | 5 | 14/14 |

## `gs_replay_store_engine.gs`
Hash-chained deterministic replay trace verifier & rollback decision engine (31-bit sign-safe algebraic mixing step `rp_hash_step`).
- `mode=0`: internal selftest matrix (16 positive + adversarial checks: tamper, reorder, truncation, snapshot mismatch, invalid opcode, rollback approve/deny)
- `mode=1`: single-link append & verify (`seq, op_code, payload, expected_hash, prev_hash`)
- `mode=2`: 3-link hash-chain + snapshot digest verify (`seq_base, op_base, payload_base, expected_final, snap_hash`)
- `mode=3`: truncation / length check (`expected_len=seq, actual_len=snap_or_len`)
- `mode=4`: rollback decision (`cur_seq=seq, cp_verified=expected_hash, cp_seq=snap_or_len`)
- Codes: `0=PASS`, `10=ERR_SELFTEST_FAIL`, `11=ERR_INVALID_MODE`, `12=ERR_SEQ_REORDER`, `13=ERR_TAMPER`, `14=ERR_TRUNCATED`, `15=ERR_SNAPSHOT_MISMATCH`, `16=ERR_INVALID_OPCODE`, `17=ERR_ROLLBACK_REQUIRED`, `18=ERR_ROLLBACK_DENIED`.

## `gs_fsm_reachability_engine.gs`
Compile-time FSM reachability, deadlock, livelock, and terminal-invariant analyzer for up to 6 states (`0..5`) packed into a single 36-bit positive `int64` adjacency matrix (`row(s) = (adj >> (s * 6)) & 63`).
- `mode=0`: internal selftest matrix (10 positive + adversarial graph checks)
- `mode=1`: full analysis (`adj, start_mask, term_mask, state_count`) -> `0=PASS`, `11=ERR_INVALID_MASK`, `12=ERR_UNREACHABLE`, `13=ERR_DEADLOCK`, `14=ERR_LIVELOCK`, `15=ERR_TERM_HAS_OUT`
- `mode=2`: exact forward reachability bitmask from `start_mask` (e.g., `adj=514` returns `11` = `0b1011` `{0,1,3}`)
- `mode=3`: exact reverse reachability bitmask to `term_mask` (e.g., `adj=16902` returns `11` = `0b1011` `{0,1,3}`, excluding trap state `2`)

## Verification
```sh
sha256sum -c SHA256SUMS
```
