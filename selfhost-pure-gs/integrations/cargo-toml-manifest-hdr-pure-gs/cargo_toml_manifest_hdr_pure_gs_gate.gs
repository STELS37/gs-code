// Rust Cargo.toml manifest TOML subset validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, toml_ok, pkg_ok, semver_ok, 0x43415247 "CARG")
//   100..143   : Per-test diagnostic codes (0 = PASS, 1000 + got*100 + exp = FAIL)
//   200..249   : Line scanner & validator state registers
//   1000..1511 : Input TOML byte buffer (1 byte per i32 slot)
//   2000..2511 : Staged valid Cargo.toml template for compact splice tests

fn rb(s:ints, pos:int) -> int = ints_get(s, 1000 + pos, 0);
fn wb(s:ints, pos:int, v:int) -> ints = ints_set(s, 1000 + pos, v);
fn is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn is_alpha(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122)) ? 1 : 0;
fn is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
fn is_crate_char(b:int) -> int = (is_alpha(b) == 1 || is_digit(b) == 1 || b == 95 || b == 45) ? 1 : 0;

// Section id: 1=package, 2=dependencies, 3=dev-dependencies, 4=build-dependencies, 5=features, 6=lib, 7=workspace, 8=bin
fn match_section(s:ints, off:int, n:int, is_arr:int) -> int =
  (is_arr == 1 && ((n == 3) && (rb(s, off + 0) == 98) && (rb(s, off + 1) == 105) && (rb(s, off + 2) == 110))) ? 8 :
  (is_arr == 0 && ((n == 7) && (rb(s, off + 0) == 112) && (rb(s, off + 1) == 97) && (rb(s, off + 2) == 99) && (rb(s, off + 3) == 107) && (rb(s, off + 4) == 97) && (rb(s, off + 5) == 103) && (rb(s, off + 6) == 101))) ? 1 :
  (is_arr == 0 && ((n == 12) && (rb(s, off + 0) == 100) && (rb(s, off + 1) == 101) && (rb(s, off + 2) == 112) && (rb(s, off + 3) == 101) && (rb(s, off + 4) == 110) && (rb(s, off + 5) == 100) && (rb(s, off + 6) == 101) && (rb(s, off + 7) == 110) && (rb(s, off + 8) == 99) && (rb(s, off + 9) == 105) && (rb(s, off + 10) == 101) && (rb(s, off + 11) == 115))) ? 2 :
  (is_arr == 0 && ((n == 16) && (rb(s, off + 0) == 100) && (rb(s, off + 1) == 101) && (rb(s, off + 2) == 118) && (rb(s, off + 3) == 45) && (rb(s, off + 4) == 100) && (rb(s, off + 5) == 101) && (rb(s, off + 6) == 112) && (rb(s, off + 7) == 101) && (rb(s, off + 8) == 110) && (rb(s, off + 9) == 100) && (rb(s, off + 10) == 101) && (rb(s, off + 11) == 110) && (rb(s, off + 12) == 99) && (rb(s, off + 13) == 105) && (rb(s, off + 14) == 101) && (rb(s, off + 15) == 115))) ? 3 :
  (is_arr == 0 && ((n == 18) && (rb(s, off + 0) == 98) && (rb(s, off + 1) == 117) && (rb(s, off + 2) == 105) && (rb(s, off + 3) == 108) && (rb(s, off + 4) == 100) && (rb(s, off + 5) == 45) && (rb(s, off + 6) == 100) && (rb(s, off + 7) == 101) && (rb(s, off + 8) == 112) && (rb(s, off + 9) == 101) && (rb(s, off + 10) == 110) && (rb(s, off + 11) == 100) && (rb(s, off + 12) == 101) && (rb(s, off + 13) == 110) && (rb(s, off + 14) == 99) && (rb(s, off + 15) == 105) && (rb(s, off + 16) == 101) && (rb(s, off + 17) == 115))) ? 4 :
  (is_arr == 0 && ((n == 8) && (rb(s, off + 0) == 102) && (rb(s, off + 1) == 101) && (rb(s, off + 2) == 97) && (rb(s, off + 3) == 116) && (rb(s, off + 4) == 117) && (rb(s, off + 5) == 114) && (rb(s, off + 6) == 101) && (rb(s, off + 7) == 115))) ? 5 :
  (is_arr == 0 && ((n == 3) && (rb(s, off + 0) == 108) && (rb(s, off + 1) == 105) && (rb(s, off + 2) == 98))) ? 6 :
  (is_arr == 0 && ((n == 9) && (rb(s, off + 0) == 119) && (rb(s, off + 1) == 111) && (rb(s, off + 2) == 114) && (rb(s, off + 3) == 107) && (rb(s, off + 4) == 115) && (rb(s, off + 5) == 112) && (rb(s, off + 6) == 97) && (rb(s, off + 7) == 99) && (rb(s, off + 8) == 101))) ? 7 : 0;

