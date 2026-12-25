# S3 `let`-bound `ints_set(...)` Audit & ANF/SSA Normalization Contract

**Task ID:** `GS-COMPILER-LET-INTS-SET-ANF-AUDIT-AND-CLUSTER-REGRESSION-GATE`
**Anchor commit:** `origin/main` `e846cde` (post `7ea48a06` `raster-png-decode` fix)
**Scope:** read-only scan of all `std/**/*.gs` and `selfhost-pure-gs/**/*.gs` files.

## 1. Executive Summary

- Files scanned: **856** (`std/`: 230, `selfhost-pure-gs/`: 626)
- Total `let <var> = ... ints_set(...) ... in <body>` bindings: **2921**
- Safe single-use (`uses == 1`): **2873** (98.36%)
- Zero-use (`uses == 0`): **0**
- Multi-use (`uses >= 2`): **48** across **17** files (1.64%)
  - `P0_TERNARY_CHAIN` (ternary RHS + ternary body, multi-use — exact `raster-png-decode` class): **9**
  - `P1_TERNARY_BODY` (non-ternary RHS + ternary body, multi-use): **19**
  - `P1_MULTI_NON_TERNARY` (multi-use without ternary syntax): **3**
  - `P2_SELFTEST` (inside `*selftest*` / test builder functions): **17**

## 2. Root Cause (Bug Class from `c_3478a6fee4382cf2` / `raster-png-decode`)

When a pure-GS binding has the form:

```gs
let s1 = cond ? ints_set(s, SLOT, ints_get(s, SLOT, 0) + 1) : s in
let s2 = cond2 ? ints_set(s1, SLOT2, ints_get(s1, SLOT2, 0) + 1) : s1 in ...
```

If S3 performs substitution/inlining of `s1` into each syntactic occurrence inside `s2` instead of binding the evaluated `ints_set(...)` result to a single SSA/ANF slot, the mutating expression executes multiple times along the same control-flow path (in `raster-png-decode`, `chunk_count` inflated `3 -> 11`). Chaining `k` conditional updates causes up to `2^k` / exponential re-evaluation of the underlying `ints_set(...)` chain.

## 3. Complete Catalog of Multi-Use Bindings (48 across 17 files)

### 3.1 `P0_TERNARY_CHAIN` (Exact Bug Class — Fix First) (9)

| # | File:Line | Function | Var | Uses | Snippet |
|---|---|---|---|---|---|
| 1 | `selfhost-pure-gs/integrations/ws-revssh-pure-gs/ws_revssh_codec_gate.gs:370` | `wsr_encode_frame` | `s1` | 2 | `let s1 = plen <= 125 ?` |
| 2 | `selfhost-pure-gs/integrations/ws-revssh-pure-gs/ws_revssh_codec_gate.gs:374` | `wsr_encode_frame` | `s2` | 2 | `let s2 = masked != 0 ?` |
| 3 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:88` | `mes_phdr_step` | `s1` | 3 | `let s1 = p_type == 1 ? ints_set(s, 3980, ints_get(s, 3980, 0) + 1) : s in` |
| 4 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:89` | `mes_phdr_step` | `s2` | 3 | `let s2 = (p_type == 1 && (p_flags & 2) != 0 && (p_flags & 1) != 0)` |
| 5 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:91` | `mes_phdr_step` | `s3` | 3 | `let s3 = p_type == 3 ? ints_set(s2, 3981, ints_get(s2, 3981, 0) + 1) : s2 in` |
| 6 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:92` | `mes_phdr_step` | `s4` | 2 | `let s4 = (p_type == 1685382481 && (p_flags & 1) != 0)` |
| 7 | `selfhost-pure-gs/src/record-emitter.gs:433` | `rs_sh_pass` | `s_m` | 4 | `s_m=(bc<=65536 ? iterate(rs_mark_short_wl,bc,ints_set(s,15,0),g) : iterate(rs_mark_short,count,ints_set(s,15,0),g)) in` |
| 8 | `selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs:64` | `dq_enq_scan_step` | `s1` | 5 | `let s1 = st == 0 && ints_get(s, 2021, -1) < 0 ? ints_set(s, 2021, i) : s in` |
| 9 | `std/url.gs:208` | `std_url_finalize` | `s2` | 3 | `let s2 = st == 8 ? ints_set(ints_set(s1, 6, ints_get(s1, 22, 0)), 7, 1) : s1 in` |

