// Structured logfmt key=value log line framing & escaping validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x4C464D54 ("LFMT" = 1279675732), 44 self-test vectors.

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);
fn is_sp(c:int) -> int = ((c == 32) || (c == 9)) ? 1 : 0;
fn is_pr(c:int) -> int = ((c >= 33) && (c <= 126)) ? 1 : 0;
fn is_qpr(c:int) -> int = (((c >= 32) && (c <= 126)) || (c == 9)) ? 1 : 0;

fn match_slot(s:ints, slot:int, cnt:int, tl:int, h1:int, h2:int, h3:int) -> int =
  ((slot < cnt) && (b_at(s, 7500 + slot) == tl) && (b_at(s, 7520 + slot) == h1) && (b_at(s, 7540 + slot) == h2) && (b_at(s, 7560 + slot) == h3)) ? 1 : 0;
fn is_dup(s:ints, cnt:int, tl:int, h1:int, h2:int, h3:int) -> int =
  ((match_slot(s, 0, cnt, tl, h1, h2, h3) + match_slot(s, 1, cnt, tl, h1, h2, h3) + match_slot(s, 2, cnt, tl, h1, h2, h3) + match_slot(s, 3, cnt, tl, h1, h2, h3) + match_slot(s, 4, cnt, tl, h1, h2, h3) + match_slot(s, 5, cnt, tl, h1, h2, h3) + match_slot(s, 6, cnt, tl, h1, h2, h3) + match_slot(s, 7, cnt, tl, h1, h2, h3) + match_slot(s, 8, cnt, tl, h1, h2, h3) + match_slot(s, 9, cnt, tl, h1, h2, h3) + match_slot(s, 10, cnt, tl, h1, h2, h3) + match_slot(s, 11, cnt, tl, h1, h2, h3)) > 0) ? 1 : 0;

fn wr_slot(s:ints, k:int, en:int, cnt:int, tl:int, h1:int, h2:int, h3:int) -> ints =
  let o0 = b_at(s, 7500 + k) in
  let o1 = b_at(s, 7520 + k) in
  let o2 = b_at(s, 7540 + k) in
  let o3 = b_at(s, 7560 + k) in
  let hit = ((en == 1) && (cnt == k)) ? 1 : 0 in
  let s0 = ints_set(s, 7500 + k, (hit == 1) ? tl : o0) in
  let s1 = ints_set(s0, 7520 + k, (hit == 1) ? h1 : o1) in
  let s2 = ints_set(s1, 7540 + k, (hit == 1) ? h2 : o2) in
  ints_set(s2, 7560 + k, (hit == 1) ? h3 : o3);

fn wr_all_slots(s:ints, en:int, cnt:int, tl:int, h1:int, h2:int, h3:int) -> ints =
  let w0 = wr_slot(s, 0, en, cnt, tl, h1, h2, h3) in
  let w1 = wr_slot(w0, 1, en, cnt, tl, h1, h2, h3) in
  let w2 = wr_slot(w1, 2, en, cnt, tl, h1, h2, h3) in
  let w3 = wr_slot(w2, 3, en, cnt, tl, h1, h2, h3) in
  let w4 = wr_slot(w3, 4, en, cnt, tl, h1, h2, h3) in
  let w5 = wr_slot(w4, 5, en, cnt, tl, h1, h2, h3) in
  let w6 = wr_slot(w5, 6, en, cnt, tl, h1, h2, h3) in
  let w7 = wr_slot(w6, 7, en, cnt, tl, h1, h2, h3) in
  let w8 = wr_slot(w7, 8, en, cnt, tl, h1, h2, h3) in
  let w9 = wr_slot(w8, 9, en, cnt, tl, h1, h2, h3) in
  let w10 = wr_slot(w9, 10, en, cnt, tl, h1, h2, h3) in
  wr_slot(w10, 11, en, cnt, tl, h1, h2, h3);