// Package key id: 1=name, 2=version, 3=edition, 0=other
fn match_pkg_key(s:ints, off:int, n:int) -> int =
  ((n == 4) && (rb(s, off + 0) == 110) && (rb(s, off + 1) == 97) && (rb(s, off + 2) == 109) && (rb(s, off + 3) == 101)) ? 1 :
  ((n == 7) && (rb(s, off + 0) == 118) && (rb(s, off + 1) == 101) && (rb(s, off + 2) == 114) && (rb(s, off + 3) == 115) && (rb(s, off + 4) == 105) && (rb(s, off + 5) == 111) && (rb(s, off + 6) == 110)) ? 2 :
  ((n == 7) && (rb(s, off + 0) == 101) && (rb(s, off + 1) == 100) && (rb(s, off + 2) == 105) && (rb(s, off + 3) == 116) && (rb(s, off + 4) == 105) && (rb(s, off + 5) == 111) && (rb(s, off + 6) == 110)) ? 3 : 0;

fn is_valid_edition(s:ints, off:int, n:int) -> int =
  (((n == 4) && (rb(s, off + 0) == 50) && (rb(s, off + 1) == 48) && (rb(s, off + 2) == 49) && (rb(s, off + 3) == 53)) || ((n == 4) && (rb(s, off + 0) == 50) && (rb(s, off + 1) == 48) && (rb(s, off + 2) == 49) && (rb(s, off + 3) == 56)) || ((n == 4) && (rb(s, off + 0) == 50) && (rb(s, off + 1) == 48) && (rb(s, off + 2) == 50) && (rb(s, off + 3) == 49)) || ((n == 4) && (rb(s, off + 0) == 50) && (rb(s, off + 1) == 48) && (rb(s, off + 2) == 50) && (rb(s, off + 3) == 52))) ? 1 : 0;

fn clr_state_step(s:ints, i:int, d:int) -> ints = ints_set(s, 200 + i, 0);
fn clr_buf_step(s:ints, i:int, d:int) -> ints = ints_set(s, 1000 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 512, s, 0);

// State map:
// 200 err, 201 buf_len, 202 cur_sec, 203 in_str, 204 in_cmt, 205 lstart, 206 lend
// 207 eq_pos, 208 q_open, 209 q_close, 210..216 seen singleton section 1..7
// 217 pkg_seen_name, 218 pkg_seen_ver, 219 key_end
// 220 val_name_ok (1=ok), 221 val_name_len, 222 semver_st (0..5, -1=bad)
// 223 saw_q_open, 224 saw_q_close, 225 line_has_nw, 226 lbrack_cnt, 227 rbrack_cnt
// 228 last_rbrack_pos, 229 first_nonws_b, 230 key_start, 231 val_esc
// 232 after_q_nw, 233 trailing_ok

fn reset_line(s:ints) -> ints =
  let s1 = ints_set(s, 203, 0) in
  let s2 = ints_set(s1, 204, 0) in
  let s3 = ints_set(s2, 205, -1) in
  let s4 = ints_set(s3, 206, -1) in
  let s5 = ints_set(s4, 207, -1) in
  let s6 = ints_set(s5, 208, -1) in
  let s7 = ints_set(s6, 209, -1) in
  let s8 = ints_set(s7, 219, -1) in
  let s9 = ints_set(s8, 220, 1) in
  let s10 = ints_set(s9, 221, 0) in
  let s11 = ints_set(s10, 222, 0) in
  let s12 = ints_set(s11, 223, 0) in
  let s13 = ints_set(s12, 224, 0) in
  let s14 = ints_set(s13, 225, 0) in
  let s15 = ints_set(s14, 226, 0) in
  let s16 = ints_set(s15, 227, 0) in
  let s17 = ints_set(s16, 228, -1) in
  let s18 = ints_set(s17, 229, 0) in
  let s19 = ints_set(s18, 230, -1) in
  let s20 = ints_set(s19, 231, 0) in
  ints_set(s20, 232, 0);

fn reset_state(s:ints, n:int) -> ints =
  reset_line(ints_set(iterate(clr_state_step, 50, s, 0), 201, n));

fn next_semver_st(st:int, b:int) -> int =
  st < 0 ? -1 :
  st == 0 ? (is_digit(b) == 1 ? 1 : -1) :
  st == 1 ? (is_digit(b) == 1 ? 1 : (b == 46 ? 2 : -1)) :
  st == 2 ? (is_digit(b) == 1 ? 3 : -1) :
  st == 3 ? (is_digit(b) == 1 ? 3 : (b == 46 ? 4 : -1)) :
  st == 4 ? (is_digit(b) == 1 ? 5 : -1) :
  st == 5 ? (is_digit(b) == 1 ? 5 : -1) : -1;

