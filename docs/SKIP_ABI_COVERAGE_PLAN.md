# `src/selfhost/` `skip_abi` Coverage Plan

Generated from live audit of `src/selfhost/*.gs` on `de3-netcup`.

## Summary

- **Total parsed `fn` definitions:** 3203
- **Direct scalar/`ints` ABI eligible (`<=6` params, non-recursive):** 2120
- **Annotated with `ensures`/`requires` clauses:** 534 (strippable by harness signature parser)
- **Remaining ABI-blocked (`skip_abi` candidates):** 1083

## Breakdown by Root Cause

| Reason | Count | Share of Blocked | Samples |
|---|---:|---:|---|
| `non_int_return_ty` | 924 | 85.3% | `aes-gcm.gs:aes_get(2)->int = ints_get(s,i,0);`, `aes-gcm.gs:aes16_mask(1)->int = u32_mul(u32_and(b,16843009),15);`, `aes-gcm.gs:aes256_expand(1)->ints = iterate(aes_expand_step,7,s);` |
| `high_arity_gt6` | 149 | 13.8% | `compiler-input.gs:ci_link(8)->ints`, `elf-scalar-check.gs:efc_verify(7)->ints`, `elf-scalar-link.gs:elink_scalar(7)->ints` |
| `non_int_param_ty` | 6 | 0.6% | `lexical.gs:lexical_trace_step(3)->ints`, `lexical.gs:lexical_trace(2)->ints`, `semantics.gs:eval_eq_text(2)->bool` |
| `struct_array_seq` | 3 | 0.3% | `json.gs:json_number_end(3)->ints = json_structural(json_done(s,pos),c,pos);`, `source-view.gs:source_view_builtin_vocabulary(0)->seq(text)`, `unified-type-graph-6stage.gs:tg_valid(1)->bool = tg_valid_prim(t) || tg_valid_struct(t);` |
| `direct_recursion` | 1 | 0.1% | `authoring-kernel-dispatch.gs:is_verifiable_sublanguage_int(1)->int` |

## Top 10 Modules by Blocked Functions

| Module | Blocked Count | Reasons |
|---|---:|---|
| `src/selfhost/source-inventory-builder.gs` | 119 | `{'non_int_return_ty': 119}` |
| `src/selfhost/linear-formula.gs` | 82 | `{'non_int_return_ty': 82}` |
| `src/selfhost/json.gs` | 67 | `{'non_int_return_ty': 66, 'struct_array_seq': 1}` |
| `src/selfhost/source-inventory-resolver.gs` | 52 | `{'non_int_return_ty': 52}` |
| `src/selfhost/storage-tree.gs` | 50 | `{'non_int_return_ty': 50}` |
| `src/selfhost/record-projector.gs` | 47 | `{'non_int_return_ty': 20, 'high_arity_gt6': 27}` |
| `src/selfhost/unified-type-graph-6stage.gs` | 43 | `{'non_int_return_ty': 42, 'struct_array_seq': 1}` |
| `src/selfhost/record-emitter.gs` | 39 | `{'non_int_return_ty': 21, 'high_arity_gt6': 18}` |
| `src/selfhost/record-elf-linker.gs` | 38 | `{'non_int_return_ty': 38}` |
| `src/selfhost/elf-scalar-link.gs` | 38 | `{'non_int_return_ty': 37, 'high_arity_gt6': 1}` |

## Priority Waves & ROI for `apps/pure-gs/*`

1. **Wave 1 — High-arity (`high_arity_gt6`, 149 fns, ABI pack/frame adapter):**
   Adding packed-arg register/stack frame marshaling in the S1–S5 harness unlocks `linear-formula.gs`, `record-projector.gs`, `source-arithmetic.gs`, and `source-link.gs` — directly raising coverage for `apps/pure-gs/ledger`, `apps/pure-gs/greenchat`, and `apps/pure-gs/tender`.
2. **Wave 2 — Return `text`/`seq(text)` (`non_int_return_ty` / `struct_array_seq`, 927 fns):**
   Exposing `(ptr, len)` span returns covers `emitter.gs` and `x86-crypto.gs` identities for `apps/pure-gs/myvpn` and `apps/pure-gs/office-managers-os`.
3. **Wave 3 — `non_int_param_ty` (6 fns) & `direct_recursion` (1 fns):**
   Low count, straightforward follow-up once Waves 1–2 land.