fn init_state(s:ints) -> ints =
  let s0 = ints_set(s, 7900, 0) in
  let s1 = ints_set(s0, 7901, 0) in
  let s2 = ints_set(s1, 7902, 0) in
  let s3 = ints_set(s2, 7903, 0) in
  let s4 = ints_set(s3, 7904, 0) in
  let s5 = ints_set(s4, 7905, 0) in
  let s6 = ints_set(s5, 7906, 0) in
  let s7 = ints_set(s6, 7907, 0) in
  let s8 = ints_set(s7, 7908, 0) in
  let s9 = ints_set(s8, 7909, 0) in
  ints_set(s9, 7925, 0);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let b = b_at(s, i) in
  let err = b_at(s, 7900) in
  let st = b_at(s, 7901) in
  let klen = b_at(s, 7902) in
  let h1 = b_at(s, 7903) in
  let h2 = b_at(s, 7904) in
  let h3 = b_at(s, 7905) in
  let cnt = b_at(s, 7906) in
  let lines_c = b_at(s, 7907) in
  let tok_c = b_at(s, 7908) in
  let dup = is_dup(s, cnt, klen, h1, h2, h3) in
  let sp = is_sp(b) in
  let pr = is_pr(b) in
  let qpr = is_qpr(b) in
  let is_lf = (b == 10) ? 1 : 0 in
  let is_cr = (b == 13) ? 1 : 0 in
  let is_eol = ((is_lf == 1) || (is_cr == 1)) ? 1 : 0 in
  let is_eq = (b == 61) ? 1 : 0 in
  let is_q = (b == 34) ? 1 : 0 in
  let is_bs = (b == 92) ? 1 : 0 in
  let act = (err == 0) ? 1 : 0 in
  let s0 = ((act == 1) && (st == 0)) ? 1 : 0 in
  let s1 = ((act == 1) && (st == 1)) ? 1 : 0 in
  let s2 = ((act == 1) && (st == 2)) ? 1 : 0 in
  let s3 = ((act == 1) && (st == 3)) ? 1 : 0 in
  let s4 = ((act == 1) && (st == 4)) ? 1 : 0 in
  let s5 = ((act == 1) && (st == 5)) ? 1 : 0 in
  let s6 = ((act == 1) && (st == 6)) ? 1 : 0 in
  let s7 = ((act == 1) && (st == 7)) ? 1 : 0 in
  let kch = ((pr == 1) && (is_eq == 0) && (is_q == 0)) ? 1 : 0 in
  // state 0: between tokens
  let s0_err = ((sp == 0) && (is_eol == 0) && (kch == 0)) ? 1 : 0 in
  let s0_nst = (is_lf == 1) ? 0 : ((is_cr == 1) ? 6 : ((kch == 1) ? 1 : 0)) in
  // state 1: key
  let s1_end = ((is_eq == 1) || (sp == 1) || (is_eol == 1)) ? 1 : 0 in
  let s1_end_err = ((s1_end == 1) && ((dup == 1) || (cnt >= 12))) ? 1 : 0 in
  let s1_ch_err = ((s1_end == 0) && ((kch == 0) || (klen >= 64))) ? 1 : 0 in
  let s1_err = ((s1_end_err == 1) || (s1_ch_err == 1)) ? 1 : 0 in
  let s1_store = ((s1 == 1) && ((is_eq == 1) || (sp == 1)) && (s1_end_err == 0)) ? 1 : 0 in
  let s1_nst = (is_eq == 1) ? 2 : ((sp == 1) ? 0 : ((is_lf == 1) ? 0 : ((is_cr == 1) ? 6 : 1))) in
  // state 2: after =
  let s2_err = ((is_q == 0) && (sp == 0) && (is_eol == 0) && (kch == 0)) ? 1 : 0 in
  let s2_nst = (is_q == 1) ? 4 : ((sp == 1) ? 0 : ((is_lf == 1) ? 0 : ((is_cr == 1) ? 6 : 3))) in
  // state 3: unquoted val
  let s3_err = ((sp == 0) && (is_eol == 0) && (kch == 0)) ? 1 : 0 in
  let s3_nst = (sp == 1) ? 0 : ((is_lf == 1) ? 0 : ((is_cr == 1) ? 6 : 3)) in
  // state 4: quoted val
  let s4_err = ((is_bs == 0) && (is_q == 0) && (qpr == 0)) ? 1 : 0 in
  let s4_nst = (is_bs == 1) ? 5 : ((is_q == 1) ? 7 : 4) in
  // state 5: escape inside quoted val
  let s5_err = ((is_q == 0) && (is_bs == 0)) ? 1 : 0 in
  // state 6: CR expects LF
  let s6_err = (is_lf == 0) ? 1 : 0 in
  // state 7: after closing quote
  let s7_err = ((sp == 0) && (is_eol == 0)) ? 1 : 0 in
  let s7_nst = (sp == 1) ? 0 : ((is_lf == 1) ? 0 : ((is_cr == 1) ? 6 : 7)) in
  let sub_err = ((s0 == 1) && (s0_err == 1)) ? 1 : (((s1 == 1) && (s1_err == 1)) ? 1 : (((s2 == 1) && (s2_err == 1)) ? 1 : (((s3 == 1) && (s3_err == 1)) ? 1 : (((s4 == 1) && (s4_err == 1)) ? 1 : (((s5 == 1) && (s5_err == 1)) ? 1 : (((s6 == 1) && (s6_err == 1)) ? 1 : (((s7 == 1) && (s7_err == 1)) ? 1 : 0))))))) in
  let n_err = ((err == 1) || (sub_err == 1)) ? 1 : 0 in
  let n_st = (s0 == 1) ? s0_nst : ((s1 == 1) ? s1_nst : ((s2 == 1) ? s2_nst : ((s3 == 1) ? s3_nst : ((s4 == 1) ? s4_nst : ((s5 == 1) ? 4 : ((s6 == 1) ? 0 : ((s7 == 1) ? s7_nst : st))))))) in
  let n_klen = ((s0 == 1) && (kch == 1)) ? 1 : (((s1 == 1) && (s1_end == 0)) ? (klen + 1) : 0) in
  let n_h1 = ((s0 == 1) && (kch == 1)) ? (b % 65521) : (((s1 == 1) && (s1_end == 0)) ? (((h1 * 31) + b) % 65521) : h1) in
  let n_h2 = ((s0 == 1) && (kch == 1)) ? (b % 65497) : (((s1 == 1) && (s1_end == 0)) ? (((h2 * 37) + b) % 65497) : h2) in
  let n_h3 = ((s0 == 1) && (kch == 1)) ? (b % 65479) : (((s1 == 1) && (s1_end == 0)) ? (((h3 * 41) + b) % 65479) : h3) in
  let eol_reset = (((s0 == 1) || (s1 == 1) || (s2 == 1) || (s3 == 1) || (s7 == 1)) && (is_eol == 1)) ? 1 : 0 in
  let n_cnt = (eol_reset == 1) ? 0 : ((s1_store == 1) ? (cnt + 1) : cnt) in
  let n_tok = (eol_reset == 1) ? 0 : ((s1_store == 1) ? (tok_c + 1) : tok_c) in
  let inc_line = ((eol_reset == 1) && ((tok_c >= 1) || (s1 == 1))) ? 1 : 0 in
  let n_lines = (inc_line == 1) ? (lines_c + 1) : lines_c in
  let sw = wr_all_slots(s, s1_store, cnt, klen, h1, h2, h3) in
  let u0 = ints_set(sw, 7900, n_err) in
  let u1 = ints_set(u0, 7901, n_st) in
  let u2 = ints_set(u1, 7902, n_klen) in
  let u3 = ints_set(u2, 7903, n_h1) in
  let u4 = ints_set(u3, 7904, n_h2) in
  let u5 = ints_set(u4, 7905, n_h3) in
  let u6 = ints_set(u5, 7906, n_cnt) in
  let u7 = ints_set(u6, 7907, n_lines) in
  ints_set(u7, 7908, n_tok);