fn on_section_line(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let ls = ints_get(s, 205, 0) in
  let le = ints_get(s, 206, 0) in
  let is_arr = (rb(s, ls + 1) == 91) ? 1 : 0 in
  let close_ok = is_arr == 1 ? ((le >= ls + 4 && rb(s, le) == 93 && rb(s, le - 1) == 93) ? 1 : 0) : ((le >= ls + 2 && rb(s, le) == 93) ? 1 : 0) in
  let name_off = ls + (is_arr == 1 ? 2 : 1) in
  let name_len = (le - (is_arr == 1 ? 1 : 0)) - name_off in
  let sid = close_ok == 1 ? match_section(s, name_off, name_len, is_arr) : 0 in
  let dup = (sid >= 1 && sid <= 7 && ints_get(s, 209 + sid, 0) == 1) ? 1 : 0 in
  let ne = e0 != 0 ? e0 : close_ok == 0 ? 3 : sid == 0 ? 4 : dup == 1 ? 5 : 0 in
  let s1 = ints_set(s, 200, ne) in
  let s2 = (sid >= 1 && sid <= 7) ? ints_set(s1, 209 + sid, 1) : s1 in
  ints_set(s2, 202, sid > 0 ? sid : ints_get(s2, 202, 0));

fn on_kv_line(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let cur_sec = ints_get(s, 202, 0) in
  let eq = ints_get(s, 207, -1) in
  let ls = ints_get(s, 205, 0) in
  let ke = ints_get(s, 219, -1) in
  let qo = ints_get(s, 208, -1) in
  let qc = ints_get(s, 209, -1) in
  let in_s = ints_get(s, 203, 0) in
  let sqo = ints_get(s, 223, 0) in
  let sqc = ints_get(s, 224, 0) in
  let klen = (ke >= ls && ls >= 0) ? (ke - ls + 1) : 0 in
  let pk = (cur_sec == 1 && klen > 0) ? match_pkg_key(s, ls, klen) : 0 in
  let voff = (qo >= 0) ? (qo + 1) : 0 in
  let vlen = (qo >= 0 && qc > qo) ? (qc - qo - 1) : 0 in
  let bad_q = (in_s == 1 || (sqo == 1 && sqc == 0)) ? 1 : 0 in
  let bad_name = (pk == 1 && (sqo == 0 || sqc == 0 || ints_get(s, 221, 0) < 1 || ints_get(s, 220, 1) == 0)) ? 1 : 0 in
  let bad_ver = (pk == 2 && (sqo == 0 || sqc == 0 || ints_get(s, 222, 0) != 5)) ? 1 : 0 in
  let bad_ed = (pk == 3 && (sqo == 0 || sqc == 0 || is_valid_edition(s, voff, vlen) == 0)) ? 1 : 0 in
  let ne = e0 != 0 ? e0 : cur_sec == 0 ? 6 : bad_q == 1 ? 7 : eq <= ls ? 7 : bad_name == 1 ? 9 : bad_ver == 1 ? 10 : bad_ed == 1 ? 11 : 0 in
  let o_sn = ints_get(s, 217, 0) in
  let o_sv = ints_get(s, 218, 0) in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 217, pk == 1 ? 1 : o_sn) in
  ints_set(s2, 218, pk == 2 ? 1 : o_sv);

fn on_newline(s:ints) -> ints =
  let has_nw = ints_get(s, 225, 0) in
  let fnw = ints_get(s, 229, 0) in
  let s1 = has_nw == 0 ? s : (fnw == 91 ? on_section_line(s) : on_kv_line(s)) in
  reset_line(s1);

fn step_in_str(s:ints, pos:int, b:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let esc = ints_get(s, 231, 0) in
  let vl = ints_get(s, 221, 0) in
  let vnok = ints_get(s, 220, 1) in
  let sv = ints_get(s, 222, 0) in
  b < 32 && b != 9 ? ints_set(s, 200, e0 == 0 ? 2 : e0) :
  esc == 1 ? ints_set(s, 231, 0) :
  b == 92 ? ints_set(s, 231, 1) :
  b == 34 ? ints_set(ints_set(ints_set(s, 203, 0), 209, pos), 224, 1) :
  let good_nc = (vl == 0 ? is_alpha(b) : is_crate_char(b)) in
  let s1 = ints_set(s, 220, good_nc == 1 ? vnok : 0) in
  let s2 = ints_set(s1, 221, vl + 1) in
  let s3 = ints_set(s2, 222, next_semver_st(sv, b)) in
  ints_set(s3, 206, pos);

fn step_outside(s:ints, pos:int, b:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let cmt = ints_get(s, 204, 0) in
  let ls = ints_get(s, 205, -1) in
  let eq = ints_get(s, 207, -1) in
  let ke = ints_get(s, 219, -1) in
  let fnw = ints_get(s, 229, 0) in
  let has_nw = ints_get(s, 225, 0) in
  let sqo = ints_get(s, 223, 0) in
  let o_le = ints_get(s, 206, -1) in
  (b < 32 && b != 9) ? ints_set(s, 200, e0 == 0 ? 2 : e0) :
  cmt == 1 ? s :
  b == 35 ? ints_set(s, 204, 1) :
  is_ws(b) == 1 ? s :
  let s1 = ints_set(s, 225, 1) in
  let s2 = ints_set(s1, 205, ls == -1 ? pos : ls) in
  let s3 = ints_set(s2, 229, has_nw == 0 ? b : fnw) in
  let s4 = ints_set(s3, 206, pos) in
  (b == 34 && eq >= 0 && sqo == 0) ? ints_set(ints_set(ints_set(s4, 203, 1), 208, pos), 223, 1) :
  (b == 61 && eq == -1) ? ints_set(s4, 207, pos) :
  (eq == -1) ? ints_set(s4, 219, pos) : s4;

fn step_byte(s:ints, i:int, d:int) -> ints =
  ints_get(s, 200, 0) != 0 ? s :
  let n = ints_get(s, 201, 0) in
  let b = i == n ? 10 : rb(s, i) in
  b == 13 ? s :
  b == 10 ? on_newline(s) :
  ints_get(s, 203, 0) == 1 ? step_in_str(s, i, b) : step_outside(s, i, b);

fn finalize_cargo(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let seen_pkg = ints_get(s, 210, 0) in
  let seen_ws = ints_get(s, 216, 0) in
  let pkg_ok = (seen_pkg == 1 && (ints_get(s, 217, 0) == 0 || ints_get(s, 218, 0) == 0)) ? 0 : 1 in
  let ne = e0 != 0 ? e0 :
    (seen_pkg == 0 && seen_ws == 0) ? 1 :
    pkg_ok == 0 ? 8 : 0 in
  ints_set(s, 200, ne);

fn cargo_validate(s:ints, buf_len:int) -> ints =
  finalize_cargo(iterate(step_byte, buf_len + 1, reset_state(s, buf_len), 0));

fn rec_test(s:ints, idx:int, expected:int) -> ints =
  let got = ints_get(s, 200, 0) in
  let ok = got == expected ? 1 : 0 in
  let s1 = ints_set(s, 100 + idx, ok == 1 ? 0 : (1000 + got * 100 + expected)) in
  let p = ints_get(s1, 2, 0) in
  let f = ints_get(s1, 3, 0) in
  let s2 = ints_set(s1, 2, p + ok) in
  ints_set(s2, 3, f + (1 - ok));

fn vb_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 99) in
  let c4 = wb(c3, off + 4, 107) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 103) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 93) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 109) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 61);
