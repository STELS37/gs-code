# `src/selfhost/` `skip_abi` Coverage Plan

Generated from live audit of `src/selfhost/*.gs` on `de3-netcup` and updated with Wave 1 empirical S1-S5 verification.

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

## Wave 1 Verification: `high_arity_gt6` (S1-S5 Native Extension Row)

Empirical testing on the live 5-stage zero-seed compiler (`selfhost-pure-gs/src/source-inventory-builder.gs:224-235, 287` and `source-inventory-resolver.gs:54, 113`) proves that `high_arity_gt6` does **not** require a packed-arg adapter or compiler mutation:

- `ib_emit_call_ext` encodes up to **8 args inline** in the primary 11-word row (`oc+3..oc+10`) and **10 more args** in an extension row (`oc2+1..oc2+10`), giving **native callee arity `argc <= 18`**.
- `source-inventory-resolver.gs` accepts `ar <= 20` (`dc_regular_go` line 54, `dc_signature` line 113).
- Synthetic parity matrix (`scripts/test-skip-abi-wave1-high-arity.sh`):
  - Callees `sum6..sum18`: **PASS** (exact binary i64 output + deterministic double-build SHA-256 + zero-libc ELF64).
  - Callee `sum19`: rejected cleanly by `argc > 18 ? ib_fail(s)`.
  - Direct entrypoints `sum6..sum19`: **PASS** (exact binary i64 output).
- All **229** `>6`-param functions currently in `src/selfhost/*.gs` have arity `7..17` (max `17 <= 18`), so **149/149** of the `high_arity_gt6` bucket are already unblocked with respect to call/entry arity.
- Histogram of all 229 `>6`-param functions:
  - Return types: `ints: 210`, `int: 16`, `bool: 3`
  - Region (`ints`) parameter count: `0: 5`, `1: 86`, `2: 107`, `3: 8`, `4: 8`, `5: 7`, `6: 6`, `8: 2`
  - Arity: `7: 92`, `8: 50`, `9: 29`, `10: 19`, `11: 10`, `12: 12`, `13: 7`, `14: 4`, `15: 1`, `16: 2`, `17: 3`
  - Verified live S1-S5 compilations: `record-projector.gs:tf_tok4` (`ar=17`), `record-emitter.gs:rs_span_end_ne_go` (`ar=16`), `source-inventory-resolver.gs:dc_regular_go` (`ar=13`), `linear-formula.gs:lf_admit_node` (`ar=9`, `--dep linear-refutation.gs`), `source-link.gs:sl_collect_done` (`ar=8`), `integer-limbs.gs:bi_compare_cell` (`ar=8`).
- Real remaining blockers inside the `>6`-param set are `return_type=ints` (210 fns) and `n_ints > 3` (23 fns), not scalar arity.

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

1. **Wave 1 — High-arity (`high_arity_gt6`, 149 fns) [VERIFIED NATIVE, 149/149 UNBLOCKED]:**
   Confirmed native in S1-S5 up to `argc=18` callee / `19+` direct entrypoint via `ib_emit_call_ext` extension rows. Regression gate: `scripts/test-skip-abi-wave1-high-arity.sh`. Already exercised in production by `apps/pure-gs/greenchat` (`scalars=16`) and `apps/pure-gs/office-managers-os` (`scalars=8`).
2. **Wave 2 — Return `text`/`seq(text)` & `ints` (`non_int_return_ty` / `struct_array_seq`, 927 fns):**
   Exposing `(ptr, len)` span returns and multi-region `n_ints > 3` (23 fns) covers `emitter.gs`, `linear-formula.gs`, and `x86-crypto.gs` identities for `apps/pure-gs/myvpn` and `apps/pure-gs/office-managers-os`.
3. **Wave 3 — `non_int_param_ty` (6 fns) & `direct_recursion` (1 fn):**
   Low count, straightforward follow-up once Wave 2 lands.

## Wave 2 Verification: Multi-Region `n_ints` (Native `1..8`, `41/41` Unblocked)

Empirical testing on live S1-S5 (`scripts/test-skip-abi-wave2-nints.sh`) confirms that multi-region `ints` parameters are **already natively supported up to `n_ints = 8`** (matching `--geo <g0..g7>`):

- Synthetic matrix (`n_ints = 1..8`, both `ret=int` and `ret=ints`): **16/16 PASS** with double-build SHA-256 determinism and zero-libc ELF64.
- Boundary check (`n_ints = 9`): rejected cleanly by Stage 2 (`source-inventory-resolver.gs`).
- Live scan of `src/selfhost/*.gs`: **41** total functions with `n_ints > 3` (`23` with arity `>6` + `18` with arity `<=6`), **max `n_ints = 8`** (`source-context.gs:context_call`, `source-context.gs:context_accept`). Therefore **41/41** (`23/23` high-arity) fit inside the native `n_ints <= 8` limit with zero compiler mutation or `5/5` fixpoint churn.
- Gate wired: `scripts/test-skip-abi-wave1-high-arity.sh` is now enforced in `scripts/gs-doctor.sh` as `GS_SKIP_ABI_WAVE1_HIGH_ARITY=PASS`.

## Wave 3 Verification: Exact Return-Type Audit & `text`/`seq(text)` Coverage

Re-auditing all **3224** `fn` definitions in `src/selfhost/*.gs` with exact return-type parsing supersedes the earlier heuristic `non_int_return_ty: 924` bucket (which misclassified `ints` and `bool`):

| Return Type | Count | Share | Live S1-S5 Status |
|---|---:|---:|---|
| `ints` | 1956 | 60.7% | Native region return |
| `int` | 1119 | 34.7% | Native scalar return |
| `bool` | 100 | 3.1% | Native scalar `0/1` return |
| `text` | 48 | 1.5% | **47/48 PASS (97.9%)** via `37a15898` two-word `(ptr, len)` ABI + `.rodata` pool |
| `seq(text)` | 1 | 0.0% | **1/1 PASS (100%)** (`source-view.gs:source_view_builtin_vocabulary`) |

- Single remaining `ret=text` failure: `src/selfhost/unicode.gs:unicode_identifier_key_step` (`ensures`-only declaration without body, fails at Stage 2 resolver).
- Permanent gates wired into `scripts/gs-doctor.sh`:
  - `GS_SKIP_ABI_WAVE1_HIGH_ARITY=PASS` (`scripts/test-skip-abi-wave1-high-arity.sh`)
  - `GS_SKIP_ABI_WAVE2_NINTS=PASS` (`scripts/test-skip-abi-wave2-nints.sh`)
  - `GS_SKIP_ABI_WAVE3_TEXT_RET=PASS` (`scripts/test-skip-abi-wave3-text-ret.sh`)

## Final Recursion Audit (`authoring-kernel-dispatch.gs`)

- `src/selfhost/authoring-kernel-dispatch.gs:is_verifiable_sublanguage_int(code:int)->int` (`code <= 3 ? 1 : 0`) is **not self-recursive** (the initial audit regex matched the call inside `dispatch` below it). Verified live S1-S5 compile: **`PASS`** (`ord=4`, zero-libc).
- Only remaining non-compiling declaration across the `skip_abi` audit is `src/selfhost/unicode.gs:unicode_identifier_key_step` (`ensures`-only declaration with no body).