fn finalize(s:ints, ln:int) -> ints =
  let err = b_at(s, 7900) in
  let st = b_at(s, 7901) in
  let klen = b_at(s, 7902) in
  let h1 = b_at(s, 7903) in
  let h2 = b_at(s, 7904) in
  let h3 = b_at(s, 7905) in
  let cnt = b_at(s, 7906) in
  let lines_c = b_at(s, 7907) in
  let tok_c = b_at(s, 7908) in
  let eof_dup = (st == 1) ? is_dup(s, cnt, klen, h1, h2, h3) : 0 in
  let st_ok = ((st == 0) || (st == 1) || (st == 2) || (st == 3) || (st == 7)) ? 1 : 0 in
  let final_lines = lines_c + (((st == 1) || (tok_c >= 1)) ? 1 : 0) in
  let ok = ((ln > 0) && (err == 0) && (st_ok == 1) && (eof_dup == 0) && (final_lines >= 1)) ? 1 : 0 in
  ints_set(s, 7925, ok);

fn run_check(s:ints, ln:int) -> ints =
  let s0 = init_state(s) in
  let s1 = iterate(scan_step, ln, s0, ln) in
  finalize(s1, ln);

fn rec_test(s:ints, idx:int, expect:int, ln:int) -> ints =
  let s1 = run_check(s, ln) in
  let got = ints_get(s1, 7925, 0) in
  let pass = (got == expect) ? 1 : 0 in
  let passed = ints_get(s1, 7938, 0) + pass in
  let failed = ints_get(s1, 7939, 0) + (1 - pass) in
  let s2 = ints_set(s1, 8000 + idx, pass) in
  let s3 = ints_set(s2, 7938, passed) in
  let s4 = ints_set(s3, 7939, failed) in
  let s5 = ints_set(s4, 7940, idx) in
  ints_set(s5, 7941, (failed == 0) ? 1 : 0);

// test 0: pos_basic (len=21, exp=1)
fn ld_0(s:ints) -> ints =
  let a0 = ints_set(s, 0, 108) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 118) in
  let a3 = ints_set(a2, 3, 101) in
  let a4 = ints_set(a3, 4, 108) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 102) in
  let a9 = ints_set(a8, 9, 111) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 109) in
  let a12 = ints_set(a11, 12, 115) in
  let a13 = ints_set(a12, 13, 103) in
  let a14 = ints_set(a13, 14, 61) in
  let a15 = ints_set(a14, 15, 104) in
  let a16 = ints_set(a15, 16, 101) in
  let a17 = ints_set(a16, 17, 108) in
  let a18 = ints_set(a17, 18, 108) in
  let a19 = ints_set(a18, 19, 111) in
  ints_set(a19, 20, 10);

// test 1: pos_no_trailing_lf (len=17, exp=1)
fn ld_1(s:ints) -> ints =
  let a0 = ints_set(s, 0, 108) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 118) in
  let a3 = ints_set(a2, 3, 101) in
  let a4 = ints_set(a3, 4, 108) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 102) in
  let a9 = ints_set(a8, 9, 111) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 109) in
  let a12 = ints_set(a11, 12, 115) in
  let a13 = ints_set(a12, 13, 103) in
  let a14 = ints_set(a13, 14, 61) in
  let a15 = ints_set(a14, 15, 111) in
  ints_set(a15, 16, 107);

// test 2: pos_quoted (len=29, exp=1)
fn ld_2(s:ints) -> ints =
  let a0 = ints_set(s, 0, 108) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 118) in
  let a3 = ints_set(a2, 3, 101) in
  let a4 = ints_set(a3, 4, 108) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 102) in
  let a9 = ints_set(a8, 9, 111) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 109) in
  let a12 = ints_set(a11, 12, 115) in
  let a13 = ints_set(a12, 13, 103) in
  let a14 = ints_set(a13, 14, 61) in
  let a15 = ints_set(a14, 15, 34) in
  let a16 = ints_set(a15, 16, 104) in
  let a17 = ints_set(a16, 17, 101) in
  let a18 = ints_set(a17, 18, 108) in
  let a19 = ints_set(a18, 19, 108) in
  let a20 = ints_set(a19, 20, 111) in
  let a21 = ints_set(a20, 21, 32) in
  let a22 = ints_set(a21, 22, 119) in
  let a23 = ints_set(a22, 23, 111) in
  let a24 = ints_set(a23, 24, 114) in
  let a25 = ints_set(a24, 25, 108) in
  let a26 = ints_set(a25, 26, 100) in
  let a27 = ints_set(a26, 27, 34) in
  ints_set(a27, 28, 10);

// test 3: pos_escaped_quote (len=17, exp=1)
fn ld_3(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 115) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 121) in
  let a8 = ints_set(a7, 8, 32) in
  let a9 = ints_set(a8, 9, 92) in
  let a10 = ints_set(a9, 10, 34) in
  let a11 = ints_set(a10, 11, 104) in
  let a12 = ints_set(a11, 12, 105) in
  let a13 = ints_set(a12, 13, 92) in
  let a14 = ints_set(a13, 14, 34) in
  let a15 = ints_set(a14, 15, 34) in
  ints_set(a15, 16, 10);

