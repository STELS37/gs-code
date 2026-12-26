// Standalone Pure-GS zero-libc Asylum Music Format (.amf) header & sample table guard
// Strict linear s:ints, no recursion, no nested iterate, no bit-31 signed shifts.
// Output slots: [0..43] per-check flags (1=PASS), [60]=passed, [61]=total (44).
// Scratch slots: 65=npat, 66=nord, 67=err. Buffer base: 1024.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn rb(s:ints, idx:int) -> int = r(s, 1024 + idx);
fn wb(s:ints, idx:int, v:int) -> ints = w(s, 1024 + idx, v);

fn zero_buf_step(s:ints, i:int) -> ints = wb(s, i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_buf_step, 2662, s);

fn write_magic_a(s:ints) -> ints =
  let s1 = wb(s, 0, 65) in
  let s2 = wb(s1, 1, 83) in
  let s3 = wb(s2, 2, 89) in
  let s4 = wb(s3, 3, 76) in
  let s5 = wb(s4, 4, 85) in
  wb(s5, 5, 77);

fn write_magic_b(s:ints) -> ints =
  let s1 = wb(s, 6, 32) in
  let s2 = wb(s1, 7, 77) in
  let s3 = wb(s2, 8, 117) in
  let s4 = wb(s3, 9, 115) in
  let s5 = wb(s4, 10, 105) in
  wb(s5, 11, 99);

fn write_magic_c(s:ints) -> ints =
  let s1 = wb(s, 12, 32) in
  let s2 = wb(s1, 13, 70) in
  let s3 = wb(s2, 14, 111) in
  let s4 = wb(s3, 15, 114) in
  let s5 = wb(s4, 16, 109) in
  wb(s5, 17, 97);

fn write_magic_d(s:ints) -> ints =
  let s1 = wb(s, 18, 116) in
  let s2 = wb(s1, 19, 32) in
  let s3 = wb(s2, 20, 86) in
  let s4 = wb(s3, 21, 49) in
  let s5 = wb(s4, 22, 46) in
  wb(s5, 23, 48);

fn write_magic(s:ints) -> ints =
  let s1 = write_magic_a(s) in
  let s2 = write_magic_b(s1) in
  let s3 = write_magic_c(s2) in
  write_magic_d(s3);

fn magic_byte_lo(i:int) -> int =
  (i == 0) ? 65 :
  (i == 1) ? 83 :
  (i == 2) ? 89 :
  (i == 3) ? 76 :
  (i == 4) ? 85 :
  (i == 5) ? 77 :
  (i == 6) ? 32 :
  (i == 7) ? 77 :
  (i == 8) ? 117 :
  (i == 9) ? 115 :
  (i == 10) ? 105 : 99;

fn magic_byte_hi(i:int) -> int =
  (i == 12) ? 32 :
  (i == 13) ? 70 :
  (i == 14) ? 111 :
  (i == 15) ? 114 :
  (i == 16) ? 109 :
  (i == 17) ? 97 :
  (i == 18) ? 116 :
  (i == 19) ? 32 :
  (i == 20) ? 86 :
  (i == 21) ? 49 :
  (i == 22) ? 46 : 48;

fn magic_byte(i:int) -> int =
  (i < 12) ? magic_byte_lo(i) : magic_byte_hi(i);

fn check_magic_step(s:ints, i:int) -> ints =
  let b = rb(s, i) in
  let err = r(s, 67) in
  let exp = magic_byte(i) in
  let nerr = (err != 0) ? err : ((b != exp) ? 2 : 0) in
  w(s, 67, nerr);

fn check_orders_step(s:ints, i:int) -> ints =
  let nord = r(s, 66) in
  let npat = r(s, 65) in
  let err = r(s, 67) in
  let ordv = rb(s, 38 + i) in
  let bad = (i < nord) ? ((ordv >= npat) ? 1 : 0) : 0 in
  let nerr = (err != 0) ? err : ((bad != 0) ? 9 : 0) in
  w(s, 67, nerr);

fn read_u31_le(s:ints, off:int) -> int =
  let b0 = rb(s, off) in
  let b1 = rb(s, off + 1) in
  let b2 = rb(s, off + 2) in
  let b3 = rb(s, off + 3) in
  ((b3 * 256 + b2) * 256 + b1) * 256 + b0;