fn vb_1(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 121) in
  let c4 = wb(c3, off + 4, 95) in
  let c5 = wb(c4, off + 5, 99) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 45) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 118) in
  wb(c14, off + 15, 101);
fn vb_2(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 114) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 105) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 61) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 34) in
  let c9 = wb(c8, off + 9, 48) in
  let c10 = wb(c9, off + 10, 46) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 46) in
  let c13 = wb(c12, off + 13, 48) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 10);
fn vb_3(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 100) in
  let c2 = wb(c1, off + 2, 105) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 61) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 50) in
  let c12 = wb(c11, off + 12, 48) in
  let c13 = wb(c12, off + 13, 50) in
  let c14 = wb(c13, off + 14, 49) in
  wb(c14, off + 15, 34);
fn vb_4(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 91) in
  let c3 = wb(c2, off + 3, 100) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 112) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 100) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 99) in
  let c12 = wb(c11, off + 12, 105) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 93);
fn vb_5(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 114) in
  let c4 = wb(c3, off + 4, 100) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 61) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 49) in
  let c11 = wb(c10, off + 11, 46) in
  let c12 = wb(c11, off + 12, 48) in
  let c13 = wb(c12, off + 13, 34) in
  wb(c13, off + 14, 10);
fn load_base(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let v0 = vb_0(s0, 0) in
  let v1 = vb_1(v0, 16) in
  let v2 = vb_2(v1, 32) in
  let v3 = vb_3(v2, 48) in
  let v4 = vb_4(v3, 64) in
  vb_5(v4, 80);
fn stage_base_step(s:ints, i:int, d:int) -> ints = ints_set(s, 2000 + i, rb(s, i));
fn stage_base(s:ints) -> ints = iterate(stage_base_step, 95, load_base(s), 0);
fn copy_base_step(s:ints, i:int, d:int) -> ints =
  wb(s, ints_get(s, 240, 0) + i, ints_get(s, 2000 + ints_get(s, 241, 0) + i, 0));
fn copy_base_slice(s:ints, dst:int, src:int, n:int) -> ints =
  iterate(copy_base_step, n, ints_set(ints_set(s, 240, dst), 241, src), 0);

fn run_t0(s:ints) -> ints = rec_test(cargo_validate(load_base(s), 95), 0, 0);
fn m1_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 13) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 109) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 61) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 109) in
  let c11 = wb(c10, off + 11, 121) in
  let c12 = wb(c11, off + 12, 95) in
  let c13 = wb(c12, off + 13, 99) in
  let c14 = wb(c13, off + 14, 114) in
  wb(c14, off + 15, 97);
fn m1_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 45) in
  let c3 = wb(c2, off + 3, 49) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 13) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 118) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 114) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 111) in
  let c13 = wb(c12, off + 13, 110) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 61);
fn m1_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 48) in
  let c3 = wb(c2, off + 3, 46) in
  let c4 = wb(c3, off + 4, 49) in
  let c5 = wb(c4, off + 5, 46) in
  let c6 = wb(c5, off + 6, 48) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 13) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 100) in
  let c12 = wb(c11, off + 12, 105) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 105) in
  wb(c14, off + 15, 111);
