// GS-CODE-PURE-GS-VEC-VECTREX-CART-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for GCE Vectrex (.vec)
// cartridge header ("g GCE "), BE16 music pointer, and title entry table.
//
// Region layout (8192 ints):
//   0..255    : synthetic .vec cartridge header byte buffer (1 byte per int)
//   6000..6006: scratch slots (err, pos, state, titles, year, music_ptr, char_seen)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_year,
//               last_titles, 0x56454330]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn be16(s:ints, off:int) -> int =
  (rb(s, off) * 256) + rb(s, off + 1);

fn is_digit(b:int) -> int =
  ((b >= 48) && (b <= 57)) ? 1 : 0;

fn is_print(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

fn is_vec_magic(s:ints) -> int =
  ((rb(s, 0) == 103) && (rb(s, 1) == 32) && (rb(s, 2) == 71) &&
   (rb(s, 3) == 67)  && (rb(s, 4) == 69) && (rb(s, 5) == 32)) ? 1 : 0;

fn parse_year(s:ints) -> int =
  let d0 = rb(s, 6) in
  let d1 = rb(s, 7) in
  let d2 = rb(s, 8) in
  let d3 = rb(s, 9) in
  ((is_digit(d0) + is_digit(d1) + is_digit(d2) + is_digit(d3)) == 4)
    ? (((d0 - 48) * 1000) + ((d1 - 48) * 100) + ((d2 - 48) * 10) + (d3 - 48))
    : 0;

// Flat byte-level title table state machine (starts at offset 13):
//   state 0 = expecting entry height OR 0x00 end-of-list
//   state 1 = width
//   state 2 = rel_y
//   state 3 = rel_x
//   state 4 = printable ASCII (32..126) or 0x80 terminator
//   state 5 = done (0x00 end-of-list seen)
fn title_step_active(s:ints, pos:int, st:int) -> ints =
  let b = rb(s, pos) in
  let prev_t = rs(s, 6003) in
  let err =
    ((st == 4) && (b != 128) && (is_print(b) == 0)) ? 6 : 0 in
  let nst =
    (err != 0) ? st :
    ((st == 0) && (b == 0)) ? 5 :
    (st == 0) ? 1 :
    (st == 1) ? 2 :
    (st == 2) ? 3 :
    (st == 3) ? 4 :
    ((st == 4) && (b == 128)) ? 0 :
    4 in
  let nt = ((err == 0) && (st == 4) && (b == 128)) ? (prev_t + 1) : prev_t in
  let s1 = ws(s, 6000, err) in
  let s2 = ws(s1, 6001, pos + 1) in
  let s3 = ws(s2, 6002, nst) in
  ws(s3, 6003, nt);

fn title_step(s:ints, _i:int, buf_len:int) -> ints =
  let err = rs(s, 6000) in
  let pos = rs(s, 6001) in
  let st = rs(s, 6002) in
  ((err != 0) || (st == 5) || (pos >= buf_len)) ? s : title_step_active(s, pos, st);

fn validate_vec_core(s:ints, buf_len:int) -> ints =
  let m_ok = is_vec_magic(s) in
  let yr = parse_year(s) in
  let term = rb(s, 10) in
  let mptr = be16(s, 11) in
  let h_err =
    (buf_len < 14) ? 1 :
    (m_ok == 0) ? 2 :
    ((yr < 1980) || (yr > 2029)) ? 3 :
    (term != 128) ? 4 :
    (mptr == 0) ? 5 :
    0 in
  let s1 = ws(s, 6000, h_err) in
  let s2 = ws(s1, 6001, 13) in
  let s3 = ws(s2, 6002, 0) in
  let s4 = ws(s3, 6003, 0) in
  let s5 = ws(s4, 6004, yr) in
  let s6 = ws(s5, 6005, mptr) in
  let s7 = iterate(title_step, 128, s6, buf_len) in
  let e_after = rs(s7, 6000) in
  let st_after = rs(s7, 6002) in
  let f_err =
    (e_after != 0) ? e_after :
    (st_after == 4) ? 7 :
    (st_after != 5) ? 8 :
    0 in
  ws(s7, 6000, f_err);

// Buffer helpers
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 256, s, 0);

