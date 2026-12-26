// Heroku / Foreman Procfile process declaration validator
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, flat iterate, no bit-31 shifts, no reserved 'record'.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
// Magic: 0x50524346 ("PRCF" = 1347568454), 44 self-test vectors.

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);
fn is_lower(c:int) -> int = ((c >= 97) && (c <= 122)) ? 1 : 0;
fn is_id_ch(c:int) -> int = (((c >= 97) && (c <= 122)) || ((c >= 48) && (c <= 57)) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_pr_ch(c:int) -> int = (((c >= 32) && (c <= 126)) || (c == 9)) ? 1 : 0;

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
  ints_set(s7, 7925, 0);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let b = b_at(s, i) in
  let err = b_at(s, 7900) in
  let st = b_at(s, 7901) in
  let tlen = b_at(s, 7902) in
  let h1 = b_at(s, 7903) in
  let h2 = b_at(s, 7904) in
  let h3 = b_at(s, 7905) in
  let cnt = b_at(s, 7906) in
  let decl = b_at(s, 7907) in
  let dup = is_dup(s, cnt, tlen, h1, h2, h3) in
  let act = (err == 0) ? 1 : 0 in
  let s0 = ((act == 1) && (st == 0)) ? 1 : 0 in
  let s1 = ((act == 1) && (st == 1)) ? 1 : 0 in
  let s2 = ((act == 1) && (st == 2)) ? 1 : 0 in
  let s3 = ((act == 1) && (st == 3)) ? 1 : 0 in
  let s4 = ((act == 1) && (st == 4)) ? 1 : 0 in
  let s5 = ((act == 1) && (st == 5)) ? 1 : 0 in
  let is_lf = (b == 10) ? 1 : 0 in
  let is_cr = (b == 13) ? 1 : 0 in
  let is_sp = ((b == 32) || (b == 9)) ? 1 : 0 in
  let is_col = (b == 58) ? 1 : 0 in
  let is_hsh = (b == 35) ? 1 : 0 in
  let is_lo = is_lower(b) in
  let is_id = is_id_ch(b) in
  let is_pr = is_pr_ch(b) in
  let is_cmd_start = ((b >= 33) && (b <= 126)) ? 1 : 0 in
  let s0_err = ((is_lf == 0) && (is_cr == 0) && (is_hsh == 0) && (is_lo == 0)) ? 1 : 0 in
  let s0_nst = (is_lf == 1) ? 0 : ((is_cr == 1) ? 5 : ((is_hsh == 1) ? 4 : ((is_lo == 1) ? 1 : 0))) in
  let s1_col_err = ((is_col == 1) && ((dup == 1) || (cnt >= 12))) ? 1 : 0 in
  let s1_id_err = ((is_col == 0) && ((is_id == 0) || (tlen >= 32))) ? 1 : 0 in
  let s1_err = ((s1_col_err == 1) || (s1_id_err == 1)) ? 1 : 0 in
  let s1_store = ((s1 == 1) && (is_col == 1) && (s1_col_err == 0)) ? 1 : 0 in
  let s2_err = ((is_sp == 0) && (is_cmd_start == 0)) ? 1 : 0 in
  let s2_nst = (is_cmd_start == 1) ? 3 : 2 in
  let s3_err = ((is_lf == 0) && (is_cr == 0) && (is_pr == 0)) ? 1 : 0 in
  let s3_nst = (is_lf == 1) ? 0 : ((is_cr == 1) ? 5 : 3) in
  let s3_inc = ((s3 == 1) && ((is_lf == 1) || (is_cr == 1))) ? 1 : 0 in
  let s4_err = ((is_lf == 0) && (is_cr == 0) && (is_pr == 0)) ? 1 : 0 in
  let s4_nst = (is_lf == 1) ? 0 : ((is_cr == 1) ? 5 : 4) in
  let s5_err = (is_lf == 0) ? 1 : 0 in
  let n_err = ((err == 1) || ((s0 == 1) && (s0_err == 1)) || ((s1 == 1) && (s1_err == 1)) || ((s2 == 1) && (s2_err == 1)) || ((s3 == 1) && (s3_err == 1)) || ((s4 == 1) && (s4_err == 1)) || ((s5 == 1) && (s5_err == 1))) ? 1 : 0 in
  let n_st = (s0 == 1) ? s0_nst : ((s1 == 1) ? ((is_col == 1) ? 2 : 1) : ((s2 == 1) ? s2_nst : ((s3 == 1) ? s3_nst : ((s4 == 1) ? s4_nst : ((s5 == 1) ? 0 : st))))) in
  let n_tlen = ((s0 == 1) && (is_lo == 1)) ? 1 : (((s1 == 1) && (is_col == 0)) ? (tlen + 1) : 0) in
  let n_h1 = ((s0 == 1) && (is_lo == 1)) ? (b % 65521) : (((s1 == 1) && (is_col == 0)) ? (((h1 * 31) + b) % 65521) : h1) in
  let n_h2 = ((s0 == 1) && (is_lo == 1)) ? (b % 65497) : (((s1 == 1) && (is_col == 0)) ? (((h2 * 37) + b) % 65497) : h2) in
  let n_h3 = ((s0 == 1) && (is_lo == 1)) ? (b % 65479) : (((s1 == 1) && (is_col == 0)) ? (((h3 * 41) + b) % 65479) : h3) in
  let n_cnt = (s1_store == 1) ? (cnt + 1) : cnt in
  let n_decl = (s3_inc == 1) ? (decl + 1) : decl in
  let sw = wr_all_slots(s, s1_store, cnt, tlen, h1, h2, h3) in
  let u0 = ints_set(sw, 7900, n_err) in
  let u1 = ints_set(u0, 7901, n_st) in
  let u2 = ints_set(u1, 7902, n_tlen) in
  let u3 = ints_set(u2, 7903, n_h1) in
  let u4 = ints_set(u3, 7904, n_h2) in
  let u5 = ints_set(u4, 7905, n_h3) in
  let u6 = ints_set(u5, 7906, n_cnt) in
  ints_set(u6, 7907, n_decl);

fn finalize(s:ints, ln:int) -> ints =
  let err = b_at(s, 7900) in
  let st = b_at(s, 7901) in
  let decl = b_at(s, 7907) in
  let st_ok = ((st == 0) || (st == 3) || (st == 4)) ? 1 : 0 in
  let final_decl = decl + ((st == 3) ? 1 : 0) in
  let ok = ((ln > 0) && (err == 0) && (st_ok == 1) && (final_decl >= 1)) ? 1 : 0 in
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

// test 0: pos_single_web (len=22, exp=1)
fn ld_0(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 98) in
  let a6 = ints_set(a5, 6, 117) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 100) in
  let a9 = ints_set(a8, 9, 108) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 32) in
  let a12 = ints_set(a11, 12, 101) in
  let a13 = ints_set(a12, 13, 120) in
  let a14 = ints_set(a13, 14, 101) in
  let a15 = ints_set(a14, 15, 99) in
  let a16 = ints_set(a15, 16, 32) in
  let a17 = ints_set(a16, 17, 112) in
  let a18 = ints_set(a17, 18, 117) in
  let a19 = ints_set(a18, 19, 109) in
  let a20 = ints_set(a19, 20, 97) in
  ints_set(a20, 21, 10);

