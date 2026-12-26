# Phase 4.2 / 4.2b / 4.3: Proof-Carrying Diff Receipt, Bounded Deadlock Checker & Live Zero-MD `gs xray`/`gs map` Summary

Source-only pure-GS engines (keep `COUNT_ELF=1`, `bootstrap/gs-seed.x86_64.elf` only, per Phase 0 moratorium `scripts/check-phase0-moratorium.sh`):

- `gs_diff_receipt_engine.gs` (8 int64 scalars -> 1 int64 result)
  - Core receipt generator/verifier binding `symbol_sha256`, `law_proof_hash`, unified `effect_mask` (`4f712df7`, `EFF_ALL=504`), `seccomp_bpf_digest`, and `replay_hash`.
- `gs_patch_receipt_contract.gs` (9 int64 scalars -> 1 int64 result) — **Phase 4.2b**
  - Unified proof-receipt verification contract for `gs patch` binding `op_kind` (`1=ADD_SYMBOL`, `2=REPLACE_BODY`, `3=REFACTOR_LAW`, `4=TIGHTEN_EFFECT`) + all 5 attestation fields + policy ceiling `allowed_mask`.
  - Fail-closed codes: `0=PATCH_ALLOW`, `10=ERR_SELFTEST_FAIL`, `11=ERR_EFFECT_LEAK`, `12=ERR_SECCOMP_MISMATCH`, `13=ERR_LAW_PROOF_INVALID`, `14=ERR_REPLAY_MISMATCH`, `15=ERR_RECEIPT_TAG_TAMPER`, `16=ERR_INVALID_MODE`, `17=ERR_INVALID_OP_KIND`, `18=ERR_MISSING_SYMBOL_DIGEST`, `19=ERR_INVALID_POLICY_MASK`.
- `gs_machine_deadlock_checker.gs` (7 int64 scalars -> 1 int64 result)
  - Bounded exhaustive reachability, deadlock, livelock, and absorbing-terminal checker for 1..6-state FSMs packed into two 18-bit adjacency words (`adj_lo`, `adj_hi`).
- `gs_machine_deadlock_suite46.gs` — **Phase 4.2b**
  - Expanded 4-, 5-, and 6-state topology suite covering diamond DAGs, multi-terminal absorbing graphs (`{2,3}`, `{3,4}`, `{4,5}`), cyclic 2- and 3-livelock traps, unreachable islands, and absorbing-terminal outgoing-edge mutations.
- `gs_xray_map_proof_summary.gs` (8 int64 scalars -> 1 int64 result) — **Phase 4.3**
  - Live machine-readable proof/effect summary engine aligned byte-for-byte with `gs_patch_receipt_contract.gs` (`pr_patch_tag` / `pr_bpf_digest`), superseding static `docs/*.md` audit reports.
  - Existing `scripts/pure-gs/{gs_xray_cli,gs_map,gs_law_check_cli}.gs` are pre-packed `wr_u32` argv wrappers pinned in `scripts/pure-gs/SHA256SUMS` and are intentionally left untouched.
  - Summary TSV format:
    `PROOF_SUMMARY\tsymbol_h=<u31>\teff_mask=<0..504>\tlaw_h=<u31>\tbpf_dig=<u31>\tfsm_rc=<rc>\top=<1..4>\treplay_h=<u31>\tsummary_tag=<u31>\tword=<u15>\tstatus=<0|err>`
  - Packed summary word layout (`mode=5`): bits `0..4` = `fsm_rc`, bits `5..13` = `eff_mask` (`0..504`), bit `14` = `SUMMARY_OK` (`1` iff `verify_summary == 0`).
  - Fail-closed codes: `0=SUMMARY_OK`, `10=ERR_SELFTEST_FAIL`, `11=ERR_EFFECT_LEAK`, `12=ERR_SECCOMP_MISMATCH`, `13=ERR_LAW_PROOF_INVALID`, `14=ERR_FSM_DEFECT`, `15=ERR_MISSING_SYMBOL_DIGEST`, `16=ERR_INVALID_MODE`, `17=ERR_INVALID_OP_KIND`, `18=ERR_MISSING_REPLAY_HASH`.