fn w_year(s:ints, d0:int, d1:int, d2:int, d3:int) -> ints =
  let s1 = wb(s, 6, d0) in
  let s2 = wb(s1, 7, d1) in
  let s3 = wb(s2, 8, d2) in
  wb(s3, 9, d3);

fn w_hdr(s:ints, d0:int, d1:int, d2:int, d3:int, term:int, mhi:int, mlo:int) -> ints =
  let s0 = zero_buf(s) in
  let s1 = wb(s0, 0, 103) in
  let s2 = wb(s1, 1, 32) in
  let s3 = wb(s2, 2, 71) in
  let s4 = wb(s3, 3, 67) in
  let s5 = wb(s4, 4, 69) in
  let s6 = wb(s5, 5, 32) in
  let s7 = w_year(s6, d0, d1, d2, d3) in
  let s8 = wb(s7, 10, term) in
  let s9 = wb(s8, 11, mhi) in
  wb(s9, 12, mlo);

// Append 4-byte title header + "TEST\x80" starting at off
fn w_title_test(s:ints, off:int) -> ints =
  let s1 = wb(s, off, 248) in
  let s2 = wb(s1, off + 1, 80) in
  let s3 = wb(s2, off + 2, 32) in
  let s4 = wb(s3, off + 3, 192) in
  let s5 = wb(s4, off + 4, 84) in
  let s6 = wb(s5, off + 5, 69) in
  let s7 = wb(s6, off + 6, 83) in
  let s8 = wb(s7, off + 7, 84) in
  wb(s8, off + 8, 128);

// Standard valid 1-title cart: 13-byte header + 9-byte title + 0x00 end = 23 bytes
fn build_1title(s:ints) -> ints =
  let s1 = w_hdr(s, 49, 57, 56, 50, 128, 253, 13) in
  let s2 = w_title_test(s1, 13) in
  wb(s2, 22, 0);

// 2-title cart: 13 + 9 + 9 + 1 = 32 bytes
fn build_2titles(s:ints) -> ints =
  let s1 = w_hdr(s, 49, 57, 56, 51, 128, 253, 13) in
  let s2 = w_title_test(s1, 13) in
  let s3 = w_title_test(s2, 22) in
  wb(s3, 31, 0);

// Empty title list: 13 + 1 = 14 bytes
fn build_0titles(s:ints) -> ints =
  let s1 = w_hdr(s, 49, 57, 56, 48, 128, 0, 1) in
  wb(s1, 13, 0);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = rs(s, 6000) in
  let ok = (got == exp_err) ? 1 : 0 in
  let s1 = ws(s, 7944 + tid, ok) in
  let prev_tot = rs(s1, 7936) in
  let prev_pass = rs(s1, 7937) in
  let prev_fail = rs(s1, 7938) in
  let prev_ok = rs(s1, 7939) in
  let prev_rej = rs(s1, 7940) in
  let add_ok = ((ok == 1) && (exp_err == 0)) ? 1 : 0 in
  let add_rej = ((ok == 1) && (exp_err != 0)) ? 1 : 0 in
  let s2 = ws(s1, 7936, prev_tot + 1) in
  let s3 = ws(s2, 7937, prev_pass + ok) in
  let s4 = ws(s3, 7938, prev_fail + (1 - ok)) in
  let s5 = ws(s4, 7939, prev_ok + add_ok) in
  ws(s5, 7940, prev_rej + add_rej);