// test 1: pos_no_trailing_lf (len=13, exp=1)
fn ld_1(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 115) in
  let a8 = ints_set(a7, 8, 101) in
  let a9 = ints_set(a8, 9, 114) in
  let a10 = ints_set(a9, 10, 118) in
  let a11 = ints_set(a10, 11, 101) in
  ints_set(a11, 12, 114);

// test 2: pos_two_procs (len=42, exp=1)
fn ld_2(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 110) in
  let a6 = ints_set(a5, 6, 111) in
  let a7 = ints_set(a6, 7, 100) in
  let a8 = ints_set(a7, 8, 101) in
  let a9 = ints_set(a8, 9, 32) in
  let a10 = ints_set(a9, 10, 105) in
  let a11 = ints_set(a10, 11, 110) in
  let a12 = ints_set(a11, 12, 100) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 120) in
  let a15 = ints_set(a14, 15, 46) in
  let a16 = ints_set(a15, 16, 106) in
  let a17 = ints_set(a16, 17, 115) in
  let a18 = ints_set(a17, 18, 10) in
  let a19 = ints_set(a18, 19, 119) in
  let a20 = ints_set(a19, 20, 111) in
  let a21 = ints_set(a20, 21, 114) in
  let a22 = ints_set(a21, 22, 107) in
  let a23 = ints_set(a22, 23, 101) in
  let a24 = ints_set(a23, 24, 114) in
  let a25 = ints_set(a24, 25, 58) in
  let a26 = ints_set(a25, 26, 32) in
  let a27 = ints_set(a26, 27, 110) in
  let a28 = ints_set(a27, 28, 111) in
  let a29 = ints_set(a28, 29, 100) in
  let a30 = ints_set(a29, 30, 101) in
  let a31 = ints_set(a30, 31, 32) in
  let a32 = ints_set(a31, 32, 119) in
  let a33 = ints_set(a32, 33, 111) in
  let a34 = ints_set(a33, 34, 114) in
  let a35 = ints_set(a34, 35, 107) in
  let a36 = ints_set(a35, 36, 101) in
  let a37 = ints_set(a36, 37, 114) in
  let a38 = ints_set(a37, 38, 46) in
  let a39 = ints_set(a38, 39, 106) in
  let a40 = ints_set(a39, 40, 115) in
  ints_set(a40, 41, 10);