fn check_sample_one(s:ints, base:int) -> int =
  let ft = rb(s, base + 22) in
  let vol = rb(s, base + 23) in
  let len_hi = rb(s, base + 28) in
  let rs_hi = rb(s, base + 32) in
  let rl_hi = rb(s, base + 36) in
  let slen = read_u31_le(s, base + 25) in
  let rstart = read_u31_le(s, base + 29) in
  let rlen = read_u31_le(s, base + 33) in
  let hi_bad = (len_hi >= 128) ? 1 : ((rs_hi >= 128) ? 1 : ((rl_hi >= 128) ? 1 : 0)) in
  let rep_bad = (rlen > 0) ? ((rstart > slen) ? 1 : ((rlen > slen - rstart) ? 1 : 0)) : 0 in
  (ft > 15) ? 11 :
  (vol > 64) ? 12 :
  (hi_bad != 0) ? 13 :
  (rep_bad != 0) ? 14 : 0;

fn check_samples_step(s:ints, i:int) -> ints =
  let err = r(s, 67) in
  let base = 294 + i * 37 in
  let se = check_sample_one(s, base) in
  let nerr = (err != 0) ? err : se in
  w(s, 67, nerr);

fn validate_amf_samples(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 67, 0) in
  let s2 = iterate(check_samples_step, 64, s1) in
  let se = r(s2, 67) in
  let final_e = (buf_len < 2662) ? 10 : se in
  w(s2, 67, final_e);

fn validate_amf_orders(s:ints, buf_len:int, nord:int, npat:int) -> ints =
  let s1 = w(s, 65, npat) in
  let s2 = w(s1, 66, nord) in
  let s3 = w(s2, 67, 0) in
  let s4 = iterate(check_orders_step, 256, s3) in
  let oe = r(s4, 67) in
  let s5 = validate_amf_samples(s4, buf_len) in
  let se = r(s5, 67) in
  let final_e = (oe != 0) ? oe : se in
  w(s5, 67, final_e);

fn validate_amf(s:ints, buf_len:int) -> ints =
  let s1 = w(s, 67, 0) in
  let s2 = iterate(check_magic_step, 24, s1) in
  let em = r(s2, 67) in
  let spd = rb(s2, 32) in
  let tmp = rb(s2, 33) in
  let nsamp = rb(s2, 34) in
  let npat = rb(s2, 35) in
  let nord = rb(s2, 36) in
  let rst = rb(s2, 37) in
  let e_spd = (spd < 1 || spd > 31) ? 3 : 0 in
  let e_tmp = (tmp < 32 || tmp > 255) ? 4 : 0 in
  let e_ns = (nsamp < 1 || nsamp > 64) ? 5 : 0 in
  let e_np = (npat < 1 || npat > 256) ? 6 : 0 in
  let e_no = (nord < 1 || nord > 256) ? 7 : 0 in
  let hdr_e =
    (buf_len < 294) ? 1 :
    (em != 0) ? em :
    (e_spd != 0) ? e_spd :
    (e_tmp != 0) ? e_tmp :
    (e_ns != 0) ? e_ns :
    (e_np != 0) ? e_np :
    (e_no != 0) ? e_no :
    (rst >= nord) ? 8 : 0 in
  let s3 = validate_amf_orders(s2, buf_len, nord, npat) in
  let oe = r(s3, 67) in
  let final_e = (hdr_e != 0) ? hdr_e : oe in
  w(s3, 67, final_e);