// test 4: pos_escaped_backslash (len=18, exp=1)
fn ld_4(s:ints) -> ints =
  let a0 = ints_set(s, 0, 112) in
  let a1 = ints_set(a0, 1, 97) in
  let a2 = ints_set(a1, 2, 116) in
  let a3 = ints_set(a2, 3, 104) in
  let a4 = ints_set(a3, 4, 61) in
  let a5 = ints_set(a4, 5, 34) in
  let a6 = ints_set(a5, 6, 99) in
  let a7 = ints_set(a6, 7, 58) in
  let a8 = ints_set(a7, 8, 92) in
  let a9 = ints_set(a8, 9, 92) in
  let a10 = ints_set(a9, 10, 116) in
  let a11 = ints_set(a10, 11, 109) in
  let a12 = ints_set(a11, 12, 112) in
  let a13 = ints_set(a12, 13, 92) in
  let a14 = ints_set(a13, 14, 92) in
  let a15 = ints_set(a14, 15, 97) in
  let a16 = ints_set(a15, 16, 34) in
  ints_set(a16, 17, 10);

// test 5: pos_bare_key (len=19, exp=1)
fn ld_5(s:ints) -> ints =
  let a0 = ints_set(s, 0, 108) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 118) in
  let a3 = ints_set(a2, 3, 101) in
  let a4 = ints_set(a3, 4, 108) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 102) in
  let a9 = ints_set(a8, 9, 111) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 118) in
  let a12 = ints_set(a11, 12, 101) in
  let a13 = ints_set(a12, 13, 114) in
  let a14 = ints_set(a13, 14, 98) in
  let a15 = ints_set(a14, 15, 111) in
  let a16 = ints_set(a15, 16, 115) in
  let a17 = ints_set(a16, 17, 101) in
  ints_set(a17, 18, 10);

// test 6: pos_bare_only (len=6, exp=1)
fn ld_6(s:ints) -> ints =
  let a0 = ints_set(s, 0, 100) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 117) in
  let a4 = ints_set(a3, 4, 103) in
  ints_set(a4, 5, 10);

// test 7: pos_empty_val (len=12, exp=1)
fn ld_7(s:ints) -> ints =
  let a0 = ints_set(s, 0, 107) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 121) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 110) in
  let a6 = ints_set(a5, 6, 101) in
  let a7 = ints_set(a6, 7, 120) in
  let a8 = ints_set(a7, 8, 116) in
  let a9 = ints_set(a8, 9, 61) in
  let a10 = ints_set(a9, 10, 49) in
  ints_set(a10, 11, 10);

// test 8: pos_empty_val_eof (len=4, exp=1)
fn ld_8(s:ints) -> ints =
  let a0 = ints_set(s, 0, 107) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 121) in
  ints_set(a2, 3, 61);

// test 9: pos_empty_quoted (len=18, exp=1)
fn ld_9(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 34) in
  let a6 = ints_set(a5, 6, 32) in
  let a7 = ints_set(a6, 7, 108) in
  let a8 = ints_set(a7, 8, 101) in
  let a9 = ints_set(a8, 9, 118) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 108) in
  let a12 = ints_set(a11, 12, 61) in
  let a13 = ints_set(a12, 13, 119) in
  let a14 = ints_set(a13, 14, 97) in
  let a15 = ints_set(a14, 15, 114) in
  let a16 = ints_set(a15, 16, 110) in
  ints_set(a16, 17, 10);

// test 10: pos_crlf (len=18, exp=1)
fn ld_10(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 98) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 50) in
  let a7 = ints_set(a6, 7, 13) in
  let a8 = ints_set(a7, 8, 10) in
  let a9 = ints_set(a8, 9, 99) in
  let a10 = ints_set(a9, 10, 61) in
  let a11 = ints_set(a10, 11, 51) in
  let a12 = ints_set(a11, 12, 32) in
  let a13 = ints_set(a12, 13, 100) in
  let a14 = ints_set(a13, 14, 61) in
  let a15 = ints_set(a14, 15, 52) in
  let a16 = ints_set(a15, 16, 13) in
  ints_set(a16, 17, 10);

// test 11: pos_blank_line (len=33, exp=1)
fn ld_11(s:ints) -> ints =
  let a0 = ints_set(s, 0, 10) in
  let a1 = ints_set(a0, 1, 108) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 118) in
  let a4 = ints_set(a3, 4, 101) in
  let a5 = ints_set(a4, 5, 108) in
  let a6 = ints_set(a5, 6, 61) in
  let a7 = ints_set(a6, 7, 105) in
  let a8 = ints_set(a7, 8, 110) in
  let a9 = ints_set(a8, 9, 102) in
  let a10 = ints_set(a9, 10, 111) in
  let a11 = ints_set(a10, 11, 32) in
  let a12 = ints_set(a11, 12, 97) in
  let a13 = ints_set(a12, 13, 61) in
  let a14 = ints_set(a13, 14, 49) in
  let a15 = ints_set(a14, 15, 10) in
  let a16 = ints_set(a15, 16, 10) in
  let a17 = ints_set(a16, 17, 108) in
  let a18 = ints_set(a17, 18, 101) in
  let a19 = ints_set(a18, 19, 118) in
  let a20 = ints_set(a19, 20, 101) in
  let a21 = ints_set(a20, 21, 108) in
  let a22 = ints_set(a21, 22, 61) in
  let a23 = ints_set(a22, 23, 101) in
  let a24 = ints_set(a23, 24, 114) in
  let a25 = ints_set(a24, 25, 114) in
  let a26 = ints_set(a25, 26, 111) in
  let a27 = ints_set(a26, 27, 114) in
  let a28 = ints_set(a27, 28, 32) in
  let a29 = ints_set(a28, 29, 98) in
  let a30 = ints_set(a29, 30, 61) in
  let a31 = ints_set(a30, 31, 50) in
  ints_set(a31, 32, 10);