// test 3: pos_with_comment (len=38, exp=1)
fn ld_3(s:ints) -> ints =
  let a0 = ints_set(s, 0, 35) in
  let a1 = ints_set(a0, 1, 32) in
  let a2 = ints_set(a1, 2, 97) in
  let a3 = ints_set(a2, 3, 112) in
  let a4 = ints_set(a3, 4, 112) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 112) in
  let a7 = ints_set(a6, 7, 114) in
  let a8 = ints_set(a7, 8, 111) in
  let a9 = ints_set(a8, 9, 99) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 115) in
  let a12 = ints_set(a11, 12, 115) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 115) in
  let a15 = ints_set(a14, 15, 10) in
  let a16 = ints_set(a15, 16, 119) in
  let a17 = ints_set(a16, 17, 101) in
  let a18 = ints_set(a17, 18, 98) in
  let a19 = ints_set(a18, 19, 58) in
  let a20 = ints_set(a19, 20, 32) in
  let a21 = ints_set(a20, 21, 103) in
  let a22 = ints_set(a21, 22, 117) in
  let a23 = ints_set(a22, 23, 110) in
  let a24 = ints_set(a23, 24, 105) in
  let a25 = ints_set(a24, 25, 99) in
  let a26 = ints_set(a25, 26, 111) in
  let a27 = ints_set(a26, 27, 114) in
  let a28 = ints_set(a27, 28, 110) in
  let a29 = ints_set(a28, 29, 32) in
  let a30 = ints_set(a29, 30, 97) in
  let a31 = ints_set(a30, 31, 112) in
  let a32 = ints_set(a31, 32, 112) in
  let a33 = ints_set(a32, 33, 58) in
  let a34 = ints_set(a33, 34, 97) in
  let a35 = ints_set(a34, 35, 112) in
  let a36 = ints_set(a35, 36, 112) in
  ints_set(a36, 37, 10);

// test 4: pos_crlf (len=28, exp=1)
fn ld_4(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 13) in
  let a11 = ints_set(a10, 11, 10) in
  let a12 = ints_set(a11, 12, 119) in
  let a13 = ints_set(a12, 13, 111) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 107) in
  let a16 = ints_set(a15, 16, 101) in
  let a17 = ints_set(a16, 17, 114) in
  let a18 = ints_set(a17, 18, 58) in
  let a19 = ints_set(a18, 19, 32) in
  let a20 = ints_set(a19, 20, 46) in
  let a21 = ints_set(a20, 21, 47) in
  let a22 = ints_set(a21, 22, 119) in
  let a23 = ints_set(a22, 23, 111) in
  let a24 = ints_set(a23, 24, 114) in
  let a25 = ints_set(a24, 25, 107) in
  let a26 = ints_set(a25, 26, 13) in
  ints_set(a26, 27, 10);

// test 5: pos_blank_lines (len=29, exp=1)
fn ld_5(s:ints) -> ints =
  let a0 = ints_set(s, 0, 10) in
  let a1 = ints_set(a0, 1, 119) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 98) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  let a11 = ints_set(a10, 11, 10) in
  let a12 = ints_set(a11, 12, 10) in
  let a13 = ints_set(a12, 13, 119) in
  let a14 = ints_set(a13, 14, 111) in
  let a15 = ints_set(a14, 15, 114) in
  let a16 = ints_set(a15, 16, 107) in
  let a17 = ints_set(a16, 17, 101) in
  let a18 = ints_set(a17, 18, 114) in
  let a19 = ints_set(a18, 19, 58) in
  let a20 = ints_set(a19, 20, 32) in
  let a21 = ints_set(a20, 21, 46) in
  let a22 = ints_set(a21, 22, 47) in
  let a23 = ints_set(a22, 23, 119) in
  let a24 = ints_set(a23, 24, 111) in
  let a25 = ints_set(a24, 25, 114) in
  let a26 = ints_set(a25, 26, 107) in
  let a27 = ints_set(a26, 27, 10) in
  ints_set(a27, 28, 10);

// test 6: pos_digits_underscore_dash (len=17, exp=1)
fn ld_6(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 95) in
  let a4 = ints_set(a3, 4, 49) in
  let a5 = ints_set(a4, 5, 45) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 58) in
  let a8 = ints_set(a7, 8, 32) in
  let a9 = ints_set(a8, 9, 101) in
  let a10 = ints_set(a9, 10, 99) in
  let a11 = ints_set(a10, 11, 104) in
  let a12 = ints_set(a11, 12, 111) in
  let a13 = ints_set(a12, 13, 32) in
  let a14 = ints_set(a13, 14, 111) in
  let a15 = ints_set(a14, 15, 107) in
  ints_set(a15, 16, 10);

// test 7: pos_no_space_after_colon (len=10, exp=1)
fn ld_7(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 46) in
  let a5 = ints_set(a4, 5, 47) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 112) in
  let a8 = ints_set(a7, 8, 112) in
  ints_set(a8, 9, 10);

// test 8: pos_multi_spaces_after_colon (len=26, exp=1)
fn ld_8(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 32) in
  let a7 = ints_set(a6, 7, 32) in
  let a8 = ints_set(a7, 8, 46) in
  let a9 = ints_set(a8, 9, 47) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 112) in
  let a12 = ints_set(a11, 12, 112) in
  let a13 = ints_set(a12, 13, 32) in
  let a14 = ints_set(a13, 14, 45) in
  let a15 = ints_set(a14, 15, 45) in
  let a16 = ints_set(a15, 16, 112) in
  let a17 = ints_set(a16, 17, 111) in
  let a18 = ints_set(a17, 18, 114) in
  let a19 = ints_set(a18, 19, 116) in
  let a20 = ints_set(a19, 20, 32) in
  let a21 = ints_set(a20, 21, 56) in
  let a22 = ints_set(a21, 22, 48) in
  let a23 = ints_set(a22, 23, 56) in
  let a24 = ints_set(a23, 24, 48) in
  ints_set(a24, 25, 10);

