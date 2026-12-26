// Pure-GS zero-libc strict IEEE 1364 VCD (Value Change Dump) ASCII waveform
// header parser and security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero reserved words, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);
fn pb(s:ints, o:int, v:int) -> ints = w(s, 2000 + o, v);

// State slots s[0..15]:
//  0: mode (0=SKIP_WS, 1=READ_TOK, 2=PROCESS_TOK,
//           24=GEN_VARS, 25=GEN_SCOPES, 26=CASE_DONE, 27=LOAD_CASE, 28=ALL_DONE)
//  1: pos (byte offset in s[2000..])
//  2: blk (0=NONE, 1=DATE, 2=VERSION, 3=COMMENT, 4=TIMESCALE,
//          5=SCOPE, 6=VAR, 7=UPSCOPE, 8=ENDDEFS)
//  3: blk_tok (token index inside current block, 0-based)
//  4: depth (0..8)
//  5: tlen (current token length in s[3000..])
//  6: has_ts (0/1)
//  7: var_cnt (0..32)
//  8: err (0=OK, 1..13)
//  9: cur_case_id (0..41)
// 10: buf_len
// 11: gen_rem
// 12: ts_num_ok (0/1)
// 13: write_pos (loader cursor)
// 14: gen_mode (0=nested_scopes_only, 1=vars_only)
//
// Token buffer: s[3000..3063]
// Seen var ID hashes (max 32): s[4000..4031]
// Results summary: s[7936..7943] = (1, 42, pass, fail, 1, 1, 1, MAGIC)
// Per-case flags: s[7944..7985] (1=PASS, 0=FAIL)
// Per-case got error code: s[7986..8027]

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

fn tc(s:ints, k:int) -> int = r(s, 3000 + k);
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_bad_ch(c:int) -> int = (c >= 127 || (c < 32 && is_ws(c) == 0)) ? 1 : 0;

// Token matchers (current token at s[3000..], length tl)
fn eq2(s:ints, tl:int, a:int, b:int) -> int =
  (tl == 2 && tc(s, 0) == a && tc(s, 1) == b) ? 1 : 0;
fn eq3(s:ints, tl:int, a:int, b:int, c:int) -> int =
  (tl == 3 && tc(s, 0) == a && tc(s, 1) == b && tc(s, 2) == c) ? 1 : 0;
fn eq4(s:ints, tl:int, a:int, b:int, c:int, d:int) -> int =
  (tl == 4 && tc(s, 0) == a && tc(s, 1) == b && tc(s, 2) == c && tc(s, 3) == d) ? 1 : 0;