// test 12: pos_same_key_diff_lines (len=16, exp=1)
fn ld_12(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 98) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 50) in
  let a7 = ints_set(a6, 7, 10) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 61) in
  let a10 = ints_set(a9, 10, 51) in
  let a11 = ints_set(a10, 11, 32) in
  let a12 = ints_set(a11, 12, 98) in
  let a13 = ints_set(a12, 13, 61) in
  let a14 = ints_set(a13, 14, 52) in
  ints_set(a14, 15, 10);

// test 13: pos_multi_spaces (len=14, exp=1)
fn ld_13(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 98) in
  let a7 = ints_set(a6, 7, 61) in
  let a8 = ints_set(a7, 8, 50) in
  let a9 = ints_set(a8, 9, 9) in
  let a10 = ints_set(a9, 10, 99) in
  let a11 = ints_set(a10, 11, 61) in
  let a12 = ints_set(a11, 12, 51) in
  ints_set(a12, 13, 10);

// test 14: pos_leading_ws (len=17, exp=1)
fn ld_14(s:ints) -> ints =
  let a0 = ints_set(s, 0, 32) in
  let a1 = ints_set(a0, 1, 32) in
  let a2 = ints_set(a1, 2, 108) in
  let a3 = ints_set(a2, 3, 101) in
  let a4 = ints_set(a3, 4, 118) in
  let a5 = ints_set(a4, 5, 101) in
  let a6 = ints_set(a5, 6, 108) in
  let a7 = ints_set(a6, 7, 61) in
  let a8 = ints_set(a7, 8, 105) in
  let a9 = ints_set(a8, 9, 110) in
  let a10 = ints_set(a9, 10, 102) in
  let a11 = ints_set(a10, 11, 111) in
  let a12 = ints_set(a11, 12, 32) in
  let a13 = ints_set(a12, 13, 97) in
  let a14 = ints_set(a13, 14, 61) in
  let a15 = ints_set(a14, 15, 49) in
  ints_set(a15, 16, 10);

// test 15: pos_trailing_ws (len=17, exp=1)
fn ld_15(s:ints) -> ints =
  let a0 = ints_set(s, 0, 108) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 118) in
  let a3 = ints_set(a2, 3, 101) in
  let a4 = ints_set(a3, 4, 108) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 102) in
  let a9 = ints_set(a8, 9, 111) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 61) in
  let a13 = ints_set(a12, 13, 49) in
  let a14 = ints_set(a13, 14, 32) in
  let a15 = ints_set(a14, 15, 32) in
  ints_set(a15, 16, 10);

// test 16: pos_key_64 (len=67, exp=1)
fn ld_16(s:ints) -> ints =
  let a0 = ints_set(s, 0, 107) in
  let a1 = ints_set(a0, 1, 107) in
  let a2 = ints_set(a1, 2, 107) in
  let a3 = ints_set(a2, 3, 107) in
  let a4 = ints_set(a3, 4, 107) in
  let a5 = ints_set(a4, 5, 107) in
  let a6 = ints_set(a5, 6, 107) in
  let a7 = ints_set(a6, 7, 107) in
  let a8 = ints_set(a7, 8, 107) in
  let a9 = ints_set(a8, 9, 107) in
  let a10 = ints_set(a9, 10, 107) in
  let a11 = ints_set(a10, 11, 107) in
  let a12 = ints_set(a11, 12, 107) in
  let a13 = ints_set(a12, 13, 107) in
  let a14 = ints_set(a13, 14, 107) in
  let a15 = ints_set(a14, 15, 107) in
  let a16 = ints_set(a15, 16, 107) in
  let a17 = ints_set(a16, 17, 107) in
  let a18 = ints_set(a17, 18, 107) in
  let a19 = ints_set(a18, 19, 107) in
  let a20 = ints_set(a19, 20, 107) in
  let a21 = ints_set(a20, 21, 107) in
  let a22 = ints_set(a21, 22, 107) in
  let a23 = ints_set(a22, 23, 107) in
  let a24 = ints_set(a23, 24, 107) in
  let a25 = ints_set(a24, 25, 107) in
  let a26 = ints_set(a25, 26, 107) in
  let a27 = ints_set(a26, 27, 107) in
  let a28 = ints_set(a27, 28, 107) in
  let a29 = ints_set(a28, 29, 107) in
  let a30 = ints_set(a29, 30, 107) in
  let a31 = ints_set(a30, 31, 107) in
  let a32 = ints_set(a31, 32, 107) in
  let a33 = ints_set(a32, 33, 107) in
  let a34 = ints_set(a33, 34, 107) in
  let a35 = ints_set(a34, 35, 107) in
  let a36 = ints_set(a35, 36, 107) in
  let a37 = ints_set(a36, 37, 107) in
  let a38 = ints_set(a37, 38, 107) in
  let a39 = ints_set(a38, 39, 107) in
  let a40 = ints_set(a39, 40, 107) in
  let a41 = ints_set(a40, 41, 107) in
  let a42 = ints_set(a41, 42, 107) in
  let a43 = ints_set(a42, 43, 107) in
  let a44 = ints_set(a43, 44, 107) in
  let a45 = ints_set(a44, 45, 107) in
  let a46 = ints_set(a45, 46, 107) in
  let a47 = ints_set(a46, 47, 107) in
  let a48 = ints_set(a47, 48, 107) in
  let a49 = ints_set(a48, 49, 107) in
  let a50 = ints_set(a49, 50, 107) in
  let a51 = ints_set(a50, 51, 107) in
  let a52 = ints_set(a51, 52, 107) in
  let a53 = ints_set(a52, 53, 107) in
  let a54 = ints_set(a53, 54, 107) in
  let a55 = ints_set(a54, 55, 107) in
  let a56 = ints_set(a55, 56, 107) in
  let a57 = ints_set(a56, 57, 107) in
  let a58 = ints_set(a57, 58, 107) in
  let a59 = ints_set(a58, 59, 107) in
  let a60 = ints_set(a59, 60, 107) in
  let a61 = ints_set(a60, 61, 107) in
  let a62 = ints_set(a61, 62, 107) in
  let a63 = ints_set(a62, 63, 107) in
  let a64 = ints_set(a63, 64, 61) in
  let a65 = ints_set(a64, 65, 118) in
  ints_set(a65, 66, 10);