// test 9: pos_trailing_spaces_cmd (len=14, exp=1)
fn ld_9(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 32) in
  let a12 = ints_set(a11, 12, 32) in
  ints_set(a12, 13, 10);

// test 10: pos_colon_in_cmd (len=53, exp=1)
fn ld_10(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 112) in
  let a6 = ints_set(a5, 6, 121) in
  let a7 = ints_set(a6, 7, 116) in
  let a8 = ints_set(a7, 8, 104) in
  let a9 = ints_set(a8, 9, 111) in
  let a10 = ints_set(a9, 10, 110) in
  let a11 = ints_set(a10, 11, 51) in
  let a12 = ints_set(a11, 12, 32) in
  let a13 = ints_set(a12, 13, 45) in
  let a14 = ints_set(a13, 14, 109) in
  let a15 = ints_set(a14, 15, 32) in
  let a16 = ints_set(a15, 16, 104) in
  let a17 = ints_set(a16, 17, 116) in
  let a18 = ints_set(a17, 18, 116) in
  let a19 = ints_set(a18, 19, 112) in
  let a20 = ints_set(a19, 20, 46) in
  let a21 = ints_set(a20, 21, 115) in
  let a22 = ints_set(a21, 22, 101) in
  let a23 = ints_set(a22, 23, 114) in
  let a24 = ints_set(a23, 24, 118) in
  let a25 = ints_set(a24, 25, 101) in
  let a26 = ints_set(a25, 26, 114) in
  let a27 = ints_set(a26, 27, 32) in
  let a28 = ints_set(a27, 28, 56) in
  let a29 = ints_set(a28, 29, 48) in
  let a30 = ints_set(a29, 30, 48) in
  let a31 = ints_set(a30, 31, 48) in
  let a32 = ints_set(a31, 32, 10) in
  let a33 = ints_set(a32, 33, 114) in
  let a34 = ints_set(a33, 34, 101) in
  let a35 = ints_set(a34, 35, 108) in
  let a36 = ints_set(a35, 36, 101) in
  let a37 = ints_set(a36, 37, 97) in
  let a38 = ints_set(a37, 38, 115) in
  let a39 = ints_set(a38, 39, 101) in
  let a40 = ints_set(a39, 40, 58) in
  let a41 = ints_set(a40, 41, 32) in
  let a42 = ints_set(a41, 42, 101) in
  let a43 = ints_set(a42, 43, 99) in
  let a44 = ints_set(a43, 44, 104) in
  let a45 = ints_set(a44, 45, 111) in
  let a46 = ints_set(a45, 46, 32) in
  let a47 = ints_set(a46, 47, 97) in
  let a48 = ints_set(a47, 48, 58) in
  let a49 = ints_set(a48, 49, 98) in
  let a50 = ints_set(a49, 50, 58) in
  let a51 = ints_set(a50, 51, 99) in
  ints_set(a51, 52, 10);

// test 11: pos_max_type_32 (len=38, exp=1)
fn ld_11(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 97) in
  let a2 = ints_set(a1, 2, 97) in
  let a3 = ints_set(a2, 3, 97) in
  let a4 = ints_set(a3, 4, 97) in
  let a5 = ints_set(a4, 5, 97) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 97) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 97) in
  let a13 = ints_set(a12, 13, 97) in
  let a14 = ints_set(a13, 14, 97) in
  let a15 = ints_set(a14, 15, 97) in
  let a16 = ints_set(a15, 16, 97) in
  let a17 = ints_set(a16, 17, 97) in
  let a18 = ints_set(a17, 18, 97) in
  let a19 = ints_set(a18, 19, 97) in
  let a20 = ints_set(a19, 20, 97) in
  let a21 = ints_set(a20, 21, 97) in
  let a22 = ints_set(a21, 22, 97) in
  let a23 = ints_set(a22, 23, 97) in
  let a24 = ints_set(a23, 24, 97) in
  let a25 = ints_set(a24, 25, 97) in
  let a26 = ints_set(a25, 26, 97) in
  let a27 = ints_set(a26, 27, 97) in
  let a28 = ints_set(a27, 28, 97) in
  let a29 = ints_set(a28, 29, 97) in
  let a30 = ints_set(a29, 30, 97) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 58) in
  let a33 = ints_set(a32, 33, 32) in
  let a34 = ints_set(a33, 34, 114) in
  let a35 = ints_set(a34, 35, 117) in
  let a36 = ints_set(a35, 36, 110) in
  ints_set(a36, 37, 10);

// test 12: pos_single_char_type (len=5, exp=1)
fn ld_12(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 58) in
  let a2 = ints_set(a1, 2, 32) in
  let a3 = ints_set(a2, 3, 120) in
  ints_set(a3, 4, 10);

