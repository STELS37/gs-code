# Cross-Module Mutation Testing Report (180/180 KILLED)

- **Status:** `180/180 KILLED` (**100.0%**, `survived=0`, `errors=0`)
- **Ref:** `origin/main` (isolated `/tmp/` workdir, `--jobs 4`)
- **Total elapsed:** `153743.1 ms`
- **Task:** `GS-MUTATION-180-KILL-ZERO-SURVIVED`

## Summary of Fixes

- **6 `SURVIVED` closed (`M113`, `M114`, `M115`, `M117`, `M119`, `M120` in `triad_verifier`):**
  `scripts/verify-e2e-triad.py::neg_act()` previously invoked only the prebuilt `GS_SEED_BIN verify-receipts --triad-v2` binary for `op=2` negative gates (`rc=11..18`), bypassing the freshly compiled `std/frame_abi_triad_verifier.gs` ELF for all cases except `flags & 16` (`w_flg16`). Updated `neg_act()` to assert `call_frame(elf, build_activation_frame(...))[1] == expected_rc` directly against the compiled ELF before checking `GS_SEED_BIN`.
- **35 `ERROR` (+1 drifted `M155` on `origin/main`) resolved in `scripts/test-cross-module-mutations.py`:**
  Updated stale search/replace anchors after parallel constant-getter dedup commits (`Phase 0.4c` `proof_receipt.gs`, `Phase 0.4g` `office_exact_contract.gs`, `Phase 0.4i` `office_2048_contract.gs`/`greenchat_e2e_contract.gs`, `Phase 0.4k` `slteshka_e2e_contract.gs`, `Phase 0.4l`/`0.4m` `frame_abi_triad_verifier.gs`) and `GS-MASTER-EVOLUTION-STORE-JOURNAL-PURE-GS` (`evj_cmd_query` dispatch in `integration/pkg-cli-gs/gs_pkg_cli.gs`).

## Domain Breakdown

| Domain | Mutants | Killed |
|---|---:|---:|
| `catalog` | 6 | 6 |
| `greenchat_e2e` | 20 | 20 |
| `gs_run_tcfp` | 14 | 14 |
| `local_activate` | 15 | 15 |
| `office_2048` | 9 | 9 |
| `office_exact` | 15 | 15 |
| `pkg_cli` | 20 | 20 |
| `proof_receipt` | 15 | 15 |
| `slteshka_e2e` | 20 | 20 |
| `slteshka_sec_guard` | 6 | 6 |
| `symstore` | 20 | 20 |
| `triad_verifier` | 20 | 20 |

## Full 180-Mutant Ledger (Verified Run)