// test 17: pos_quoted_eq (len=21, exp=1)
fn ld_17(s:ints) -> ints =
  let a0 = ints_set(s, 0, 101) in
  let a1 = ints_set(a0, 1, 120) in
  let a2 = ints_set(a1, 2, 112) in
  let a3 = ints_set(a2, 3, 114) in
  let a4 = ints_set(a3, 4, 61) in
  let a5 = ints_set(a4, 5, 34) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 61) in
  let a8 = ints_set(a7, 8, 98) in
  let a9 = ints_set(a8, 9, 61) in
  let a10 = ints_set(a9, 10, 99) in
  let a11 = ints_set(a10, 11, 34) in
  let a12 = ints_set(a11, 12, 32) in
  let a13 = ints_set(a12, 13, 111) in
  let a14 = ints_set(a13, 14, 107) in
  let a15 = ints_set(a14, 15, 61) in
  let a16 = ints_set(a15, 16, 116) in
  let a17 = ints_set(a16, 17, 114) in
  let a18 = ints_set(a17, 18, 117) in
  let a19 = ints_set(a18, 19, 101) in
  ints_set(a19, 20, 10);

// test 18: neg_empty (len=0, exp=0)
fn ld_18(s:ints) -> ints = s;

// test 19: neg_blank_only (len=2, exp=0)
fn ld_19(s:ints) -> ints =
  let a0 = ints_set(s, 0, 10) in
  ints_set(a0, 1, 10);

// test 20: neg_spaces_only (len=4, exp=0)
fn ld_20(s:ints) -> ints =
  let a0 = ints_set(s, 0, 32) in
  let a1 = ints_set(a0, 1, 32) in
  let a2 = ints_set(a1, 2, 32) in
  ints_set(a2, 3, 10);

// test 21: neg_empty_key (len=5, exp=0)
fn ld_21(s:ints) -> ints =
  let a0 = ints_set(s, 0, 61) in
  let a1 = ints_set(a0, 1, 118) in
  let a2 = ints_set(a1, 2, 97) in
  let a3 = ints_set(a2, 3, 108) in
  ints_set(a3, 4, 10);

// test 22: neg_empty_key_mid (len=9, exp=0)
fn ld_22(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 61) in
  let a5 = ints_set(a4, 5, 118) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 108) in
  ints_set(a7, 8, 10);

// test 23: neg_dup_key (len=8, exp=0)
fn ld_23(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 97) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 50) in
  ints_set(a6, 7, 10);

// test 24: neg_dup_key_bare_and_kv (len=15, exp=0)
fn ld_24(s:ints) -> ints =
  let a0 = ints_set(s, 0, 102) in
  let a1 = ints_set(a0, 1, 108) in
  let a2 = ints_set(a1, 2, 97) in
  let a3 = ints_set(a2, 3, 103) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 102) in
  let a6 = ints_set(a5, 6, 108) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 103) in
  let a9 = ints_set(a8, 9, 61) in
  let a10 = ints_set(a9, 10, 116) in
  let a11 = ints_set(a10, 11, 114) in
  let a12 = ints_set(a11, 12, 117) in
  let a13 = ints_set(a12, 13, 101) in
  ints_set(a13, 14, 10);

// test 25: neg_dup_key_kv_and_bare (len=10, exp=0)
fn ld_25(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 98) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 50) in
  let a7 = ints_set(a6, 7, 32) in
  let a8 = ints_set(a7, 8, 97) in
  ints_set(a8, 9, 10);

// test 26: neg_dup_key_bare_eof (len=5, exp=0)
fn ld_26(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 32) in
  ints_set(a3, 4, 97);

// test 27: neg_unclosed_quote (len=11, exp=0)
fn ld_27(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 104) in
  let a6 = ints_set(a5, 6, 101) in
  let a7 = ints_set(a6, 7, 108) in
  let a8 = ints_set(a7, 8, 108) in
  let a9 = ints_set(a8, 9, 111) in
  ints_set(a9, 10, 10);

// test 28: neg_unclosed_quote_eof (len=10, exp=0)
fn ld_28(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 104) in
  let a6 = ints_set(a5, 6, 101) in
  let a7 = ints_set(a6, 7, 108) in
  let a8 = ints_set(a7, 8, 108) in
  ints_set(a8, 9, 111);

// test 29: neg_bad_escape_n (len=16, exp=0)
fn ld_29(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 104) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 92) in
  let a8 = ints_set(a7, 8, 110) in
  let a9 = ints_set(a8, 9, 116) in
  let a10 = ints_set(a9, 10, 104) in
  let a11 = ints_set(a10, 11, 101) in
  let a12 = ints_set(a11, 12, 114) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 34) in
  ints_set(a14, 15, 10);

// test 30: neg_bad_escape_x (len=11, exp=0)
fn ld_30(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 92) in
  let a6 = ints_set(a5, 6, 120) in
  let a7 = ints_set(a6, 7, 52) in
  let a8 = ints_set(a7, 8, 49) in
  let a9 = ints_set(a8, 9, 34) in
  ints_set(a9, 10, 10);

