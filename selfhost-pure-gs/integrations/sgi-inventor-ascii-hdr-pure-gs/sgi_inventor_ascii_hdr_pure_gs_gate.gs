// SGI Open Inventor (#Inventor V2.1 ascii / V2.0 ascii) header & balanced brace validator
// Standalone Pure-GS zero-libc ELF64 self-test gate (44/44 vectors)
// Magic: 0x494E5641 ("INVA" = 1229870657)
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn clr_byte(s:ints, i:int, _p:int) -> ints = w(s, 128 + i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_byte, 256, s, 0);

fn rb(s:ints, off:int) -> int =
  let c = (off < 0) ? 0 : ((off > 255) ? 255 : off) in
  r(s, 128 + c);

fn wb(s:ints, off:int, v:int) -> ints = w(s, 128 + off, v);

fn wb4(s:ints, off:int, c:int) -> ints =
  wb(wb(wb(wb(s, off, c), off + 1, c), off + 2, c), off + 3, c);

fn wb16(s:ints, off:int, c:int) -> ints =
  wb4(wb4(wb4(wb4(s, off, c), off + 4, c), off + 8, c), off + 12, c);

fn wb17(s:ints, off:int, c:int) -> ints =
  wb(wb16(s, off, c), off + 16, c);

// Write "#Inventor V2.1 ascii" (minor = 49 for '1', 48 for '0')
fn put_hdr(s:ints, minor:int) -> ints =
  let s1 = clear_buf(s) in
  let s2 = wb(s1, 0, 35) in   // '#'
  let s3 = wb(s2, 1, 73) in   // 'I'
  let s4 = wb(s3, 2, 110) in  // 'n'
  let s5 = wb(s4, 3, 118) in  // 'v'
  let s6 = wb(s5, 4, 101) in  // 'e'
  let s7 = wb(s6, 5, 110) in  // 'n'
  let s8 = wb(s7, 6, 116) in  // 't'
  let s9 = wb(s8, 7, 111) in  // 'o'
  let s10 = wb(s9, 8, 114) in // 'r'
  let s11 = wb(s10, 9, 32) in // ' '
  let s12 = wb(s11, 10, 86) in // 'V'
  let s13 = wb(s12, 11, 50) in // '2'
  let s14 = wb(s13, 12, 46) in // '.'
  let s15 = wb(s14, 13, minor) in
  let s16 = wb(s15, 14, 32) in // ' '
  let s17 = wb(s16, 15, 97) in // 'a'
  let s18 = wb(s17, 16, 115) in // 's'
  let s19 = wb(s18, 17, 99) in // 'c'
  let s20 = wb(s19, 18, 105) in // 'i'
  wb(s20, 19, 105);            // 'i'

fn check_hdr(s:ints, buf_len:int) -> int =
  let prefix_ok =
    ((buf_len >= 20) && (buf_len <= 256) &&
     (rb(s, 0) == 35) && (rb(s, 1) == 73) && (rb(s, 2) == 110) && (rb(s, 3) == 118) &&
     (rb(s, 4) == 101) && (rb(s, 5) == 110) && (rb(s, 6) == 116) && (rb(s, 7) == 111) &&
     (rb(s, 8) == 114) && (rb(s, 9) == 32) && (rb(s, 10) == 86) && (rb(s, 11) == 50) &&
     (rb(s, 12) == 46) && ((rb(s, 13) == 48) || (rb(s, 13) == 49)) &&
     (rb(s, 14) == 32) && (rb(s, 15) == 97) && (rb(s, 16) == 115) &&
     (rb(s, 17) == 99) && (rb(s, 18) == 105) && (rb(s, 19) == 105)) ? 1 : 0
  in
  let eol_ok =
    (buf_len == 20) ? 1 :
    ((rb(s, 20) == 10) ? 1 :
    (((rb(s, 20) == 13) && (buf_len > 21) && (rb(s, 21) == 10)) ? 1 : 0))
  in
  ((prefix_ok == 1) && (eol_ok == 1)) ? 1 : 0;