fn eq5(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (tl == 5 && tc(s, 0) == a && tc(s, 1) == b && tc(s, 2) == c && tc(s, 3) == d && tc(s, 4) == e) ? 1 : 0;
fn eq6(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (tl == 6 && tc(s, 0) == a && tc(s, 1) == b && tc(s, 2) == c && tc(s, 3) == d && tc(s, 4) == e && tc(s, 5) == f) ? 1 : 0;
fn eq8(s:ints, tl:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  (tl == 8 && tc(s, 0) == a && tc(s, 1) == b && tc(s, 2) == c && tc(s, 3) == d && tc(s, 4) == e && tc(s, 5) == f && tc(s, 6) == g && tc(s, 7) == h) ? 1 : 0;

// "$timescale" (10 chars)
fn is_kw_timescale(s:ints, tl:int) -> int =
  (tl == 10 && tc(s, 0) == 36 && tc(s, 1) == 116 && tc(s, 2) == 105 && tc(s, 3) == 109
   && tc(s, 4) == 101 && tc(s, 5) == 115 && tc(s, 6) == 99 && tc(s, 7) == 97
   && tc(s, 8) == 108 && tc(s, 9) == 101) ? 1 : 0;

// "$enddefinitions" (15 chars)
fn is_kw_enddefs(s:ints, tl:int) -> int =
  (tl == 15 && tc(s, 0) == 36 && tc(s, 1) == 101 && tc(s, 2) == 110 && tc(s, 3) == 100
   && tc(s, 4) == 100 && tc(s, 5) == 101 && tc(s, 6) == 102 && tc(s, 7) == 105
   && tc(s, 8) == 110 && tc(s, 9) == 105 && tc(s, 10) == 116 && tc(s, 11) == 105
   && tc(s, 12) == 111 && tc(s, 13) == 110 && tc(s, 14) == 115) ? 1 : 0;

fn is_end(s:ints, tl:int) -> int = eq4(s, tl, 36, 101, 110, 100); // "$end"
fn is_kw_date(s:ints, tl:int) -> int = eq5(s, tl, 36, 100, 97, 116, 101); // "$date"
fn is_kw_version(s:ints, tl:int) -> int = eq8(s, tl, 36, 118, 101, 114, 115, 105, 111, 110); // "$version"
fn is_kw_comment(s:ints, tl:int) -> int = eq8(s, tl, 36, 99, 111, 109, 109, 101, 110, 116); // "$comment"
fn is_kw_scope(s:ints, tl:int) -> int = eq6(s, tl, 36, 115, 99, 111, 112, 101); // "$scope"
fn is_kw_var(s:ints, tl:int) -> int = eq4(s, tl, 36, 118, 97, 114); // "$var"
fn is_kw_upscope(s:ints, tl:int) -> int = eq8(s, tl, 36, 117, 112, 115, 99, 111, 112, 101); // "$upscope"

fn is_ts_num(s:ints, tl:int) -> int =
  (eq3(s, tl, 49, 48, 48) == 1 || eq2(s, tl, 49, 48) == 1 || (tl == 1 && tc(s, 0) == 49)) ? 1 : 0;

fn is_ts_unit(s:ints, tl:int) -> int =
  ((tl == 1 && tc(s, 0) == 115)
   || eq2(s, tl, 109, 115) == 1
   || eq2(s, tl, 117, 115) == 1
   || eq2(s, tl, 110, 115) == 1
   || eq2(s, tl, 112, 115) == 1
   || eq2(s, tl, 102, 115) == 1) ? 1 : 0;

fn dv(c:int) -> int = (c >= 48 && c <= 57) ? (c - 48) : -1;

// Parse decimal width 1 <= w <= 1024 (returns -1 on invalid)
fn parse_width_1024(s:ints, tl:int) -> int =
  (tl <= 0 || tl > 4) ? -1
  : (tc(s, 0) == 48) ? -1
  : (let d0 = dv(tc(s, 0)) in
     (d0 < 0) ? -1
     : (tl == 1) ? d0
     : (let d1 = dv(tc(s, 1)) in
        (d1 < 0) ? -1
        : (tl == 2) ? (d0 * 10 + d1)
        : (let d2 = dv(tc(s, 2)) in
           (d2 < 0) ? -1
           : (tl == 3) ? (d0 * 100 + d1 * 10 + d2)
           : (let d3 = dv(tc(s, 3)) in
              (d3 < 0) ? -1
              : (let v = d0 * 1000 + d1 * 100 + d2 * 10 + d3 in
                 (v >= 1 && v <= 1024) ? v : -1)))));

// Simple collision-free hash for up to 4-char VCD IDs (positive int)
fn id_hash(s:ints, tl:int) -> int =
  let c0 = (tl >= 1) ? tc(s, 0) : 0 in
  let c1 = (tl >= 2) ? tc(s, 1) : 0 in
  let c2 = (tl >= 3) ? tc(s, 2) : 0 in
  let c3 = (tl >= 4) ? tc(s, 3) : 0 in
  c0 + c1 * 128 + c2 * 16384 + c3 * 2097152 + tl * 1;

// Check if hash h already in s[4000..4000+cnt-1] (unrolled for max 32, zero nested loop)
fn eq_slot(s:ints, i:int, cnt:int, h:int) -> int =
  (i < cnt && r(s, 4000 + i) == h) ? 1 : 0;

fn id_seen(s:ints, cnt:int, h:int) -> int =
  (eq_slot(s, 0, cnt, h) + eq_slot(s, 1, cnt, h) + eq_slot(s, 2, cnt, h) + eq_slot(s, 3, cnt, h)
   + eq_slot(s, 4, cnt, h) + eq_slot(s, 5, cnt, h) + eq_slot(s, 6, cnt, h) + eq_slot(s, 7, cnt, h)
   + eq_slot(s, 8, cnt, h) + eq_slot(s, 9, cnt, h) + eq_slot(s, 10, cnt, h) + eq_slot(s, 11, cnt, h)
   + eq_slot(s, 12, cnt, h) + eq_slot(s, 13, cnt, h) + eq_slot(s, 14, cnt, h) + eq_slot(s, 15, cnt, h)
   + eq_slot(s, 16, cnt, h) + eq_slot(s, 17, cnt, h) + eq_slot(s, 18, cnt, h) + eq_slot(s, 19, cnt, h)
   + eq_slot(s, 20, cnt, h) + eq_slot(s, 21, cnt, h) + eq_slot(s, 22, cnt, h) + eq_slot(s, 23, cnt, h)
   + eq_slot(s, 24, cnt, h) + eq_slot(s, 25, cnt, h) + eq_slot(s, 26, cnt, h) + eq_slot(s, 27, cnt, h)
   + eq_slot(s, 28, cnt, h) + eq_slot(s, 29, cnt, h) + eq_slot(s, 30, cnt, h) + eq_slot(s, 31, cnt, h)) > 0 ? 1 : 0;

fn next_tok(s:ints) -> ints = w(w(s, 5, 0), 0, 0);

// Handle block open when blk == 0
fn open_blk(s:ints, tl:int) -> ints =
  let has_ts = r(s, 6) in
  let depth = r(s, 4) in
  (is_end(s, tl) == 1) ? fail(s, 3)
  : (is_kw_date(s, tl) == 1) ? next_tok(w(w(s, 2, 1), 3, 0))
  : (is_kw_version(s, tl) == 1) ? next_tok(w(w(s, 2, 2), 3, 0))
  : (is_kw_comment(s, tl) == 1) ? next_tok(w(w(s, 2, 3), 3, 0))
  : (is_kw_timescale(s, tl) == 1)
    ? ((has_ts == 1) ? fail(s, 6) : next_tok(w(w(w(s, 2, 4), 3, 0), 12, 0)))
  : (is_kw_scope(s, tl) == 1)
    ? ((depth >= 8) ? fail(s, 7) : next_tok(w(w(w(s, 2, 5), 3, 0), 4, depth + 1)))
  : (is_kw_var(s, tl) == 1)
    ? ((r(s, 7) >= 32) ? fail(s, 11) : next_tok(w(w(s, 2, 6), 3, 0)))
  : (is_kw_upscope(s, tl) == 1)
    ? ((depth <= 0) ? fail(s, 8) : next_tok(w(w(w(s, 2, 7), 3, 0), 4, depth - 1)))
  : (is_kw_enddefs(s, tl) == 1)
    ? next_tok(w(w(s, 2, 8), 3, 0))
  : (tc(s, 0) == 36) ? fail(s, 2)
  : fail(s, 3);

// Handle "$end" closing current block
fn close_blk(s:ints, blk:int, bt:int) -> ints =
  let depth = r(s, 4) in
  let vc = r(s, 7) in
  (blk == 1 || blk == 2 || blk == 3) ? next_tok(w(w(s, 2, 0), 3, 0))
  : (blk == 4) ? ((bt == 2 && r(s, 12) == 1) ? next_tok(w(w(w(s, 2, 0), 3, 0), 6, 1)) : fail(s, 5))
  : (blk == 5) ? ((bt == 2) ? next_tok(w(w(s, 2, 0), 3, 0)) : fail(s, 7))
  : (blk == 6) ? ((bt == 4) ? next_tok(w(w(w(s, 2, 0), 3, 0), 7, vc + 1)) : fail(s, 9))
  : (blk == 7) ? ((bt == 0) ? next_tok(w(w(s, 2, 0), 3, 0)) : fail(s, 8))
  : (blk == 8) ? ((bt != 0) ? fail(s, 12) : (depth != 0) ? fail(s, 13) : w(w(s, 8, 0), 0, 26))
  : fail(s, 3);

fn __l_var_id(s:ints, tl:int, bt:int) -> ints =
  let vc = r(s, 7) in
  let h = id_hash(s, tl) in
  (id_seen(s, vc, h) == 1) ? fail(s, 10)
  : next_tok(w(w(s, 4000 + vc, h), 3, bt + 1));

// Handle non-"$end" token inside an open block
fn body_tok(s:ints, blk:int, bt:int, tl:int) -> ints =
  (blk == 1 || blk == 2 || blk == 3) ? next_tok(w(s, 3, bt + 1))
  : (blk == 4)
    ? ((bt == 0) ? ((is_ts_num(s, tl) == 1) ? next_tok(w(w(s, 3, 1), 12, 1)) : fail(s, 5))
       : (bt == 1) ? ((is_ts_unit(s, tl) == 1) ? next_tok(w(s, 3, 2)) : fail(s, 5))
       : fail(s, 5))
  : (blk == 5) ? ((bt < 2) ? next_tok(w(s, 3, bt + 1)) : fail(s, 7))
  : (blk == 6)
    ? ((bt == 0) ? next_tok(w(s, 3, 1))
       : (bt == 1) ? ((parse_width_1024(s, tl) > 0) ? next_tok(w(s, 3, 2)) : fail(s, 9))
       : (bt == 2) ? __l_var_id(s, tl, bt)
       : (bt == 3) ? next_tok(w(s, 3, 4))
       : fail(s, 9))
  : (blk == 7) ? fail(s, 8)
  : (blk == 8) ? fail(s, 12)
  : fail(s, 3);

fn step_process_tok(s:ints) -> ints =
  let blk = r(s, 2) in
  let bt = r(s, 3) in
  let tl = r(s, 5) in
  (blk == 0) ? open_blk(s, tl)
  : (is_end(s, tl) == 1) ? close_blk(s, blk, bt)
  : body_tok(s, blk, bt, tl);

fn step_skip_ws2(s:ints) -> ints =
  let p = r(s, 1) in
  let blen = r(s, 10) in
  (p >= blen) ? fail(s, 4)
  : (let c = rb(s, p) in
     (is_bad_ch(c) == 1) ? fail(s, 1)
     : (is_ws(c) == 1) ? w(s, 1, p + 1)
     : w(w(w(w(s, 3000, c), 5, 1), 1, p + 1), 0, 1));

fn step_read_tok(s:ints) -> ints =
  let p = r(s, 1) in
  let blen = r(s, 10) in
  (p >= blen) ? w(s, 0, 2)
  : (let c = rb(s, p) in
     (is_bad_ch(c) == 1) ? fail(s, 1)
     : (is_ws(c) == 1) ? w(w(s, 1, p + 1), 0, 2)
     : (let tl = r(s, 5) in
        (tl >= 60) ? fail(s, 2)
        : w(w(w(s, 3000 + tl, c), 5, tl + 1), 1, p + 1)));

// ---- Case Builder Helpers ----
fn pc4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  pb(pb(pb(pb(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn e1(s:ints, a:int) -> ints =
  let p = r(s, 13) in w(pb(s, p, a), 13, p + 1);
fn e2(s:ints, a:int, b:int) -> ints =
  let p = r(s, 13) in w(pb(pb(s, p, a), p + 1, b), 13, p + 2);
fn e3(s:ints, a:int, b:int, c:int) -> ints =
  let p = r(s, 13) in w(pb(pb(pb(s, p, a), p + 1, b), p + 2, c), 13, p + 3);
fn e4(s:ints, a:int, b:int, c:int, d:int) -> ints =
  let p = r(s, 13) in w(pc4(s, p, a, b, c, d), 13, p + 4);
fn e5(s:ints, a:int, b:int, c:int, d:int, e:int) -> ints =
  let p = r(s, 13) in w(pb(pc4(s, p, a, b, c, d), p + 4, e), 13, p + 5);
fn e6(s:ints, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  let p = r(s, 13) in w(pb(pb(pc4(s, p, a, b, c, d), p + 4, e), p + 5, f), 13, p + 6);

fn e_sp(s:ints) -> ints = e1(s, 32);
fn e_end(s:ints) -> ints = e5(s, 36, 101, 110, 100, 32); // "$end "
fn e_ts_kw(s:ints) -> ints =
  e5(e6(s, 36, 116, 105, 109, 101, 115), 99, 97, 108, 101, 32); // "$timescale "
fn e_ed_kw(s:ints) -> ints =
  e4(e6(e6(s, 36, 101, 110, 100, 100, 101), 102, 105, 110, 105, 116, 105), 111, 110, 115, 32); // "$enddefinitions "
fn e_enddefs(s:ints) -> ints = e_end(e_ed_kw(s));
fn e_ts_1ns(s:ints) -> ints = e_end(e5(e_ts_kw(s), 49, 32, 110, 115, 32));
fn e_date(s:ints) -> ints = e_end(e2(e6(s, 36, 100, 97, 116, 101, 32), 120, 32));
fn e_ver(s:ints) -> ints = e_end(e5(e6(s, 36, 118, 101, 114, 115, 105), 111, 110, 32, 118, 32));
fn e_cmt(s:ints) -> ints = e_end(e5(e6(s, 36, 99, 111, 109, 109, 101), 110, 116, 32, 99, 32));
fn e_scope(s:ints) -> ints =
  e5(e6(s, 36, 115, 99, 111, 112, 101), 32, 109, 32, 116, 32); // "$scope m t "
fn e_scope_blk(s:ints) -> ints = e_end(e_scope(s));
fn e_upscope_blk(s:ints) -> ints =
  e_end(e3(e6(s, 36, 117, 112, 115, 99, 111), 112, 101, 32)); // "$upscope $end "
fn e_var_kw(s:ints) -> ints = e5(s, 36, 118, 97, 114, 32); // "$var "
fn e_var_1(s:ints, idc:int) -> ints =
  e_end(e5(e5(e_var_kw(s), 119, 32, 49, 32, idc), 32, 115, 32, 32, 32)); // "$var w 1 <id> s $end "

fn e_start(s:ints) -> ints =
  let len = r(s, 13) in
  w(w(w(w(w(w(w(w(w(s, 10, len), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0), 7, 0), 0, 0);

// Generator for 33 $var declarations (case 39)
fn step_gen_vars(s:ints) -> ints =
  let rem = r(s, 11) in
  (rem > 0) ? w(e_var_1(s, 33 + rem), 11, rem - 1)
  : e_start(e_enddefs(s));

// Case builders Group A (0..13 valid)
fn load_a(s:ints, cid:int) -> ints =
  (cid == 0) ? e_start(e_enddefs(e_ts_1ns(s)))
  : (cid == 1) ? e_start(e_enddefs(e_ts_1ns(e_cmt(e_ver(e_date(s))))))
  : (cid == 2) ? e_start(e_enddefs(e_end(e4(e_ts_kw(s), 49, 32, 115, 32))))
  : (cid == 3) ? e_start(e_enddefs(e_end(e6(e_ts_kw(s), 49, 48, 32, 109, 115, 32))))
  : (cid == 4) ? e_start(e_enddefs(e_end(e6(e1(e_ts_kw(s), 49), 48, 48, 32, 117, 115, 32))))
  : (cid == 5) ? e_start(e_enddefs(e_end(e5(e_ts_kw(s), 49, 32, 112, 115, 32))))
  : (cid == 6) ? e_start(e_enddefs(e_end(e6(e_ts_kw(s), 49, 48, 32, 102, 115, 32))))
  : (cid == 7) ? e_start(e_enddefs(e_upscope_blk(e_var_1(e_scope_blk(e_ts_1ns(s)), 33))))
  : (cid == 8) ? e_start(e_enddefs(e_upscope_blk(e_upscope_blk(e_upscope_blk(e_upscope_blk(e_upscope_blk(e_upscope_blk(e_upscope_blk(e_upscope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_ts_1ns(s)))))))))))))))))))
  : (cid == 9) ? e_start(e_enddefs(e_var_1(e_ts_1ns(s), 33)))
  : (cid == 10) ? e_start(e_enddefs(e_end(e6(e6(e_var_kw(e_ts_1ns(s)), 119, 32, 49, 48, 50, 52), 32, 33, 32, 115, 32, 32))))
  : (cid == 11) ? e_start(e_enddefs(e_var_1(e_var_1(e_var_1(e_ts_1ns(s), 33), 34), 35)))
  : (cid == 12) ? e_start(e_enddefs(e3(e_ts_1ns(s), 9, 13, 10)))
  : e_start(e4(e_enddefs(e_ts_1ns(s)), 35, 48, 10, 49)); // trailing dump data

// Case builders Group B (14..27 framing/keyword/block/timescale)
fn load_b(s:ints, cid:int) -> ints =
  (cid == 14) ? e_start(e_enddefs(e1(e_ts_1ns(s), 0))) // NUL -> err 1
  : (cid == 15) ? e_start(e_enddefs(e1(e_ts_1ns(s), 7))) // BEL -> err 1
  : (cid == 16) ? e_start(e_enddefs(e1(e_ts_1ns(s), 128))) // high byte -> err 1
  : (cid == 17) ? e_start(e_enddefs(e1(e_ts_1ns(s), 127))) // DEL -> err 1
  : (cid == 18) ? e_start(e_enddefs(e6(s, 36, 98, 111, 103, 117, 115))) // $bogus -> err 2
  : (cid == 19) ? e_start(e_enddefs(e4(e6(s, 36, 100, 117, 109, 112, 118), 97, 114, 115, 32))) // $dumpvars -> err 2
  : (cid == 20) ? e_start(e_enddefs(e4(s, 102, 111, 111, 32))) // stray foo -> err 3
  : (cid == 21) ? e_start(e_enddefs(e_end(s))) // stray $end -> err 3
  : (cid == 22) ? e_start(e_ts_1ns(s)) // missing $enddefinitions -> err 4
  : (cid == 23) ? e_start(e3(e6(e_ts_1ns(s), 36, 99, 111, 109, 109, 101), 110, 116, 32)) // unclosed $comment -> err 4
  : (cid == 24) ? e_start(e_scope(e_ts_1ns(s))) // unclosed $scope -> err 4
  : (cid == 25) ? e_start(e_var_kw(e_ts_1ns(s))) // unclosed $var -> err 4
  : (cid == 26) ? e_start(e_enddefs(e_end(e5(e_ts_kw(s), 53, 32, 110, 115, 32)))) // 5 ns -> err 5
  : e_start(e_enddefs(e_end(e5(e_ts_kw(s), 49, 32, 120, 115, 32)))); // 1 xs -> err 5

// Case builders Group C (28..41 scope/timescale/var/anti-bomb)
fn load_c(s:ints, cid:int) -> ints =
  (cid == 28) ? e_start(e_enddefs(e_end(e3(e5(e_ts_kw(s), 49, 48, 48, 48, 32), 110, 115, 32)))) // 1000 ns -> err 5
  : (cid == 29) ? e_start(e_enddefs(e_end(e2(e_ts_kw(s), 49, 32)))) // missing unit -> err 5
  : (cid == 30) ? e_start(e_enddefs(e_ts_1ns(e_ts_1ns(s)))) // dup timescale -> err 6
  : (cid == 31) ? e_start(e_enddefs(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_scope_blk(e_ts_1ns(s)))))))))))) // depth 9 -> err 7
  : (cid == 32) ? e_start(e_enddefs(e_end(e3(e6(s, 36, 115, 99, 111, 112, 101), 32, 109, 32)))) // scope missing name -> err 7
  : (cid == 33) ? e_start(e_enddefs(e_upscope_blk(e_ts_1ns(s)))) // orphan upscope -> err 8
  : (cid == 34) ? e_start(e_enddefs(e_end(e5(e6(s, 36, 117, 112, 115, 99, 111), 112, 101, 32, 120, 32)))) // upscope extra tok -> err 8
  : (cid == 35) ? e_start(e_enddefs(e_end(e6(e5(e_var_kw(e_ts_1ns(s)), 119, 32, 48, 32, 33), 32, 115, 32, 32, 32, 32)))) // width 0 -> err 9
  : (cid == 36) ? e_start(e_enddefs(e_end(e6(e6(e_var_kw(e_ts_1ns(s)), 119, 32, 49, 48, 50, 53), 32, 33, 32, 115, 32, 32)))) // width 1025 -> err 9
  : (cid == 37) ? e_start(e_enddefs(e_end(e6(e6(e_var_kw(e_ts_1ns(s)), 119, 32, 97, 98, 99, 32), 33, 32, 115, 32, 32, 32)))) // width abc -> err 9
  : (cid == 38) ? e_start(e_enddefs(e_var_1(e_var_1(e_ts_1ns(s), 33), 33))) // dup id -> err 10
  : (cid == 39) ? w(w(e_ts_1ns(s), 11, 33), 0, 24) // 33 vars -> err 11
  : (cid == 40) ? e_start(e_enddefs(e_scope_blk(e_ts_1ns(s)))) // unbalanced scope -> err 13
  : e_start(e_end(e2(e_ed_kw(e_ts_1ns(s)), 120, 32))); // enddefs extra tok -> err 12

