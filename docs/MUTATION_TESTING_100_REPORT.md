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