// test 31: neg_trailing_backslash_eof (len=9, exp=0)
fn ld_31(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 97) in
  let a6 = ints_set(a5, 6, 98) in
  let a7 = ints_set(a6, 7, 99) in
  ints_set(a7, 8, 92);

// test 32: neg_stray_quote_in_key (len=9, exp=0)
fn ld_32(s:ints) -> ints =
  let a0 = ints_set(s, 0, 107) in
  let a1 = ints_set(a0, 1, 34) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 121) in
  let a4 = ints_set(a3, 4, 61) in
  let a5 = ints_set(a4, 5, 118) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 108) in
  ints_set(a7, 8, 10);

// test 33: neg_stray_quote_in_unquoted (len=10, exp=0)
fn ld_33(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 97) in
  let a5 = ints_set(a4, 5, 98) in
  let a6 = ints_set(a5, 6, 34) in
  let a7 = ints_set(a6, 7, 99) in
  let a8 = ints_set(a7, 8, 100) in
  ints_set(a8, 9, 10);

// test 34: neg_stray_quote_token (len=8, exp=0)
fn ld_34(s:ints) -> ints =
  let a0 = ints_set(s, 0, 34) in
  let a1 = ints_set(a0, 1, 104) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 108) in
  let a4 = ints_set(a3, 4, 108) in
  let a5 = ints_set(a4, 5, 111) in
  let a6 = ints_set(a5, 6, 34) in
  ints_set(a6, 7, 10);

// test 35: neg_extra_eq_unquoted (len=6, exp=0)
fn ld_35(s:ints) -> ints =
  let a0 = ints_set(s, 0, 107) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 97) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 98) in
  ints_set(a4, 5, 10);

// test 36: neg_garbage_after_close_quote (len=13, exp=0)
fn ld_36(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 104) in
  let a6 = ints_set(a5, 6, 105) in
  let a7 = ints_set(a6, 7, 34) in
  let a8 = ints_set(a7, 8, 106) in
  let a9 = ints_set(a8, 9, 117) in
  let a10 = ints_set(a9, 10, 110) in
  let a11 = ints_set(a10, 11, 107) in
  ints_set(a11, 12, 10);

// test 37: neg_key_too_long_65 (len=68, exp=0)
fn ld_37(s:ints) -> ints =
  let a0 = ints_set(s, 0, 107) in
  let a1 = ints_set(a0, 1, 107) in
  let a2 = ints_set(a1, 2, 107) in
  let a3 = ints_set(a2, 3, 107) in
  let a4 = ints_set(a3, 4, 107) in
  let a5 = ints_set(a4, 5, 107) in
  let a6 = ints_set(a5, 6, 107) in
  let a7 = ints_set(a6, 7, 107) in
  let a8 = ints_set(a7, 8, 107) in
  let a9 = ints_set(a8, 9, 107) in
  let a10 = ints_set(a9, 10, 107) in
  let a11 = ints_set(a10, 11, 107) in
  let a12 = ints_set(a11, 12, 107) in
  let a13 = ints_set(a12, 13, 107) in
  let a14 = ints_set(a13, 14, 107) in
  let a15 = ints_set(a14, 15, 107) in
  let a16 = ints_set(a15, 16, 107) in
  let a17 = ints_set(a16, 17, 107) in
  let a18 = ints_set(a17, 18, 107) in
  let a19 = ints_set(a18, 19, 107) in
  let a20 = ints_set(a19, 20, 107) in
  let a21 = ints_set(a20, 21, 107) in
  let a22 = ints_set(a21, 22, 107) in
  let a23 = ints_set(a22, 23, 107) in
  let a24 = ints_set(a23, 24, 107) in
  let a25 = ints_set(a24, 25, 107) in
  let a26 = ints_set(a25, 26, 107) in
  let a27 = ints_set(a26, 27, 107) in
  let a28 = ints_set(a27, 28, 107) in
  let a29 = ints_set(a28, 29, 107) in
  let a30 = ints_set(a29, 30, 107) in
  let a31 = ints_set(a30, 31, 107) in
  let a32 = ints_set(a31, 32, 107) in
  let a33 = ints_set(a32, 33, 107) in
  let a34 = ints_set(a33, 34, 107) in
  let a35 = ints_set(a34, 35, 107) in
  let a36 = ints_set(a35, 36, 107) in
  let a37 = ints_set(a36, 37, 107) in
  let a38 = ints_set(a37, 38, 107) in
  let a39 = ints_set(a38, 39, 107) in
  let a40 = ints_set(a39, 40, 107) in
  let a41 = ints_set(a40, 41, 107) in
  let a42 = ints_set(a41, 42, 107) in
  let a43 = ints_set(a42, 43, 107) in
  let a44 = ints_set(a43, 44, 107) in
  let a45 = ints_set(a44, 45, 107) in
  let a46 = ints_set(a45, 46, 107) in
  let a47 = ints_set(a46, 47, 107) in
  let a48 = ints_set(a47, 48, 107) in
  let a49 = ints_set(a48, 49, 107) in
  let a50 = ints_set(a49, 50, 107) in
  let a51 = ints_set(a50, 51, 107) in
  let a52 = ints_set(a51, 52, 107) in
  let a53 = ints_set(a52, 53, 107) in
  let a54 = ints_set(a53, 54, 107) in
  let a55 = ints_set(a54, 55, 107) in
  let a56 = ints_set(a55, 56, 107) in
  let a57 = ints_set(a56, 57, 107) in
  let a58 = ints_set(a57, 58, 107) in
  let a59 = ints_set(a58, 59, 107) in
  let a60 = ints_set(a59, 60, 107) in
  let a61 = ints_set(a60, 61, 107) in
  let a62 = ints_set(a61, 62, 107) in
  let a63 = ints_set(a62, 63, 107) in
  let a64 = ints_set(a63, 64, 107) in
  let a65 = ints_set(a64, 65, 61) in
  let a66 = ints_set(a65, 66, 118) in
  ints_set(a66, 67, 10);