fn expected_err(cid:int) -> int =
  (cid <= 13) ? 0
  : (cid <= 17) ? 1
  : (cid <= 19) ? 2
  : (cid <= 21) ? 3
  : (cid <= 25) ? 4
  : (cid <= 29) ? 5
  : (cid == 30) ? 6
  : (cid <= 32) ? 7
  : (cid <= 34) ? 8
  : (cid <= 37) ? 9
  : (cid == 38) ? 10
  : (cid == 39) ? 11
  : (cid == 40) ? 13
  : 12;

fn __l_dispatch_load(s0:ints, cid:int) -> ints =
  (cid < 14) ? load_a(s0, cid)
  : (cid < 28) ? load_b(s0, cid)
  : load_c(s0, cid);

fn step_load(s:ints) -> ints =
  let cid = r(s, 9) in
  (cid >= 42) ? w(s, 0, 28)
  : __l_dispatch_load(w(w(s, 13, 0), 8, 0), cid);

fn step_case_done(s:ints) -> ints =
  let cid = r(s, 9) in
  let got = r(s, 8) in
  let exp = expected_err(cid) in
  let ok = (got == exp) ? 1 : 0 in
  let pc = r(s, 7938) + ok in
  let fc = r(s, 7939) + (1 - ok) in
  w(w(w(w(w(w(s, 7944 + cid, ok), 7986 + cid, got), 7938, pc), 7939, fc), 9, cid + 1), 0, 27);

fn step(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? step_load(s)
  : (m == 26) ? step_case_done(s)
  : (m == 24) ? step_gen_vars(s)
  : (m == 0) ? step_skip_ws2(s)
  : (m == 1) ? step_read_tok(s)
  : (m == 2) ? step_process_tok(s)
  : s;

fn init_and_run(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(s, 7936, 1), 7937, 42), 7938, 0), 7939, 0), 7940, 1), 7941, 1), 7942, 1), 7943, 1447249457) in
  let s2 = w(w(s1, 9, 0), 0, 27) in
  iterate(step, 50000, s2);

fn main(s:ints) -> ints = init_and_run(s);
