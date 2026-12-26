# Phase 4.2 / 4.2b / 4.3 / 4.4: Proof-Carrying Diff Receipt, Bounded Deadlock Checker, Live Zero-MD Summary & BL-051 Gate

Source-only pure-GS engines (keep `COUNT_ELF=1`, `bootstrap/gs-seed.x86_64.elf` only, per Phase 0 moratorium `scripts/check-phase0-moratorium.sh`):

- `gs_diff_receipt_engine.gs` (8 int64 scalars) — core receipt generator/verifier binding `symbol_sha256`, `law_proof_hash`, unified `effect_mask` (`4f712df7`, `EFF_ALL=504`), `seccomp_bpf_digest`, and `replay_hash`.
- `gs_patch_receipt_contract.gs` (9 int64 scalars) — **Phase 4.2b**: unified `gs patch` proof-receipt verification contract (`op_kind` + all 5 attestation fields + `allowed_mask`).
- `gs_machine_deadlock_checker.gs` (7 int64 scalars) — bounded exhaustive reachability/deadlock/livelock/absorbing-terminal checker for 1..6-state FSMs.
- `gs_machine_deadlock_suite46.gs` — **Phase 4.2b**: expanded 4-, 5-, and 6-state topology suite (diamond DAGs, multi-terminal absorbing graphs, cyclic 2/3-livelocks).
- `gs_xray_map_proof_summary.gs` (8 int64 scalars) — **Phase 4.3**: live machine-readable proof/effect summary engine aligned byte-for-byte with `gs_patch_receipt_contract.gs`; wired into `scripts/gs` via `xray --proof`, `map --proof`, and `proof-summary`.
  - Summary TSV format:
    `PROOF_SUMMARY\tsymbol_h=<u31>\teff_mask=<0..504>\tlaw_h=<u31>\tbpf_dig=<u31>\tfsm_rc=<rc>\top=<1..4>\treplay_h=<u31>\tsummary_tag=<u31>\tword=<u15>\tstatus=<0|err>`
- `gs_bl051_receipt_gate.gs` (12 int64 scalars) — **Phase 4.4**: unified BL-051 receipt verification entrypoint checking `gs_patch_receipt_contract` + `gs_machine_deadlock_checker` + `gs_xray_map_proof_summary` in a single pass with fail-closed mutation checks (`symbol_h`, `eff_mask`, `law_h`, `bpf_dig`, `fsm_rc`).