// test 13: pos_comment_at_eof (len=19, exp=1)
fn ld_13(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 114) in
  let a6 = ints_set(a5, 6, 117) in
  let a7 = ints_set(a6, 7, 110) in
  let a8 = ints_set(a7, 8, 10) in
  let a9 = ints_set(a8, 9, 35) in
  let a10 = ints_set(a9, 10, 32) in
  let a11 = ints_set(a10, 11, 116) in
  let a12 = ints_set(a11, 12, 114) in
  let a13 = ints_set(a12, 13, 97) in
  let a14 = ints_set(a13, 14, 105) in
  let a15 = ints_set(a14, 15, 108) in
  let a16 = ints_set(a15, 16, 105) in
  let a17 = ints_set(a16, 17, 110) in
  ints_set(a17, 18, 103);

// test 14: pos_four_procs (len=46, exp=1)
fn ld_14(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 119) in
  let a8 = ints_set(a7, 8, 10) in
  let a9 = ints_set(a8, 9, 119) in
  let a10 = ints_set(a9, 10, 111) in
  let a11 = ints_set(a10, 11, 114) in
  let a12 = ints_set(a11, 12, 107) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 58) in
  let a16 = ints_set(a15, 16, 32) in
  let a17 = ints_set(a16, 17, 46) in
  let a18 = ints_set(a17, 18, 47) in
  let a19 = ints_set(a18, 19, 119) in
  let a20 = ints_set(a19, 20, 107) in
  let a21 = ints_set(a20, 21, 10) in
  let a22 = ints_set(a21, 22, 99) in
  let a23 = ints_set(a22, 23, 108) in
  let a24 = ints_set(a23, 24, 111) in
  let a25 = ints_set(a24, 25, 99) in
  let a26 = ints_set(a25, 26, 107) in
  let a27 = ints_set(a26, 27, 58) in
  let a28 = ints_set(a27, 28, 32) in
  let a29 = ints_set(a28, 29, 46) in
  let a30 = ints_set(a29, 30, 47) in
  let a31 = ints_set(a30, 31, 99) in
  let a32 = ints_set(a31, 32, 10) in
  let a33 = ints_set(a32, 33, 114) in
  let a34 = ints_set(a33, 34, 101) in
  let a35 = ints_set(a34, 35, 108) in
  let a36 = ints_set(a35, 36, 101) in
  let a37 = ints_set(a36, 37, 97) in
  let a38 = ints_set(a37, 38, 115) in
  let a39 = ints_set(a38, 39, 101) in
  let a40 = ints_set(a39, 40, 58) in
  let a41 = ints_set(a40, 41, 32) in
  let a42 = ints_set(a41, 42, 46) in
  let a43 = ints_set(a42, 43, 47) in
  let a44 = ints_set(a43, 44, 114) in
  ints_set(a44, 45, 10);

// test 15: pos_tab_in_cmd (len=18, exp=1)
fn ld_15(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 9) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 9) in
  let a11 = ints_set(a10, 11, 45) in
  let a12 = ints_set(a11, 12, 45) in
  let a13 = ints_set(a12, 13, 102) in
  let a14 = ints_set(a13, 14, 108) in
  let a15 = ints_set(a14, 15, 97) in
  let a16 = ints_set(a15, 16, 103) in
  ints_set(a16, 17, 10);

// test 16: neg_empty (len=0, exp=0)
fn ld_16(s:ints) -> ints = s;

// test 17: neg_blank_only (len=2, exp=0)
fn ld_17(s:ints) -> ints =
  let a0 = ints_set(s, 0, 10) in
  ints_set(a0, 1, 10);

// test 18: neg_comment_only (len=17, exp=0)
fn ld_18(s:ints) -> ints =
  let a0 = ints_set(s, 0, 35) in
  let a1 = ints_set(a0, 1, 32) in
  let a2 = ints_set(a1, 2, 106) in
  let a3 = ints_set(a2, 3, 117) in
  let a4 = ints_set(a3, 4, 115) in
  let a5 = ints_set(a4, 5, 116) in
  let a6 = ints_set(a5, 6, 32) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 32) in
  let a9 = ints_set(a8, 9, 99) in
  let a10 = ints_set(a9, 10, 111) in
  let a11 = ints_set(a10, 11, 109) in
  let a12 = ints_set(a11, 12, 109) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 110) in
  let a15 = ints_set(a14, 15, 116) in
  ints_set(a15, 16, 10);

// test 19: neg_comments_and_blanks (len=11, exp=0)
fn ld_19(s:ints) -> ints =
  let a0 = ints_set(s, 0, 35) in
  let a1 = ints_set(a0, 1, 32) in
  let a2 = ints_set(a1, 2, 99) in
  let a3 = ints_set(a2, 3, 49) in
  let a4 = ints_set(a3, 4, 10) in
  let a5 = ints_set(a4, 5, 10) in
  let a6 = ints_set(a5, 6, 35) in
  let a7 = ints_set(a6, 7, 32) in
  let a8 = ints_set(a7, 8, 99) in
  let a9 = ints_set(a8, 9, 50) in
  ints_set(a9, 10, 10);

