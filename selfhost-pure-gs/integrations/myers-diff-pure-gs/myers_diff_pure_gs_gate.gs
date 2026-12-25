// Standalone Pure-GS Zero-Libc Myers O(ND) Line-Diff Generator & Unified Diff Emitter Gate
// Subsystem: selfhost-pure-gs/integrations/myers-diff-pure-gs/myers_diff_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion)
// and single-use linear s:ints passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 16384 i32 words, 65536 bytes LE):
//   s[0..511]       : Text A byte buffer (max 512 bytes)
//   s[512..1023]    : Text B byte buffer (max 512 bytes)
//   s[1024..3071]   : Generated unified diff byte buffer (max 2048 bytes)
//   s[3072..3583]   : Roundtrip reconstructed B' byte buffer (max 512 bytes)
//   s[3584..3775]   : Line table A (up to 64 lines x 3 words: off, len, hash)
//   s[3776..3967]   : Line table B (up to 64 lines x 3 words: off, len, hash)
//   s[4096..4160]   : Myers V array (stride 65, offset D_MAX_CAP=32)
//   s[4224..6368]   : Myers trace snapshots (33 x 65 = 2145 words)
//   s[6400..6655]   : Reversed edit script (up to 128 ops x 2 words: op, idx)
//   s[6656..6911]   : Forward edit script (up to 128 ops x 2 words: op, idx)
//   s[7040..7295]   : Hunk spans (up to 32 hunks x 4 words: es_start, es_end, a_start0, b_start0)
//   s[15360..15423] : State & metadata
//     15360 = err_code (0=OK, 1=ERR_TOO_MANY_LINES, 2=ERR_D_MAX_EXCEEDED,
//                       3=ERR_BUF_OVERFLOW, 4=ERR_BAD_CONTEXT, 5=ERR_DIFF_OVERFLOW,
//                       6=ERR_ROUNDTRIP_MISMATCH)
//     15361 = a_len, 15362 = b_len
//     15363 = nA, 15364 = nB
//     15365 = a_no_eol (0/1), 15366 = b_no_eol (0/1)
//     15367 = ctx, 15368 = d_max, 15369 = d_used, 15370 = found
//     15371 = es_len, 15372 = diff_len, 15373 = hunk_count
//     15374 = rt_len, 15375 = rt_ok
//     15376 = del_cnt, 15377 = ins_cnt, 15378 = eq_cnt
//   s[15872..15879] : Gate summary (overall_ok, passed, total, last_fail, empty_ok, core_ok, neg_ok, magic=1297695814)
//   s[15880..15919] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
fn a_base() -> int =
  0;
fn b_base() -> int =
  512;
fn diff_base() -> int =
  1024;
fn rt_base() -> int =
  3072;
fn lt_a_base() -> int =
  3584;
fn lt_b_base() -> int =
  3776;
fn v_base() -> int =
  4096;
fn trace_base() -> int =
  4224;
fn rev_es_base() -> int =
  6400;
fn es_base() -> int =
  6656;
fn hunk_base() -> int =
  7040;
fn max_text() -> int =
  512;
fn max_diff() -> int =
  2048;
fn max_lines() -> int =
  64;
fn d_cap() -> int =
  32;
fn v_stride() -> int =
  65;
fn max_es() -> int =
  128;
fn max_hunks() -> int =
  32;
fn op_eq() -> int =
  0;
fn op_del() -> int =
  1;
fn op_ins() -> int =
  2;

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int =
  ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints =
  ints_set(s, i, v);
fn b(s:ints, i:int) -> int =
  r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints =
  w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints =
  n > 0 ?
  iterate(zero_step, n, s, base) :
  s;

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, b(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  n > 0 ?
  iterate(copy_step, n, s, src, dst) :
  s;

fn copy_words_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));
fn copy_words(s:ints, src:int, dst:int, n:int) -> ints =
  n > 0 ?
  iterate(copy_words_step, n, s, src, dst) :
  s;

fn set_err(s:ints, code:int) -> ints =
  r(s, 15360) == 0 ?
  w(s, 15360, code) :
  s;

fn eq_step(s:ints, i:int, p1:int, p2:int, flag:int) -> ints =
  b(s, p1 + i) == b(s, p2 + i) ?
  s :
  w(s, flag, 0);

fn bytes_eq_flag(s:ints, p1:int, p2:int, n:int, flag:int) -> ints =
  n > 0 ?
  iterate(eq_step, n, w(s, flag, 1), p1, p2, flag) :
  w(s, flag, 1);

// ---------------------------------------------------------------------------
// Line splitting & hashing (30-bit polynomial hash + exact byte check)
// ---------------------------------------------------------------------------
fn hash_step(s:ints, i:int, base:int, slot:int) -> ints =
  let h = r(s, slot) in
  w(s, slot, (h * 31 + b(s, base + i)) & 1073741823);

fn compute_line_hash(s:ints, base:int, len:int, slot:int) -> ints =
  len > 0 ?
  iterate(hash_step, len, w(s, slot, 0), base, slot) :
  w(s, slot, 0);

fn record_line(s:ints, lt_base:int, t_base:int, cnt_slot:int, off:int, len:int) -> ints =
  let cnt = r(s, cnt_slot) in
  cnt >= max_lines() ?
  set_err(s, 1) :
  let slot = lt_base + cnt * 3 in
  let s1 = compute_line_hash(s, t_base + off, len, slot + 2) in
  w(w(w(s1, slot, off), slot + 1, len), cnt_slot, cnt + 1);

fn split_step_nl(s:ints, i:int, lt_base:int, t_base:int, cnt_slot:int) -> ints =
  let lstart = r(s, 15387) in
  let s1 = record_line(s, lt_base, t_base, cnt_slot, lstart, i - lstart) in
  w(s1, 15387, i + 1);

fn split_step(s:ints, i:int, t_base:int, lt_base:int, cnt_slot:int) -> ints =
  r(s, 15360) != 0 ?
  s :
  b(s, t_base + i) == 10 ?
  split_step_nl(s, i, lt_base, t_base, cnt_slot) :
  s;

fn split_finish(s:ints, t_base:int, lt_base:int, cnt_slot:int, no_eol_slot:int, t_len:int) -> ints =
  r(s, 15360) != 0 ?
  s :
  let lstart = r(s, 15387) in
  lstart < t_len ?
  w(record_line(s, lt_base, t_base, cnt_slot, lstart, t_len - lstart), no_eol_slot, 1) :
  w(s, no_eol_slot, 0);

fn split_lines(s:ints, t_base:int, t_len:int, lt_base:int, cnt_slot:int, no_eol_slot:int) -> ints =
  t_len == 0 ?
  w(w(s, cnt_slot, 0), no_eol_slot, 0) :
  let s1 = w(w(s, cnt_slot, 0), 15387, 0) in
  let s2 = iterate(split_step, t_len, s1, t_base, lt_base, cnt_slot) in
  split_finish(s2, t_base, lt_base, cnt_slot, no_eol_slot, t_len);