fn body_start_off(s:ints, buf_len:int) -> int =
  (buf_len == 20) ? 20 :
  ((rb(s, 20) == 10) ? 21 : 22);

fn is_allowed_ch(c:int) -> int =
  (((c >= 32) && (c <= 126)) || (c == 9) || (c == 10) || (c == 13)) ? 1 : 0;

fn scan_step(s:ints, i:int, _p:int) -> ints =
  let bstart = r(s, 70) in
  let blen = r(s, 71) in
  let active = ((i >= bstart) && (i < blen)) ? 1 : 0 in
  let c = rb(s, i) in
  let inc = r(s, 64) in
  let ins = r(s, 65) in
  let esc = r(s, 66) in
  let bd = r(s, 67) in
  let kd = r(s, 68) in
  let er = r(s, 69) in
  let bad_ch = ((active == 1) && (is_allowed_ch(c) == 0)) ? 1 : 0 in
  let n_inc =
    (active == 0) ? inc :
    ((inc == 1) ? ((c == 10) ? 0 : 1) :
    (((ins == 0) && (c == 35)) ? 1 : 0))
  in
  let n_ins =
    (active == 0) ? ins :
    ((inc == 1) ? 0 :
    ((ins == 1) ? (((esc == 0) && (c == 34)) ? 0 : 1) :
    ((c == 34) ? 1 : 0)))
  in
  let n_esc =
    (active == 0) ? esc :
    ((inc == 1) ? 0 :
    ((ins == 1) ? ((esc == 1) ? 0 : ((c == 92) ? 1 : 0)) : 0))
  in
  let is_code = ((active == 1) && (inc == 0) && (ins == 0)) ? 1 : 0 in
  let n_bd = bd + ((is_code == 1) ? ((c == 123) ? 1 : ((c == 125) ? -1 : 0)) : 0) in
  let n_kd = kd + ((is_code == 1) ? ((c == 91) ? 1 : ((c == 93) ? -1 : 0)) : 0) in
  let bad_d = ((n_bd < 0) || (n_bd > 16) || (n_kd < 0) || (n_kd > 16)) ? 1 : 0 in
  let n_er = ((er == 1) || (bad_ch == 1) || (bad_d == 1)) ? 1 : 0 in
  let s1 = w(s, 64, n_inc) in
  let s2 = w(s1, 65, n_ins) in
  let s3 = w(s2, 66, n_esc) in
  let s4 = w(s3, 67, n_bd) in
  let s5 = w(s4, 68, n_kd) in
  w(s5, 69, n_er);

// Linear validator: stores 0 (valid) or 1 (invalid) in slot 72
fn eval_and_rec(s:ints, idx:int, buf_len:int, expected:int) -> ints =
  let h_ok = check_hdr(s, buf_len) in
  let bstart = body_start_off(s, buf_len) in
  let s1 = w(s, 64, 0) in
  let s2 = w(s1, 65, 0) in
  let s3 = w(s2, 66, 0) in
  let s4 = w(s3, 67, 0) in
  let s5 = w(s4, 68, 0) in
  let s6 = w(s5, 69, 0) in
  let s7 = w(s6, 70, bstart) in
  let s8 = w(s7, 71, buf_len) in
  let s9 = iterate(scan_step, 256, s8, 0) in
  let valid =
    ((h_ok == 1) &&
     (r(s9, 69) == 0) &&
     (r(s9, 65) == 0) &&
     (r(s9, 66) == 0) &&
     (r(s9, 67) == 0) &&
     (r(s9, 68) == 0)) ? 1 : 0
  in
  let actual = (valid == 1) ? 0 : 1 in
  let ok = (actual == expected) ? 1 : 0 in
  let s10 = w(s9, 1024 + idx, ok) in
  w(s10, 1100 + idx, actual);