// test 20: neg_missing_colon (len=10, exp=0)
fn ld_20(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 46) in
  let a5 = ints_set(a4, 5, 47) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 112) in
  let a8 = ints_set(a7, 8, 112) in
  ints_set(a8, 9, 10);

// test 21: neg_empty_cmd (len=5, exp=0)
fn ld_21(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  ints_set(a3, 4, 10);

// test 22: neg_empty_cmd_spaces (len=8, exp=0)
fn ld_22(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 32) in
  ints_set(a6, 7, 10);

// test 23: neg_empty_cmd_eof (len=5, exp=0)
fn ld_23(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  ints_set(a3, 4, 32);

// test 24: neg_empty_cmd_crlf (len=7, exp=0)
fn ld_24(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 13) in
  ints_set(a5, 6, 10);

// test 25: neg_leading_space (len=12, exp=0)
fn ld_25(s:ints) -> ints =
  let a0 = ints_set(s, 0, 32) in
  let a1 = ints_set(a0, 1, 119) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 98) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  ints_set(a10, 11, 10);

// test 26: neg_leading_tab (len=12, exp=0)
fn ld_26(s:ints) -> ints =
  let a0 = ints_set(s, 0, 9) in
  let a1 = ints_set(a0, 1, 119) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 98) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  ints_set(a10, 11, 10);

// test 27: neg_uppercase_type (len=11, exp=0)
fn ld_27(s:ints) -> ints =
  let a0 = ints_set(s, 0, 87) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  ints_set(a9, 10, 10);

// test 28: neg_uppercase_mid (len=11, exp=0)
fn ld_28(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 66) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  ints_set(a9, 10, 10);

// test 29: neg_digit_leading_type (len=12, exp=0)
fn ld_29(s:ints) -> ints =
  let a0 = ints_set(s, 0, 49) in
  let a1 = ints_set(a0, 1, 119) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 98) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  ints_set(a10, 11, 10);

// test 30: neg_dash_leading_type (len=12, exp=0)
fn ld_30(s:ints) -> ints =
  let a0 = ints_set(s, 0, 45) in
  let a1 = ints_set(a0, 1, 119) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 98) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  ints_set(a10, 11, 10);

// test 31: neg_underscore_leading (len=12, exp=0)
fn ld_31(s:ints) -> ints =
  let a0 = ints_set(s, 0, 95) in
  let a1 = ints_set(a0, 1, 119) in
  let a2 = ints_set(a1, 2, 101) in
  let a3 = ints_set(a2, 3, 98) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  ints_set(a10, 11, 10);

// test 32: neg_space_before_colon (len=12, exp=0)
fn ld_32(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 32) in
  let a4 = ints_set(a3, 4, 58) in
  let a5 = ints_set(a4, 5, 32) in
  let a6 = ints_set(a5, 6, 46) in
  let a7 = ints_set(a6, 7, 47) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 112) in
  ints_set(a10, 11, 10);

// test 33: neg_type_too_long_33 (len=39, exp=0)
fn ld_33(s:ints) -> ints =
  let a0 = ints_set(s, 0, 97) in
  let a1 = ints_set(a0, 1, 97) in
  let a2 = ints_set(a1, 2, 97) in
  let a3 = ints_set(a2, 3, 97) in
  let a4 = ints_set(a3, 4, 97) in
  let a5 = ints_set(a4, 5, 97) in
  let a6 = ints_set(a5, 6, 97) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 97) in
  let a9 = ints_set(a8, 9, 97) in
  let a10 = ints_set(a9, 10, 97) in
  let a11 = ints_set(a10, 11, 97) in
  let a12 = ints_set(a11, 12, 97) in
  let a13 = ints_set(a12, 13, 97) in
  let a14 = ints_set(a13, 14, 97) in
  let a15 = ints_set(a14, 15, 97) in
  let a16 = ints_set(a15, 16, 97) in
  let a17 = ints_set(a16, 17, 97) in
  let a18 = ints_set(a17, 18, 97) in
  let a19 = ints_set(a18, 19, 97) in
  let a20 = ints_set(a19, 20, 97) in
  let a21 = ints_set(a20, 21, 97) in
  let a22 = ints_set(a21, 22, 97) in
  let a23 = ints_set(a22, 23, 97) in
  let a24 = ints_set(a23, 24, 97) in
  let a25 = ints_set(a24, 25, 97) in
  let a26 = ints_set(a25, 26, 97) in
  let a27 = ints_set(a26, 27, 97) in
  let a28 = ints_set(a27, 28, 97) in
  let a29 = ints_set(a28, 29, 97) in
  let a30 = ints_set(a29, 30, 97) in
  let a31 = ints_set(a30, 31, 97) in
  let a32 = ints_set(a31, 32, 97) in
  let a33 = ints_set(a32, 33, 58) in
  let a34 = ints_set(a33, 34, 32) in
  let a35 = ints_set(a34, 35, 114) in
  let a36 = ints_set(a35, 36, 117) in
  let a37 = ints_set(a36, 37, 110) in
  ints_set(a37, 38, 10);

