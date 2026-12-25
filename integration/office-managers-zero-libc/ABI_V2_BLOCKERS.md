# ABI v2 Blocker Matrix — `office-managers-zero-libc` & `native-runtime-engines*`

Audited: `2026-12-25` (C-FREEZE, zero fake selftest-only stubs).
Compiler baseline: `scripts/gs-build.sh` / `scripts/gs-build-cli.sh` currently lack real Linux stack `argc/argv` + text `SYS_write(1/2, ...)` lowering, `i128`, `gs_sha256_slice` (Op ID 9), `sys_getdents64`/`openat`/`fstat` (Op ID 8), and `fork`/`execve`.

## Summary

| Directory | Total `.c` | Unblocked Pure Frame-ABI | Blocked | Breakdown |
|---|---:|---:|---:|---|
| `integration/office-managers-zero-libc/` | 59 | 0 | 59 | 57 × (`--cli`, `SYS_write`, `--sys-crypto`); 1 × (`--cli`, `SYS_write`, `--sys-fs-dir`, `fork/execve`); 1 × (`--cli`, `SYS_write`, `--sys-crypto`, `--sys-fs-dir`, `fork/execve`) |
| `integration/native-runtime-engines*/` | 15 | 0 | 15 | 12 × (`--cli`, `SYS_write`); 1 × (`--cli`, `SYS_write`, `--sys-crypto`); 1 × (`--cli`, `SYS_write`, `--sys-fs-dir`); 1 × (`--cli`, `SYS_write`, `--sys-crypto`, `--sys-fs-dir`) |
| **Total** | **74** | **0** | **74** | All 74 require `--cli` + text `SYS_write`; 59 require `--sys-crypto`; 4 require `--sys-fs-dir`; 2 require `fork/execve`; 0 require `i128` |

## `integration/office-managers-zero-libc/` (59 `.c`)

| File | LOC | Required ABI v2 Bits / Syscalls |
|---|---:|---|
| `batch10/verify_discussion_role_policy.c` | 202 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch10/verify_logistics_dialogue_state.c` | 217 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch10/verify_tender_etp_pin_audit.c` | 187 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch11/verify_email_pool_capacity.c` | 213 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch11/verify_tender_tariff_revenue.c` | 184 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch11/verify_work_priority_policy.c` | 225 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch12/verify_execution_lineage_health.c` | 217 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch12/verify_opportunity_policy.c` | 198 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch12/verify_tender_session_alert.c` | 205 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch13/verify_inbound_policy.c` | 206 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch13/verify_manager_host_policy.c` | 205 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch13/verify_provider_ref_policy.c` | 224 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch14/verify_carrier_dialogue_policy.c` | 246 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch14/verify_carrier_payment_policy.c` | 209 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch14/verify_client_request_capacity.c` | 221 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch15/verify_commercial_cargo_risk.c` | 244 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch15/verify_commercial_guard.c` | 212 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch15/verify_commercial_hold_revalidation.c` | 231 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch16/verify_customer_counteroffer_policy.c` | 224 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch16/verify_international_quote_currency.c` | 208 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch16/verify_manager_case_policy.c` | 285 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch17/verify_messenger_identity_policy.c` | 219 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch17/verify_mining_project_pricing.c` | 302 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch17/verify_opportunity_freshness.c` | 237 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch18/verify_outreach_copy_audit.c` | 219 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch18/verify_rail_pricing.c` | 269 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch18/verify_resource_index.c` | 201 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch19/verify_shadow_policy.c` | 225 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch19/verify_stage_guard.c` | 222 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch19/verify_tender_deadline_watchdog.c` | 223 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch2/verify_contract_semantics.c` | 374 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch2/verify_tax_fx_basis.c` | 333 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch20/verify_tender_demand_qualification.c` | 211 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch20/verify_transport_mode_router.c` | 240 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch20/verify_workstream_control_policy.c` | 225 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch3/verify_manager_role_registry.c` | 251 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch3/verify_resource_price_snapshot.c` | 279 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch3/verify_tender_price_guard.c` | 245 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch4/verify_bank_economic_policy.c` | 238 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch4/verify_execution_order_contract.c` | 205 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch4/verify_quote_basis.c` | 239 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch5/verify_downward_gate.c` | 257 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch5/verify_tender_hourly_service.c` | 279 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch5/verify_tender_item_reconciliation.c` | 234 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch6/verify_contract_indexation.c` | 239 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch6/verify_customer_qualification.c` | 225 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch6/verify_manager_outreach_guard.c` | 215 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch7/verify_decision_effort.c` | 231 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch7/verify_tender_quote_unit.c` | 223 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch7/verify_tender_workload.c` | 255 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch8/verify_carrier_memory_resolution.c` | 243 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch8/verify_commercial_financing.c` | 355 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch8/verify_sales_unit_normalization.c` | 233 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch9/verify_ati_publication_lifecycle.c` | 219 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch9/verify_email_semantic_fence.c` | 221 | `--cli`, `SYS_write`, `--sys-crypto` |
| `batch9/verify_tender_provider_reachability.c` | 203 | `--cli`, `SYS_write`, `--sys-crypto` |
| `gate/om_policy_verifiers_suite_gate.c` | 380 | `--cli`, `SYS_write`, `--sys-crypto`, `--sys-fs-dir`, `fork/execve` |
| `gs_om_eval_gate.c` | 326 | `--cli`, `SYS_write`, `--sys-fs-dir`, `fork/execve` |
| `verify_tender_offer_authority.c` | 465 | `--cli`, `SYS_write`, `--sys-crypto` |

