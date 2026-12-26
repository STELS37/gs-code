// Pure-GS zero-libc policy/validation oracle for all 4 non-fenced files in
// benchmarks/agentic-arena/ (C-FREEZE: zero C, zero fenced files touched):
//   - llm_arena_runner.py (modes 0..2)
//   - run-arena52-native.sh (modes 3..5)
//   - validate-arena.sh (modes 6..7)
//   - abi-v2-real-e2e/run_abi_v2_real_e2e.sh (modes 8..10)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: pct_idx(n, p) -> (0, idx_0based) | (1, -1)
//   mode=1: clamp_step(x, lo, hi) -> (0, clamped) | (1, -1)
//   mode=2: approx_tokens_heuristic(chars) -> (0, ceil(chars/4)) | (1, -1)
//   mode=3: saved_pct(total_bytes, query_bytes) -> (0, pct) | (1, -1)
//   mode=4: run_us(t0_ns, t1_ns) -> (0, us) | (1, -1)
//   mode=5: stat_col_idx(n, p) -> (0, idx_1based) | (1, -1)
//   mode=6: manifest_row_ok(fields, count, missing_imp) -> (0, 1|2) | (1, -1)
//   mode=7: count_gate(total, baseline) -> (0, ext_count) | (1, -1)
//   mode=8: zero_libc_ok(interp, dyn, needed) -> (0, 1) | (1, 0)
//   mode=9: neg_gates_ok(rc1, rc2, rc3, rc4, rc5, rc6) -> (0, 6) | (1, 0)
//   mode=10: let_once_ok(n_openat, n_write, n_close) -> (0, 1) | (1, 0)
//   mode=11: selftest() -> (0, 10) | (1, passed)
//   default: (2, -1)

fn ap_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn ap_clamp(x: int, lo: int, hi: int) -> int =
  x < lo ? lo : (x > hi ? hi : x);

fn ap_pct0(n: int, p: int) -> int =
  let raw = (n * p + 99) / 100 - 1 in
  ap_clamp(raw, 0, n - 1);

fn ap_pct1(n: int, p: int) -> int =
  n == 0 ? 0 : ap_clamp((n * p + 99) / 100, 1, n);

fn ap_saved_pct(tot: int, qry: int) -> int =
  tot == 0 ? 0 : ((tot - qry) * 100) / tot;

fn ap_tokens(chars: int) -> int =
  (chars + 3) / 4;

fn ap_row_ok(fields: int, count: int, miss: int) -> int =
  fields != 5 ? -1 :
  (miss == 0 ? 1 : (count <= 30 ? 2 : -1));

fn ap_zero_libc(i: int, d: int, n: int) -> int =
  (i == 0 && d == 0 && n == 0) ? 1 : 0;

fn ap_neg_gates(r1: int, r2: int, r3: int, r4: int, r5: int, r6: int) -> int =
  (r1 != 0 && r2 != 0 && r3 != 0 && r4 == 51 && r5 != 0 && r6 != 0) ? 1 : 0;

fn arena_policy_oracle_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let n = ints_get(buf, 1, 0) in
     let p = ints_get(buf, 2, -1) in
     (n <= 0 || p < 0 || p > 100) ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, ap_pct0(n, p))) :
  (mode == 1 ?
    (let x = ints_get(buf, 1, 0) in
     let lo = ints_get(buf, 2, 0) in
     let hi = ints_get(buf, 3, -1) in
     lo > hi ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, ap_clamp(x, lo, hi))) :
  (mode == 2 ?
    (let c = ints_get(buf, 1, -1) in
     c < 0 ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, ap_tokens(c))) :
  (mode == 3 ?
    (let tot = ints_get(buf, 1, -1) in
     let qry = ints_get(buf, 2, -1) in
     (tot < 0 || qry < 0) ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, ap_saved_pct(tot, qry))) :
  (mode == 4 ?
    (let t0 = ints_get(buf, 1, 0) in
     let t1 = ints_get(buf, 2, -1) in
     t1 < t0 ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, (t1 - t0) / 1000)) :
  (mode == 5 ?
    (let n = ints_get(buf, 1, -1) in
     let p = ints_get(buf, 2, -1) in
     (n < 0 || p < 0 || p > 100) ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, ap_pct1(n, p))) :
  (mode == 6 ?
    (let r = ap_row_ok(ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0)) in
     r < 0 ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, r)) :
  (mode == 7 ?
    (let tot = ints_get(buf, 1, -1) in
     let base = ints_get(buf, 2, -1) in
     (tot < 50 || base < 0 || tot < base) ? ap_res2(buf, 1, -1) : ap_res2(buf, 0, tot - base)) :
  (mode == 8 ?
    (let ok = ap_zero_libc(ints_get(buf, 1, 1), ints_get(buf, 2, 1), ints_get(buf, 3, 1)) in
     ok == 1 ? ap_res2(buf, 0, 1) : ap_res2(buf, 1, 0)) :
  (mode == 9 ?
    (let ok = ap_neg_gates(ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0),
                           ints_get(buf, 4, 0), ints_get(buf, 5, 0), ints_get(buf, 6, 0)) in
     ok == 1 ? ap_res2(buf, 0, 6) : ap_res2(buf, 1, 0)) :
  (mode == 10 ?
    (let ok = (ints_get(buf, 1, 0) == 1 && ints_get(buf, 2, 0) == 1 && ints_get(buf, 3, 0) == 1) ? 1 : 0 in
     ok == 1 ? ap_res2(buf, 0, 1) : ap_res2(buf, 1, 0)) :
  (mode == 11 ?
    (let t1 = (ap_pct0(100, 50) == 49 && ap_pct0(100, 95) == 94) ? 1 : 0 in
     let t2 = (ap_clamp(-5, 0, 100) == 0 && ap_clamp(150, 0, 100) == 100) ? 1 : 0 in
     let t3 = (ap_tokens(0) == 0 && ap_tokens(5) == 2 && ap_tokens(8) == 2) ? 1 : 0 in
     let t4 = (ap_saved_pct(1000, 250) == 75 && ap_saved_pct(0, 10) == 0) ? 1 : 0 in
     let t5 = (ap_pct1(0, 50) == 0 && ap_pct1(52, 50) == 26) ? 1 : 0 in
     let t6 = (ap_row_ok(5, 10, 0) == 1 && ap_row_ok(5, 30, 1) == 2) ? 1 : 0 in
     let t7 = (ap_row_ok(5, 31, 1) == -1 && ap_row_ok(4, 1, 0) == -1) ? 1 : 0 in
     let t8 = (ap_zero_libc(0, 0, 0) == 1 && ap_zero_libc(0, 1, 0) == 0) ? 1 : 0 in
     let t9 = (ap_neg_gates(1, 1, 1, 51, 1, 1) == 1 && ap_neg_gates(1, 1, 1, 1, 1, 1) == 0) ? 1 : 0 in
     let t10 = (ap_pct1(52, 95) == 50) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 in
     ap_res2(buf, p == 10 ? 0 : 1, p)) :
  ap_res2(buf, 2, -1))))))))))));