fn run_case(s:ints, tid:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_vec_core(s, buf_len) in
  rec_test(s1, tid, exp_err);

fn t_year_ok(s:ints, tid:int, d0:int, d1:int, d2:int, d3:int) -> ints =
  run_case(w_year(build_1title(s), d0, d1, d2, d3), tid, 23, 0);

fn t_year_bad(s:ints, tid:int, d0:int, d1:int, d2:int, d3:int) -> ints =
  run_case(w_year(build_1title(s), d0, d1, d2, d3), tid, 23, 3);

fn t_mut(s:ints, tid:int, off:int, val:int, blen:int, exp_err:int) -> ints =
  run_case(wb(build_1title(s), off, val), tid, blen, exp_err);

fn run_pos_batch(s:ints) -> ints =
  let s0  = run_case(build_1title(s), 0, 23, 0) in
  let s1  = run_case(build_2titles(s0), 1, 32, 0) in
  let s2  = run_case(build_0titles(s1), 2, 14, 0) in
  let s3  = t_year_ok(s2, 3, 49, 57, 56, 48) in
  let s4  = t_year_ok(s3, 4, 49, 57, 57, 57) in
  let s5  = t_year_ok(s4, 5, 50, 48, 48, 48) in
  let s6  = t_year_ok(s5, 6, 50, 48, 50, 57) in
  let s7  = t_mut(s6, 7, 11, 255, 23, 0) in
  let s8  = t_mut(s7, 8, 12, 255, 23, 0) in
  let s9  = t_mut(s8, 9, 11, 0, 23, 0) in
  let s10 = t_mut(s9, 10, 12, 1, 23, 0) in
  let s11 = t_mut(s10, 11, 17, 32, 23, 0) in
  let s12 = t_mut(s11, 12, 18, 126, 23, 0) in
  let s13 = t_mut(s12, 13, 19, 48, 23, 0) in
  let s14 = t_mut(s13, 14, 20, 57, 23, 0) in
  run_case(build_1title(s14), 15, 64, 0);

fn run_neg_batch1(s:ints) -> ints =
  let s16 = run_case(build_1title(s), 16, 0, 1) in
  let s17 = run_case(build_1title(s16), 17, 10, 1) in
  let s18 = run_case(build_1title(s17), 18, 13, 1) in
  let s19 = t_mut(s18, 19, 0, 71, 23, 2) in
  let s20 = t_mut(s19, 20, 1, 65, 23, 2) in
  let s21 = t_mut(s20, 21, 2, 88, 23, 2) in
  let s22 = t_mut(s21, 22, 3, 68, 23, 2) in
  let s23 = t_mut(s22, 23, 4, 70, 23, 2) in
  let s24 = t_mut(s23, 24, 5, 0, 23, 2) in
  let s25 = t_year_bad(s24, 25, 49, 57, 55, 57) in
  let s26 = t_year_bad(s25, 26, 50, 48, 51, 48) in
  let s27 = t_year_bad(s26, 27, 49, 57, 65, 50) in
  let s28 = t_year_bad(s27, 28, 32, 32, 32, 32) in
  t_year_bad(s28, 29, 49, 56, 57, 57);

fn run_neg_batch2(s:ints) -> ints =
  let s30 = t_mut(s,   30, 10, 0, 23, 4) in
  let s31 = t_mut(s30, 31, 10, 127, 23, 4) in
  let s32 = t_mut(s31, 32, 10, 255, 23, 4) in
  let s33 = run_case(wb(wb(build_1title(s32), 11, 0), 12, 0), 33, 23, 5) in
  let s34 = t_mut(s33, 34, 17, 7, 23, 6) in
  let s35 = t_mut(s34, 35, 18, 10, 23, 6) in
  let s36 = t_mut(s35, 36, 19, 31, 23, 6) in
  let s37 = t_mut(s36, 37, 20, 127, 23, 6) in
  let s38 = t_mut(s37, 38, 20, 200, 23, 6) in
  let s39 = run_case(build_1title(s38), 39, 19, 7) in
  let s40 = run_case(build_1title(s39), 40, 21, 7) in
  let s41 = run_case(build_1title(s40), 41, 15, 8) in
  let s42 = run_case(build_1title(s41), 42, 16, 8) in
  run_case(build_1title(s42), 43, 22, 8);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1447379760);

fn finalize_summary(s:ints) -> ints =
  let yr = rs(s, 6004) in
  let nt = rs(s, 6003) in
  let s1 = ws(s,  7941, yr) in
  let s2 = ws(s1, 7942, nt) in
  ws(s2, 7943, 1447379760);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
