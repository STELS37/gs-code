# Master Plan P4 — Cross-Module Mutation Testing Report (30 Mutations)

**Task:** `GS-MASTER-MUTATION-TESTING-30`  
**Harness:** `scripts/test-cross-module-mutations.py`  
**Baseline Ref:** `origin/main` @ `e95cc16b3c4b9728c4f024bb7042590599359f76`  
**Isolation:** Every baseline and mutant run executes inside an isolated `/tmp/gs_mut30_*` directory sourced from `origin/main` (zero mutation of the repository working tree).  
**Final Score:** **30 / 30 KILLED (100.0%)**, `survived=0`, `errors=0`, `elapsed_ms=25519.3`

## Summary by Domain

| Domain | Target Module | Mandatory Check | Initial Run | Final Run |
|---|---|---|---:|---:|
| A (`M01`..`M15`) | `std/office_exact_contract.gs` | `test-std-office-exact-contract` | 15 / 15 killed | **15 / 15 killed (100%)** |
| B (`M16`..`M24`) | `std/office_2048_contract.gs` | `test-office-2048-e2e` | 3 killed, 3 survived, 3 ref-aligned | **9 / 9 killed (100%)** |
| C (`M25`..`M30`) | `ci/mandatory-checks.json` & `scripts/verify-mandatory-catalog.py` | `verify-mandatory-catalog.py` / `--self-test` | 5 / 5 catalog killed, 1 marker fix | **6 / 6 killed (100%)** |
| **Total** | **Cross-module** | **Declarative Mandatory Catalog** | **23 / 30 killed (76.67%)** | **30 / 30 killed (100.0%)** |

## Real Coverage Gaps Discovered & Closed

1. **`M16` (`o2048_source_valid` off-by-one `src_id <= 4 -> src_id <= 5`)** — *SURVIVED initial run.* `scripts/test-office-2048-e2e.py` never tested `src_id == 5`. Closed in `ec2e75cef976`: added `assert call_elf(elf_s1, 3, 4) == 1` and `assert call_elf(elf_s1, 3, 5) == 0`.
2. **`M17` (`o2048_calc_tax_minor` off-by-one `rate_bps > 10000 -> rate_bps > 10001`)** — *SURVIVED initial run.* Closed in `ec2e75cef976`: added `assert call_elf(elf_s1, 4, 10000, 10000) == 10000` and `assert call_elf(elf_s1, 4, 10000, 10001) == -1`.
3. **`M19` (`o2048_policy_decide` boundary flip `amount_minor > limit_minor -> >=`)** — *SURVIVED initial run.* Closed in `ec2e75cef976`: added exact equality boundary checks at `50_000_000` (must approve `3`) and `50_000_001` (must reject `2`).
4. **`M22` (`o2048_check_batch_integrity` currency check bypass)** — *SURVIVED after aligning with `origin/main` `562764ec`.* Scalar `op=9` (`curr_ok=0`) was never invoked in `test-office-2048-e2e.py` (only Frame-ABI bad currency was tested). Closed in `e95cc16b3c4b`: added `assert call_elf(elf_s1, 9, 1, batch_v1[9], batch_v1[9], batch_v1[10], batch_v1[10]) == 2`.
5. **Additional Isolation Findings:**
   - `scripts/test-office-2048-e2e.py` previously hardcoded `ROOT = Path("/srv/projects/gs-code")` instead of `Path(__file__).resolve().parent.parent`; fixed in `ec2e75cef976`.
   - `scripts/test-std-office-exact-contract.py` uses shared `/tmp/gs_office_exact_contract_{a,b}.elf` paths that can race under concurrent runs; the mutation harness isolates these paths per mutant inside `tmp_parent`.

## Full 30-Mutant Ledger (Verified Run)