## `integration/native-runtime-engines*/` (15 `.c`)

| File | LOC | Required ABI v2 Bits / Syscalls |
|---|---:|---|
| `integration/native-runtime-engines-other/algebra_poly/gs_nr_algebra_poly.c` | 136 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-other/collections_seq/gs_nr_collections_seq.c` | 147 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-other/compiler_rewrite/gs_nr_compiler_rewrite.c` | 103 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-other/crypto_codec/gs_nr_crypto_codec.c` | 106 | `--cli`, `SYS_write`, `--sys-crypto`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-other/graph_dataflow/gs_nr_graph_dataflow.c` | 136 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-other/module_policy/gs_nr_module_policy.c` | 124 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-part2/app_runtime/gs_nr_app_runtime.c` | 96 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-part2/physical/gs_nr_physical.c` | 150 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-part2/raster_visual/gs_nr_raster_visual.c` | 141 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-part2/state/gs_nr_state.c` | 145 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-part2/storage_journal/gs_nr_storage_journal.c` | 137 | `--cli`, `SYS_write`, `--sys-crypto`, `--sys-fs-dir`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines-part2/tensor/gs_nr_tensor.c` | 205 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines/machine/gs_nr_machine.c` | 153 | `--cli`, `SYS_write`, `--sys-fs-dir`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines/proof_linear/gs_nr_proof_linear.c` | 140 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |
| `integration/native-runtime-engines/source_language/gs_nr_source_lang.c` | 159 | `--cli`, `SYS_write`, `libc_inc` (freestanding header) |

## Unlock Order (for `c_6ff90519f70f2ff8`)

1. Real `--cli` (`gs_env_desc`, Op ID 7) + text `SYS_write` unblocks **12** `native-runtime-engines*` `.c` files immediately.
2. Adding `--sys-crypto` (`gs_sha256_slice`, Op ID 9) unblocks **58** additional `.c` files (57 `office-managers-zero-libc` policy verifiers + `gs_nr_crypto_codec.c`).
3. Adding `--sys-fs-dir` (`sys_getdents64`/`openat`/`fstat`, Op ID 8) unblocks **2** more (`gs_nr_machine.c`, `gs_nr_storage_journal.c`).
4. Adding `fork`/`execve` unblocks the final **2** orchestrator gates (`gs_om_eval_gate.c`, `gate/om_policy_verifiers_suite_gate.c`).