// Compare line ai in A with line bi in B -> sets s[15384] = 1 if equal else 0
fn lines_eq(s:ints, ai:int, bi:int) -> ints =
  let sa = lt_a_base() + ai * 3 in
  let sb = lt_b_base() + bi * 3 in
  let la = r(s, sa + 1) in
  let lb = r(s, sb + 1) in
  let aeol = (ai == r(s, 15363) - 1 && r(s, 15365) == 1) ?
  1 :
  0 in
  let beol = (bi == r(s, 15364) - 1 && r(s, 15366) == 1) ?
  1 :
  0 in
  (la != lb || r(s, sa + 2) != r(s, sb + 2) || aeol != beol) ?
  w(s, 15384, 0) :
  bytes_eq_flag(s, a_base() + r(s, sa), b_base() + r(s, sb), la, 15384);

// ---------------------------------------------------------------------------
// Myers O(ND) forward search & trace snapshot
// ---------------------------------------------------------------------------
fn __l_1(s1:ints, x:int, y:int) -> ints =
  r(s1, 15384) == 0 ?
  w(s1, 15383, 1) :
  w(w(s1, 15381, x + 1), 15382, y + 1);
fn snake_step(s:ints, i:int, nA:int, nB:int) -> ints =
  r(s, 15383) != 0 ?
  s :
  let x = r(s, 15381) in
  let y = r(s, 15382) in
  (x >= nA || y >= nB) ?
  w(s, 15383, 1) :
  __l_1(lines_eq(s, x, y), x, y);

fn run_snake(s:ints, x0:int, y0:int, nA:int, nB:int) -> ints =
  let s1 = w(w(w(s, 15381, x0), 15382, y0), 15383, 0) in
  iterate(snake_step, max_lines() + 1, s1, nA, nB);

fn __l_2(s2:ints, x1:int, nA:int, y1:int, nB:int, d:int) -> ints =
  (x1 >= nA && y1 >= nB) ?
  w(w(s2, 15370, 1), 15369, d) :
  s2;
fn __l_3(s1:ints, k:int, off:int, nA:int, nB:int, d:int) -> ints =
  let x1 = r(s1, 15381) in
  let y1 = r(s1, 15382) in
  __l_2(w(s1, v_base() + k + off, x1), x1, nA, y1, nB, d);
fn myers_k_body(s:ints, d:int, k:int, nA:int, nB:int) -> ints =
  let off = d_cap() in
  let go_down = (d == 0) ?
  0 :
  ((k == 0 - d) || (k != d && r(s, v_base() + k - 1 + off) < r(s, v_base() + k + 1 + off))) ?
  1 :
  0 in
  let x0 = d == 0 ?
  0 :
  (go_down == 1 ? r(s, v_base() + k + 1 + off) : (r(s, v_base() + k - 1 + off) + 1)) in
  let y0 = x0 - k in
  __l_3(run_snake(s, x0, y0, nA, nB), k, off, nA, nB, d);

fn myers_k_step(s:ints, idx:int, d:int, nA:int, nB:int) -> ints =
  r(s, 15370) != 0 ?
  s :
  myers_k_body(s, d, (0 - d) + idx * 2, nA, nB);

fn myers_d_step(s:ints, d:int, d_max:int, nA:int, nB:int) -> ints =
  (r(s, 15370) != 0 || d > d_max) ?
  s :
  let s1 = iterate(myers_k_step, d + 1, s, d, nA, nB) in
  copy_words(s1, v_base(), trace_base() + d * v_stride(), v_stride());

// ---------------------------------------------------------------------------
// Backtrack edit script from trace[d] (zero recursion)
// ---------------------------------------------------------------------------
fn emit_rev(s:ints, op:int, idx:int) -> ints =
  let len = r(s, 15371) in
  len >= max_es() ?
  set_err(s, 3) :
  let slot = rev_es_base() + len * 2 in
  w(w(w(s, slot, op), slot + 1, idx), 15371, len + 1);

fn bt_snake_step(s:ints, i:int, px:int, py:int) -> ints =
  let x = r(s, 15379) in
  let y = r(s, 15380) in
  (x > px && y > py) ?
  w(w(emit_rev(s, op_eq(), x - 1), 15379, x - 1), 15380, y - 1) :
  s;

fn __l_4(s1:ints, px:int, py:int) -> ints =
  let x2 = r(s1, 15379) in
  let y2 = r(s1, 15380) in
  x2 > px ?
  w(w(emit_rev(s1, op_del(), x2 - 1), 15379, x2 - 1), 15380, y2) :
  y2 > py ?
  w(w(emit_rev(s1, op_ins(), y2 - 1), 15379, x2), 15380, y2 - 1) :
  s1;
fn bt_d_body(s:ints, d:int) -> ints =
  let off = d_cap() in
  let x = r(s, 15379) in
  let y = r(s, 15380) in
  let k = x - y in
  let tb = trace_base() + (d - 1) * v_stride() in
  let go_down = (k == 0 - d || (k != d && r(s, tb + k - 1 + off) < r(s, tb + k + 1 + off))) ?
  1 :
  0 in
  let prev_k = go_down == 1 ?
  (k + 1) :
  (k - 1) in
  let px = r(s, tb + prev_k + off) in
  let py = px - prev_k in
  __l_4(iterate(bt_snake_step, max_lines() + 1, s, px, py), px, py);

fn bt_d_step(s:ints, i:int, d_used:int) -> ints =
  r(s, 15360) != 0 ?
  s :
  let d = d_used - i in
  d > 0 ?
  bt_d_body(s, d) :
  iterate(bt_snake_step, max_lines() + 1, s, 0, 0);

fn __l_5(s1:ints, op:int) -> ints =
  op == op_eq() ?
  w(s1, 15378, r(s1, 15378) + 1) :
  op == op_del() ?
  w(s1, 15376, r(s1, 15376) + 1) :
  w(s1, 15377, r(s1, 15377) + 1);
fn reverse_es_step(s:ints, i:int, es_len:int) -> ints =
  let src = rev_es_base() + (es_len - 1 - i) * 2 in
  let dst = es_base() + i * 2 in
  let op = r(s, src) in
  __l_5(w(w(s, dst, op), dst + 1, r(s, src + 1)), op);

// ---------------------------------------------------------------------------
// Unified diff byte emission helpers
// ---------------------------------------------------------------------------
fn emit_byte(s:ints, ch:int) -> ints =
  r(s, 15360) != 0 ?
  s :
  let dl = r(s, 15372) in
  dl >= max_diff() ?
  set_err(s, 5) :
  w(w(s, diff_base() + dl, ch & 255), 15372, dl + 1);