fn m1_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 61) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 50) in
  let c6 = wb(c5, off + 6, 48) in
  let c7 = wb(c6, off + 7, 50) in
  let c8 = wb(c7, off + 8, 49) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 13) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 13) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 91) in
  wb(c14, off + 15, 100);
fn m1_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 100) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 99) in
  let c8 = wb(c7, off + 8, 105) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 93) in
  let c12 = wb(c11, off + 12, 13) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 101);
fn m1_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 114) in
  let c1 = wb(c0, off + 1, 100) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 61) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 49) in
  let c8 = wb(c7, off + 8, 46) in
  let c9 = wb(c8, off + 9, 48) in
  let c10 = wb(c9, off + 10, 34) in
  wb(c10, off + 11, 13);
fn run_t1(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 9) in
  let s2 = m1_80(m1_64(m1_48(m1_32(m1_16(m1_0(s1, 9), 25), 41), 57), 73), 89) in
  let s3 = copy_base_slice(s2, 101, 94, 1) in
  rec_test(cargo_validate(s3, 102), 1, 0);
fn run_t2(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 94) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 94, 95, 0) in
  rec_test(cargo_validate(s3, 94), 2, 0);
fn m3_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 35) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 108) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 100) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 103) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 99) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 109) in
  let c13 = wb(c12, off + 13, 109) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 110);
fn m3_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  wb(c0, off + 1, 10);
fn run_t3(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m3_16(m3_0(s1, 0), 16) in
  let s3 = copy_base_slice(s2, 18, 0, 95) in
  rec_test(cargo_validate(s3, 113), 3, 0);
fn m4_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  wb(c0, off + 1, 53);
fn run_t4(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 61) in
  let s2 = m4_0(s1, 61) in
  let s3 = copy_base_slice(s2, 63, 63, 32) in
  rec_test(cargo_validate(s3, 95), 4, 0);
fn m5_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  wb(c0, off + 1, 56);
fn run_t5(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 61) in
  let s2 = m5_0(s1, 61) in
  let s3 = copy_base_slice(s2, 63, 63, 32) in
  rec_test(cargo_validate(s3, 95), 5, 0);
fn m6_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 52);
fn run_t6(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 62) in
  let s2 = m6_0(s1, 62) in
  let s3 = copy_base_slice(s2, 63, 63, 32) in
  rec_test(cargo_validate(s3, 95), 6, 0);
fn run_t7(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 48) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 48, 65, 30) in
  rec_test(cargo_validate(s3, 78), 7, 0);
fn w8_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 119) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 114) in
  let c4 = wb(c3, off + 4, 107) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 93) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 109) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 109) in
  wb(c14, off + 15, 98);
fn w8_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 61) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 91) in
  let c7 = wb(c6, off + 7, 93) in
  wb(c7, off + 8, 10);
fn run_t8(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w8_16(w8_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 25), 8, 0);
fn m9_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 91) in
  let c2 = wb(c1, off + 2, 100) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 118) in
  let c5 = wb(c4, off + 5, 45) in
  let c6 = wb(c5, off + 6, 100) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 112) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 100) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 110) in
  let c14 = wb(c13, off + 14, 99) in
  wb(c14, off + 15, 105);
fn m9_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 93) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 112) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 61) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 34);
fn m9_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 91) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 108) in
  let c8 = wb(c7, off + 8, 100) in
  let c9 = wb(c8, off + 9, 45) in
  let c10 = wb(c9, off + 10, 100) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 112) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 100);
fn m9_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 105) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 93) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 99) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 61) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 49) in
  wb(c14, off + 15, 34);
fn m9_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 91) in
  let c2 = wb(c1, off + 2, 102) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 117) in
  let c7 = wb(c6, off + 7, 114) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 93) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 100) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 102) in
  wb(c14, off + 15, 97);
fn m9_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 108) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 61) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 91) in
  let c7 = wb(c6, off + 7, 93) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 91) in
  let c10 = wb(c9, off + 10, 108) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 98) in
  let c13 = wb(c12, off + 13, 93) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 110);
fn m9_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 109) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 61) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 109) in
  let c8 = wb(c7, off + 8, 34) in
  wb(c8, off + 9, 10);
fn run_t9(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m9_96(m9_80(m9_64(m9_48(m9_32(m9_16(m9_0(s1, 95), 111), 127), 143), 159), 175), 191) in
  let s3 = copy_base_slice(s2, 201, 95, 0) in
  rec_test(cargo_validate(s3, 201), 9, 0);
fn m10_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 91) in
  let c2 = wb(c1, off + 2, 91) in
  let c3 = wb(c2, off + 3, 98) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 93) in
  let c7 = wb(c6, off + 7, 93) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 109) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 61) in
  wb(c14, off + 15, 32);
fn m10_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 91) in
  let c5 = wb(c4, off + 5, 91) in
  let c6 = wb(c5, off + 6, 98) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 93) in
  let c10 = wb(c9, off + 10, 93) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 109) in
  wb(c14, off + 15, 101);
fn m10_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 61) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 34) in
  wb(c5, off + 6, 10);