fn p_c4(s:ints) -> ints = wb(wb(s, 21, 123), 22, 125);
fn p_c5(s:ints) -> ints = wb(wb(s, 21, 91), 22, 93);
fn p_c6(s:ints) -> ints = wb(wb(wb(wb(s, 21, 123), 22, 91), 23, 93), 24, 125);
fn p_c7(s:ints) -> ints = wb(wb(wb(wb(wb(s, 21, 35), 22, 104), 23, 10), 24, 123), 25, 125);
fn p_c8(s:ints) -> ints = wb(wb(wb(wb(wb(wb(s, 21, 35), 22, 123), 23, 91), 24, 10), 25, 123), 26, 125);
fn p_c9(s:ints) -> ints = wb(wb(wb(wb(s, 21, 34), 22, 123), 23, 91), 24, 34);
fn p_c10(s:ints) -> ints = wb(wb(wb(wb(wb(s, 21, 34), 22, 92), 23, 34), 24, 123), 25, 34);
fn p_c11(s:ints) -> ints = wb(wb(wb(wb(s, 21, 34), 22, 92), 23, 92), 24, 34);
fn p_c12(s:ints) -> ints = wb(wb(wb(s, 22, 9), 23, 123), 24, 125);
fn p_c13(s:ints) -> ints = wb16(wb16(s, 21, 123), 37, 125);
fn p_c14(s:ints) -> ints = wb(wb(wb(wb(wb(wb(wb(wb(s, 21, 123), 22, 125), 23, 35), 24, 99), 25, 10), 26, 34), 27, 120), 28, 34);
fn p_c15(s:ints) -> ints = wb16(wb16(s, 21, 91), 37, 93);

fn p_eol(s:ints, idx:int) -> ints =
  ((idx == 0) || (idx == 1)) ? s :
  (((idx == 3) || (idx == 12)) ? wb(wb(s, 20, 13), 21, 10) : wb(s, 20, 10));

fn run_pos(s:ints, idx:int) -> ints =
  let minor = ((idx == 1) || (idx == 3) || (idx == 14)) ? 48 : 49 in
  let s0 = put_hdr(s, minor) in
  let s1 = p_eol(s0, idx) in
  let s2 =
    (idx == 4) ? p_c4(s1) :
    ((idx == 5) ? p_c5(s1) :
    ((idx == 6) ? p_c6(s1) :
    ((idx == 7) ? p_c7(s1) :
    ((idx == 8) ? p_c8(s1) :
    ((idx == 9) ? p_c9(s1) :
    ((idx == 10) ? p_c10(s1) :
    ((idx == 11) ? p_c11(s1) :
    ((idx == 12) ? p_c12(s1) :
    ((idx == 13) ? p_c13(s1) :
    ((idx == 14) ? p_c14(s1) :
    ((idx == 15) ? p_c15(s1) : s1)))))))))))
  in
  let len =
    ((idx == 0) || (idx == 1)) ? 20 :
    ((idx == 2) ? 21 :
    ((idx == 3) ? 22 :
    (((idx == 4) || (idx == 5)) ? 23 :
    (((idx == 6) || (idx == 9) || (idx == 11) || (idx == 12)) ? 25 :
    (((idx == 7) || (idx == 10)) ? 26 :
    ((idx == 8) ? 27 :
    (((idx == 13) || (idx == 15)) ? 53 : 29)))))))
  in
  eval_and_rec(s2, idx, len, 0);

fn nh_bin(s:ints) -> ints =
  wb(wb(wb(wb(wb(s, 15, 98), 16, 105), 17, 110), 18, 97), 19, 114);

