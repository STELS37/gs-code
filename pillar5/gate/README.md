# Pillar 5 Unified Master Suite Gate

Single-command verification gate aggregating all 4 Pillar 5 zero-libc deliverables on `origin/main`:
1. `tools/gs-law-witness/law_witness_kernel.elf` (`5,107 B`, `26703433`)
2. `pillar5/machine-fsm/machine_protocol_fsm_verifier.elf` (`20,883 B`, `a6b539e3`)
3. `pillar5/deterministic-replay/p5_deterministic_replay.elf` (`12,316 B`, `f7f1c021`)
4. `pillar5/enum-match/enum_match_verifier.elf` (`11,603 B`, `c13f8de1`)

## Files
- `p5_suite_gate.gs` — Pure-GS zero-libc verdict kernel (no JS/MJS, no C, no libc).
- `p5_suite_gate.elf` — Deterministic static zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`).
- `run_p5_master_gate.sh` — Single-command manifest + zero-libc header + live selftest runner.
- `SHA256SUMS` — Checksums for all artifacts in this directory.

## Exact Verdict Codes (`p5_suite_gate.elf`)
- `0`  = `P5_MASTER_GATE_PASS`
- `10` = `ERR_SELFTEST_FAIL`
- `30` = `ERR_INVALID_MODE`
- `31` = `ERR_LAW_WITNESS_FAIL`
- `32` = `ERR_MACHINE_FSM_FAIL`
- `33` = `ERR_REPLAY_FAIL`
- `34` = `ERR_ENUM_MATCH_FAIL`
- `35` = `ERR_SHA_MANIFEST_FAIL`
- `36` = `ERR_ZERO_LIBC_VIOLATION`
- `37` = `ERR_TAMPER_DETECTED`

## Run
```sh
./pillar5/gate/run_p5_master_gate.sh
```