fn run_t10(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m10_32(m10_16(m10_0(s1, 95), 111), 127) in
  let s3 = copy_base_slice(s2, 134, 95, 0) in
  rec_test(cargo_validate(s3, 134), 10, 0);
fn m11_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 50) in
  let c2 = wb(c1, off + 2, 46) in
  let c3 = wb(c2, off + 3, 51) in
  let c4 = wb(c3, off + 4, 52) in
  let c5 = wb(c4, off + 5, 53) in
  let c6 = wb(c5, off + 6, 46) in
  let c7 = wb(c6, off + 7, 54) in
  let c8 = wb(c7, off + 8, 55) in
  let c9 = wb(c8, off + 9, 56) in
  wb(c9, off + 10, 57);
fn run_t11(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 41) in
  let s2 = m11_0(s1, 41) in
  let s3 = copy_base_slice(s2, 52, 46, 49) in
  rec_test(cargo_validate(s3, 101), 11, 0);
fn m12_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 35) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 105) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 103) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 99) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 109);
fn m12_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 109) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 116) in
  wb(c3, off + 4, 10);
fn run_t12(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m12_16(m12_0(s1, 95), 111) in
  let s3 = copy_base_slice(s2, 116, 95, 0) in
  rec_test(cargo_validate(s3, 116), 12, 0);
fn m13_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 65) in
  let c1 = wb(c0, off + 1, 34) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 118) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 111) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 61) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 34) in
  let c14 = wb(c13, off + 14, 48) in
  wb(c14, off + 15, 46);
fn m13_16(s:ints, off:int) -> ints =
  wb(s, off + 0, 48);
fn run_t13(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 18) in
  let s2 = m13_16(m13_0(s1, 18), 34) in
  let s3 = copy_base_slice(s2, 35, 91, 4) in
  rec_test(cargo_validate(s3, 39), 13, 0);
fn run_t14(s:ints) -> ints = rec_test(cargo_validate(clr_buf(s), 0), 14, 1);
fn w15_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 35) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 109) in
  let c5 = wb(c4, off + 5, 109) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 108) in
  let c13 = wb(c12, off + 13, 121) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w15_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  wb(c1, off + 2, 10);
fn run_t15(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w15_16(w15_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 19), 15, 1);
fn m16_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 100) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 112) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 100) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 105) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 93) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 102) in
  wb(c14, off + 15, 111);
fn m16_16(s:ints, off:int) -> ints =
  wb(s, off + 0, 111);
fn run_t16(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 1) in
  let s2 = m16_16(m16_0(s1, 1), 17) in
  let s3 = copy_base_slice(s2, 18, 86, 9) in
  rec_test(cargo_validate(s3, 27), 16, 1);
fn w17_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 102) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 93) in
  let c10 = wb(c9, off + 10, 10) in
  let c11 = wb(c10, off + 11, 100) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 102) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 117);
fn w17_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 108) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 61) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 91) in
  let c6 = wb(c5, off + 6, 93) in
  wb(c6, off + 7, 10);
fn run_t17(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w17_16(w17_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 24), 17, 1);
fn m18_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 1) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 109) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 61) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 34) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 10) in
  let c13 = wb(c12, off + 13, 118) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 114);
fn m18_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 105) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 61) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 49) in
  let c9 = wb(c8, off + 9, 46) in
  wb(c9, off + 10, 48);
fn run_t18(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 9) in
  let s2 = m18_16(m18_0(s1, 9), 25) in
  let s3 = copy_base_slice(s2, 36, 91, 4) in
  rec_test(cargo_validate(s3, 40), 18, 2);
fn m19_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 7);
fn run_t19(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m19_0(s1, 95) in
  let s3 = copy_base_slice(s2, 96, 95, 0) in
  rec_test(cargo_validate(s3, 96), 19, 2);
fn m20_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 27);
fn run_t20(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m20_0(s1, 0) in
  let s3 = copy_base_slice(s2, 1, 0, 95) in
  rec_test(cargo_validate(s3, 96), 20, 2);
fn m21_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 109) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 61) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 34) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 118) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 114) in
  wb(c14, off + 15, 115);
fn m21_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 105) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 61) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 49) in
  let c8 = wb(c7, off + 8, 46) in
  wb(c8, off + 9, 48);
fn run_t21(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 8) in
  let s2 = m21_16(m21_0(s1, 8), 24) in
  let s3 = copy_base_slice(s2, 34, 91, 4) in
  rec_test(cargo_validate(s3, 38), 21, 3);
fn w22_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 91) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 105) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 93) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 109) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 61) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 97);
fn w22_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  wb(c0, off + 1, 10);
fn run_t22(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w22_16(w22_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 18), 22, 3);
fn m23_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 120) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 109) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 61) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 97);
fn m23_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 118) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 61) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 34) in
  let c13 = wb(c12, off + 13, 49) in
  let c14 = wb(c13, off + 14, 46) in
  wb(c14, off + 15, 48);