| ID | Domain | Category | Check | Status | Time (ms) | Kill Reason |
|---|---|---|---|---|---:|---|
| `M01` | `office_exact` | `source_identity` | `test-std-office-exact-contract` | KILLED | 791.6 | `FAIL row_tag_r1_parity: got=1448547349 want=214999404` |
| `M02` | `office_exact` | `row_membership` | `test-std-office-exact-contract` | KILLED | 757.3 | `FAIL multiset_orig_parity: got=1486852870 want=1629475798` |
| `M03` | `office_exact` | `row_order` | `test-std-office-exact-contract` | KILLED | 651.9 | `FAIL chain_parity: got=811931418 want=675194981` |
| `M04` | `office_exact` | `sum_check` | `test-std-office-exact-contract` | KILLED | 663.6 | `FAIL membership_sum_mismatch: got=0 want=101` |
| `M05` | `office_exact` | `count_check` | `test-std-office-exact-contract` | KILLED | 595.6 | `FAIL membership_count_mismatch: got=0 want=102` |
| `M06` | `office_exact` | `row_membership` | `test-std-office-exact-contract` | KILLED | 904.4 | `FAIL ce_sum_preserving_row_substitution: got=0 want=103` |
| `M07` | `office_exact` | `row_order` | `test-std-office-exact-contract` | KILLED | 802.0 | `FAIL ce_row_permutation: got=0 want=104` |
| `M08` | `office_exact` | `currency` | `test-std-office-exact-contract` | KILLED | 712.4 | `FAIL ce_ccy_mixed_usd_eur: got=0 want=202` |
| `M09` | `office_exact` | `off_by_one` | `test-std-office-exact-contract` | KILLED | 574.4 | `FAIL ce_ccy_amount_overflow: got=0 want=203` |
| `M10` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 476.6 | `FAIL ce_order_dup_seq: got=0 want=302` |
| `M11` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 576.6 | `FAIL ce_order_skip_1_to_3: got=0 want=303` |
| `M12` | `office_exact` | `dependency_order` | `test-std-office-exact-contract` | KILLED | 631.0 | `FAIL ce_dep_missing: got=0 want=304` |
| `M13` | `office_exact` | `revision_isolation` | `test-std-office-exact-contract` | KILLED | 650.7 | `FAIL ce_rev_ctx_leakage: got=0 want=403` |
| `M14` | `office_exact` | `durability_fsync` | `test-std-office-exact-contract` | KILLED | 1156.9 | `FAIL ce_commit_no_fsync: got=0 want=504` |
| `M15` | `office_exact` | `receipt_check` | `test-std-office-exact-contract` | KILLED | 862.3 | `FAIL ce_commit_receipt_mismatch: got=0 want=506` |
| `M16` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 1226.8 | `AssertionError` (`src_id=5` rejected) |
| `M17` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 941.6 | `AssertionError` (`rate_bps=10001` rejected) |
| `M18` | `office_2048` | `arithmetic` | `test-office-2048-e2e` | KILLED | 883.4 | `AssertionError: v1: receipt mismatch 1992952215 != 435151409` |
| `M19` | `office_2048` | `off_by_one` | `test-office-2048-e2e` | KILLED | 956.2 | `AssertionError` (`amount_minor == limit_minor` approved) |
| `M20` | `office_2048` | `policy_bypass` | `test-office-2048-e2e` | KILLED | 1010.8 | `AssertionError: v1: receipt mismatch 1808300009 != 435151409` |
| `M21` | `office_2048` | `source_identity` | `test-office-2048-e2e` | KILLED | 1079.7 | `AssertionError: v1: receipt mismatch 29942349 != 435151409` |
| `M22` | `office_2048` | `currency` | `test-office-2048-e2e` | KILLED | 1097.5 | `AssertionError` (`op=9 curr_ok=0 -> rc=2`) |
| `M23` | `office_2048` | `row_membership` | `test-office-2048-e2e` | KILLED | 981.8 | `AssertionError` |
| `M24` | `office_2048` | `receipt_check` | `test-office-2048-e2e` | KILLED | 1513.1 | `AssertionError` |
| `M25` | `catalog` | `catalog_duplicate` | `mandatory-catalog-validate` | KILLED | 167.9 | `DUPLICATE_ID: test-std-schema` |
| `M26` | `catalog` | `catalog_schema` | `mandatory-catalog-validate` | KILLED | 138.2 | `MISSING_FIELD[pkg-cli-test]: real_failure_mode` |
| `M27` | `catalog` | `catalog_input` | `mandatory-catalog-validate` | KILLED | 147.8 | `MISSING_INPUT[test-std-office-exact-contract]: std/nonexistent_mutant.gs` |
| `M28` | `catalog` | `catalog_discovery` | `mandatory-catalog-validate` | KILLED | 93.9 | `UNCATALOGUED_TEST_SCRIPT: scripts/test-std-office-exact-contract.py` |
| `M29` | `catalog` | `catalog_tool` | `mandatory-catalog-validate` | KILLED | 96.9 | `MISSING_TOOL[driver-p3]: scripts/missing_tool_mutant.elf` |
| `M30` | `catalog` | `validator_logic` | `mandatory-catalog-selftest` | KILLED | 105.7 | `SELFTEST_FAIL[duplicate_id]: got ok=True want=False errors=[]` |

## Constraints Check

- Isolated `/tmp/` copies only — repo working tree never mutated by harness.
- Zero `.c`, zero `.bak*`, zero `.elf` committed, zero worktrees/branches.
- Next P4 milestone: expand `30 -> 100` cross-module mutations (including `std/greenchat_e2e_contract.gs`, `std/slteshka_e2e_contract.gs`, and `std/proof_receipt.gs`).