fn set_u32_le(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = wb(s, off, b0) in
  let s2 = wb(s1, off + 1, b1) in
  let s3 = wb(s2, off + 2, b2) in
  wb(s3, off + 3, b3);

fn setup_hdr(s:ints, t:int) -> ints =
  let spd = (t == 2) ? 1 : (t == 3) ? 31 : (t == 20) ? 0 : (t == 21) ? 32 : (t == 22) ? 255 : 6 in
  let tmp = (t == 4) ? 32 : (t == 5) ? 255 : (t == 23) ? 0 : (t == 24) ? 31 : 125 in
  let ns = (t == 1 || t == 6) ? 64 : (t == 25) ? 0 : (t == 26) ? 65 : 1 in
  let np = (t == 1) ? 16 : (t == 7) ? 255 : (t == 27) ? 0 : (t == 31 || t == 32 || t == 33) ? 4 : 1 in
  let no = (t == 1) ? 12 : (t == 8) ? 255 : (t == 28) ? 0 : (t == 29 || t == 30) ? 4 : (t == 31 || t == 33) ? 2 : (t == 32) ? 3 : 1 in
  let rs = (t == 1) ? 4 : (t == 8) ? 254 : (t == 29) ? 4 : (t == 30) ? 9 : 0 in
  let s1 = wb(s, 32, spd) in
  let s2 = wb(s1, 33, tmp) in
  let s3 = wb(s2, 34, ns) in
  let s4 = wb(s3, 35, np) in
  let s5 = wb(s4, 36, no) in
  wb(s5, 37, rs);

fn setup_mut_lo(s:ints, t:int) -> ints =
  let s1 = wb(s, 0, (t == 16) ? 66 : (t == 19) ? 97 : 65) in
  let s2 = wb(s1, 12, (t == 17) ? 95 : 32) in
  let s3 = wb(s2, 23, (t == 18) ? 49 : 48) in
  let s4 = wb(s3, 38, (t == 7) ? 254 : (t == 31) ? 4 : 0) in
  let s5 = wb(s4, 40, (t == 32) ? 9 : (t == 33) ? 200 : 0) in
  wb(s5, 49, (t == 1) ? 15 : 0);

fn setup_mut_hi_a(s:ints, t:int) -> ints =
  let s1 = wb(s, 294 + 22, (t == 11) ? 15 : (t == 36) ? 16 : 0) in
  let s2 = wb(s1, 294 + 23, (t == 11) ? 64 : (t == 38) ? 65 : 0) in
  let s3 = wb(s2, 294 + 63 * 37 + 22, (t == 37) ? 255 : 0) in
  wb(s3, 294 + 17 * 37 + 23, (t == 39) ? 255 : 0);

fn setup_mut_hi_b(s:ints, t:int) -> ints =
  let s1 = wb(s, 294 + 26, (t == 9) ? 4 : (t == 43) ? 2 : 0) in
  let s2 = wb(s1, 294 + 28, (t == 40) ? 128 : 0) in
  let s3 = wb(s2, 294 + 30, (t == 9 || t == 43) ? 1 : 0) in
  let s4 = wb(s3, 294 + 33, (t == 43) ? 1 : 0) in
  wb(s4, 294 + 34, (t == 9) ? 3 : (t == 43) ? 1 : 0);

fn setup_mut_hi_c(s:ints, t:int) -> ints =
  let s1 = wb(s, 363, (t == 41) ? 128 : 0) in
  wb(s1, 404, (t == 42) ? 255 : 0);

fn test_buflen(t:int) -> int =
  (t == 12) ? 2800 :
  (t == 13) ? 0 :
  (t == 14) ? 23 :
  (t == 15) ? 293 :
  (t == 34) ? 294 :
  (t == 35) ? 2661 : 2662;

fn test_exp(t:int) -> int =
  (t <= 12 || t == 33) ? 0 :
  (t <= 15) ? 1 :
  (t <= 19) ? 2 :
  (t <= 22) ? 3 :
  (t <= 24) ? 4 :
  (t <= 26) ? 5 :
  (t == 27) ? 6 :
  (t == 28) ? 7 :
  (t <= 30) ? 8 :
  (t <= 32) ? 9 :
  (t <= 35) ? 10 :
  (t <= 37) ? 11 :
  (t <= 39) ? 12 :
  (t <= 42) ? 13 : 14;

fn run_one(s:ints, t:int) -> ints =
  let s1 = zero_buf(s) in
  let s2 = write_magic(s1) in
  let s3 = setup_hdr(s2, t) in
  let s4 = setup_mut_lo(s3, t) in
  let s5 = setup_mut_hi_a(s4, t) in
  let s6 = setup_mut_hi_b(s5, t) in
  let s7 = setup_mut_hi_c(s6, t) in
  let bl = test_buflen(t) in
  let exp = test_exp(t) in
  let sv = validate_amf(s7, bl) in
  let got = r(sv, 67) in
  let ok = (got == exp) ? 1 : 0 in
  let p = r(sv, 60) in
  let s8 = w(sv, t, ok) in
  w(s8, 60, p + ok);

fn main(s:ints) -> ints =
  let s0 = w(s, 60, 0) in
  let s1 = w(s0, 61, 44) in
  iterate(run_one, 44, s1);