fn run_t23(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 9) in
  let s2 = m23_16(m23_0(s1, 9), 25) in
  let s3 = copy_base_slice(s2, 41, 91, 4) in
  rec_test(cargo_validate(s3, 45), 23, 3);
fn w24_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 107) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 119) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 93) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 61) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 34) in
  wb(c14, off + 15, 49);
fn w24_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  wb(c0, off + 1, 10);
fn run_t24(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w24_16(w24_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 18), 24, 4);
fn m25_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 114) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 102) in
  let c5 = wb(c4, off + 5, 105) in
  let c6 = wb(c5, off + 6, 108) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 93) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 112) in
  let c12 = wb(c11, off + 12, 116) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 61) in
  wb(c14, off + 15, 32);
fn m25_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 51) in
  wb(c0, off + 1, 10);
fn run_t25(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m25_16(m25_0(s1, 95), 111) in
  let s3 = copy_base_slice(s2, 113, 95, 0) in
  rec_test(cargo_validate(s3, 113), 25, 4);
fn w26_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 91) in
  let c2 = wb(c1, off + 2, 108) in
  let c3 = wb(c2, off + 3, 105) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 93) in
  let c6 = wb(c5, off + 6, 93) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 109) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 61) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 34);
fn w26_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 120) in
  let c1 = wb(c0, off + 1, 34) in
  wb(c1, off + 2, 10);
fn run_t26(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w26_16(w26_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 19), 26, 4);
fn m27_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 99) in
  let c4 = wb(c3, off + 4, 107) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 103) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 93) in
  wb(c8, off + 9, 10);
fn run_t27(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m27_0(s1, 95) in
  let s3 = copy_base_slice(s2, 105, 95, 0) in
  rec_test(cargo_validate(s3, 105), 27, 5);
fn m28_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 100) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 100) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 99) in
  let c10 = wb(c9, off + 10, 105) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 93) in
  wb(c13, off + 14, 10);
fn run_t28(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 95) in
  let s2 = m28_0(s1, 95) in
  let s3 = copy_base_slice(s2, 110, 95, 0) in
  rec_test(cargo_validate(s3, 110), 28, 5);
fn w29_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 91) in
  let c1 = wb(c0, off + 1, 119) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 114) in
  let c4 = wb(c3, off + 4, 107) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 93) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 91) in
  let c13 = wb(c12, off + 13, 119) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 114);
fn w29_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 107) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 112) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 99) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 93) in
  wb(c6, off + 7, 10);
fn run_t29(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w29_16(w29_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 24), 29, 5);
fn m30_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 61) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 34) in
  let c8 = wb(c7, off + 8, 98) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 100) in
  let c11 = wb(c10, off + 11, 34) in
  wb(c11, off + 12, 10);
fn run_t30(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m30_0(s1, 0) in
  let s3 = copy_base_slice(s2, 13, 0, 95) in
  rec_test(cargo_validate(s3, 108), 30, 6);
fn w31_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 102) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 61) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 34) in
  let c7 = wb(c6, off + 7, 49) in
  let c8 = wb(c7, off + 8, 34) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 91) in
  let c11 = wb(c10, off + 11, 119) in
  let c12 = wb(c11, off + 12, 111) in
  let c13 = wb(c12, off + 13, 114) in
  let c14 = wb(c13, off + 14, 107) in
  wb(c14, off + 15, 115);
fn w31_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 112) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 93) in
  wb(c4, off + 5, 10);
fn run_t31(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w31_16(w31_0(s0, 0), 16) in
  rec_test(cargo_validate(s1, 22), 31, 6);
fn m32_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 108) in
  let c4 = wb(c3, off + 4, 111) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 100) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 118) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 114) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 105) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 110);
fn m32_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 61) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 34) in
  let c4 = wb(c3, off + 4, 49) in
  let c5 = wb(c4, off + 5, 46) in
  wb(c5, off + 6, 48);
fn run_t32(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 18) in
  let s2 = m32_16(m32_0(s1, 18), 34) in
  let s3 = copy_base_slice(s2, 41, 91, 4) in
  rec_test(cargo_validate(s3, 45), 32, 7);
fn m33_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 118) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 114) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 105) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 61) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 34) in
  let c12 = wb(c11, off + 12, 49) in
  let c13 = wb(c12, off + 13, 46) in
  wb(c13, off + 14, 48);
fn run_t33(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 14) in
  let s2 = m33_0(s1, 14) in
  let s3 = copy_base_slice(s2, 29, 91, 4) in
  rec_test(cargo_validate(s3, 33), 33, 7);
fn m34_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 61) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 34) in
  let c3 = wb(c2, off + 3, 120) in
  let c4 = wb(c3, off + 4, 34) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 118) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 114) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 105) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 61) in
  wb(c14, off + 15, 32);
fn m34_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 34) in
  let c1 = wb(c0, off + 1, 49) in
  let c2 = wb(c1, off + 2, 46) in
  wb(c2, off + 3, 48);
fn run_t34(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 10) in
  let s2 = m34_16(m34_0(s1, 10), 26) in
  let s3 = copy_base_slice(s2, 30, 91, 4) in
  rec_test(cargo_validate(s3, 34), 34, 7);