### 3.2 `P1_TERNARY_BODY` (Multi-Use in Body Containing Ternary) (19)

| # | File:Line | Function | Var | Uses | Snippet |
|---|---|---|---|---|---|
| 1 | `selfhost-pure-gs/integrations/tls13-pure-gs/tls13_handshake.gs:118` | `tls13_parse_server_hello` | `s0` | 8 | `let s0 = ints_set(ints_set(s, status_off, 0), status_off + 1, 1) in` |
| 2 | `selfhost-pure-gs/integrations/ws-revssh-pure-gs/ws_revssh_codec_gate.gs:368` | `wsr_encode_frame` | `s0` | 2 | `let s0 = ints_set(s, dst, b0) in` |
| 3 | `selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records_pure.gs:119` | `lpr_dup_step` | `s0` | 5 | `let s0 = ints_set(s, 2, 0) in` |
| 4 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:75` | `mes_phdr_dyn` | `s5` | 2 | `let s5 = ints_set(s, 3982, ints_get(s, 3982, 0) + 1) in` |
| 5 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:131` | `mes_elf64_sec_validate` | `c2` | 2 | `let c2 = ints_set(c1, 3988, 0) in` |
| 6 | `selfhost-pure-gs/src/record-emitter.gs:34` | `rs_trap_wl_add` | `s1` | 4 | `= let old=rs_get(s,1048576+trap),s1=ints_set(s,1048576+trap,old+1) in` |
| 7 | `selfhost-pure-gs/src/source-inventory-builder.gs:220` | `ib_fn_reg` | `s1` | 2 | `let sl=ib_fn_slot(src,tp,tl),s1=ints_set(ib_s2(s,fb,tp,tl),fb+7,fc+2) in` |
| 8 | `selfhost-pure-gs/src/source-inventory-builder.gs:383` | `ib_emit_ck21` | `s0` | 2 | `s0=ib_row_alloc(ints_set(s,14,vsp-argc),42,argc,a1,a2,a3) in` |
| 9 | `selfhost-pure-gs/src/source-inventory-resolver.gs:28` | `dc_index` | `s1` | 2 | `let s1=ints_set(arena_set2(s,970000+q,p,2,end),6,arena_get_or_neg1(s,6)+n) in` |
| 10 | `selfhost-pure-gs/subsystems/base64-url/base64_url.gs:71` | `b64_encode_run` | `s2` | 2 | `let s2 = ints_set(` |
| 11 | `selfhost-pure-gs/subsystems/base64-url/base64_url.gs:80` | `b64_encode_run` | `s2` | 2 | `let s2 = ints_set(` |
| 12 | `selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs:174` | `dq_stats` | `s1` | 2 | `let s1 = iterate(dq_stats_step, 128, ints_set(s0, 2020, -1), now) in` |
| 13 | `selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs:46` | `fe_carry_wrap` | `s1` | 3 | `let s1 = iterate(fe_carry_step, 16, ints_set(s, 448, c * 38), base) in` |
| 14 | `selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs:137` | `fe_sub_p_once` | `s1` | 4 | `let s1 = iterate(fe_add19_step, 16, ints_set(s, 448, 0), base) in` |
| 15 | `selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs:229` | `x25519_run` | `s13` | 2 | `let s13 = iterate(x25519_nz_step, 32, ints_set(s12, 450, 0)) in` |
| 16 | `std/base64.gs:94` | `std_base64_encode_bytes` | `s2` | 2 | `let s2 = ints_set(` |
| 17 | `std/base64.gs:103` | `std_base64_encode_bytes` | `s2` | 2 | `let s2 = ints_set(` |
| 18 | `std/json.gs:155` | `std_json_reclaim` | `trimmed` | 2 | `let trimmed = ints_set(ints_set(ints_set(s, 2, count), 13, 16 + 10 * count), 4, -1) in` |
| 19 | `std/url.gs:207` | `std_url_finalize` | `s1` | 3 | `let s1 = ints_set(s, 16, sk) in` |