| ID | Domain | Category | Check | Status | Time (ms) | Kill Reason |
|---|---|---|---|---|---:|---|
| `M01` | `office_exact` | `source_identity` | `test-std-office-exact-contract` | KILLED | 1170.1 | `AssertionError: FAIL row_tag_r1_parity: got=1448547349 want=214999404` |
| `M02` | `office_exact` | `row_membership` | `test-std-office-exact-contract` | KILLED | 1314.6 | `AssertionError: FAIL multiset_orig_parity: got=1486852870 want=1629475798` |
| `M03` | `office_exact` | `row_order` | `test-std-office-exact-contract` | KILLED | 1624.1 | `AssertionError: FAIL chain_parity: got=811931418 want=675194981` |
| `M04` | `office_exact` | `sum_check` | `test-std-office-exact-contract` | KILLED | 1273.2 | `AssertionError: FAIL membership_sum_mismatch: got=0 want=101` |
| `M05` | `office_exact` | `count_check` | `test-std-office-exact-contract` | KILLED | 1076.5 | `AssertionError: FAIL membership_count_mismatch: got=0 want=102` |
| `M06` | `office_exact` | `row_membership` | `test-std-office-exact-contract` | KILLED | 1046.2 | `AssertionError: FAIL ce_sum_preserving_row_substitution: got=0 want=103` |
| `M07` | `office_exact` | `row_order` | `test-std-office-exact-contract` | KILLED | 1363.9 | `AssertionError: FAIL ce_row_permutation: got=0 want=104` |
| `M08` | `office_exact` | `currency` | `test-std-office-exact-contract` | KILLED | 1002.2 | `AssertionError: FAIL ce_ccy_mixed_usd_eur: got=0 want=202` |
| `M09` | `office_exact` | `off_by_one` | `test-std-office-exact-contract` | KILLED | 663.8 | `AssertionError: FAIL ce_ccy_amount_overflow: got=0 want=203` |
| `M10` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 1326.8 | `AssertionError: FAIL ce_order_dup_seq: got=0 want=302` |
| `M11` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 1388.6 | `AssertionError: FAIL ce_order_skip_1_to_3: got=0 want=303` |
| `M12` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 1140.9 | `AssertionError: FAIL ce_dep_missing: got=0 want=304` |
| `M13` | `office_exact` | `revision_isolation` | `test-std-office-exact-contract` | KILLED | 1036.0 | `AssertionError: FAIL ce_rev_ctx_leakage: got=0 want=403` |
| `M14` | `office_exact` | `durability_fsync` | `test-std-office-exact-contract` | KILLED | 732.7 | `AssertionError: FAIL ce_commit_no_fsync: got=0 want=504` |
| `M15` | `office_exact` | `receipt_check` | `test-std-office-exact-contract` | KILLED | 743.1 | `AssertionError: FAIL ce_commit_receipt_mismatch: got=0 want=506` |
| `M16` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1353.5 | `AssertionError` |
| `M17` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1843.4 | `AssertionError` |
| `M18` | `office_2048` | `arithmetic` | `test-office-2048-e2e` | KILLED | 1794.4 | `AssertionError: v1: receipt mismatch 1992952215 != 435151409` |
| `M19` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1693.7 | `AssertionError` |
| `M20` | `office_2048` | `policy_bypass` | `test-office-2048-e2e` | KILLED | 1477.9 | `AssertionError: v1: receipt mismatch 1808300009 != 435151409` |
| `M21` | `office_2048` | `source_identity` | `test-office-2048-e2e` | KILLED | 1306.1 | `AssertionError: v1: receipt mismatch 29942349 != 435151409` |
| `M22` | `office_2048` | `currency` | `test-office-2048-e2e` | KILLED | 2086.7 | `AssertionError` |
| `M23` | `office_2048` | `row_membership` | `test-office-2048-e2e` | KILLED | 1758.8 | `AssertionError` |
| `M24` | `office_2048` | `receipt_check` | `test-office-2048-e2e` | KILLED | 1744.0 | `AssertionError` |
| `M25` | `catalog` | `catalog_duplicate` | `mandatory-catalog-validate` | KILLED | 301.3 | `MANDATORY_CATALOG_FAIL checks=55 errors=1` |
| `M26` | `catalog` | `catalog_schema` | `mandatory-catalog-validate` | KILLED | 529.8 | `MANDATORY_CATALOG_FAIL checks=54 errors=1` |
| `M27` | `catalog` | `catalog_input` | `mandatory-catalog-validate` | KILLED | 186.2 | `MANDATORY_CATALOG_FAIL checks=54 errors=1` |
| `M28` | `catalog` | `catalog_discovery` | `mandatory-catalog-validate` | KILLED | 293.4 | `MANDATORY_CATALOG_FAIL checks=53 errors=1` |
| `M29` | `catalog` | `catalog_tool` | `mandatory-catalog-validate` | KILLED | 186.6 | `MANDATORY_CATALOG_FAIL checks=54 errors=1` |
| `M30` | `catalog` | `validator_logic` | `mandatory-catalog-selftest` | KILLED | 493.5 | `SELFTEST_FAIL[duplicate_id]: got ok=True want=False errors=[]` |
| `M31` | `greenchat_e2e` | `schema_version` | `test-greenchat-e2e` | KILLED | 1947.2 | `AssertionError` |
| `M32` | `greenchat_e2e` | `expected_msgs` | `test-greenchat-e2e` | KILLED | 2354.2 | `AssertionError` |
| `M33` | `greenchat_e2e` | `channel_bounds` | `test-greenchat-e2e` | KILLED | 2103.7 | `AssertionError` |
| `M34` | `greenchat_e2e` | `source_bounds` | `test-greenchat-e2e` | KILLED | 2397.2 | `AssertionError` |
| `M35` | `greenchat_e2e` | `policy_pii_channel` | `test-greenchat-e2e` | KILLED | 2250.0 | `AssertionError: gc_v1: rcpt 720101134 != 1088371481` |
| `M36` | `greenchat_e2e` | `policy_spam_block` | `test-greenchat-e2e` | KILLED | 1803.5 | `AssertionError` |
| `M37` | `greenchat_e2e` | `policy_escalate_thr` | `test-greenchat-e2e` | KILLED | 2365.4 | `AssertionError: gc_v2: rcpt 1152997882 != 618637712` |
| `M38` | `greenchat_e2e` | `policy_quarantine_thr` | `test-greenchat-e2e` | KILLED | 3348.3 | `AssertionError: gc_v1: rcpt 1963697677 != 1088371481` |
| `M39` | `greenchat_e2e` | `policy_block_offset` | `test-greenchat-e2e` | KILLED | 1829.8 | `AssertionError` |
| `M40` | `greenchat_e2e` | `retention_escalate` | `test-greenchat-e2e` | KILLED | 2006.9 | `AssertionError: gc_v1: rcpt 1989817081 != 1088371481` |
| `M41` | `greenchat_e2e` | `retention_quarantine` | `test-greenchat-e2e` | KILLED | 1774.6 | `AssertionError: gc_v1: rcpt 129446855 != 1088371481` |
| `M42` | `greenchat_e2e` | `retention_block_floor` | `test-greenchat-e2e` | KILLED | 1659.8 | `AssertionError` |
| `M43` | `greenchat_e2e` | `digest_channel_mix` | `test-greenchat-e2e` | KILLED | 1984.2 | `AssertionError: gc_v1: rcpt 827795128 != 1088371481` |
| `M44` | `greenchat_e2e` | `digest_src_mix` | `test-greenchat-e2e` | KILLED | 1647.8 | `AssertionError: gc_v1: rcpt 97821439 != 1088371481` |
| `M45` | `greenchat_e2e` | `batch_integrity_member` | `test-greenchat-e2e` | KILLED | 1602.4 | `AssertionError` |
| `M46` | `greenchat_e2e` | `batch_integrity_src` | `test-greenchat-e2e` | KILLED | 2160.8 | `AssertionError` |
| `M47` | `greenchat_e2e` | `history_policy_ver` | `test-greenchat-e2e` | KILLED | 1542.0 | `AssertionError` |
| `M48` | `greenchat_e2e` | `history_atomic_ok` | `test-greenchat-e2e` | KILLED | 2662.3 | `AssertionError` |
| `M49` | `greenchat_e2e` | `history_tamper_hash` | `test-greenchat-e2e` | KILLED | 1813.9 | `AssertionError` |
| `M50` | `greenchat_e2e` | `frame_magic_check` | `test-greenchat-e2e` | KILLED | 1909.0 | `AssertionError` |
| `M51` | `slteshka_e2e` | `schema_version` | `test-slteshka-e2e` | KILLED | 2257.0 | `AssertionError` |
| `M52` | `slteshka_e2e` | `expected_events` | `test-slteshka-e2e` | KILLED | 1846.1 | `AssertionError` |
| `M53` | `slteshka_e2e` | `source_type_bounds` | `test-slteshka-e2e` | KILLED | 2055.9 | `AssertionError` |
| `M54` | `slteshka_e2e` | `sensor_bounds` | `test-slteshka-e2e` | KILLED | 1786.5 | `AssertionError` |
| `M55` | `slteshka_e2e` | `policy_cred_stype` | `test-slteshka-e2e` | KILLED | 2230.1 | `AssertionError: slt_v1: rcpt 488920243 != 1258177086` |
| `M56` | `slteshka_e2e` | `policy_anom_block` | `test-slteshka-e2e` | KILLED | 1794.6 | `AssertionError` |
| `M57` | `slteshka_e2e` | `policy_escalate_thr` | `test-slteshka-e2e` | KILLED | 1226.4 | `AssertionError: slt_v1: rcpt 1829903095 != 1258177086` |
| `M58` | `slteshka_e2e` | `policy_quarantine_thr` | `test-slteshka-e2e` | KILLED | 2824.2 | `AssertionError: slt_v1: rcpt 424010040 != 1258177086` |
| `M59` | `slteshka_e2e` | `policy_block_offset` | `test-slteshka-e2e` | KILLED | 2857.6 | `AssertionError` |
| `M60` | `slteshka_e2e` | `retention_escalate` | `test-slteshka-e2e` | KILLED | 2426.1 | `AssertionError: slt_v1: rcpt 1050977719 != 1258177086` |
| `M61` | `slteshka_e2e` | `retention_quarantine` | `test-slteshka-e2e` | KILLED | 2116.7 | `AssertionError: slt_v1: rcpt 891330375 != 1258177086` |
| `M62` | `slteshka_e2e` | `retention_block_floor` | `test-slteshka-e2e` | KILLED | 2094.3 | `AssertionError` |
| `M63` | `slteshka_e2e` | `digest_stype_mix` | `test-slteshka-e2e` | KILLED | 1469.2 | `AssertionError: slt_v1: rcpt 1617299000 != 1258177086` |
| `M64` | `slteshka_e2e` | `digest_sensor_mix` | `test-slteshka-e2e` | KILLED | 1447.4 | `AssertionError: slt_v1: rcpt 1617913052 != 1258177086` |
| `M65` | `slteshka_e2e` | `batch_integrity_member` | `test-slteshka-e2e` | KILLED | 1722.4 | `AssertionError` |
| `M66` | `slteshka_e2e` | `batch_integrity_src` | `test-slteshka-e2e` | KILLED | 1429.6 | `AssertionError` |
| `M67` | `slteshka_e2e` | `history_policy_ver` | `test-slteshka-e2e` | KILLED | 1320.7 | `AssertionError` |
| `M68` | `slteshka_e2e` | `history_atomic_ok` | `test-slteshka-e2e` | KILLED | 1836.0 | `AssertionError` |
| `M69` | `slteshka_e2e` | `history_tamper_hash` | `test-slteshka-e2e` | KILLED | 1964.7 | `AssertionError` |
| `M70` | `slteshka_e2e` | `frame_magic_check` | `test-slteshka-e2e` | KILLED | 1647.1 | `AssertionError` |
| `M71` | `proof_receipt` | `magic_const` | `test-phase4-prc1-replay` | KILLED | 880.3 | `RuntimeError: PRC1 emit check failed: rc=1 reason=bad_magic` |
| `M72` | `proof_receipt` | `version_const` | `test-phase4-prc1-replay` | KILLED | 595.4 | `RuntimeError: PRC1 emit check failed: rc=2 reason=bad_version` |
| `M73` | `proof_receipt` | `min_mutations` | `test-phase4-prc1-replay` | KILLED | 642.9 | `RuntimeError: PRC1 emit check failed: rc=6 reason=mutation_pct` |
| `M74` | `proof_receipt` | `catch_floor` | `test-phase4-prc1-replay` | KILLED | 653.9 | `RuntimeError: PRC1 emit check failed: rc=6 reason=mutation_pct` |
| `M75` | `proof_receipt` | `law_code_bounds` | `test-phase4-prc1-replay` | KILLED | 14010.1 | `FAIL reject_law_zero: exp=3 got=0` |
| `M76` | `proof_receipt` | `machine_code_bounds` | `test-phase4-prc1-replay` | KILLED | 13303.8 | `FAIL reject_machine_zero: exp=4 got=0` |
| `M77` | `proof_receipt` | `effect_mask_check` | `test-phase4-prc1-replay` | KILLED | 14434.5 | `FAIL reject_effect_overflow: exp=5 got=0` |
| `M78` | `proof_receipt` | `mutation_strict_gt` | `test-phase4-prc1-replay` | KILLED | 12792.2 | `FAIL reject_strict_95pct: exp=6 got=0` |
| `M79` | `proof_receipt` | `mix_step_prime` | `test-phase4-prc1-replay` | KILLED | 11345.6 | `FAIL exact_witness_tag: exp=1328717516 got=596520444` |
| `M80` | `proof_receipt` | `compute_tag_total` | `test-phase4-prc1-replay` | KILLED | 12848.7 | `FAIL exact_witness_tag: exp=1328717516 got=1713657312` |
| `M81` | `proof_receipt` | `witness_valid_eq` | `test-phase4-prc1-replay` | KILLED | 11415.0 | `FAIL tamper_commit: expected=8 got=0` |
| `M82` | `proof_receipt` | `sig_valid_eq` | `test-phase4-prc1-replay` | KILLED | 10647.4 | `FAIL tamper_commit: expected=8 got=0` |
| `M83` | `proof_receipt` | `verify_header_magic` | `test-phase4-prc1-replay` | KILLED | 9946.5 | `FAIL missing_field_magic: unexpectedly accepted rc=0` |
| `M84` | `proof_receipt` | `verify_proof_wit` | `test-phase4-prc1-replay` | KILLED | 10018.9 | `FAIL tamper_witness_tag: expected=7 got=0` |
| `M85` | `proof_receipt` | `verify_proof_sig` | `test-phase4-prc1-replay` | KILLED | 9681.0 | `FAIL tamper_commit: expected=8 got=0` |
| `M86` | `local_activate` | `idempotency_replay_flag` | `local-activation-selftest` | KILLED | 130.8 | `AssertionError: {'active_target_after': '/tmp/gs_local_activate_selftest_hz0lnvy1/state/versions/gs-code/v2/tool_v2.sh',` |
| `M87` | `local_activate` | `idempotency_skip_check` | `local-activation-selftest` | KILLED | 243.3 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M88` | `local_activate` | `confirm_ok_invert` | `local-activation-selftest` | KILLED | 167.4 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M89` | `local_activate` | `auto_rollback_disable` | `local-activation-selftest` | KILLED | 330.6 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M90` | `local_activate` | `auto_rollback_flag` | `local-activation-selftest` | KILLED | 455.9 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M91` | `local_activate` | `schema_version_activate` | `local-activation-selftest` | KILLED | 351.5 | `AssertionError: {'schema': 'gs-local-activation-receipt/v1', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M92` | `local_activate` | `schema_version_rollback` | `local-activation-selftest` | KILLED | 242.4 | `AssertionError: {'schema': 'gs-local-activation-receipt/v1', 'operation': 'rollback', 'timestamp_utc': '2026-12-26T09:03` |
| `M93` | `local_activate` | `rollback_replay_flag` | `local-activation-selftest` | KILLED | 190.6 | `AssertionError: {'active_target_after': '/tmp/gs_local_activate_selftest_xz5f6ho3/state/versions/gs-code/v1/tool_v1.sh',` |
| `M94` | `local_activate` | `rollback_confirm_state` | `local-activation-selftest` | KILLED | 554.7 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'rollback', 'timestamp_utc': '2026-12-26T09:03` |
| `M95` | `local_activate` | `rollback_prev_target_guard` | `local-activation-selftest` | KILLED | 244.7 | `TypeError: symlink: src should be string, bytes or os.PathLike, not NoneType` |
| `M96` | `local_activate` | `rollback_restore_version` | `local-activation-selftest` | KILLED | 255.0 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'rollback', 'timestamp_utc': '2026-12-26T09:03` |
| `M97` | `local_activate` | `rollback_skip_switch` | `local-activation-selftest` | KILLED | 248.3 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'rollback', 'timestamp_utc': '2026-12-26T09:03` |
| `M98` | `local_activate` | `prev_version_infer` | `local-activation-selftest` | KILLED | 447.6 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M99` | `local_activate` | `confirm_rc_check` | `local-activation-selftest` | KILLED | 334.6 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M100` | `local_activate` | `activate_final_state` | `local-activation-selftest` | KILLED | 265.2 | `AssertionError: {'schema': 'gs-local-activation-receipt/v2', 'operation': 'activate', 'timestamp_utc': '2026-12-26T09:03` |
| `M101` | `triad_verifier` | `op1_header_magic` | `verify-e2e-triad` | KILLED | 7871.2 | `RuntimeError: NEG_BAD_MAGIC: expected rc=1, got 0` |
| `M102` | `triad_verifier` | `op1_header_version` | `verify-e2e-triad` | KILLED | 6582.7 | `RuntimeError: NEG_BAD_VERSION: expected rc=1, got 0` |
| `M103` | `triad_verifier` | `op1_header_nd` | `verify-e2e-triad` | KILLED | 6060.2 | `RuntimeError: NEG_BAD_ND: expected rc=1, got 0` |
| `M104` | `triad_verifier` | `op1_domain_order` | `verify-e2e-triad` | KILLED | 6187.3 | `RuntimeError: NEG_DOMAIN_SWAP: expected rc=2, got 0` |
| `M105` | `triad_verifier` | `op1_item_count` | `verify-e2e-triad` | KILLED | 5777.0 | `RuntimeError: NEG_BAD_COUNT: expected rc=3, got 0` |
| `M106` | `triad_verifier` | `op1_policy_evo_ver` | `verify-e2e-triad` | KILLED | 6142.7 | `RuntimeError: NEG_POLICY_DOWNGRADE: expected rc=6, got 0` |
| `M107` | `triad_verifier` | `op1_policy_evo_rcpt` | `verify-e2e-triad` | KILLED | 5940.8 | `RuntimeError: NEG_POLICY_RCPT_UNCHANGED: expected rc=6, got 0` |
| `M108` | `triad_verifier` | `op1_membership_evo` | `verify-e2e-triad` | KILLED | 6287.4 | `RuntimeError: NEG_MEMBER_UNCHANGED: expected rc=4, got 0` |
| `M109` | `triad_verifier` | `op1_source_drift` | `verify-e2e-triad` | KILLED | 8165.9 | `RuntimeError: NEG_SOURCE_DRIFT: expected rc=5, got 0` |
| `M110` | `triad_verifier` | `op1_atomic_flag` | `verify-e2e-triad` | KILLED | 9440.4 | `RuntimeError: NEG_NON_ATOMIC: expected rc=7, got 0` |
| `M111` | `triad_verifier` | `op1_history_hash` | `verify-e2e-triad` | KILLED | 9795.1 | `RuntimeError: NEG_HISTORY_TAMPER: expected rc=8, got 0` |
| `M112` | `triad_verifier` | `op1_cross_collision` | `verify-e2e-triad` | KILLED | 9321.5 | `RuntimeError: NEG_COLLISION: expected rc=9, got 0` |
| `M113` | `triad_verifier` | `op2_schema_v2` | `verify-e2e-triad` | KILLED | 8700.8 | `RuntimeError: NEG_ACT_ELF_SCHEMA_V1: expected rc=11, got 0` |
| `M114` | `triad_verifier` | `op2_op_state` | `verify-e2e-triad` | KILLED | 7207.9 | `RuntimeError: NEG_ACT_ELF_OP_STATE: expected rc=12, got 16` |
| `M115` | `triad_verifier` | `op2_proof_link` | `verify-e2e-triad` | KILLED | 7988.6 | `RuntimeError: NEG_ACT_ELF_PROOF_UNLINK: expected rc=13, got 0` |
| `M116` | `triad_verifier` | `op2_artifact_sha` | `verify-e2e-triad` | KILLED | 7515.2 | `RuntimeError: NEG_ACT_ELF_ARTIFACT_DRIFT: expected rc=14, got 0` |
| `M117` | `triad_verifier` | `op2_confirm_ok` | `verify-e2e-triad` | KILLED | 7781.0 | `RuntimeError: NEG_ACT_ELF_CONFIRM_FAIL: expected rc=15, got 0` |
| `M118` | `triad_verifier` | `op2_flags_mask` | `verify-e2e-triad` | KILLED | 8473.0 | `RuntimeError: NEG_ACT_FLAGS_BIT16: expected rc=16, got 0` |
| `M119` | `triad_verifier` | `op2_domain_bind` | `verify-e2e-triad` | KILLED | 9282.0 | `RuntimeError: NEG_ACT_ELF_DOMAIN_BIND: expected rc=17, got 0` |
| `M120` | `triad_verifier` | `op2_identity_prev` | `verify-e2e-triad` | KILLED | 9592.1 | `RuntimeError: NEG_ACT_ELF_IDENTITY_PREV: expected rc=18, got 0` |
| `M121` | `symstore` | `lock_order_strict` | `gs-symbol-store-selftest` | KILLED | 457.2 | `AssertionError: expected StoreError(312)` |
| `M122` | `symstore` | `shard_id_bound` | `gs-symbol-store-selftest` | KILLED | 539.1 | `AssertionError: expected StoreError(311)` |
| `M123` | `symstore` | `acquire_shard_locks_order` | `gs-symbol-store-selftest` | KILLED | 218.2 | `AssertionError: expected StoreError(312)` |
| `M124` | `symstore` | `shard_head_mode_guard` | `gs-symbol-store-selftest` | KILLED | 429.8 | `AssertionError: expected StoreError(309)` |
| `M125` | `symstore` | `auto_shard_head_select` | `gs-symbol-store-selftest` | KILLED | 459.7 | `AssertionError` |
| `M126` | `symstore` | `stale_shard_root_cas` | `gs-symbol-store-selftest` | KILLED | 848.1 | `AssertionError: expected ERR_STALE_CAS for stale expected_shard_root` |
| `M127` | `symstore` | `stale_global_root_cas` | `gs-symbol-store-selftest` | KILLED | 323.3 | `AssertionError: expected StoreError(304)` |
| `M128` | `symstore` | `conflict_divergent` | `gs-symbol-store-selftest` | KILLED | 240.7 | `AssertionError: expected 305, got 304 (base_sym_hash=1083192543 != current=1083192544)` |
| `M129` | `symstore` | `idempotent_dup_patch` | `gs-symbol-store-selftest` | KILLED | 454.0 | `AssertionError` |
| `M130` | `symstore` | `effect_widen_guard` | `gs-symbol-store-selftest` | KILLED | 404.5 | `AssertionError: expected StoreError(308)` |
| `M131` | `symstore` | `cycle_self_edge` | `gs-symbol-store-selftest` | KILLED | 318.5 | `AssertionError: expected StoreError(307)` |
| `M132` | `symstore` | `epoch_overlay_seq` | `gs-symbol-store-selftest` | KILLED | 275.4 | `StoreError: symbol 42 not found in shard 42` |
| `M133` | `symstore` | `epoch_dirty_flag` | `gs-symbol-store-selftest` | KILLED | 322.7 | `AssertionError` |
| `M134` | `symstore` | `epoch_snapshot_root` | `gs-symbol-store-selftest` | KILLED | 315.3 | `AssertionError` |
| `M135` | `symstore` | `epoch_snapshot_seq` | `gs-symbol-store-selftest` | KILLED | 362.8 | `AssertionError` |
| `M136` | `symstore` | `replay_txlog_truncated` | `gs-symbol-store-selftest` | KILLED | 411.6 | `AssertionError: expected ERR_TXLOG_REPLAY (313) for missing trailing newline` |
| `M137` | `symstore` | `replay_txlog_monotonic` | `gs-symbol-store-selftest` | KILLED | 281.3 | `AssertionError: expected ERR_TXLOG_REPLAY (313) for non_monotonic seq` |
| `M138` | `symstore` | `replay_txlog_record_hash` | `gs-symbol-store-selftest` | KILLED | 268.8 | `AssertionError: expected ERR_TXLOG_REPLAY (313) for record_hash mismatch` |
| `M139` | `symstore` | `replay_rebuild_root` | `gs-symbol-store-selftest` | KILLED | 317.1 | `AssertionError` |
| `M140` | `symstore` | `replay_shard_root_mismatch` | `gs-symbol-store-selftest` | KILLED | 473.6 | `AssertionError: expected ERR_BAD_HASH (302) for shard_root mismatch` |
| `M141` | `pkg_cli` | `has_dotdot_empty` | `test-pkg-cli-contracts` | KILLED | 1472.2 | `AssertionError: FAIL has_dotdot_empty: empty path must fail closed (1)` |
| `M142` | `pkg_cli` | `read_file_nofollow_dotdot` | `test-pkg-cli-contracts` | KILLED | 1822.6 | `AssertionError: FAIL read_file_nofollow_dotdot: must return -22` |
| `M143` | `pkg_cli` | `read_file_nofollow_open_neg` | `test-pkg-cli-contracts` | KILLED | 1535.3 | `AssertionError: FAIL read_file_nofollow_open_neg: must propagate negative fd` |
| `M144` | `pkg_cli` | `validate_json_brace` | `test-pkg-cli-contracts` | KILLED | 1513.7 | `AssertionError: FAIL validate_json_brace: must require '{'` |
| `M145` | `pkg_cli` | `validate_json_ok_flag` | `test-pkg-cli-contracts` | KILLED | 2179.5 | `AssertionError: FAIL validate_json_ok_flag: must require ok == 1` |
| `M146` | `pkg_cli` | `is_json_container_empty` | `test-pkg-cli-contracts` | KILLED | 1604.2 | `AssertionError: FAIL is_json_container_empty: n <= 0 must return 0` |
| `M147` | `pkg_cli` | `is_json_container_arr` | `test-pkg-cli-contracts` | KILLED | 1346.9 | `AssertionError: FAIL is_json_container_arr: must return 0 for non-object/non-array` |
| `M148` | `pkg_cli` | `dir_skip_dot` | `test-pkg-cli-contracts` | KILLED | 2217.6 | `AssertionError: FAIL dir_skip_dot: must skip both . and ..` |
| `M149` | `pkg_cli` | `dir_open_fail` | `test-pkg-cli-contracts` | KILLED | 1130.9 | `AssertionError: FAIL dir_open_fail: must return -1 on open failure` |
| `M150` | `pkg_cli` | `work_argc4_guard` | `test-pkg-cli-contracts` | KILLED | 1353.7 | `AssertionError: FAIL work_argc4_guard: missing payload arg must exit 1` |
| `M151` | `pkg_cli` | `work_json_validate` | `test-pkg-cli-contracts` | KILLED | 2083.9 | `AssertionError: FAIL work_json_validate: must reject invalid JSON` |
| `M152` | `pkg_cli` | `work_key_required` | `test-pkg-cli-contracts` | KILLED | 1502.9 | `AssertionError: FAIL work_key_required: must require payload key` |
| `M153` | `pkg_cli` | `evo_known_op_guard` | `test-pkg-cli-contracts` | KILLED | 1823.8 | `AssertionError: FAIL evo_known_op_guard: unknown op must exit 1` |
| `M154` | `pkg_cli` | `evo_dotdot_guard` | `test-pkg-cli-contracts` | KILLED | 1966.4 | `AssertionError: FAIL evo_dotdot_guard: dotdot store path must exit 1` |
| `M155` | `pkg_cli` | `evo_query_argc_cap` | `test-pkg-cli-contracts` | KILLED | 1393.5 | `AssertionError: FAIL evo_query_argc_cap: query op must cap argc <= 5` |
| `M156` | `pkg_cli` | `evo_req1_guard` | `test-pkg-cli-contracts` | KILLED | 1357.4 | `AssertionError: FAIL evo_req1_guard: req1 op must require argc >= 5` |
| `M157` | `pkg_cli` | `evo_pair_argc_guard` | `test-pkg-cli-contracts` | KILLED | 1713.8 | `AssertionError: FAIL evo_pair_argc_guard: pair op must require argc == 6` |
| `M158` | `pkg_cli` | `mig_plan_validate` | `test-pkg-cli-contracts` | KILLED | 1856.6 | `AssertionError: FAIL mig_plan_validate: must validate JSON object AND required marker` |
| `M159` | `pkg_cli` | `mig_verify_container` | `test-pkg-cli-contracts` | KILLED | 1479.5 | `AssertionError: FAIL mig_verify_container: must validate JSON container` |
| `M160` | `pkg_cli` | `mig_verify_fail_rc` | `test-pkg-cli-contracts` | KILLED | 1624.3 | `AssertionError: FAIL mig_verify_fail_rc: must return fail-closed rc=3` |
| `M161` | `gs_run_tcfp` | `tcfp_hex_len` | `test-gs-run-tcfp-cache` | KILLED | 722.1 | `AssertionError: ('short_hex', 0, b'3\n', b'')` |
| `M162` | `gs_run_tcfp` | `tcfp_hex_charset` | `test-gs-run-tcfp-cache` | KILLED | 687.4 | `AssertionError: ('non_hex', 0, b'3\n', b'')` |
| `M163` | `gs_run_tcfp` | `tcfp_cache_version` | `test-gs-run-tcfp-cache` | KILLED | 618.3 | `AssertionError: ('bad_version', 1, b'', b'ERR: corrupt TC_FP cache header in /tmp/gs_tcfp_test_pmpbzcs0/repo/.gs-cache/t` |
| `M164` | `gs_run_tcfp` | `tcfp_corrupt_header_fail` | `test-gs-run-tcfp-cache` | KILLED | 659.7 | `AssertionError: ('short_hex', 0, b'3\n', b'')` |
| `M165` | `gs_run_tcfp` | `tcfp_empty_manifest_fail` | `test-gs-run-tcfp-cache` | KILLED | 842.3 | `AssertionError: ('missing_manifest', 0, b'3\n', b'')` |
| `M166` | `gs_run_tcfp` | `tcfp_bad_format_fail` | `test-gs-run-tcfp-cache` | KILLED | 692.3 | `AssertionError: ('empty', 0, b'3\n', b'WARN: skipping format\n')` |
| `M167` | `gs_run_tcfp` | `tcfp_verify_mismatch_guard` | `test-gs-run-tcfp-cache` | KILLED | 662.2 | `AssertionError: (0, b'', b'')` |
| `M168` | `gs_run_tcfp` | `tcfp_manifest_compare` | `test-gs-run-tcfp-cache` | KILLED | 436.7 | `AssertionError: cache failed to invalidate on byte+mtime change: e7391f8fa3cf32321b16f75a024c5b4ba9aa431acff71c84a6b3459` |
| `M169` | `gs_run_tcfp` | `tcfp_manifest_size` | `test-gs-run-tcfp-cache` | KILLED | 406.2 | `AssertionError: cache failed to invalidate on size-only change: fe95cc942df3e792de206ce6b7b97026c6e8faac91def23cdc8e99ae` |
| `M170` | `gs_run_tcfp` | `tcfp_manifest_mtime` | `test-gs-run-tcfp-cache` | KILLED | 501.2 | `AssertionError: cache failed to invalidate on byte+mtime change: 323fdb58975926c00df21109f681f9672f989d684b4b3a30a821b65` |
| `M171` | `gs_run_tcfp` | `batch_positional_reject` | `test-gs-run-tcfp-cache` | KILLED | 1274.9 | `AssertionError: (0, b'', b'')` |
| `M172` | `gs_run_tcfp` | `batch_skip_comments` | `test-gs-run-tcfp-cache` | KILLED | 916.1 | `AssertionError: (2, b'', b"ERR: --batch line 1 invalid decimal i64 arg '#'. Hint: each line must contain space-separated` |
| `M173` | `gs_run_tcfp` | `batch_i64_validate` | `test-gs-run-tcfp-cache` | KILLED | 1268.1 | `AssertionError: (2, b'', b'/tmp/gs_tcfp_test_12dg0ld2/repo/scripts/gs-run.sh: 230: Illegal number: nope\n')` |
| `M174` | `gs_run_tcfp` | `batch_fields_empty_err` | `test-gs-run-tcfp-cache` | KILLED | 1348.7 | `AssertionError: (0, b'status=0 =990 total=1010\n', b'')` |
| `M175` | `slteshka_sec_guard` | `slt_v86_let_prev_fanout` | `test-slteshka-sec-guard` | KILLED | 503.4 | `AssertionError: FAIL slt_v86_post: slt_v85_post( called 2 times (expected 1; exponential fanout risk)` |
| `M176` | `slteshka_sec_guard` | `slt_v102_let_prev_fanout` | `test-slteshka-sec-guard` | KILLED | 2362.6 | `AssertionError: FAIL slt_v102_post: slt_v101_post( called 2 times (expected 1; exponential fanout risk)` |
| `M177` | `slteshka_sec_guard` | `slt_v102_neg_sentinel` | `test-slteshka-sec-guard` | KILLED | 1395.0 | `AssertionError: FAIL slt_v102_neg_sentinel: must guard v22, v24, v26 < 0 -> 99000` |
| `M178` | `slteshka_sec_guard` | `slt_v102_early_guard` | `test-slteshka-sec-guard` | KILLED | 1845.4 | `AssertionError: FAIL slt_v102_post: early guard must return r` |
| `M179` | `slteshka_sec_guard` | `slt_v102_enforce_bit` | `test-slteshka-sec-guard` | KILLED | 1588.0 | `AssertionError: FAIL slt_v102_post: enforce bit mapping mutated` |
| `M180` | `slteshka_sec_guard` | `slt_v102_strip_v22` | `test-slteshka-sec-guard` | KILLED | 962.5 | `AssertionError: FAIL slt_v102_strip_v22: entry must strip v22_word` |