fn run_neg_hdr(s:ints, idx:int) -> ints =
  let s0 = put_hdr(s, 49) in
  let s1 =
    (idx == 19) ? wb(s0, 0, 36) :
    ((idx == 20) ? wb(s0, 1, 88) :
    ((idx == 21) ? wb(s0, 11, 49) :
    ((idx == 22) ? wb(s0, 11, 51) :
    ((idx == 23) ? wb(s0, 13, 50) :
    ((idx == 24) ? wb(s0, 13, 57) :
    ((idx == 25) ? nh_bin(s0) :
    ((idx == 26) ? wb(s0, 14, 95) :
    ((idx == 27) ? wb(s0, 20, 88) :
    ((idx == 28) ? wb(wb(s0, 20, 13), 21, 88) : s0)))))))))
  in
  let len =
    (idx == 16) ? 0 :
    ((idx == 17) ? 10 :
    ((idx == 18) ? 19 :
    ((idx == 27) ? 21 :
    ((idx == 28) ? 22 :
    ((idx == 29) ? 257 : 20)))))
  in
  eval_and_rec(s1, idx, len, 1);

fn nb_34(s:ints) -> ints = wb(wb(s, 21, 125), 22, 123);
fn nb_35(s:ints) -> ints = wb(wb(s, 21, 93), 22, 91);
fn nb_36(s:ints) -> ints = wb(wb(s, 21, 34), 22, 97);
fn nb_37(s:ints) -> ints = wb(wb(wb(s, 21, 34), 22, 92), 23, 34);
fn nb_38(s:ints) -> ints = wb17(wb17(s, 21, 123), 38, 125);
fn nb_39(s:ints) -> ints = wb17(wb17(s, 21, 91), 38, 93);

fn run_neg_body(s:ints, idx:int) -> ints =
  let s0 = wb(put_hdr(s, 49), 20, 10) in
  let s1 =
    (idx == 30) ? wb(s0, 21, 123) :
    ((idx == 31) ? wb(s0, 21, 125) :
    ((idx == 32) ? wb(s0, 21, 91) :
    ((idx == 33) ? wb(s0, 21, 93) :
    ((idx == 34) ? nb_34(s0) :
    ((idx == 35) ? nb_35(s0) :
    ((idx == 36) ? nb_36(s0) :
    ((idx == 37) ? nb_37(s0) :
    ((idx == 38) ? nb_38(s0) :
    ((idx == 39) ? nb_39(s0) :
    ((idx == 40) ? wb(s0, 21, 0) :
    ((idx == 41) ? wb(s0, 21, 7) :
    ((idx == 42) ? wb(s0, 21, 127) : wb(s0, 21, 128)))))))))))))
  in
  let len =
    ((idx == 34) || (idx == 35) || (idx == 36)) ? 23 :
    ((idx == 37) ? 24 :
    (((idx == 38) || (idx == 39)) ? 55 : 22))
  in
  eval_and_rec(s1, idx, len, 1);

fn run_one(s:ints, idx:int, _p:int) -> ints =
  (idx < 16) ? run_pos(s, idx) : ((idx < 30) ? run_neg_hdr(s, idx) : run_neg_body(s, idx));

fn agg_step(s:ints, idx:int, _p:int) -> ints =
  let ok = r(s, 1024 + idx) in
  let passed = r(s, 1) + ok in
  let ff = r(s, 3) in
  let new_ff = ((ok == 0) && (ff == -1)) ? idx : ff in
  let g1 = r(s, 4) + ((idx < 16) ? ok : 0) in
  let g2 = r(s, 5) + (((idx >= 16) && (idx < 30)) ? ok : 0) in
  let g3 = r(s, 6) + ((idx >= 30) ? ok : 0) in
  let s1 = w(s, 1, passed) in
  let s2 = w(s1, 3, new_ff) in
  let s3 = w(s2, 4, g1) in
  let s4 = w(s3, 5, g2) in
  w(s4, 6, g3);

fn main(s:ints) -> ints =
  let s0 = iterate(run_one, 44, s, 0) in
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 44) in
  let s3 = w(s2, 3, -1) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 0) in
  let s6 = w(s5, 6, 0) in
  let s7 = iterate(agg_step, 44, s6, 0) in
  let overall = (r(s7, 1) == 44) ? 1 : 0 in
  let s8 = w(s7, 0, overall) in
  w(s8, 7, 1229870657);