// test 34: neg_dup_type (len=18, exp=0)
fn ld_34(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 10) in
  let a9 = ints_set(a8, 9, 119) in
  let a10 = ints_set(a9, 10, 101) in
  let a11 = ints_set(a10, 11, 98) in
  let a12 = ints_set(a11, 12, 58) in
  let a13 = ints_set(a12, 13, 32) in
  let a14 = ints_set(a13, 14, 46) in
  let a15 = ints_set(a14, 15, 47) in
  let a16 = ints_set(a15, 16, 98) in
  ints_set(a16, 17, 10);

// test 35: neg_dup_type_later (len=30, exp=0)
fn ld_35(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 10) in
  let a9 = ints_set(a8, 9, 119) in
  let a10 = ints_set(a9, 10, 111) in
  let a11 = ints_set(a10, 11, 114) in
  let a12 = ints_set(a11, 12, 107) in
  let a13 = ints_set(a12, 13, 101) in
  let a14 = ints_set(a13, 14, 114) in
  let a15 = ints_set(a14, 15, 58) in
  let a16 = ints_set(a15, 16, 32) in
  let a17 = ints_set(a16, 17, 46) in
  let a18 = ints_set(a17, 18, 47) in
  let a19 = ints_set(a18, 19, 119) in
  let a20 = ints_set(a19, 20, 10) in
  let a21 = ints_set(a20, 21, 119) in
  let a22 = ints_set(a21, 22, 101) in
  let a23 = ints_set(a22, 23, 98) in
  let a24 = ints_set(a23, 24, 58) in
  let a25 = ints_set(a24, 25, 32) in
  let a26 = ints_set(a25, 26, 46) in
  let a27 = ints_set(a26, 27, 47) in
  let a28 = ints_set(a27, 28, 98) in
  ints_set(a28, 29, 10);

// test 36: neg_dup_type_with_comment (len=31, exp=0)
fn ld_36(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 111) in
  let a2 = ints_set(a1, 2, 114) in
  let a3 = ints_set(a2, 3, 107) in
  let a4 = ints_set(a3, 4, 101) in
  let a5 = ints_set(a4, 5, 114) in
  let a6 = ints_set(a5, 6, 58) in
  let a7 = ints_set(a6, 7, 32) in
  let a8 = ints_set(a7, 8, 46) in
  let a9 = ints_set(a8, 9, 47) in
  let a10 = ints_set(a9, 10, 119) in
  let a11 = ints_set(a10, 11, 10) in
  let a12 = ints_set(a11, 12, 35) in
  let a13 = ints_set(a12, 13, 32) in
  let a14 = ints_set(a13, 14, 115) in
  let a15 = ints_set(a14, 15, 101) in
  let a16 = ints_set(a15, 16, 112) in
  let a17 = ints_set(a16, 17, 10) in
  let a18 = ints_set(a17, 18, 119) in
  let a19 = ints_set(a18, 19, 111) in
  let a20 = ints_set(a19, 20, 114) in
  let a21 = ints_set(a20, 21, 107) in
  let a22 = ints_set(a21, 22, 101) in
  let a23 = ints_set(a22, 23, 114) in
  let a24 = ints_set(a23, 24, 58) in
  let a25 = ints_set(a24, 25, 32) in
  let a26 = ints_set(a25, 26, 46) in
  let a27 = ints_set(a26, 27, 47) in
  let a28 = ints_set(a27, 28, 119) in
  let a29 = ints_set(a28, 29, 50) in
  ints_set(a29, 30, 10);