fn emit_slice(s:ints, src:int, n:int) -> ints =
  r(s, 15360) != 0 ?
  s :
  let dl = r(s, 15372) in
  dl + n > max_diff() ?
  set_err(s, 5) :
  w(copy_bytes(s, src, diff_base() + dl, n), 15372, dl + n);

fn emit_uint_digits(s:ints, v:int) -> ints =
  v >= 100 ?
  emit_byte(emit_byte(emit_byte(s, 48 + (v / 100) % 10), 48 + (v / 10) % 10), 48 + v % 10) :
  v >= 10 ?
  emit_byte(emit_byte(s, 48 + (v / 10) % 10), 48 + v % 10) :
  emit_byte(s, 48 + v);

fn emit_w8(s:ints, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  emit_byte(emit_byte(emit_byte(emit_byte(emit_byte(emit_byte(emit_byte(emit_byte(s, c0), c1), c2), c3), c4), c5), c6), c7);

// "--- a/f.txt\n+++ b/f.txt\n" (24 bytes)
fn emit_std_hdr(s:ints) -> ints =
  let s1 = emit_w8(s, 45, 45, 45, 32, 97, 47, 102, 46) in
  let s2 = emit_w8(s1, 116, 120, 116, 10, 43, 43, 43, 32) in
  emit_w8(s2, 98, 47, 102, 46, 116, 120, 116, 10);

// "\ No newline at end of file\n" (27 bytes)
fn emit_no_eol(s:ints) -> ints =
  let s1 = emit_w8(s, 92, 32, 78, 111, 32, 110, 101, 119) in
  let s2 = emit_w8(s1, 108, 105, 110, 101, 32, 97, 116, 32) in
  let s3 = emit_w8(s2, 101, 110, 100, 32, 111, 102, 32, 102) in
  emit_byte(emit_byte(emit_byte(s3, 105), 108), 101);

fn emit_no_eol_nl(s:ints) -> ints =
  emit_byte(emit_no_eol(s), 10);

// ---------------------------------------------------------------------------
// Hunk grouping (merge when gap between edits <= 2 * ctx)
// ---------------------------------------------------------------------------
fn is_edit_at(s:ints, es_i:int) -> int =
  r(s, es_base() + es_i * 2) != op_eq() ?
  1 :
  0;

fn count_ops_step(s:ints, i:int, start:int) -> ints =
  let op = r(s, es_base() + (start + i) * 2) in
  op == op_eq() ?
  w(w(s, 15404, r(s, 15404) + 1), 15406, r(s, 15406) + 1) :
  op == op_del() ?
  w(s, 15404, r(s, 15404) + 1) :
  w(s, 15406, r(s, 15406) + 1);



fn __l_6(s1:ints, op:int, idx:int, s:ints) -> ints =
  let no_eol_a = (op != op_ins() && idx == r(s, 15363) - 1 && r(s, 15365) == 1) ?
  1 :
  0 in
  let no_eol_b = (op != op_del() && idx == r(s, 15364) - 1 && r(s, 15366) == 1) ?
  1 :
  0 in
  (no_eol_a == 1 || no_eol_b == 1) ?
  emit_no_eol_nl(s1) :
  s1;
fn emit_es_op_clean(s:ints, es_i:int) -> ints =
  let slot = es_base() + es_i * 2 in
  let op = r(s, slot) in
  let idx = r(s, slot + 1) in
  let lt = op == op_ins() ?
  lt_b_base() :
  lt_a_base() in
  let tb = op == op_ins() ?
  b_base() :
  a_base() in
  let loff = r(s, lt + idx * 3) in
  let llen = r(s, lt + idx * 3 + 1) in
  let pfx = op == op_eq() ?
  32 :
  (op == op_del() ? 45 : 43) in
  __l_6(emit_byte(emit_slice(emit_byte(s, pfx), tb + loff, llen), 10), op, idx, s);

fn emit_hunk_op_step(s:ints, i:int, start:int) -> ints =
  emit_es_op_clean(s, start + i);

fn __l_7(s1:ints, a0:int, b0:int, h_e:int, h_s:int) -> ints =
  let oc = r(s1, 15404) in
  let nc = r(s1, 15406) in
  let os = oc == 0 ?
  a0 :
  (a0 + 1) in
  let ns = nc == 0 ?
  b0 :
  (b0 + 1) in
  let s2 = emit_byte(emit_byte(emit_byte(emit_byte(s1, 64), 64), 32), 45) in
  let s3 = emit_byte(emit_uint_digits(emit_byte(emit_uint_digits(s2, os), 44), oc), 32) in
  let s4 = emit_byte(emit_uint_digits(emit_byte(emit_uint_digits(emit_byte(s3, 43), ns), 44), nc), 32) in
  let s5 = emit_byte(emit_byte(emit_byte(s4, 64), 64), 10) in
  iterate(emit_hunk_op_step, h_e - h_s, s5, h_s);
fn emit_hunk(s:ints, h_idx:int) -> ints =
  let hslot = hunk_base() + h_idx * 4 in
  let h_s = r(s, hslot) in
  let h_e = r(s, hslot + 1) in
  let a0 = r(s, hslot + 2) in
  let b0 = r(s, hslot + 3) in
  __l_7(iterate(count_ops_step, h_e - h_s, w(w(s, 15404, 0), 15406, 0), h_s), a0, b0, h_e, h_s);

// Build hunks: find each edit run, expand by ctx, merge overlapping/touching hunks
// Helper: scan forward from cur_es for next edit; sets 15391=found_idx or -1
fn find_edit_step(s:ints, i:int, start:int, es_len:int) -> ints =
  r(s, 15386) != 0 ?
  s :
  let idx = start + i in
  idx >= es_len ?
  w(s, 15386, 1) :
  is_edit_at(s, idx) == 1 ?
  w(w(s, 15391, idx), 15386, 1) :
  s;

// Count how many A/B lines precede es[target]
fn prefix_ab_step(s:ints, i:int) -> ints =
  let op = r(s, es_base() + i * 2) in
  op == op_eq() ?
  w(w(s, 15393, r(s, 15393) + 1), 15394, r(s, 15394) + 1) :
  op == op_del() ?
  w(s, 15393, r(s, 15393) + 1) :
  w(s, 15394, r(s, 15394) + 1);

fn __l_8(s1:ints, hc:int, h_s:int, h_e:int) -> ints =
  let hslot = hunk_base() + hc * 4 in
  w(w(w(w(w(s1, hslot, h_s), hslot + 1, h_e), hslot + 2, r(s1, 15393)), hslot + 3, r(s1, 15394)), 15373, hc + 1);
fn record_hunk(s:ints, h_s:int, h_e:int) -> ints =
  let hc = r(s, 15373) in
  hc >= max_hunks() ?
  set_err(s, 3) :
  __l_8(iterate(prefix_ab_step, h_s, w(w(s, 15393, 0), 15394, 0)), hc, h_s, h_e);

fn __l_9(s1:ints, es_len:int, ctx:int) -> ints =
  let e_pos = r(s1, 15391) in
  e_pos < 0 ?
  w(s1, 15389, es_len) :
  let hs = e_pos - ctx < 0 ?
  0 :
  (e_pos - ctx) in
  let he = e_pos + 1 + ctx > es_len ?
  es_len :
  (e_pos + 1 + ctx) in
  let hc = r(s1, 15373) in
  let prev_slot = hunk_base() + (hc - 1) * 4 in
  (hc > 0 && hs <= r(s1, prev_slot + 1)) ?
  w(w(s1, prev_slot + 1, he), 15389, e_pos + 1) :
  w(record_hunk(s1, hs, he), 15389, e_pos + 1);
fn build_hunks_step(s:ints, i:int, es_len:int, ctx:int) -> ints =
  let cur = r(s, 15389) in
  (r(s, 15360) != 0 || cur >= es_len) ?
  s :
  __l_9(iterate(find_edit_step, es_len - cur, w(w(s, 15391, 0 - 1), 15386, 0), cur, es_len), es_len, ctx);

fn emit_all_hunks_step(s:ints, i:int, hc:int) -> ints =
  (r(s, 15360) != 0 || i >= hc) ?
  s :
  emit_hunk(s, i);

fn __l_10(s3:ints) -> ints =
  iterate(emit_all_hunks_step, r(s3, 15373), s3, r(s3, 15373));
fn emit_unified_diff(s:ints) -> ints =
  let es_len = r(s, 15371) in
  let ctx = r(s, 15367) in
  (r(s, 15376) == 0 && r(s, 15377) == 0) ?
  w(w(s, 15372, 0), 15373, 0) :
  let s1 = w(w(w(s, 15372, 0), 15373, 0), 15389, 0) in
  let s2 = iterate(build_hunks_step, es_len, s1, es_len, ctx) in
  __l_10(emit_std_hdr(s2));

// ---------------------------------------------------------------------------
// Top-level Myers O(ND) diff generator
// ---------------------------------------------------------------------------
fn reset_myers(s:ints, a_len:int, b_len:int, ctx:int, d_max:int) -> ints =
  let s1 = zero_range(s, 15360, 64) in
  let s2 = zero_range(s1, diff_base(), 128) in
  let s3 = zero_range(s2, rt_base(), 128) in
  let s4 = zero_range(s3, v_base(), v_stride()) in
  w(w(w(w(w(s4, 15361, a_len), 15362, b_len), 15367, ctx), 15368, d_max), v_base() + 1 + d_cap(), 0);

fn __l_11(s5:ints) -> ints =
  r(s5, 15360) != 0 ?
  s5 :
  let es_len = r(s5, 15371) in
  let s6 = es_len > 0 ?
  iterate(reverse_es_step, es_len, s5, es_len) :
  s5 in
  emit_unified_diff(s6);
fn __l_12(s3:ints, nA:int, nB:int) -> ints =
  r(s3, 15370) == 0 ?
  set_err(s3, 2) :
  let d_used = r(s3, 15369) in
  let s4 = w(w(w(s3, 15379, nA), 15380, nB), 15371, 0) in
  __l_11(iterate(bt_d_step, d_used + 1, s4, d_used));
fn __l_13(s2:ints, d_max:int) -> ints =
  r(s2, 15360) != 0 ?
  s2 :
  let nA = r(s2, 15363) in
  let nB = r(s2, 15364) in
  __l_12(iterate(myers_d_step, d_max + 1, s2, d_max, nA, nB), nA, nB);
fn __l_14(s1:ints, b_len:int, d_max:int) -> ints =
  r(s1, 15360) != 0 ?
  s1 :
  __l_13(split_lines(s1, b_base(), b_len, lt_b_base(), 15364, 15366), d_max);
fn __l_15(s0:ints, a_len:int, b_len:int, ctx:int, d_max:int) -> ints =
  (a_len < 0 || a_len > max_text() || b_len < 0 || b_len > max_text()) ?
  set_err(s0, 3) :
  (ctx < 0 || ctx > 32) ?
  set_err(s0, 4) :
  (d_max < 0 || d_max > d_cap()) ?
  set_err(s0, 2) :
  __l_14(split_lines(s0, a_base(), a_len, lt_a_base(), 15363, 15365), b_len, d_max);
fn myers_diff(s:ints, a_len:int, b_len:int, ctx:int, d_max:int) -> ints =
  __l_15(reset_myers(s, a_len, b_len, ctx, d_max), a_len, b_len, ctx, d_max);

// ---------------------------------------------------------------------------
// In-memory unified diff roundtrip verifier: apply diff(A, B) -> B', compare == B
// ---------------------------------------------------------------------------
fn rt_find_nl_step(s:ints, i:int, end:int) -> ints =
  r(s, 15386) != 0 ?
  s :
  let pos = r(s, 15385) in
  pos >= end ?
  w(s, 15386, 1) :
  b(s, diff_base() + pos) == 10 ?
  w(w(s, 15399, pos), 15386, 1) :
  w(s, 15385, pos + 1);

fn rt_find_nl(s:ints, start:int, end:int) -> ints =
  iterate(rt_find_nl_step, end - start + 1, w(w(w(s, 15399, end), 15386, 0), 15385, start), end);

fn rt_parse_uint_step(s:ints, i:int, end:int) -> ints =
  r(s, 15386) != 0 ?
  s :
  let pos = r(s, 15401) in
  pos >= end ?
  w(s, 15386, 1) :
  let c = b(s, diff_base() + pos) in
  (c >= 48 && c <= 57) ?
  w(w(w(s, 15400, r(s, 15400) * 10 + (c - 48)), 15401, pos + 1), 15402, 1) :
  w(s, 15386, 1);

fn rt_parse_uint(s:ints, start:int, end:int) -> ints =
  iterate(rt_parse_uint_step, end - start + 1, w(w(w(w(s, 15400, 0), 15401, start), 15402, 0), 15386, 0), end);

fn __l_16(s4:ints, os:int, oc:int, ns:int) -> ints =
  r(s4, 15402) == 0 ?
  w(s4, 15410, 1) :
  w(w(w(w(s4, 15403, os), 15404, oc), 15405, ns), 15406, r(s4, 15400));
fn __l_17(s3:ints, end:int, os:int, oc:int) -> ints =
  r(s3, 15402) == 0 ?
  w(s3, 15410, 1) :
  let ns = r(s3, 15400) in
  let p3 = r(s3, 15401) in
  __l_16(rt_parse_uint(s3, p3 + 1, end), os, oc, ns);
fn __l_18(s2:ints, end:int, os:int) -> ints =
  r(s2, 15402) == 0 ?
  w(s2, 15410, 1) :
  let oc = r(s2, 15400) in
  let p2 = r(s2, 15401) in
  __l_17(rt_parse_uint(s2, p2 + 2, end), end, os, oc);
fn __l_19(s1:ints, end:int) -> ints =
  r(s1, 15402) == 0 ?
  w(s1, 15410, 1) :
  let os = r(s1, 15400) in
  let p1 = r(s1, 15401) in
  __l_18(rt_parse_uint(s1, p1 + 1, end), end, os);
fn rt_parse_hunk_hdr(s:ints, start:int, end:int) -> ints =
  (start + 6 > end || b(s, diff_base() + start) != 64 || b(s, diff_base() + start + 1) != 64) ?
  w(s, 15410, 1) :
  __l_19(rt_parse_uint(s, start + 4, end), end);

fn __l_20(s1:ints, add_nl:int, len:int, n:int) -> ints =
  add_nl == 1 ?
  w(w(s1, rt_base() + len + n, 10), 15374, len + n + 1) :
  w(s1, 15374, len + n);
fn rt_append(s:ints, src:int, n:int, add_nl:int) -> ints =
  let len = r(s, 15374) in
  len + n + add_nl > max_text() ?
  w(s, 15410, 1) :
  __l_20(copy_bytes(s, src, rt_base() + len, n), add_nl, len, n);

fn rt_strip_nl(s:ints) -> ints =
  let len = r(s, 15374) in
  (len > 0 && b(s, rt_base() + len - 1) == 10) ?
  w(s, 15374, len - 1) :
  s;

fn rt_copy_a_line(s:ints, ai:int) -> ints =
  let slot = lt_a_base() + ai * 3 in
  let no_eol = (ai == r(s, 15363) - 1 && r(s, 15365) == 1) ?
  1 :
  0 in
  rt_append(s, a_base() + r(s, slot), r(s, slot + 1), no_eol == 1 ? 0 : 1);

fn rt_copy_prefix_step(s:ints, i:int, target:int) -> ints =
  (r(s, 15410) != 0 || r(s, 15396) >= target) ?
  s :
  let ai = r(s, 15396) in
  w(rt_copy_a_line(s, ai), 15396, ai + 1);

fn rt_cmp_a_line(s:ints, ai:int, p_off:int, p_len:int) -> ints =
  (ai < 0 || ai >= r(s, 15363)) ?
  w(s, 15384, 0) :
  let slot = lt_a_base() + ai * 3 in
  r(s, slot + 1) != p_len ?
  w(s, 15384, 0) :
  bytes_eq_flag(s, a_base() + r(s, slot), p_off, p_len, 15384);

fn __l_21(s3:ints, pos:int, ll:int, ai:int) -> ints =
  r(s3, 15384) == 0 ?
  w(s3, 15410, 1) :
  w(w(w(w(rt_append(s3, diff_base() + pos + 1, ll - 1, 1), 15396, ai + 1), 15407, r(s3, 15407) + 1), 15408, r(s3, 15408) + 1), 15398, 1);
fn __l_22(s3:ints, ai:int) -> ints =
  r(s3, 15384) == 0 ?
  w(s3, 15410, 1) :
  w(w(w(s3, 15396, ai + 1), 15407, r(s3, 15407) + 1), 15398, 2);
fn __l_23(s2:ints, c0:int, ai:int, pos:int, ll:int) -> ints =
  c0 == 92 ?
  (r(s2, 15398) == 2 ? s2 : rt_strip_nl(s2)) :
  c0 == 32 ?
  __l_21(rt_cmp_a_line(s2, ai, diff_base() + pos + 1, ll - 1), pos, ll, ai) :
  c0 == 45 ?
  __l_22(rt_cmp_a_line(s2, ai, diff_base() + pos + 1, ll - 1), ai) :
  c0 == 43 ?
  w(w(rt_append(s2, diff_base() + pos + 1, ll - 1, 1), 15408, r(s2, 15408) + 1), 15398, 3) :
  w(s2, 15410, 1);
fn __l_24(s1:ints, pos:int, dlen:int) -> ints =
  let nl = r(s1, 15399) in
  let ll = nl - pos in
  let np = nl < dlen ?
  (nl + 1) :
  dlen in
  let c0 = b(s1, diff_base() + pos) in
  let ai = r(s1, 15396) in
  __l_23(w(s1, 15395, np), c0, ai, pos, ll);
fn rt_line_step_body(s:ints, pos:int, dlen:int) -> ints =
  __l_24(rt_find_nl(s, pos, dlen), pos, dlen);

fn rt_line_step(s:ints, i:int, dlen:int) -> ints =
  (r(s, 15410) != 0 || r(s, 15409) != 0) ?
  s :
  let pos = r(s, 15395) in
  pos >= dlen ?
  w(s, 15409, 1) :
  (b(s, diff_base() + pos) == 64 && pos + 1 < dlen && b(s, diff_base() + pos + 1) == 64) ?
  w(s, 15409, 1) :
  rt_line_step_body(s, pos, dlen);

fn __l_25(s5:ints, oc:int, nc:int) -> ints =
  (r(s5, 15407) != oc || r(s5, 15408) != nc) ?
  w(s5, 15410, 1) :
  s5;
fn __l_26(s2:ints, nl:int, dlen:int) -> ints =
  r(s2, 15410) != 0 ?
  s2 :
  let os = r(s2, 15403) in
  let oc = r(s2, 15404) in
  let nc = r(s2, 15406) in
  let target = oc == 0 ?
  os :
  (os - 1) in
  let s3 = target > r(s2, 15396) ?
  iterate(rt_copy_prefix_step, target - r(s2, 15396), s2, target) :
  s2 in
  let np = nl < dlen ?
  (nl + 1) :
  dlen in
  let s4 = w(w(w(w(w(s3, 15395, np), 15407, 0), 15408, 0), 15398, 0), 15409, 0) in
  __l_25(iterate(rt_line_step, oc + nc + 6, s4, dlen), oc, nc);
fn __l_27(s1:ints, pos:int, dlen:int) -> ints =
  let nl = r(s1, 15399) in
  __l_26(rt_parse_hunk_hdr(s1, pos, nl), nl, dlen);
fn rt_hunk_step(s:ints, i:int, dlen:int) -> ints =
  let pos = r(s, 15395) in
  (r(s, 15410) != 0 || pos >= dlen) ?
  s :
  __l_27(rt_find_nl(s, pos, dlen), pos, dlen);

fn __l_28(s1:ints) -> ints =
  w(s1, 15375, r(s1, 15384));
fn rt_verify_equal(s:ints) -> ints =
  r(s, 15410) != 0 ?
  w(s, 15375, 0) :
  r(s, 15374) != r(s, 15362) ?
  w(s, 15375, 0) :
  __l_28(bytes_eq_flag(s, rt_base(), b_base(), r(s, 15362), 15384));

fn __l_29(s2:ints) -> ints =
  let nA = r(s2, 15363) in
  let s3 = r(s2, 15396) < nA ?
  iterate(rt_copy_prefix_step, nA - r(s2, 15396), s2, nA) :
  s2 in
  rt_verify_equal(s3);
fn verify_roundtrip(s:ints) -> ints =
  r(s, 15360) != 0 ?
  w(s, 15375, 0) :
  let dlen = r(s, 15372) in
  dlen == 0 ?
  (r(s, 15361) != r(s, 15362) ? w(s, 15375, 0) :
     let eq0 = bytes_eq_flag(s, a_base(), b_base(), r(s, 15361), 15384) in w(eq0, 15375, r(eq0, 15384))) :
  let s1 = w(w(w(w(s, 15374, 0), 15395, 24), 15396, 0), 15410, 0) in
  __l_29(iterate(rt_hunk_step, max_hunks() + 1, s1, dlen));

fn __l_30(s2:ints) -> ints =
  r(s2, 15375) == 1 ?
  s2 :
  set_err(s2, 6);
fn __l_31(s1:ints) -> ints =
  r(s1, 15360) != 0 ?
  s1 :
  __l_30(verify_roundtrip(s1));
fn diff_and_rt(s:ints, a_len:int, b_len:int, ctx:int, d_max:int) -> ints =
  __l_31(myers_diff(s, a_len, b_len, ctx, d_max));

// ---------------------------------------------------------------------------
// Test helper primitives
// ---------------------------------------------------------------------------
fn w4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

fn w8(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> ints =
  w4(w4(s, off, c0, c1, c2, c3), off + 4, c4, c5, c6, c7);

fn put_lines_step(s:ints, i:int, base:int, ch:int) -> ints =
  w(w(s, base + i * 2, ch + (i % 26)), base + i * 2 + 1, 10);

fn put_alpha_lines(s:ints, base:int, n:int) -> ints =
  n > 0 ?
  iterate(put_lines_step, n, s, base, 97) :
  s;

fn put_digits_step(s:ints, i:int, base:int, ch:int) -> ints =
  w(w(s, base + i * 2, ch + (i % 10)), base + i * 2 + 1, 10);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 15873) + ok in
  let total = r(s, 15874) + 1 in
  let lf = ok == 1 ?
  r(s, 15875) :
  idx in
  w(w(w(w(s, 15879 + idx, ok), 15873, passed), 15874, total), 15875, lf);

// ---------------------------------------------------------------------------
// Group 1: Empty & Identical cases (checks 1..6)
// ---------------------------------------------------------------------------
fn __l_32(r1:ints) -> ints =
  rec(r1, 1, (r(r1, 15360) == 0 && r(r1, 15372) == 0 && r(r1, 15373) == 0 && r(r1, 15369) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_01(s:ints) -> ints =
  __l_32(diff_and_rt(s, 0, 0, 3, 32));

fn __l_33(r1:ints) -> ints =
  rec(r1, 2, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15377) == 1 && r(r1, 15373) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  let s1 = w(w(s, b_base(), 97), b_base() + 1, 10) in
  __l_33(diff_and_rt(s1, 0, 2, 3, 32));

fn __l_34(r1:ints) -> ints =
  rec(r1, 3, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15376) == 1 && r(r1, 15373) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_03(s:ints) -> ints =
  let s1 = w(w(s, a_base(), 97), a_base() + 1, 10) in
  __l_34(diff_and_rt(s1, 2, 0, 3, 32));

fn __l_35(r1:ints) -> ints =
  rec(r1, 4, (r(r1, 15360) == 0 && r(r1, 15372) == 0 && r(r1, 15378) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_04(s:ints) -> ints =
  let s1 = w(w(w(w(s, a_base(), 97), a_base() + 1, 10), b_base(), 97), b_base() + 1, 10) in
  __l_35(diff_and_rt(s1, 2, 2, 3, 32));

fn __l_36(r1:ints) -> ints =
  rec(r1, 5, (r(r1, 15360) == 0 && r(r1, 15372) == 0 && r(r1, 15378) == 6 && r(r1, 15369) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 6), b_base(), 6) in
  __l_36(diff_and_rt(s1, 12, 12, 3, 32));

fn __l_37(r1:ints) -> ints =
  rec(r1, 6, (r(r1, 15360) == 0 && r(r1, 15372) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_06(s:ints) -> ints =
  let s1 = w(w(s, a_base(), 120), b_base(), 120) in
  __l_37(diff_and_rt(s1, 1, 1, 3, 32));

// ---------------------------------------------------------------------------
// Group 2: Single edit & minimality (checks 7..14)
// ---------------------------------------------------------------------------
fn __l_38(r1:ints) -> ints =
  rec(r1, 7, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15377) == 1 && r(r1, 15376) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_07(s:ints) -> ints =
  let s1 = put_alpha_lines(s, a_base(), 3) in
  let s2 = w8(s1, b_base(), 88, 10, 97, 10, 98, 10, 99, 10) in
  __l_38(diff_and_rt(s2, 6, 8, 1, 32));

fn __l_39(r1:ints) -> ints =
  rec(r1, 8, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15377) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_08(s:ints) -> ints =
  let s1 = put_alpha_lines(s, a_base(), 3) in
  let s2 = w8(s1, b_base(), 97, 10, 88, 10, 98, 10, 99, 10) in
  __l_39(diff_and_rt(s2, 6, 8, 1, 32));

fn __l_40(r1:ints) -> ints =
  rec(r1, 9, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15377) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_09(s:ints) -> ints =
  let s1 = put_alpha_lines(s, a_base(), 3) in
  let s2 = w8(s1, b_base(), 97, 10, 98, 10, 99, 10, 88, 10) in
  __l_40(diff_and_rt(s2, 6, 8, 1, 32));

fn __l_41(r1:ints) -> ints =
  rec(r1, 10, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15376) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_10(s:ints) -> ints =
  let s1 = put_alpha_lines(s, a_base(), 3) in
  let s2 = w4(s1, b_base(), 98, 10, 99, 10) in
  __l_41(diff_and_rt(s2, 6, 4, 1, 32));

fn __l_42(r1:ints) -> ints =
  rec(r1, 11, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15376) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_11(s:ints) -> ints =
  let s1 = put_alpha_lines(s, a_base(), 3) in
  let s2 = w4(s1, b_base(), 97, 10, 99, 10) in
  __l_42(diff_and_rt(s2, 6, 4, 1, 32));

fn __l_43(r1:ints) -> ints =
  rec(r1, 12, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15376) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_12(s:ints) -> ints =
  let s1 = put_alpha_lines(s, a_base(), 3) in
  let s2 = w4(s1, b_base(), 97, 10, 98, 10) in
  __l_43(diff_and_rt(s2, 6, 4, 1, 32));

fn __l_44(r1:ints) -> ints =
  rec(r1, 13, (r(r1, 15360) == 0 && r(r1, 15369) == 2 && r(r1, 15376) == 1 && r(r1, 15377) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_13(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 3), b_base(), 3) in
  let s2 = w(s1, b_base() + 2, 66) in
  __l_44(diff_and_rt(s2, 6, 6, 3, 32));

fn __l_45(r1:ints) -> ints =
  rec(r1, 14, (r(r1, 15360) == 0 && r(r1, 15369) == 4 && r(r1, 15376) == 2 && r(r1, 15377) == 2 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_14(s:ints) -> ints =
  let s1 = w4(w4(s, a_base(), 97, 10, 98, 10), b_base(), 99, 10, 100, 10) in
  __l_45(diff_and_rt(s1, 4, 4, 3, 32));

// ---------------------------------------------------------------------------
// Group 3: Multi-hunk & context grouping (checks 15..22)
// ---------------------------------------------------------------------------
fn __l_46(r1:ints) -> ints =
  rec(r1, 15, (r(r1, 15360) == 0 && r(r1, 15373) == 2 && r(r1, 15369) == 4 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_15(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 12), b_base(), 12) in
  let s2 = w(w(s1, b_base() + 2, 66), b_base() + 20, 75) in
  __l_46(diff_and_rt(s2, 24, 24, 1, 32));

fn __l_47(r1:ints) -> ints =
  rec(r1, 16, (r(r1, 15360) == 0 && r(r1, 15373) == 2 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_16(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 12), b_base(), 12) in
  let s2 = w(w(s1, b_base() + 2, 66), b_base() + 20, 75) in
  __l_47(diff_and_rt(s2, 24, 24, 0, 32));

fn __l_48(r1:ints) -> ints =
  rec(r1, 17, (r(r1, 15360) == 0 && r(r1, 15373) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_17(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 10), b_base(), 10) in
  let s2 = w(w(s1, b_base() + 4, 67), b_base() + 10, 70) in
  __l_48(diff_and_rt(s2, 20, 20, 2, 32));

fn __l_49(r1:ints) -> ints =
  rec(r1, 18, (r(r1, 15360) == 0 && r(r1, 15373) == 2 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_18(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 10), b_base(), 10) in
  let s2 = w(w(s1, b_base() + 4, 67), b_base() + 10, 70) in
  __l_49(diff_and_rt(s2, 20, 20, 0, 32));

fn __l_50(r1:ints) -> ints =
  rec(r1, 19, (r(r1, 15360) == 0 && r(r1, 15373) == 2 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_19(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 12), b_base(), 12) in
  let s2 = w(w(s1, b_base(), 65), b_base() + 22, 76) in
  __l_50(diff_and_rt(s2, 24, 24, 3, 32));

fn __l_51(r1:ints) -> ints =
  rec(r1, 20, (r(r1, 15360) == 0 && r(r1, 15373) == 3 && r(r1, 15369) == 6 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_20(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 18), b_base(), 18) in
  let s2 = w(w(w(s1, b_base() + 2, 66), b_base() + 16, 73), b_base() + 30, 80) in
  __l_51(diff_and_rt(s2, 36, 36, 1, 32));

fn __l_52(r1:ints) -> ints =
  rec(r1, 21, (r(r1, 15360) == 0 && r(r1, 15369) == 4 && r(r1, 15378) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_21(s:ints) -> ints =
  let s1 = w8(s, a_base(), 97, 10, 98, 10, 99, 10, 0, 0) in
  let s2 = w8(s1, b_base(), 99, 10, 98, 10, 97, 10, 0, 0) in
  __l_52(diff_and_rt(s2, 6, 6, 3, 32));

fn __l_53(r1:ints) -> ints =
  rec(r1, 22, (r(r1, 15360) == 0 && r(r1, 15369) == 2 && r(r1, 15378) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_22(s:ints) -> ints =
  let s1 = w4(w4(s, a_base(), 97, 10, 98, 10), b_base(), 98, 10, 97, 10) in
  __l_53(diff_and_rt(s1, 4, 4, 3, 32));

// ---------------------------------------------------------------------------
// Group 4: EOF newline boundary cases (checks 23..28)
// ---------------------------------------------------------------------------
fn __l_54(r1:ints) -> ints =
  rec(r1, 23, (r(r1, 15360) == 0 && r(r1, 15365) == 0 && r(r1, 15366) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_23(s:ints) -> ints =
  let s1 = w4(s, a_base(), 97, 10, 98, 10) in
  let s2 = w(w(w(s1, b_base(), 97), b_base() + 1, 10), b_base() + 2, 98) in
  __l_54(diff_and_rt(s2, 4, 3, 3, 32));

fn __l_55(r1:ints) -> ints =
  rec(r1, 24, (r(r1, 15360) == 0 && r(r1, 15365) == 1 && r(r1, 15366) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_24(s:ints) -> ints =
  let s1 = w(w(w(s, a_base(), 97), a_base() + 1, 10), a_base() + 2, 98) in
  let s2 = w4(s1, b_base(), 97, 10, 98, 10) in
  __l_55(diff_and_rt(s2, 3, 4, 3, 32));

fn __l_56(r1:ints) -> ints =
  rec(r1, 25, (r(r1, 15360) == 0 && r(r1, 15365) == 1 && r(r1, 15366) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_25(s:ints) -> ints =
  let s1 = w(w(s, a_base(), 97), b_base(), 66) in
  __l_56(diff_and_rt(s1, 1, 1, 3, 32));

fn __l_57(r1:ints) -> ints =
  rec(r1, 26, (r(r1, 15360) == 0 && r(r1, 15365) == 1 && r(r1, 15366) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_26(s:ints) -> ints =
  let s1 = w(s, a_base(), 97) in
  let s2 = w4(s1, b_base(), 97, 10, 98, 10) in
  __l_57(diff_and_rt(s2, 1, 4, 3, 32));

fn __l_58(r1:ints) -> ints =
  rec(r1, 27, (r(r1, 15360) == 0 && r(r1, 15365) == 1 && r(r1, 15366) == 0 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_27(s:ints) -> ints =
  let s1 = w(w(w(s, a_base(), 97), a_base() + 1, 10), a_base() + 2, 98) in
  let s2 = w(w(s1, b_base(), 97), b_base() + 1, 10) in
  __l_58(diff_and_rt(s2, 3, 2, 3, 32));

fn __l_59(r1:ints) -> ints =
  rec(r1, 28, (r(r1, 15360) == 0 && r(r1, 15369) == 1 && r(r1, 15377) == 1 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_28(s:ints) -> ints =
  let s1 = w4(s, a_base(), 97, 10, 98, 10) in
  let s2 = w(w(w4(s1, b_base(), 97, 10, 10, 98), b_base() + 4, 10), b_base() + 5, 0) in
  __l_59(diff_and_rt(s2, 4, 5, 3, 32));

// ---------------------------------------------------------------------------
// Group 5: Unified diff format & header checks (checks 29..32)
// ---------------------------------------------------------------------------
fn __l_60(r1:ints) -> ints =
  let ok = (r(r1, 15360) == 0 && b(r1, diff_base()) == 45 && b(r1, diff_base() + 1) == 45 &&
            b(r1, diff_base() + 2) == 45 && b(r1, diff_base() + 4) == 97 &&
            b(r1, diff_base() + 12) == 43 && b(r1, diff_base() + 13) == 43 &&
            b(r1, diff_base() + 14) == 43 && b(r1, diff_base() + 16) == 98 &&
            b(r1, diff_base() + 24) == 64 && b(r1, diff_base() + 25) == 64) ?
  1 :
  0 in
  rec(r1, 29, ok);
fn chk_29(s:ints) -> ints =
  let s1 = w(w(s, a_base(), 97), b_base(), 98) in
  __l_60(diff_and_rt(s1, 1, 1, 3, 32));

fn __l_61(r1:ints) -> ints =
  let ok = (r(r1, 15360) == 0 && b(r1, diff_base() + 28) == 49 && b(r1, diff_base() + 29) == 53 &&
            b(r1, diff_base() + 30) == 44 && b(r1, diff_base() + 31) == 51 && r(r1, 15375) == 1) ?
  1 :
  0 in
  rec(r1, 30, ok);
fn chk_30(s:ints) -> ints =
  let s1 = put_alpha_lines(put_alpha_lines(s, a_base(), 20), b_base(), 20) in
  let s2 = w(s1, b_base() + 30, 88) in
  __l_61(diff_and_rt(s2, 40, 40, 1, 32));

fn __l_62(r1:ints) -> ints =
  rec(r1, 31, (r(r1, 15360) == 0 && r(r1, 15369) == 2 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_31(s:ints) -> ints =
  let s1 = w8(s, a_base(), 97, 13, 10, 98, 13, 10, 0, 0) in
  let s2 = w8(s1, b_base(), 97, 13, 10, 66, 13, 10, 0, 0) in
  __l_62(diff_and_rt(s2, 6, 6, 3, 32));

fn __l_63(r1:ints) -> ints =
  rec(r1, 32, (r(r1, 15360) == 0 && r(r1, 15369) == 2 && r(r1, 15375) == 1) ? 1 : 0);
fn chk_32(s:ints) -> ints =
  let s1 = w8(s, a_base(), 104, 101, 108, 108, 111, 32, 119, 111) in
  let s2 = w4(s1, a_base() + 8, 114, 108, 100, 10) in
  let s3 = w8(s2, b_base(), 104, 101, 108, 108, 111, 32, 103, 115) in
  let s4 = w4(s3, b_base() + 8, 114, 108, 100, 10) in
  __l_63(diff_and_rt(s4, 12, 12, 3, 32));

// ---------------------------------------------------------------------------
// Group 6: Negative / limit / fail-closed guards (checks 33..40)
// ---------------------------------------------------------------------------
fn __l_64(r1:ints) -> ints =
  rec(r1, 33, r(r1, 15360) == 2 ? 1 : 0);
fn chk_33(s:ints) -> ints =
  let s1 = w4(w4(s, a_base(), 97, 10, 98, 10), b_base(), 99, 10, 100, 10) in
  __l_64(myers_diff(s1, 4, 4, 3, 2));

fn __l_65(r1:ints) -> ints =
  rec(r1, 34, r(r1, 15360) == 2 ? 1 : 0);
fn chk_34(s:ints) -> ints =
  __l_65(myers_diff(s, 0, 0, 3, 33));

fn __l_66(r1:ints) -> ints =
  rec(r1, 35, r(r1, 15360) == 1 ? 1 : 0);
fn chk_35(s:ints) -> ints =
  let s1 = iterate(put_digits_step, 65, s, a_base(), 48) in
  __l_66(myers_diff(s1, 130, 0, 3, 32));

fn __l_67(r1:ints) -> ints =
  rec(r1, 36, r(r1, 15360) == 1 ? 1 : 0);
fn chk_36(s:ints) -> ints =
  let s1 = iterate(put_digits_step, 65, s, b_base(), 48) in
  __l_67(myers_diff(s1, 0, 130, 3, 32));

fn __l_68(r1:ints) -> ints =
  rec(r1, 37, r(r1, 15360) == 4 ? 1 : 0);
fn chk_37(s:ints) -> ints =
  __l_68(myers_diff(s, 0, 0, 0 - 1, 32));

fn __l_69(r1:ints) -> ints =
  rec(r1, 38, r(r1, 15360) == 3 ? 1 : 0);
fn chk_38(s:ints) -> ints =
  __l_69(myers_diff(s, 513, 0, 3, 32));

fn __l_70(r1:ints) -> ints =
  rec(r1, 39, r(r1, 15360) == 3 ? 1 : 0);
fn chk_39(s:ints) -> ints =
  __l_70(myers_diff(s, 0, 513, 3, 32));

fn __l_71(r1:ints) -> ints =
  rec(r1, 40, (r(r1, 15360) == 0 && r(r1, 15375) == 0) ? 1 : 0);
fn __l_72(s2:ints) -> ints =
  let s3 = w(s2, diff_base() + r(s2, 15372) - 2, 90) in
  __l_71(verify_roundtrip(s3));
fn chk_40(s:ints) -> ints =
  let s1 = w4(w4(s, a_base(), 97, 10, 98, 10), b_base(), 97, 10, 66, 10) in
  __l_72(myers_diff(s1, 4, 4, 3, 32));

// ---------------------------------------------------------------------------
// Driver & summary
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_g1(s:ints) -> ints =
  chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))));
fn run_g2(s:ints) -> ints =
  chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(s))))))));
fn run_g3(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s))))))));
fn run_g4(s:ints) -> ints =
  chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))));
fn run_g5(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(s))));
fn run_g6(s:ints) -> ints =
  chk_40(chk_39(chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(s))))))));

fn __l_73(s3:ints) -> ints =
  let empty_ok = r(s3, 15420) == 6 ?
  1 :
  0 in
  let core_ok = r(s3, 15421) == 26 ?
  1 :
  0 in
  let neg_ok = r(s3, 15422) == 8 ?
  1 :
  0 in
  let overall = (r(s3, 15873) == 40 && r(s3, 15874) == 40 && empty_ok == 1 && core_ok == 1 && neg_ok == 1) ?
  1 :
  0 in
  w(w(w(w(w(s3, 15872, overall), 15876, empty_ok), 15877, core_ok), 15878, neg_ok), 15879, 1297695814);
fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 6, w(s, 15420, 0), 15880, 15420) in
  let s2 = iterate(sum_range_step, 26, w(s1, 15421, 0), 15886, 15421) in
  __l_73(iterate(sum_range_step, 8, w(s2, 15422, 0), 15912, 15422));

fn main(s:ints) -> ints =
  finish(run_g6(run_g5(run_g4(run_g3(run_g2(run_g1(zero_range(s, 15872, 64))))))));
