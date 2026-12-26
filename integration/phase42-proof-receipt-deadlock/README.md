# Phase 4.2: Proof-Carrying Diff Receipt & Bounded `law`/`machine` Deadlock Checker

Source-only pure-GS engines (zero derived `.elf` committed per Phase 0 moratorium `scripts/check-phase0-moratorium.sh`):

- `gs_diff_receipt_engine.gs` (8 int64 scalars -> 1 int64 result)
  - Binds `symbol_sha256` digest, `law_proof_hash`, unified `effect_mask` (`4f712df7`, `EFF_ALL=504`), `seccomp_bpf_digest`, and `replay_hash` into a deterministic 31-bit receipt tag.
  - Modes: `0=selftest`, `1=gen_receipt_tag`, `2=verify`, `3=gen_bpf_digest`.
  - Fail-closed codes: `0=PASS`, `10=ERR_SELFTEST_FAIL`, `11=ERR_EFFECT_LEAK`, `12=ERR_SECCOMP_MISMATCH`, `13=ERR_LAW_PROOF_INVALID`, `14=ERR_REPLAY_MISMATCH`, `15=ERR_RECEIPT_TAG_TAMPER`, `16=ERR_INVALID_MODE`.
- `gs_machine_deadlock_checker.gs` (7 int64 scalars -> 1 int64 result)
  - Bounded exhaustive reachability, deadlock, livelock, and absorbing-terminal checker for 1..6-state FSMs packed into two 18-bit adjacency words (`adj_lo`, `adj_hi`).
  - Modes: `0=selftest`, `1=check`, `2=fwd_reach`, `3=rev_reach`, `4=deadlock_mask`, `5=livelock_mask`, `6=unreachable_mask`, `7=exhaustive_small`.
  - Fail-closed codes: `0=PASS`, `10=ERR_SELFTEST_FAIL`, `11=ERR_INVALID_MASK`, `12=ERR_UNREACHABLE`, `13=ERR_DEADLOCK`, `14=ERR_LIVELOCK`, `15=ERR_TERM_HAS_OUT`, `16=ERR_EXHAUSTIVE_SOUNDNESS_FAIL`, `17=ERR_INVALID_MODE`.

Note: Prior to the Phase 0 `*.elf` moratorium, both engines compiled deterministically with `gs_driver_p3.elf --det-compile` and passed `DR_TESTS=13/13`, `EXHAUSTIVE_3STATE=64/64`, and `TERM_OUT_MUTATIONS=20/20`. On this commit, `selfhost-pure-gs/bin/` is no longer tracked in git; runtime binary verification should run via the Phase 0 bootstrap seed (`bootstrap/gs-seed.x86_64.elf`).