### 3.3 `P1_MULTI_NON_TERNARY` (Multi-Use Without Ternary) (3)

| # | File:Line | Function | Var | Uses | Snippet |
|---|---|---|---|---|---|
| 1 | `selfhost-pure-gs/gates/record-views/manual_kernel.gs:18` | `rv_process` | `b1` | 3 | `let b1 = ints_set(buf, 1, ((ints_get(buf, 1, 0) ^ (ints_get(buf, 1, 0) & 16711680)) \| (((new_prio) & 255) << 16))) in` |
| 2 | `selfhost-pure-gs/gates/record-views/manual_kernel.gs:19` | `rv_process` | `b2` | 3 | `let b2 = ints_set(b1, 1, ((ints_get(b1, 1, 0) ^ (ints_get(b1, 1, 0) & 65535)) \| ((new_cap) & 65535))) in` |
| 3 | `selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs:159` | `dq_stats_leased` | `s1` | 2 | `let s1 = ints_set(s, 2005, ints_get(s, 2005, 0) + 1) in` |

### 3.4 `P2_SELFTEST` (Test / Fixture Helpers) (17)

| # | File:Line | Function | Var | Uses | Snippet |
|---|---|---|---|---|---|
| 1 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:255` | `mes_selftest` | `r2` | 2 | `let r2 = mes_elf64_sec_validate(ints_set(e1, 68, 7), 120) in` |
| 2 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:257` | `mes_selftest` | `r3` | 3 | `let r3 = mes_elf64_sec_validate(ints_set(e1, 64, 3), 120) in` |
| 3 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:261` | `mes_selftest` | `r5` | 3 | `let r5 = mes_elf64_sec_validate(ints_set(e1, 0, 0), 120) in` |
| 4 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:263` | `mes_selftest` | `t1` | 3 | `let t1 = ints_set(ints_set(ints_set(r5, 0, 105), 1, 110), 2, 116) in` |
| 5 | `selfhost-pure-gs/src-clusters/migration-elf-scanner/gs_migration_elf_scanner_pure.gs:265` | `mes_selftest` | `d1` | 3 | `let d1 = ints_set(ints_set(ints_set(ints_set(t1, 0, 46), 1, 103), 2, 105), 3, 116) in` |
| 6 | `selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode_pure.gs:219` | `rpd_make_1x1_png` | `s3` | 2 | `let s3 = ints_set(rpd_put4(s2, 24, 8, 6, 0, 0), 28, 0) in` |
| 7 | `selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode_pure.gs:233` | `rpd_selftest` | `k1` | 2 | `let k1 = ints_set(k0, 8, 57) in` |
| 8 | `selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode_pure.gs:242` | `rpd_selftest` | `r3` | 2 | `let r3 = rpd_parse_png(ints_set(r2, 0, 0), 73) in` |
| 9 | `selfhost-pure-gs/src-clusters/raster-png-decode/gs_raster_png_decode_pure.gs:249` | `rpd_selftest` | `r5` | 2 | `let r5 = rpd_parse_png(ints_set(r4, 20, 99), 73) in` |
| 10 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.gs:314` | `rioj_selftest` | `t3` | 6 | `let t3 = rioj_cmd_path_join(ints_set(ints_set(ints_set(t2b, 2048, 47), 2049, 103), 2560, 106), 2, 1) in` |
| 11 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.gs:317` | `rioj_selftest` | `t4` | 3 | `let t4 = rioj_cmd_hmac(ints_set(ints_set(t3, 2048, 107), 2560, 109), 1, 1) in` |
| 12 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.gs:321` | `rioj_selftest` | `t5` | 3 | `let t5 = rioj_cmd_journal_append(ints_set(ints_set(ja0, 2560, 111), 2561, 107), 0, 2) in` |
| 13 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.gs:324` | `rioj_selftest` | `t6` | 3 | `let t6 = rioj_cmd_merkle_leaf(ints_set(t5, 2048, 97), 1) in` |
| 14 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.gs:327` | `rioj_selftest` | `t7` | 3 | `let t7 = std_kv_parse_run(ints_set(ints_set(ints_set(ints_set(t6, 2048, 65), 2049, 61), 2050, 49), 2051, 10), 2048, 4) in` |
| 15 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.gs:330` | `rioj_selftest` | `t8` | 7 | `let t8 = rioj_cmd_b64url_enc(ints_set(ints_set(t7, 2048, 103), 2049, 115), 2) in` |
| 16 | `selfhost-pure-gs/subsystems/service-scaffold/service_scaffold.gs:120` | `ss_selftest` | `b2` | 2 | `let b2 = ints_set(b1, 0, 45) in` |
| 17 | `selfhost-pure-gs/subsystems/service-scaffold/service_scaffold.gs:122` | `ss_selftest` | `b3` | 2 | `let b3 = ints_set(b2, 0, 65) in` |