// test 38: neg_bare_cr (len=8, exp=0)
fn ld_38(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 13) in
  let a4 = ints_set(a3, 4, 98) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 50) in
  ints_set(a6, 7, 10);

// test 39: neg_trailing_cr (len=4, exp=0)
fn ld_39(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  ints_set(a2, 3, 13);

// test 40: neg_nul_byte (len=8, exp=0)
fn ld_40(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 0) in
  let a4 = ints_set(a3, 4, 98) in
  let a5 = ints_set(a4, 5, 61) in
  let a6 = ints_set(a5, 6, 50) in
  ints_set(a6, 7, 10);

// test 41: neg_bell_byte (len=5, exp=0)
fn ld_41(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 7) in
  ints_set(a3, 4, 10);

// test 42: neg_del_byte (len=5, exp=0)
fn ld_42(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 61) in
  let a2 = ints_set(a1, 2, 49) in
  let a3 = ints_set(a2, 3, 127) in
  ints_set(a3, 4, 10);

// test 43: neg_ctrl_in_quoted (len=10, exp=0)
fn ld_43(s:ints) -> ints =
  let a0 = ints_set(s, 0, 109) in
  let a1 = ints_set(a0, 1, 115) in
  let a2 = ints_set(a1, 2, 103) in
  let a3 = ints_set(a2, 3, 61) in
  let a4 = ints_set(a3, 4, 34) in
  let a5 = ints_set(a4, 5, 97) in
  let a6 = ints_set(a5, 6, 1) in
  let a7 = ints_set(a6, 7, 98) in
  let a8 = ints_set(a7, 8, 34) in
  ints_set(a8, 9, 10);

fn run_all(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 44), 7938, 0), 7939, 0), 7940, 0) in
  let s1 = ints_set(ints_set(s0, 7941, 1), 7942, 1279675732) in
  let t0 = rec_test(ld_0(s1), 0, 1, 21) in
  let t1 = rec_test(ld_1(t0), 1, 1, 17) in
  let t2 = rec_test(ld_2(t1), 2, 1, 29) in
  let t3 = rec_test(ld_3(t2), 3, 1, 17) in
  let t4 = rec_test(ld_4(t3), 4, 1, 18) in
  let t5 = rec_test(ld_5(t4), 5, 1, 19) in
  let t6 = rec_test(ld_6(t5), 6, 1, 6) in
  let t7 = rec_test(ld_7(t6), 7, 1, 12) in
  let t8 = rec_test(ld_8(t7), 8, 1, 4) in
  let t9 = rec_test(ld_9(t8), 9, 1, 18) in
  let t10 = rec_test(ld_10(t9), 10, 1, 18) in
  let t11 = rec_test(ld_11(t10), 11, 1, 33) in
  let t12 = rec_test(ld_12(t11), 12, 1, 16) in
  let t13 = rec_test(ld_13(t12), 13, 1, 14) in
  let t14 = rec_test(ld_14(t13), 14, 1, 17) in
  let t15 = rec_test(ld_15(t14), 15, 1, 17) in
  let t16 = rec_test(ld_16(t15), 16, 1, 67) in
  let t17 = rec_test(ld_17(t16), 17, 1, 21) in
  let t18 = rec_test(ld_18(t17), 18, 0, 0) in
  let t19 = rec_test(ld_19(t18), 19, 0, 2) in
  let t20 = rec_test(ld_20(t19), 20, 0, 4) in
  let t21 = rec_test(ld_21(t20), 21, 0, 5) in
  let t22 = rec_test(ld_22(t21), 22, 0, 9) in
  let t23 = rec_test(ld_23(t22), 23, 0, 8) in
  let t24 = rec_test(ld_24(t23), 24, 0, 15) in
  let t25 = rec_test(ld_25(t24), 25, 0, 10) in
  let t26 = rec_test(ld_26(t25), 26, 0, 5) in
  let t27 = rec_test(ld_27(t26), 27, 0, 11) in
  let t28 = rec_test(ld_28(t27), 28, 0, 10) in
  let t29 = rec_test(ld_29(t28), 29, 0, 16) in
  let t30 = rec_test(ld_30(t29), 30, 0, 11) in
  let t31 = rec_test(ld_31(t30), 31, 0, 9) in
  let t32 = rec_test(ld_32(t31), 32, 0, 9) in
  let t33 = rec_test(ld_33(t32), 33, 0, 10) in
  let t34 = rec_test(ld_34(t33), 34, 0, 8) in
  let t35 = rec_test(ld_35(t34), 35, 0, 6) in
  let t36 = rec_test(ld_36(t35), 36, 0, 13) in
  let t37 = rec_test(ld_37(t36), 37, 0, 68) in
  let t38 = rec_test(ld_38(t37), 38, 0, 8) in
  let t39 = rec_test(ld_39(t38), 39, 0, 4) in
  let t40 = rec_test(ld_40(t39), 40, 0, 8) in
  let t41 = rec_test(ld_41(t40), 41, 0, 5) in
  let t42 = rec_test(ld_42(t41), 42, 0, 5) in
  let t43 = rec_test(ld_43(t42), 43, 0, 10) in
  let ok = (ints_get(t43, 7938, 0) == 44) ? 1 : 0 in
  ints_set(t43, 7943, ok);

fn main(s:ints) -> ints = run_all(s);
