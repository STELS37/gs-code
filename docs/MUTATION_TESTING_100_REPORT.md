# Master Plan P4 — Cross-Module Mutation Testing Report (100 Mutations)

**Task:** `GS-MASTER-MUTATION-TESTING-100`  
**Harness:** `scripts/test-cross-module-mutations.py` (`--jobs 4`)  
**Isolation:** Every baseline and mutant run executes inside an isolated `/tmp/gs_mut100_*` directory (zero mutation of the repository working tree).  
**Final Score:** **100 / 100 KILLED (100.0%)**, `survived=0`, `errors=0`, `elapsed_ms=55972.7`  
**Initial Run (before closing gaps):** **75 / 100 KILLED (75.0%)**, `survived=22`, `errors=3`, `elapsed_ms=48100.0`

## Summary by Domain

| Domain | Target Module | Mandatory Check | Initial Run | Final Run |
|---|---|---|---:|---:|
| A (`M01`..`M15`) | `std/office_exact_contract.gs` | `test-std-office-exact-contract` | 14 / 15 killed | **15 / 15 killed (100%)** |
| B (`M16`..`M24`) | `std/office_2048_contract.gs` | `test-office-2048-e2e` | 9 / 9 killed | **9 / 9 killed (100%)** |
| C (`M25`..`M30`) | `ci/mandatory-checks.json` & `scripts/verify-mandatory-catalog.py` | `verify-mandatory-catalog.py` / `--self-test` | 6 / 6 killed | **6 / 6 killed (100%)** |
| D (`M31`..`M50`) | `std/greenchat_e2e_contract.gs` | `test-greenchat-e2e` | 13 / 20 killed | **20 / 20 killed (100%)** |
| E (`M51`..`M70`) | `std/slteshka_e2e_contract.gs` | `test-slteshka-e2e` | 12 / 20 killed | **20 / 20 killed (100%)** |
| F (`M71`..`M85`) | `std/proof_receipt.gs` (PRC1) | `test-phase4-prc1-replay` | 9 / 15 killed | **15 / 15 killed (100%)** |
| G (`M86`..`M100`) | `scripts/gs-local-activate.py` | `local-activation-selftest` | 12 / 15 killed | **15 / 15 killed (100%)** |
| **Total** | **7 domains / cross-module** | **7 declarative checks** | **75 / 100 killed (75.0%)** | **100 / 100 killed (100.0%)** |

## Real Test Coverage Gaps Discovered & Closed (22 Survivors -> 0)

- **`scripts/test-greenchat-e2e.py` (6 gaps closed):** `M31` (`gc_schema_version`), `M33` (`channel_id == 5` bound), `M34` (`src_id == 5` bound), `M36` (exact spam block boundary `risk_score == block_thr`), `M42` (block retention floor `7` when `base_days=3`), `M47` (equal policy version `new_ver == old_ver` rejected with `rc=6`).
- **`scripts/test-slteshka-e2e.py` (7 gaps closed):** `M51` (`slt_schema_version`), `M53` (`src_type == 5` bound), `M54` (`sensor_id == 5` bound), `M56`/`M59` (exact anomaly block boundary `severity == block_thr` at `escalate_thr + 150`), `M62` (block retention floor `14` when `base_days=5`), `M67` (equal policy version `new_ver == old_ver` rejected with `rc=6`).
- **`scripts/test-phase4-prc1-replay.py` (6 gaps closed):** `M75` (`law_code=0 -> rc=3`), `M76` (`machine_code=0 -> rc=4`), `M77` (effect mask overflow `used=7, allowed=3 -> rc=5`), `M78` (strict `>95%` rejecting `95/100 -> rc=6`), `M79`/`M80` (pinned exact FNV-1a `witness_tag` formula including prime and `total`).
- **`scripts/gs-local-activate.py` (3 gaps closed):** `M91` (activate receipt `schema == gs-local-activation-receipt/v2`), `M92` (rollback receipt `schema == gs-local-activation-receipt/v2`), `M95` (`rollback()` on initial receipt with no `prev_target` raises `ValueError`).
- **Harness fixes (3 search errors resolved):** `M03` updated to match `oec_fnv_prime()`/`oec_mask31()` symbols in `std/office_exact_contract.gs`; `M46`/`M66` closing paren count fixed; added `ThreadPoolExecutor` (`--jobs 4`) and `GS_MUTATION_REF=WORKTREE` mode while preserving `origin/main` default.

## Full 100-Mutant Ledger (Verified Run)