fn m35_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 108) in
  wb(c2, off + 3, 121);
fn run_t35(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 18) in
  let s2 = m35_0(s1, 18) in
  let s3 = copy_base_slice(s2, 22, 93, 2) in
  rec_test(cargo_validate(s3, 24), 35, 8);
fn m36_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 118) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 114) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 61) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 34) in
  let c11 = wb(c10, off + 11, 49) in
  let c12 = wb(c11, off + 12, 46) in
  wb(c12, off + 13, 48);
fn run_t36(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 10) in
  let s2 = m36_0(s1, 10) in
  let s3 = copy_base_slice(s2, 24, 91, 4) in
  rec_test(cargo_validate(s3, 28), 36, 8);
fn m37_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 97) in
  wb(c2, off + 3, 100);
fn run_t37(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 18) in
  let s2 = m37_0(s1, 18) in
  let s3 = copy_base_slice(s2, 22, 28, 67) in
  rec_test(cargo_validate(s3, 89), 37, 9);
fn run_t38(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 18) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 18, 28, 67) in
  rec_test(cargo_validate(s3, 85), 38, 9);
fn m39_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 98) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 100) in
  let c3 = wb(c2, off + 3, 46) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 109) in
  wb(c6, off + 7, 101);
fn run_t39(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 18) in
  let s2 = m39_0(s1, 18) in
  let s3 = copy_base_slice(s2, 26, 28, 67) in
  rec_test(cargo_validate(s3, 93), 39, 9);
fn run_t40(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 41) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 41, 43, 52) in
  rec_test(cargo_validate(s3, 93), 40, 10);
fn m41_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 46) in
  wb(c1, off + 2, 97);
fn run_t41(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 41) in
  let s2 = m41_0(s1, 41) in
  let s3 = copy_base_slice(s2, 44, 44, 51) in
  rec_test(cargo_validate(s3, 95), 41, 10);
fn m42_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 48);
fn run_t42(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 62) in
  let s2 = m42_0(s1, 62) in
  let s3 = copy_base_slice(s2, 63, 63, 32) in
  rec_test(cargo_validate(s3, 95), 42, 11);
fn m43_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 57) in
  wb(c0, off + 1, 57);
fn run_t43(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 61) in
  let s2 = m43_0(s1, 61) in
  let s3 = copy_base_slice(s2, 63, 63, 32) in
  rec_test(cargo_validate(s3, 95), 43, 11);

fn run_batch0(s:ints) -> ints =
  let v0 = run_t0(s) in
  let v1 = run_t1(v0) in
  let v2 = run_t2(v1) in
  let v3 = run_t3(v2) in
  let v4 = run_t4(v3) in
  let v5 = run_t5(v4) in
  let v6 = run_t6(v5) in
  let v7 = run_t7(v6) in
  let v8 = run_t8(v7) in
  let v9 = run_t9(v8) in
  run_t10(v9);

fn run_batch1(s:ints) -> ints =
  let v11 = run_t11(s) in
  let v12 = run_t12(v11) in
  let v13 = run_t13(v12) in
  let v14 = run_t14(v13) in
  let v15 = run_t15(v14) in
  let v16 = run_t16(v15) in
  let v17 = run_t17(v16) in
  let v18 = run_t18(v17) in
  let v19 = run_t19(v18) in
  let v20 = run_t20(v19) in
  run_t21(v20);

fn run_batch2(s:ints) -> ints =
  let v22 = run_t22(s) in
  let v23 = run_t23(v22) in
  let v24 = run_t24(v23) in
  let v25 = run_t25(v24) in
  let v26 = run_t26(v25) in
  let v27 = run_t27(v26) in
  let v28 = run_t28(v27) in
  let v29 = run_t29(v28) in
  let v30 = run_t30(v29) in
  let v31 = run_t31(v30) in
  run_t32(v31);

fn run_batch3(s:ints) -> ints =
  let v33 = run_t33(s) in
  let v34 = run_t34(v33) in
  let v35 = run_t35(v34) in
  let v36 = run_t36(v35) in
  let v37 = run_t37(v36) in
  let v38 = run_t38(v37) in
  let v39 = run_t39(v38) in
  let v40 = run_t40(v39) in
  let v41 = run_t41(v40) in
  let v42 = run_t42(v41) in
  run_t43(v42);

fn main(s:ints) -> ints =
  let sb = stage_base(s) in
  let s0 = ints_set(sb, 2, 0) in
  let s1 = ints_set(s0, 3, 0) in
  let s2 = run_batch3(run_batch2(run_batch1(run_batch0(s1)))) in
  let passed = ints_get(s2, 2, 0) in
  let failed = ints_get(s2, 3, 0) in
  let ok = (passed == 44 && failed == 0) ? 1 : 0 in
  let r0 = ints_set(s2, 0, ok) in
  let r1 = ints_set(r0, 1, 44) in
  let r2 = ints_set(r1, 4, ok) in
  let r3 = ints_set(r2, 5, ok) in
  let r4 = ints_set(r3, 6, ok) in
  ints_set(r4, 7, 1128354375);