// test 37: neg_bare_cr (len=23, exp=0)
fn ld_37(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  let a10 = ints_set(a9, 10, 13) in
  let a11 = ints_set(a10, 11, 119) in
  let a12 = ints_set(a11, 12, 111) in
  let a13 = ints_set(a12, 13, 114) in
  let a14 = ints_set(a13, 14, 107) in
  let a15 = ints_set(a14, 15, 101) in
  let a16 = ints_set(a15, 16, 114) in
  let a17 = ints_set(a16, 17, 58) in
  let a18 = ints_set(a17, 18, 32) in
  let a19 = ints_set(a18, 19, 46) in
  let a20 = ints_set(a19, 20, 47) in
  let a21 = ints_set(a20, 21, 119) in
  ints_set(a21, 22, 10);

// test 38: neg_trailing_cr (len=11, exp=0)
fn ld_38(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 112) in
  let a9 = ints_set(a8, 9, 112) in
  ints_set(a9, 10, 13);

// test 39: neg_nul_in_cmd (len=11, exp=0)
fn ld_39(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 0) in
  let a9 = ints_set(a8, 9, 98) in
  ints_set(a9, 10, 10);

// test 40: neg_bell_in_cmd (len=11, exp=0)
fn ld_40(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 7) in
  let a9 = ints_set(a8, 9, 98) in
  ints_set(a9, 10, 10);

// test 41: neg_del_in_cmd (len=11, exp=0)
fn ld_41(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 58) in
  let a4 = ints_set(a3, 4, 32) in
  let a5 = ints_set(a4, 5, 46) in
  let a6 = ints_set(a5, 6, 47) in
  let a7 = ints_set(a6, 7, 97) in
  let a8 = ints_set(a7, 8, 127) in
  let a9 = ints_set(a8, 9, 98) in
  ints_set(a9, 10, 10);

// test 42: neg_nul_in_comment (len=16, exp=0)
fn ld_42(s:ints) -> ints =
  let a0 = ints_set(s, 0, 35) in
  let a1 = ints_set(a0, 1, 32) in
  let a2 = ints_set(a1, 2, 98) in
  let a3 = ints_set(a2, 3, 97) in
  let a4 = ints_set(a3, 4, 100) in
  let a5 = ints_set(a4, 5, 0) in
  let a6 = ints_set(a5, 6, 10) in
  let a7 = ints_set(a6, 7, 119) in
  let a8 = ints_set(a7, 8, 101) in
  let a9 = ints_set(a8, 9, 98) in
  let a10 = ints_set(a9, 10, 58) in
  let a11 = ints_set(a10, 11, 32) in
  let a12 = ints_set(a11, 12, 46) in
  let a13 = ints_set(a12, 13, 47) in
  let a14 = ints_set(a13, 14, 97) in
  ints_set(a14, 15, 10);

// test 43: neg_trunc_type_eof (len=3, exp=0)
fn ld_43(s:ints) -> ints =
  let a0 = ints_set(s, 0, 119) in
  let a1 = ints_set(a0, 1, 101) in
  ints_set(a1, 2, 98);

fn run_all(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 44), 7938, 0), 7939, 0), 7940, 0) in
  let s1 = ints_set(ints_set(s0, 7941, 1), 7942, 1347568454) in
  let t0 = rec_test(ld_0(s1), 0, 1, 22) in
  let t1 = rec_test(ld_1(t0), 1, 1, 13) in
  let t2 = rec_test(ld_2(t1), 2, 1, 42) in
  let t3 = rec_test(ld_3(t2), 3, 1, 38) in
  let t4 = rec_test(ld_4(t3), 4, 1, 28) in
  let t5 = rec_test(ld_5(t4), 5, 1, 29) in
  let t6 = rec_test(ld_6(t5), 6, 1, 17) in
  let t7 = rec_test(ld_7(t6), 7, 1, 10) in
  let t8 = rec_test(ld_8(t7), 8, 1, 26) in
  let t9 = rec_test(ld_9(t8), 9, 1, 14) in
  let t10 = rec_test(ld_10(t9), 10, 1, 53) in
  let t11 = rec_test(ld_11(t10), 11, 1, 38) in
  let t12 = rec_test(ld_12(t11), 12, 1, 5) in
  let t13 = rec_test(ld_13(t12), 13, 1, 19) in
  let t14 = rec_test(ld_14(t13), 14, 1, 46) in
  let t15 = rec_test(ld_15(t14), 15, 1, 18) in
  let t16 = rec_test(ld_16(t15), 16, 0, 0) in
  let t17 = rec_test(ld_17(t16), 17, 0, 2) in
  let t18 = rec_test(ld_18(t17), 18, 0, 17) in
  let t19 = rec_test(ld_19(t18), 19, 0, 11) in
  let t20 = rec_test(ld_20(t19), 20, 0, 10) in
  let t21 = rec_test(ld_21(t20), 21, 0, 5) in
  let t22 = rec_test(ld_22(t21), 22, 0, 8) in
  let t23 = rec_test(ld_23(t22), 23, 0, 5) in
  let t24 = rec_test(ld_24(t23), 24, 0, 7) in
  let t25 = rec_test(ld_25(t24), 25, 0, 12) in
  let t26 = rec_test(ld_26(t25), 26, 0, 12) in
  let t27 = rec_test(ld_27(t26), 27, 0, 11) in
  let t28 = rec_test(ld_28(t27), 28, 0, 11) in
  let t29 = rec_test(ld_29(t28), 29, 0, 12) in
  let t30 = rec_test(ld_30(t29), 30, 0, 12) in
  let t31 = rec_test(ld_31(t30), 31, 0, 12) in
  let t32 = rec_test(ld_32(t31), 32, 0, 12) in
  let t33 = rec_test(ld_33(t32), 33, 0, 39) in
  let t34 = rec_test(ld_34(t33), 34, 0, 18) in
  let t35 = rec_test(ld_35(t34), 35, 0, 30) in
  let t36 = rec_test(ld_36(t35), 36, 0, 31) in
  let t37 = rec_test(ld_37(t36), 37, 0, 23) in
  let t38 = rec_test(ld_38(t37), 38, 0, 11) in
  let t39 = rec_test(ld_39(t38), 39, 0, 11) in
  let t40 = rec_test(ld_40(t39), 40, 0, 11) in
  let t41 = rec_test(ld_41(t40), 41, 0, 11) in
  let t42 = rec_test(ld_42(t41), 42, 0, 16) in
  let t43 = rec_test(ld_43(t42), 43, 0, 3) in
  let ok = (ints_get(t43, 7938, 0) == 44) ? 1 : 0 in
  ints_set(t43, 7943, ok);

fn main(s:ints) -> ints = run_all(s);