## 4. Formal S3 ANF/SSA Normalization Contract

To eliminate this entire bug class in S3 (without relying on manual single-use rewrites alone), S3 MUST enforce the following contract during lowering of `let` expressions whose RHS may invoke `ints_set` (or transitively any `s:ints -> ints` mutator):

1. **Linear Evaluation Guarantee (Single-Eval Invariant):** Every `let x = e_rhs in e_body` where `e_rhs` has type `ints` (or contains `ints_set` / a call returning `ints`) MUST evaluate `e_rhs` **at most once and exactly once** prior to entering `e_body`. Textual substitution / expression duplication of `e_rhs` into `e_body` is **forbidden**.
2. **ANF Hoisting Rule for Conditional Updates:** A ternary expression `c ? e_then : e_else` bound to `x` MUST lower to:
   - evaluate `c` into scalar temp `t_c`;
   - branch on `t_c` into two basic blocks `L_then` / `L_else`, each writing its resulting `ints` handle/state into the single SSA/stack slot `x` (phi node at `L_join`);
   - never duplicate `e_then` or `e_else` at downstream use sites of `x`.
3. **Multi-Use Diagnostic / Gate Policy:**
   - **`uses == 1` (linear):** `OK` (safe even without hoisting).
   - **`uses >= 2`, no ternary:** `E_MULTI_USE_NON_TERNARY` (`-10`) — fail-closed in the strict pre-ANF regression gate until S3 hoisting guarantees single-eval.
   - **`uses >= 2`, with ternary (`?` / `:`):** `E_MULTI_USE_TERNARY` (`-11`) — hard fail-closed (`P0` class).
   - **Unterminated `let` (missing `in`):** `E_UNTERMINATED_LET` (`-12`) — fail-closed.
4. **Non-Duplication of Reads-After-Write:** If `e_body` contains `ints_get(x, k, d)` and `ints_set(x, k2, v)`, S3 MUST read from the single materialized slot `x`, never re-evaluating `x`'s defining expression before `ints_get`.
5. **Shadowing Semantics:** In `let buf = ints_set(buf, 0, a) in let buf = ints_set(buf, 1, b) in ...`, the outer `buf` has `uses == 1` (referenced only in the RHS of the inner `let`, NOT on the inner LHS) and MUST be accepted as linear/safe.
6. **Standalone Regression Gate:** `selfhost-pure-gs/gates/let-ints-anf-audit/let_ints_anf_audit_gate.{gs,elf}` implements the pure-GS zero-libc static verifier (`op == 1` scans raw GS source bytes, `op == 99` runs the built-in positive/negative self-test suite). Note: the gate itself is strictly linear (`s:ints` passed once per step, zero recursion, zero multi-use `let ... = ints_set`).

## 5. Recommended Remediation Order

1. Land ANF/SSA single-eval hoisting in S3 (removes the root cause for all 48 occurrences simultaneously).
2. Patch the 9 `P0_TERNARY_CHAIN` sites (starting with `mes_phdr_step` in `gs_migration_elf_scanner_pure.gs:88-92`, `std_url_finalize` in `std/url.gs:208`, `dq_enq_scan_step` in `durable_queue.gs:64`, `wsr_encode_frame` in `ws_revssh_codec_gate.gs:370-374`, and `rs_sh_pass` in `record-emitter.gs:433`).
3. Wire `let_ints_anf_audit_gate.elf` into CI/pre-commit in a separate change (not touched here per parallel-stream isolation).