| ID | Domain | Category | Check | Status | Time (ms) | Kill Reason |
|---|---|---|---|---|---:|---|
| `M01` | `office_exact` | `source_identity` | `test-std-office-exact-contract` | KILLED | 1237.2 | `AssertionError: FAIL row_tag_r1_parity: got=1448547349 want=214999404` |
| `M02` | `office_exact` | `row_membership` | `test-std-office-exact-contract` | KILLED | 1537.7 | `AssertionError: FAIL multiset_orig_parity: got=1486852870 want=1629475798` |
| `M03` | `office_exact` | `row_order` | `test-std-office-exact-contract` | KILLED | 984.6 | `AssertionError: FAIL chain_parity: got=811931418 want=675194981` |
| `M04` | `office_exact` | `sum_check` | `test-std-office-exact-contract` | KILLED | 935.0 | `AssertionError: FAIL membership_sum_mismatch: got=0 want=101` |
| `M05` | `office_exact` | `count_check` | `test-std-office-exact-contract` | KILLED | 633.8 | `AssertionError: FAIL membership_count_mismatch: got=0 want=102` |
| `M06` | `office_exact` | `row_membership` | `test-std-office-exact-contract` | KILLED | 811.1 | `AssertionError: FAIL ce_sum_preserving_row_substitution: got=0 want=103` |
| `M07` | `office_exact` | `row_order` | `test-std-office-exact-contract` | KILLED | 588.6 | `AssertionError: FAIL ce_row_permutation: got=0 want=104` |
| `M08` | `office_exact` | `currency` | `test-std-office-exact-contract` | KILLED | 616.8 | `AssertionError: FAIL ce_ccy_mixed_usd_eur: got=0 want=202` |
| `M09` | `office_exact` | `off_by_one` | `test-std-office-exact-contract` | KILLED | 657.7 | `AssertionError: FAIL ce_ccy_amount_overflow: got=0 want=203` |
| `M10` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 718.2 | `AssertionError: FAIL ce_order_dup_seq: got=0 want=302` |
| `M11` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 927.5 | `AssertionError: FAIL ce_order_skip_1_to_3: got=0 want=303` |
| `M12` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 797.5 | `AssertionError: FAIL ce_dep_missing: got=0 want=304` |
| `M13` | `office_exact` | `revision_isolation` | `test-std-office-exact-contract` | KILLED | 1153.6 | `AssertionError: FAIL ce_rev_ctx_leakage: got=0 want=403` |
| `M14` | `office_exact` | `durability_fsync` | `test-std-office-exact-contract` | KILLED | 832.3 | `AssertionError: FAIL ce_commit_no_fsync: got=0 want=504` |
| `M15` | `office_exact` | `receipt_check` | `test-std-office-exact-contract` | KILLED | 927.3 | `AssertionError: FAIL ce_commit_receipt_mismatch: got=0 want=506` |
| `M16` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1371.0 | `AssertionError` |
| `M17` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1641.4 | `AssertionError` |
| `M18` | `office_2048` | `arithmetic` | `test-office-2048-e2e` | KILLED | 1448.0 | `AssertionError: v1: receipt mismatch 1992952215 != 435151409` |
| `M19` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1599.3 | `AssertionError` |
| `M20` | `office_2048` | `policy_bypass` | `test-office-2048-e2e` | KILLED | 1585.4 | `AssertionError: v1: receipt mismatch 1808300009 != 435151409` |
| `M21` | `office_2048` | `source_identity` | `test-office-2048-e2e` | KILLED | 2166.1 | `AssertionError: v1: receipt mismatch 29942349 != 435151409` |
| `M22` | `office_2048` | `currency` | `test-office-2048-e2e` | KILLED | 2199.4 | `AssertionError` |
| `M23` | `office_2048` | `row_membership` | `test-office-2048-e2e` | KILLED | 1332.7 | `AssertionError` |
| `M24` | `office_2048` | `receipt_check` | `test-office-2048-e2e` | KILLED | 2357.7 | `AssertionError` |
| `M25` | `catalog` | `catalog_duplicate` | `mandatory-catalog-validate` | KILLED | 266.3 | `MANDATORY_CATALOG_FAIL checks=46 errors=1` |
| `M26` | `catalog` | `catalog_schema` | `mandatory-catalog-validate` | KILLED | 215.3 | `MANDATORY_CATALOG_FAIL checks=45 errors=1` |
| `M27` | `catalog` | `catalog_input` | `mandatory-catalog-validate` | KILLED | 175.7 | `MANDATORY_CATALOG_FAIL checks=45 errors=1` |
| `M28` | `catalog` | `catalog_discovery` | `mandatory-catalog-validate` | KILLED | 181.9 | `MANDATORY_CATALOG_FAIL checks=44 errors=1` |
| `M29` | `catalog` | `catalog_tool` | `mandatory-catalog-validate` | KILLED | 493.5 | `MANDATORY_CATALOG_FAIL checks=45 errors=1` |
| `M30` | `catalog` | `validator_logic` | `mandatory-catalog-selftest` | KILLED | 737.9 | `SELFTEST_FAIL[duplicate_id]: got ok=True want=False errors=[]` |
| `M31` | `greenchat_e2e` | `schema_version` | `test-greenchat-e2e` | KILLED | 1713.8 | `AssertionError` |
| `M32` | `greenchat_e2e` | `expected_msgs` | `test-greenchat-e2e` | KILLED | 1734.9 | `AssertionError` |
| `M33` | `greenchat_e2e` | `channel_bounds` | `test-greenchat-e2e` | KILLED | 1370.7 | `AssertionError` |
| `M34` | `greenchat_e2e` | `source_bounds` | `test-greenchat-e2e` | KILLED | 1390.3 | `AssertionError` |
| `M35` | `greenchat_e2e` | `policy_pii_channel` | `test-greenchat-e2e` | KILLED | 1417.7 | `AssertionError: gc_v1: rcpt 720101134 != 1088371481` |
| `M36` | `greenchat_e2e` | `policy_spam_block` | `test-greenchat-e2e` | KILLED | 1392.4 | `AssertionError` |
| `M37` | `greenchat_e2e` | `policy_escalate_thr` | `test-greenchat-e2e` | KILLED | 1600.3 | `AssertionError: gc_v2: rcpt 1152997882 != 618637712` |
| `M38` | `greenchat_e2e` | `policy_quarantine_thr` | `test-greenchat-e2e` | KILLED | 2305.2 | `AssertionError: gc_v1: rcpt 1963697677 != 1088371481` |
| `M39` | `greenchat_e2e` | `policy_block_offset` | `test-greenchat-e2e` | KILLED | 1773.6 | `AssertionError` |
| `M40` | `greenchat_e2e` | `retention_escalate` | `test-greenchat-e2e` | KILLED | 1400.2 | `AssertionError: gc_v1: rcpt 1989817081 != 1088371481` |
| `M41` | `greenchat_e2e` | `retention_quarantine` | `test-greenchat-e2e` | KILLED | 1840.0 | `AssertionError: gc_v1: rcpt 129446855 != 1088371481` |
| `M42` | `greenchat_e2e` | `retention_block_floor` | `test-greenchat-e2e` | KILLED | 1678.5 | `AssertionError` |
| `M43` | `greenchat_e2e` | `digest_channel_mix` | `test-greenchat-e2e` | KILLED | 1496.8 | `AssertionError: gc_v1: rcpt 827795128 != 1088371481` |
| `M44` | `greenchat_e2e` | `digest_src_mix` | `test-greenchat-e2e` | KILLED | 1487.9 | `AssertionError: gc_v1: rcpt 97821439 != 1088371481` |
| `M45` | `greenchat_e2e` | `batch_integrity_member` | `test-greenchat-e2e` | KILLED | 2043.4 | `AssertionError` |
| `M46` | `greenchat_e2e` | `batch_integrity_src` | `test-greenchat-e2e` | KILLED | 2534.3 | `AssertionError` |
| `M47` | `greenchat_e2e` | `history_policy_ver` | `test-greenchat-e2e` | KILLED | 1645.3 | `AssertionError` |
| `M48` | `greenchat_e2e` | `history_atomic_ok` | `test-greenchat-e2e` | KILLED | 2392.4 | `AssertionError` |
| `M49` | `greenchat_e2e` | `history_tamper_hash` | `test-greenchat-e2e` | KILLED | 2019.2 | `AssertionError` |
| `M50` | `greenchat_e2e` | `frame_magic_check` | `test-greenchat-e2e` | KILLED | 1727.8 | `AssertionError` |
| `M51` | `slteshka_e2e` | `schema_version` | `test-slteshka-e2e` | KILLED | 1577.5 | `AssertionError` |
| `M52` | `slteshka_e2e` | `expected_events` | `test-slteshka-e2e` | KILLED | 2358.4 | `AssertionError` |
| `M53` | `slteshka_e2e` | `source_type_bounds` | `test-slteshka-e2e` | KILLED | 1208.7 | `AssertionError` |
| `M54` | `slteshka_e2e` | `sensor_bounds` | `test-slteshka-e2e` | KILLED | 1273.9 | `AssertionError` |
| `M55` | `slteshka_e2e` | `policy_cred_stype` | `test-slteshka-e2e` | KILLED | 1040.7 | `AssertionError: slt_v1: rcpt 488920243 != 1258177086` |
| `M56` | `slteshka_e2e` | `policy_anom_block` | `test-slteshka-e2e` | KILLED | 1149.6 | `AssertionError` |
| `M57` | `slteshka_e2e` | `policy_escalate_thr` | `test-slteshka-e2e` | KILLED | 1004.7 | `AssertionError: slt_v1: rcpt 1829903095 != 1258177086` |
| `M58` | `slteshka_e2e` | `policy_quarantine_thr` | `test-slteshka-e2e` | KILLED | 1054.1 | `AssertionError: slt_v1: rcpt 424010040 != 1258177086` |
| `M59` | `slteshka_e2e` | `policy_block_offset` | `test-slteshka-e2e` | KILLED | 993.7 | `AssertionError` |
| `M60` | `slteshka_e2e` | `retention_escalate` | `test-slteshka-e2e` | KILLED | 1138.2 | `AssertionError: slt_v1: rcpt 1050977719 != 1258177086` |
| `M61` | `slteshka_e2e` | `retention_quarantine` | `test-slteshka-e2e` | KILLED | 1381.3 | `AssertionError: slt_v1: rcpt 891330375 != 1258177086` |
| `M62` | `slteshka_e2e` | `retention_block_floor` | `test-slteshka-e2e` | KILLED | 1408.9 | `AssertionError` |
| `M63` | `slteshka_e2e` | `digest_stype_mix` | `test-slteshka-e2e` | KILLED | 1213.0 | `AssertionError: slt_v1: rcpt 1617299000 != 1258177086` |
| `M64` | `slteshka_e2e` | `digest_sensor_mix` | `test-slteshka-e2e` | KILLED | 1129.5 | `AssertionError: slt_v1: rcpt 1617913052 != 1258177086` |
| `M65` | `slteshka_e2e` | `batch_integrity_member` | `test-slteshka-e2e` | KILLED | 1524.7 | `AssertionError` |
| `M66` | `slteshka_e2e` | `batch_integrity_src` | `test-slteshka-e2e` | KILLED | 2406.4 | `AssertionError` |
| `M67` | `slteshka_e2e` | `history_policy_ver` | `test-slteshka-e2e` | KILLED | 2279.5 | `AssertionError` |
| `M68` | `slteshka_e2e` | `history_atomic_ok` | `test-slteshka-e2e` | KILLED | 1692.5 | `AssertionError` |
| `M69` | `slteshka_e2e` | `history_tamper_hash` | `test-slteshka-e2e` | KILLED | 2155.8 | `AssertionError` |
| `M70` | `slteshka_e2e` | `frame_magic_check` | `test-slteshka-e2e` | KILLED | 1316.4 | `AssertionError` |
| `M71` | `proof_receipt` | `magic_const` | `test-phase4-prc1-replay` | KILLED | 840.1 | `RuntimeError: PRC1 emit check failed: rc=1 reason=bad_magic` |
| `M72` | `proof_receipt` | `version_const` | `test-phase4-prc1-replay` | KILLED | 809.3 | `RuntimeError: PRC1 emit check failed: rc=2 reason=bad_version` |
| `M73` | `proof_receipt` | `min_mutations` | `test-phase4-prc1-replay` | KILLED | 393.6 | `RuntimeError: PRC1 emit check failed: rc=6 reason=mutation_pct` |
| `M74` | `proof_receipt` | `catch_floor` | `test-phase4-prc1-replay` | KILLED | 877.1 | `RuntimeError: PRC1 emit check failed: rc=6 reason=mutation_pct` |
| `M75` | `proof_receipt` | `law_code_bounds` | `test-phase4-prc1-replay` | KILLED | 6821.9 | `FAIL reject_law_zero: exp=3 got=0` |
| `M76` | `proof_receipt` | `machine_code_bounds` | `test-phase4-prc1-replay` | KILLED | 6715.3 | `FAIL reject_machine_zero: exp=4 got=0` |
| `M77` | `proof_receipt` | `effect_mask_check` | `test-phase4-prc1-replay` | KILLED | 6778.5 | `FAIL reject_effect_overflow: exp=5 got=0` |
| `M78` | `proof_receipt` | `mutation_strict_gt` | `test-phase4-prc1-replay` | KILLED | 6701.8 | `FAIL reject_strict_95pct: exp=6 got=0` |
| `M79` | `proof_receipt` | `mix_step_prime` | `test-phase4-prc1-replay` | KILLED | 5935.6 | `FAIL exact_witness_tag: exp=1328717516 got=596520444` |
| `M80` | `proof_receipt` | `compute_tag_total` | `test-phase4-prc1-replay` | KILLED | 5947.8 | `FAIL exact_witness_tag: exp=1328717516 got=1713657312` |
| `M81` | `proof_receipt` | `witness_valid_eq` | `test-phase4-prc1-replay` | KILLED | 5913.6 | `FAIL tamper_witness_tag: expected=7 got=0` |
| `M82` | `proof_receipt` | `sig_valid_eq` | `test-phase4-prc1-replay` | KILLED | 6064.0 | `FAIL tamper_commit: expected=8 got=0` |
| `M83` | `proof_receipt` | `verify_header_magic` | `test-phase4-prc1-replay` | KILLED | 6435.3 | `FAIL missing_field_magic: unexpectedly accepted rc=0` |
| `M84` | `proof_receipt` | `verify_proof_wit` | `test-phase4-prc1-replay` | KILLED | 6639.7 | `FAIL tamper_witness_tag: expected=7 got=0` |
| `M85` | `proof_receipt` | `verify_proof_sig` | `test-phase4-prc1-replay` | KILLED | 6431.1 | `FAIL tamper_commit: expected=8 got=0` |
| `M86` | `local_activate` | `idempotency_replay_flag` | `local-activation-selftest` | KILLED | 164.1 | `AssertionError: {'active_target_after': '/tmp/gs_local_activate_selftest_9g8rdzx_/state/version` |
| `M87` | `local_activate` | `idempotency_skip_check` | `local-activation-selftest` | KILLED | 266.3 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |
| `M88` | `local_activate` | `confirm_ok_invert` | `local-activation-selftest` | KILLED | 209.2 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |
| `M89` | `local_activate` | `auto_rollback_disable` | `local-activation-selftest` | KILLED | 459.0 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |
| `M90` | `local_activate` | `auto_rollback_flag` | `local-activation-selftest` | KILLED | 194.7 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |
| `M91` | `local_activate` | `schema_version_activate` | `local-activation-selftest` | KILLED | 168.8 | `AssertionError: {'schema': 'gs-local-activation-receipt/v1', 'operation': 'activate', 'timestam` |
| `M92` | `local_activate` | `schema_version_rollback` | `local-activation-selftest` | KILLED | 145.2 | `AssertionError: {'schema': 'gs-local-activation-receipt/v1', 'operation': 'rollback', 'timestam` |
| `M93` | `local_activate` | `rollback_replay_flag` | `local-activation-selftest` | KILLED | 141.8 | `AssertionError: {'active_target_after': '/tmp/gs_local_activate_selftest_0mpin60z/state/version` |
| `M94` | `local_activate` | `rollback_confirm_state` | `local-activation-selftest` | KILLED | 176.4 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'rollback', 'timestam` |
| `M95` | `local_activate` | `rollback_prev_target_guard` | `local-activation-selftest` | KILLED | 134.1 | `TypeError: symlink: src should be string, bytes or os.PathLike, not NoneType` |
| `M96` | `local_activate` | `rollback_restore_version` | `local-activation-selftest` | KILLED | 119.2 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'rollback', 'timestam` |
| `M97` | `local_activate` | `rollback_skip_switch` | `local-activation-selftest` | KILLED | 141.7 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'rollback', 'timestam` |
| `M98` | `local_activate` | `prev_version_infer` | `local-activation-selftest` | KILLED | 137.6 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |
| `M99` | `local_activate` | `confirm_rc_check` | `local-activation-selftest` | KILLED | 186.5 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |
| `M100` | `local_activate` | `activate_final_state` | `local-activation-selftest` | KILLED | 115.8 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestam` |

## Expansion to 140 Mutations: Triad Verifier & Symbol Store (`GS-MASTER-MUTATION-TRIAD-AND-SYMSTORE`)

**Full Suite Verified Run:** **140 / 140 KILLED (100.0%)**, `survived=0`, `errors=0`, `elapsed_ms=154223.5` (`--jobs 4`, isolated `/tmp/` copies, all 9/9 baselines `rc=0`).

| Domain | Target Module | Mandatory Check | Initial Run | Final Run |
|---|---|---|---:|---:|
| H (`M101`..`M120`) | `std/frame_abi_triad_verifier.gs` | `verify-e2e-triad` | 16 / 20 killed (`4` survived) | **20 / 20 killed (100%)** |
| I (`M121`..`M140`) | `scripts/gs-symbol-store.py` | `gs-symbol-store-selftest` | 12 / 20 killed (`7` survived, `1` err) | **20 / 20 killed (100%)** |
| **Total (A..I)** | **9 domains / cross-module** | **9 declarative checks** | — | **140 / 140 killed (100.0%)** |

### Real Test Coverage Gaps Closed (11 Survivors -> 0)

- **`scripts/verify-e2e-triad.py` (4 gaps closed):** `M102` (`op=1`, `ver != 1 -> rc=1`), `M103` (`op=1`, `nd != 3 -> rc=1`), `M107` (`op=1`, `v1rcpt == v2rcpt -> rc=6`), `M118` (`op=2`, `flags` missing bit 16 rollback flag -> `rc=16`).
- **`scripts/gs-symbol-store.py` (7 gaps closed + 1 harness escape fix):** `M121` (`validate_lock_order([5, 5])` strict ascending), `M123` (`acquire_shard_locks(tmp, [5, 3])`), `M124` (`commit_mode="shard_head"` with `expected_root` -> `ERR_BAD_TX`), `M135` (`epoch_seq` verified `1 -> 2` across consecutive snapshots), `M136` (missing trailing newline `truncated` -> `313`), `M137` (non-monotonic `seq` with valid `record_hash` -> `313 non_monotonic`), `M138` (`record_hash` mismatch -> `313`), `M140` (`shard_root` mismatch against CAS object -> `302`).

### Verified `M101`..`M140` Ledger

| ID | Domain | Category | Check | Status | Time (ms) | Kill Reason |
|---|---|---|---|---|---:|---|
| `M101` | `triad_verifier` | `op1_header_magic` | `verify-e2e-triad` | KILLED | 10620.4 | `RuntimeError: NEG_BAD_MAGIC: expected rc=1, got 0` |
| `M102` | `triad_verifier` | `op1_header_version` | `verify-e2e-triad` | KILLED | 12440.1 | `RuntimeError: NEG_BAD_VERSION: expected rc=1, got 0` |
| `M103` | `triad_verifier` | `op1_header_nd` | `verify-e2e-triad` | KILLED | 11797.0 | `RuntimeError: NEG_BAD_ND: expected rc=1, got 0` |
| `M104` | `triad_verifier` | `op1_domain_order` | `verify-e2e-triad` | KILLED | 11830.3 | `RuntimeError: NEG_DOMAIN_SWAP: expected rc=2, got 0` |
| `M105` | `triad_verifier` | `op1_item_count` | `verify-e2e-triad` | KILLED | 10145.3 | `RuntimeError: NEG_BAD_COUNT: expected rc=3, got 0` |
| `M106` | `triad_verifier` | `op1_policy_evo_ver` | `verify-e2e-triad` | KILLED | 10753.6 | `RuntimeError: NEG_POLICY_DOWNGRADE: expected rc=6, got 0` |
| `M107` | `triad_verifier` | `op1_policy_evo_rcpt` | `verify-e2e-triad` | KILLED | 11120.9 | `RuntimeError: NEG_POLICY_RCPT_UNCHANGED: expected rc=6, got 0` |
| `M108` | `triad_verifier` | `op1_membership_evo` | `verify-e2e-triad` | KILLED | 11259.3 | `RuntimeError: NEG_MEMBER_UNCHANGED: expected rc=4, got 0` |
| `M109` | `triad_verifier` | `op1_source_drift` | `verify-e2e-triad` | KILLED | 11781.2 | `RuntimeError: NEG_SOURCE_DRIFT: expected rc=5, got 0` |
| `M110` | `triad_verifier` | `op1_atomic_flag` | `verify-e2e-triad` | KILLED | 12655.4 | `RuntimeError: NEG_NON_ATOMIC: expected rc=7, got 0` |
| `M111` | `triad_verifier` | `op1_history_hash` | `verify-e2e-triad` | KILLED | 12141.3 | `RuntimeError: NEG_HISTORY_TAMPER: expected rc=8, got 0` |
| `M112` | `triad_verifier` | `op1_cross_collision` | `verify-e2e-triad` | KILLED | 12870.9 | `RuntimeError: NEG_COLLISION: expected rc=9, got 0` |
| `M113` | `triad_verifier` | `op2_schema_v2` | `verify-e2e-triad` | KILLED | 10243.0 | `RuntimeError: NEG_ACT_SCHEMA_V1: expected rc=11, got 0` |
| `M114` | `triad_verifier` | `op2_op_state` | `verify-e2e-triad` | KILLED | 10724.2 | `RuntimeError: NEG_ACT_OP_STATE: expected rc=12, got 16` |
| `M115` | `triad_verifier` | `op2_proof_link` | `verify-e2e-triad` | KILLED | 8892.6 | `RuntimeError: NEG_ACT_PROOF_UNLINK: expected rc=13, got 0` |
| `M116` | `triad_verifier` | `op2_artifact_sha` | `verify-e2e-triad` | KILLED | 9308.5 | `RuntimeError: NEG_ACT_ARTIFACT_DRIFT: expected rc=14, got 0` |
| `M117` | `triad_verifier` | `op2_confirm_ok` | `verify-e2e-triad` | KILLED | 10105.3 | `RuntimeError: NEG_ACT_CONFIRM_FAIL: expected rc=15, got 0` |
| `M118` | `triad_verifier` | `op2_flags_mask` | `verify-e2e-triad` | KILLED | 12158.9 | `RuntimeError: NEG_ACT_FLAGS_BIT16: expected rc=16, got 0` |
| `M119` | `triad_verifier` | `op2_domain_bind` | `verify-e2e-triad` | KILLED | 10875.5 | `RuntimeError: NEG_ACT_DOMAIN_BIND: expected rc=17, got 0` |
| `M120` | `triad_verifier` | `op2_identity_prev` | `verify-e2e-triad` | KILLED | 11175.4 | `RuntimeError: NEG_ACT_IDENTITY_PREV: expected rc=18, got 0` |
| `M121` | `symstore` | `lock_order_strict` | `gs-symbol-store-selftest` | KILLED | 542.6 | `AssertionError: expected StoreError(312)` |
| `M122` | `symstore` | `shard_id_bound` | `gs-symbol-store-selftest` | KILLED | 381.2 | `AssertionError: expected StoreError(311)` |
| `M123` | `symstore` | `acquire_shard_locks_order` | `gs-symbol-store-selftest` | KILLED | 381.3 | `AssertionError: expected StoreError(312)` |
| `M124` | `symstore` | `shard_head_mode_guard` | `gs-symbol-store-selftest` | KILLED | 562.8 | `AssertionError: expected StoreError(309)` |
| `M125` | `symstore` | `auto_shard_head_select` | `gs-symbol-store-selftest` | KILLED | 449.6 | `AssertionError` |
| `M126` | `symstore` | `stale_shard_root_cas` | `gs-symbol-store-selftest` | KILLED | 369.2 | `AssertionError: expected ERR_STALE_CAS for stale expected_shard_root` |
| `M127` | `symstore` | `stale_global_root_cas` | `gs-symbol-store-selftest` | KILLED | 285.1 | `AssertionError: expected StoreError(304)` |
| `M128` | `symstore` | `conflict_divergent` | `gs-symbol-store-selftest` | KILLED | 466.8 | `AssertionError: expected 305, got 304 (base_sym_hash=1083192543 != current=1083192544)` |
| `M129` | `symstore` | `idempotent_dup_patch` | `gs-symbol-store-selftest` | KILLED | 302.0 | `AssertionError` |
| `M130` | `symstore` | `effect_widen_guard` | `gs-symbol-store-selftest` | KILLED | 466.4 | `AssertionError: expected StoreError(308)` |
| `M131` | `symstore` | `cycle_self_edge` | `gs-symbol-store-selftest` | KILLED | 415.6 | `AssertionError: expected StoreError(307)` |
| `M132` | `symstore` | `epoch_overlay_seq` | `gs-symbol-store-selftest` | KILLED | 274.0 | `StoreError: symbol 42 not found in shard 42` |
| `M133` | `symstore` | `epoch_dirty_flag` | `gs-symbol-store-selftest` | KILLED | 240.8 | `AssertionError` |
| `M134` | `symstore` | `epoch_snapshot_root` | `gs-symbol-store-selftest` | KILLED | 235.5 | `AssertionError` |
| `M135` | `symstore` | `epoch_snapshot_seq` | `gs-symbol-store-selftest` | KILLED | 245.3 | `AssertionError` |
| `M136` | `symstore` | `replay_txlog_truncated` | `gs-symbol-store-selftest` | KILLED | 271.6 | `AssertionError: expected ERR_TXLOG_REPLAY (313) for missing trailing newline` |
| `M137` | `symstore` | `replay_txlog_monotonic` | `gs-symbol-store-selftest` | KILLED | 333.5 | `AssertionError: expected ERR_TXLOG_REPLAY (313) for non_monotonic seq` |
| `M138` | `symstore` | `replay_txlog_record_hash` | `gs-symbol-store-selftest` | KILLED | 321.2 | `AssertionError: expected ERR_TXLOG_REPLAY (313) for record_hash mismatch` |
| `M139` | `symstore` | `replay_rebuild_root` | `gs-symbol-store-selftest` | KILLED | 353.5 | `AssertionError` |
| `M140` | `symstore` | `replay_shard_root_mismatch` | `gs-symbol-store-selftest` | KILLED | 273.0 | `AssertionError: expected ERR_BAD_HASH (302) for shard_root mismatch` |

## Expansion to 180 Mutations: `pkg-cli-gs`, `gs-run.sh` TC_FP/Batch & Slteshka Fanout Guard (`GS-MASTER-MUTATION-180-EXPANSION`)

**New Domains Verified Run (`M141`..`M180`):** **40 / 40 KILLED (100.0%)**, `survived=0`, `errors=0`.  
**Full 180-Mutant Run (`/tmp/gs_mut180_full.json`):** **`139 / 180` KILLED (`77.22%`)**, `survived=6`, `errors=35`, `elapsed_ms=91621.6` (`--jobs 4`, isolated `/tmp/` copies, all 12/12 baselines `rc=0`).

| Domain | Target Module(s) | Mandatory Check | Final Run |
|---|---|---|---|
| J (`M141`..`M160`) | `integration/pkg-cli-gs/gs_pkg_cli.gs` | `test-pkg-cli-contracts` | **20 / 20 killed (100%)** |
| K (`M161`..`M174`) | `scripts/gs-run.sh` (`TC_FP` / `--verify-toolchain` / `--batch`) | `test-gs-run-tcfp-cache` | **14 / 14 killed (100%)** |
| K (`M175`..`M180`) | `integration/slteshka/slteshka_security_engine_v102.gs` (`let prev` fanout guard) | `test-slteshka-sec-guard` | **6 / 6 killed (100%)** |
| **New Total (J..K)** | **3 targets / 2 new suites + 1 extended suite** | **3 declarative checks** | **40 / 40 killed (100.0%)** |

### Real Test Coverage Gaps Closed (2 Survivors -> 0 in New Domains)

- **`scripts/test-gs-run-tcfp-cache.py` (2 gaps closed):** `M163` (`bad_version` cache header now asserts exact `corrupt TC_FP cache format` marker instead of falling through to `is_sha256_hex`), `M174` (`--batch --fields "status,,total"` now tested to fail closed with `rc=2` and `empty field name`).
- **Harness fixes (3 search errors resolved):** `M151` (`work_json_validate` disambiguated with error-print line), `M161` (`tcfp_hex_len` escaped shell length expression), `M177` (`slt_v102_neg_sentinel` disambiguated with `slt_v102_post(` call line).

### Documented Remainder (Pre-Existing Concurrent Dedup Drift on `origin/main`)

Concurrent `Phase 0.4l`/`0.4m` const-getter inlining commits (`242790b77`, `93a6d8904`) on `origin/main` changed 35 search strings in `std/office_exact_contract.gs`, `std/office_2048_contract.gs`, `std/greenchat_e2e_contract.gs`, `std/slteshka_e2e_contract.gs`, `std/proof_receipt.gs`, and `std/frame_abi_triad_verifier.gs`, causing `35 ERROR` + `6 SURVIVED` (`M113..M120`) in Domains A/B/D/E/F/H during the full 180-mutant run (non-killed IDs: `M03` (ERROR), `M22` (ERROR), `M23` (ERROR), `M24` (ERROR), `M31` (ERROR), `M32` (ERROR), `M45` (ERROR), `M46` (ERROR), `M47` (ERROR), `M48` (ERROR), `M49` (ERROR), `M50` (ERROR), `M51` (ERROR), `M52` (ERROR), `M65` (ERROR), `M66` (ERROR), `M67` (ERROR), `M68` (ERROR), `M69` (ERROR), `M70` (ERROR), `M76` (ERROR), `M82` (ERROR), `M101` (ERROR), `M102` (ERROR), `M103` (ERROR), `M104` (ERROR), `M105` (ERROR), `M106` (ERROR), `M107` (ERROR), `M108` (ERROR), `M109` (ERROR), `M110` (ERROR), `M111` (ERROR), `M113` (SURVIVED), `M114` (SURVIVED), `M115` (SURVIVED), `M116` (ERROR), `M117` (SURVIVED), `M118` (ERROR), `M119` (SURVIVED), `M120` (SURVIVED)). All untouched domains remained 100% killed (`catalog` 6/6, `local_activate` 15/15, `symstore` 20/20, `pkg_cli` 20/20, `gs_run_tcfp` 14/14, `slteshka_sec_guard` 6/6).

### Verified `M141`..`M180` Ledger

| ID | Domain | Category | Check | Status | Time (ms) | Kill Reason |
|---|---|---|---|---|---:|---|
| `M141` | `pkg_cli` | `has_dotdot_empty` | `test-pkg-cli-contracts` | KILLED | 847.6 | `AssertionError: FAIL has_dotdot_empty: empty path must fail closed (1)` |
| `M142` | `pkg_cli` | `read_file_nofollow_dotdot` | `test-pkg-cli-contracts` | KILLED | 877.5 | `AssertionError: FAIL read_file_nofollow_dotdot: must return -22` |
| `M143` | `pkg_cli` | `read_file_nofollow_open_neg` | `test-pkg-cli-contracts` | KILLED | 675.6 | `AssertionError: FAIL read_file_nofollow_open_neg: must propagate negative fd` |
| `M144` | `pkg_cli` | `validate_json_brace` | `test-pkg-cli-contracts` | KILLED | 794.2 | `AssertionError: FAIL validate_json_brace: must require '{'` |
| `M145` | `pkg_cli` | `validate_json_ok_flag` | `test-pkg-cli-contracts` | KILLED | 759.5 | `AssertionError: FAIL validate_json_ok_flag: must require ok == 1` |
| `M146` | `pkg_cli` | `is_json_container_empty` | `test-pkg-cli-contracts` | KILLED | 883.5 | `AssertionError: FAIL is_json_container_empty: n <= 0 must return 0` |
| `M147` | `pkg_cli` | `is_json_container_arr` | `test-pkg-cli-contracts` | KILLED | 834.6 | `AssertionError: FAIL is_json_container_arr: must return 0 for non-object/non-array` |
| `M148` | `pkg_cli` | `dir_skip_dot` | `test-pkg-cli-contracts` | KILLED | 828.4 | `AssertionError: FAIL dir_skip_dot: must skip both . and ..` |
| `M149` | `pkg_cli` | `dir_open_fail` | `test-pkg-cli-contracts` | KILLED | 813.6 | `AssertionError: FAIL dir_open_fail: must return -1 on open failure` |
| `M150` | `pkg_cli` | `work_argc4_guard` | `test-pkg-cli-contracts` | KILLED | 747.2 | `AssertionError: FAIL work_argc4_guard: missing payload arg must exit 1` |
| `M151` | `pkg_cli` | `work_json_validate` | `test-pkg-cli-contracts` | KILLED | 938.9 | `AssertionError: FAIL work_json_validate: must reject invalid JSON` |
| `M152` | `pkg_cli` | `work_key_required` | `test-pkg-cli-contracts` | KILLED | 734.2 | `AssertionError: FAIL work_key_required: must require payload key` |
| `M153` | `pkg_cli` | `evo_known_op_guard` | `test-pkg-cli-contracts` | KILLED | 1703.5 | `AssertionError: FAIL evo_known_op_guard: unknown op must exit 1` |
| `M154` | `pkg_cli` | `evo_dotdot_guard` | `test-pkg-cli-contracts` | KILLED | 1580.0 | `AssertionError: FAIL evo_dotdot_guard: dotdot store path must exit 1` |
| `M155` | `pkg_cli` | `evo_query_argc_cap` | `test-pkg-cli-contracts` | KILLED | 1277.6 | `AssertionError: FAIL evo_query_argc_cap: query op must cap argc <= 5` |
| `M156` | `pkg_cli` | `evo_req1_guard` | `test-pkg-cli-contracts` | KILLED | 1619.9 | `AssertionError: FAIL evo_req1_guard: req1 op must require argc >= 5` |
| `M157` | `pkg_cli` | `evo_pair_argc_guard` | `test-pkg-cli-contracts` | KILLED | 1970.6 | `AssertionError: FAIL evo_pair_argc_guard: pair op must require argc == 6` |
| `M158` | `pkg_cli` | `mig_plan_validate` | `test-pkg-cli-contracts` | KILLED | 1639.7 | `AssertionError: FAIL mig_plan_validate: must validate JSON object AND required marker` |
| `M159` | `pkg_cli` | `mig_verify_container` | `test-pkg-cli-contracts` | KILLED | 1951.3 | `AssertionError: FAIL mig_verify_container: must validate JSON container` |
| `M160` | `pkg_cli` | `mig_verify_fail_rc` | `test-pkg-cli-contracts` | KILLED | 1450.9 | `AssertionError: FAIL mig_verify_fail_rc: must return fail-closed rc=3` |
| `M161` | `gs_run_tcfp` | `tcfp_hex_len` | `test-gs-run-tcfp-cache` | KILLED | 607.5 | `AssertionError: ('short_hex', 0, b'3\n', b'')` |
| `M162` | `gs_run_tcfp` | `tcfp_hex_charset` | `test-gs-run-tcfp-cache` | KILLED | 612.5 | `AssertionError: ('non_hex', 0, b'3\n', b'')` |
| `M163` | `gs_run_tcfp` | `tcfp_cache_version` | `test-gs-run-tcfp-cache` | KILLED | 613.7 | `AssertionError: ('bad_version', 1, b'', b'ERR: corrupt TC_FP cache header in /tmp/gs_tcfp_test_0oqu976f/repo/.gs-cache/tc_fp.cache (fail-closed)\n')` |
| `M164` | `gs_run_tcfp` | `tcfp_corrupt_header_fail` | `test-gs-run-tcfp-cache` | KILLED | 710.1 | `AssertionError: ('short_hex', 0, b'3\n', b'')` |
| `M165` | `gs_run_tcfp` | `tcfp_empty_manifest_fail` | `test-gs-run-tcfp-cache` | KILLED | 728.3 | `AssertionError: ('missing_manifest', 0, b'3\n', b'')` |
| `M166` | `gs_run_tcfp` | `tcfp_bad_format_fail` | `test-gs-run-tcfp-cache` | KILLED | 621.9 | `AssertionError: ('empty', 0, b'3\n', b'WARN: skipping format\n')` |
| `M167` | `gs_run_tcfp` | `tcfp_verify_mismatch_guard` | `test-gs-run-tcfp-cache` | KILLED | 565.4 | `AssertionError: (0, b'', b'')` |
| `M168` | `gs_run_tcfp` | `tcfp_manifest_compare` | `test-gs-run-tcfp-cache` | KILLED | 652.4 | `AssertionError: cache failed to invalidate on byte+mtime change: b579c47388980d265995c161931630d01775e5d58d1dc83ec5757fae4540d7ba == b579c47388980d265995c161931630d01775e5d58d1dc83ec5757fae4540d7ba` |
| `M169` | `gs_run_tcfp` | `tcfp_manifest_size` | `test-gs-run-tcfp-cache` | KILLED | 606.4 | `AssertionError: cache failed to invalidate on size-only change: 0a5a742911f813ff7e6d8d9a17a4afc7c091b6d09c42ac154394675da4a8de2f == 0a5a742911f813ff7e6d8d9a17a4afc7c091b6d09c42ac154394675da4a8de2f` |
| `M170` | `gs_run_tcfp` | `tcfp_manifest_mtime` | `test-gs-run-tcfp-cache` | KILLED | 565.5 | `AssertionError: cache failed to invalidate on byte+mtime change: 3086937e880b74c46753f3e58b0138021bb2fc8e99da61cf8e9e235a0d4847c6 == 3086937e880b74c46753f3e58b0138021bb2fc8e99da61cf8e9e235a0d4847c6` |
| `M171` | `gs_run_tcfp` | `batch_positional_reject` | `test-gs-run-tcfp-cache` | KILLED | 1785.9 | `AssertionError: (0, b'', b'')` |
| `M172` | `gs_run_tcfp` | `batch_skip_comments` | `test-gs-run-tcfp-cache` | KILLED | 1446.2 | `AssertionError: (2, b'', b"ERR: --batch line 1 invalid decimal i64 arg '#'. Hint: each line must contain space-separated decimal ints.\n")` |
| `M173` | `gs_run_tcfp` | `batch_i64_validate` | `test-gs-run-tcfp-cache` | KILLED | 1813.3 | `AssertionError: (2, b'', b'/tmp/gs_tcfp_test_r3wfac_n/repo/scripts/gs-run.sh: 230: Illegal number: nope\n')` |
| `M174` | `gs_run_tcfp` | `batch_fields_empty_err` | `test-gs-run-tcfp-cache` | KILLED | 1790.1 | `AssertionError: (0, b'status=0 =990 total=1010\n', b'')` |
| `M175` | `slteshka_sec_guard` | `slt_v86_let_prev_fanout` | `test-slteshka-sec-guard` | KILLED | 1588.7 | `AssertionError: FAIL slt_v86_post: slt_v85_post( called 2 times (expected 1; exponential fanout risk)` |
| `M176` | `slteshka_sec_guard` | `slt_v102_let_prev_fanout` | `test-slteshka-sec-guard` | KILLED | 1800.7 | `AssertionError: FAIL slt_v102_post: slt_v101_post( called 2 times (expected 1; exponential fanout risk)` |
| `M177` | `slteshka_sec_guard` | `slt_v102_neg_sentinel` | `test-slteshka-sec-guard` | KILLED | 1944.4 | `AssertionError: FAIL slt_v102_neg_sentinel: must guard v22, v24, v26 < 0 -> 99000` |
| `M178` | `slteshka_sec_guard` | `slt_v102_early_guard` | `test-slteshka-sec-guard` | KILLED | 2500.5 | `AssertionError: FAIL slt_v102_post: early guard must return r` |
| `M179` | `slteshka_sec_guard` | `slt_v102_enforce_bit` | `test-slteshka-sec-guard` | KILLED | 1965.5 | `AssertionError: FAIL slt_v102_post: enforce bit mapping mutated` |
| `M180` | `slteshka_sec_guard` | `slt_v102_strip_v22` | `test-slteshka-sec-guard` | KILLED | 1021.0 | `AssertionError: FAIL slt_v102_strip_v22: entry must strip v22_word` |

## Expansion to 200 Mutations: `session_loop`, `record-emitter` (`rs_hop256`) & `symstore_incr` (`GS-MUTATION-200-EXPAND-SESSION-AND-RS-HOP256`)

**Pinned `origin/main` Ref:** `96a27916f1cc9c1ef7893ddeed7a505c48b831ab`  
**Full 200-Mutant Run (`/tmp/gs_mut200_final.json`):** **`200 / 200` KILLED (`100.0%`)**, `survived=0`, `errors=0`, `elapsed_ms=133117.2` (`--jobs 4`, isolated `/tmp/gs_mut100_*` copies, 15/15 baselines `rc=0`).  
**Domain L (`M181`..`M200`):** **`20 / 20` KILLED (`100.0%`)**, `survived=0`, `errors=0`.

### Summary Across All Domains (200/200)

| Domain Key | Killed / Total | Kill Rate |
|---|---:|---:|
| `office_exact` | **15 / 15** | **100.0%** |
| `office_2048` | **9 / 9** | **100.0%** |
| `catalog` | **6 / 6** | **100.0%** |
| `greenchat_e2e` | **20 / 20** | **100.0%** |
| `slteshka_e2e` | **20 / 20** | **100.0%** |
| `proof_receipt` | **15 / 15** | **100.0%** |
| `local_activate` | **15 / 15** | **100.0%** |
| `triad_verifier` | **20 / 20** | **100.0%** |
| `symstore` | **20 / 20** | **100.0%** |
| `pkg_cli` | **20 / 20** | **100.0%** |
| `gs_run_tcfp` | **14 / 14** | **100.0%** |
| `slteshka_sec_guard` | **6 / 6** | **100.0%** |
| `session_loop` | **7 / 7** | **100.0%** |
| `record_emitter` | **7 / 7** | **100.0%** |
| `symstore_incr` | **6 / 6** | **100.0%** |
| **Total** | **200 / 200** | **100.0%** |

### Baseline Alignment, Drift Fixes & Refactor Sync

- **Pre-existing baseline contract fix (`583dc47f4878a99a5d987e92240dc6e6d9b48aa4`):** Aligned `scripts/test-pkg-cli-contracts.py` section 6 from `cmd_work` to `wrk_cmd_with_req` following `f1fd30b41c433774843bab40c2ba0b5035d84a9d` (`PKG_CLI_CONTRACTS_PASS checks=9/9`).
- **Drifted search/replace strings resolved (37 mutants):** Updated `M03` (`office_exact_contract.gs`), `M22..M24` (`office_2048_contract.gs`), `M31,M32,M45..M50` (`greenchat_e2e_contract.gs`), `M51,M52,M65..M70` (`slteshka_e2e_contract.gs`), `M76,M82` (`proof_receipt.gs`), `M101..M111,M116,M118` (`frame_abi_triad_verifier.gs`), `M146,M155` (`gs_pkg_cli.gs`), and `M150..M152` (`wrk_cmd_with_req`).
- **Moved contract paths synced (5 files):** Updated harness targets from `std/` to `integration/e2e-contracts/{office_exact,office_2048,greenchat_e2e,slteshka_e2e}_contract.gs` and `integration/e2e-triad/frame_abi_triad_verifier.gs`; `_make_isolated_root` unlinks stale `iso/std/` copies and `_run_single_mutant` copies `scripts` + `std` (`std/frame_abi_contract_core.gs`) into isolated `/tmp/` dirs.
- **Pre-flight & isolation:** `195/195` text mutants match exactly once on `origin/main` (remaining 5 `M25..M29` mutate `ci/mandatory-checks.json` structurally). No `.c`, `.bak*`, or live `gs_driver_p3.elf` files modified.

### Verified `M181`..`M200` (`Domain L`) Ledger

| ID | Domain | Category | Check | Status | Time (ms) | Kill Reason |
|---|---|---|---|---|---:|---|
| `M181` | `session_loop` | `sloop_hdr_slot_count` | `verify-session-loop-mut` | KILLED | 857.3 | `AssertionError: bad_slot_count rc=2 != 3` |
| `M182` | `session_loop` | `sloop_hdr_flags` | `verify-session-loop-mut` | KILLED | 689.7 | `AssertionError: bad_flags rc=2 != 3` |
| `M183` | `session_loop` | `sloop_read_exact_clean_eof` | `verify-session-loop-mut` | KILLED | 634.3 | `AssertionError: clean_eof rc=2 != 0` |
| `M184` | `session_loop` | `sloop_read_exact_trunc_eof` | `verify-session-loop-mut` | KILLED | 195.3 | `AssertionError: compile failed: ERR S1` |
| `M185` | `session_loop` | `sloop_read_step_accum` | `verify-session-loop-mut` | KILLED | 3649.4 | `AssertionError: partial_io timeout: 0/256` |
| `M186` | `session_loop` | `sloop_write_exact_err` | `verify-session-loop-mut` | KILLED | 551.4 | `AssertionError: write_err rc=0 != 4` |
| `M187` | `session_loop` | `sloop_exit_code_eof` | `verify-session-loop-mut` | KILLED | 583.1 | `AssertionError: clean_eof rc=1 != 0` |
| `M188` | `record_emitter` | `rs_tref_cap_8_regression` | `verify-rs-hop256-mut` | KILLED | 5263.7 | `AssertionError: games:magic_999 got=(0, 2) exp=(5, 0)` |
| `M189` | `record_emitter` | `rs_tref_cap_4_regression` | `verify-rs-hop256-mut` | KILLED | 6204.0 | `AssertionError: S4 fixpoint mismatch: gen2=2a7dddbce9ec78c39024c4e76a5b0e6c51c0e93edd781aa29cbbb7f5aaa96eca gen3=aa7d8440fe9c59812bce6444...` |
| `M190` | `record_emitter` | `rs_tref_cap_1_regression` | `verify-rs-hop256-mut` | KILLED | 4840.4 | `RuntimeError: compile failed (record-emitter.gs): rc=1 GS_ERR/E_S4_EMIT//tmp/gs_mut100_M190_pmkvcrrm/repo/src/selfhost/record-emitter.gs:...` |
| `M191` | `record_emitter` | `rs_hop4_no_hop` | `verify-rs-hop256-mut` | KILLED | 5965.7 | `RuntimeError: compile failed (record-emitter.gs): rc=1 GS_ERR/E_S4_EMIT//tmp/gs_mut100_M191_20j7y8ns/repo/src/selfhost/record-emitter.gs:...` |
| `M192` | `record_emitter` | `rs_hop_disable` | `verify-rs-hop256-mut` | KILLED | 6145.8 | `RuntimeError: compile failed (record-emitter.gs): rc=1 GS_ERR/E_S4_EMIT//tmp/gs_mut100_M192_5hmvryn4/repo/src/selfhost/record-emitter.gs:...` |
| `M193` | `record_emitter` | `rs_hop_wrong_next_op` | `verify-rs-hop256-mut` | KILLED | 5982.2 | `RuntimeError: compile failed (record-emitter.gs): rc=1 GS_ERR/E_S4_EMIT//tmp/gs_mut100_M193_95v4k0ig/repo/src/selfhost/record-emitter.gs:...` |
| `M194` | `record_emitter` | `rs_tref_disable_op4` | `verify-rs-hop256-mut` | KILLED | 5649.0 | `RuntimeError: compile failed (record-emitter.gs): rc=1 GS_ERR/E_S4_EMIT//tmp/gs_mut100_M194_z2vdbbac/repo/src/selfhost/record-emitter.gs:...` |
| `M195` | `symstore_incr` | `sarr_bubble_left_cmp` | `verify-symstore-incr-mut` | KILLED | 2551.1 | `AssertionError: insert sym=128: got sroot=987637052 exp=1568623065` |
| `M196` | `symstore_incr` | `sarr_bubble_right_cmp` | `verify-symstore-incr-mut` | KILLED | 2153.7 | `AssertionError: update_right mismatch` |
| `M197` | `symstore_incr` | `sarr_find_old_noop` | `verify-symstore-incr-mut` | KILLED | 1988.4 | `AssertionError: update_left mismatch` |
| `M198` | `symstore_incr` | `sarr_incr_new_cnt` | `verify-symstore-incr-mut` | KILLED | 2476.3 | `AssertionError: insert sym=0: got sroot=1 exp=1074807838` |
| `M199` | `symstore_incr` | `sarr_incr_dir_flip` | `verify-symstore-incr-mut` | KILLED | 2426.4 | `AssertionError: update_left mismatch` |
| `M200` | `symstore_incr` | `sarr_incr_cnt1_skip` | `verify-symstore-incr-mut` | KILLED | 2145.6 | `AssertionError: insert sym=0: got sroot=1 exp=1074807838` |
