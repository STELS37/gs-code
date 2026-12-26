// Monkey's Audio (APE .ape) Descriptor & Header v3.98+ Parser & Security Verifier (Pure-GS zero-libc)
// Verifies exact "MAC " magic, LE16 version [3980..4999], padding==0, descriptor_bytes>=52,
// header_bytes>=24, seek_table_bytes/header_data_bytes anti-overflow bounds,
// compression_level {1000,2000,3000,4000,5000}, blocks_per_frame>0, total_frames>=1,
// bits_per_sample {8,16,24}, channels {1,2}, sample_rate [8000..192000].

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u16le(s:ints, p:int) -> int = r(s, p) | (r(s, p + 1) << 8);

fn i32le_nonneg(s:ints, p:int) -> int =
  ((r(s, p + 3) & 128) != 0) ? -1 :
  (r(s, p) | (r(s, p + 1) << 8) | (r(s, p + 2) << 16) | (r(s, p + 3) << 24));

fn eq4(s:ints, p:int, a:int, b:int, c:int, d:int) -> int =
  (r(s, p) == a && r(s, p + 1) == b && r(s, p + 2) == c && r(s, p + 3) == d) ? 1 : 0;

fn is_mac_magic(s:ints, p:int) -> int = eq4(s, p, 77, 65, 67, 32);

fn is_comp_ok(v:int) -> int =
  (v == 1000 || v == 2000 || v == 3000 || v == 4000 || v == 5000) ? 1 : 0;

fn is_bps_ok(v:int) -> int =
  (v == 8 || v == 16 || v == 24) ? 1 : 0;

fn is_ch_ok(v:int) -> int =
  (v == 1 || v == 2) ? 1 : 0;

fn is_sr_ok(v:int) -> int =
  (v >= 8000 && v <= 192000) ? 1 : 0;

fn wr4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, p, a) in
  let s2 = w(s1, p + 1, b) in
  let s3 = w(s2, p + 2, c) in
  w(s3, p + 3, d);

fn wr_u16le(s:ints, p:int, v:int) -> ints =
  let s1 = w(s, p, v & 255) in
  w(s1, p + 1, (v >> 8) & 255);

fn wr_u32le(s:ints, p:int, v:int) -> ints =
  let s1 = w(s, p, v & 255) in
  let s2 = w(s1, p + 1, (v >> 8) & 255) in
  let s3 = w(s2, p + 2, (v >> 16) & 255) in
  w(s3, p + 3, (v >> 24) & 255);

fn set_err(s:ints, code:int) -> ints =
  let e = r(s, 7001) in
  (e != 0) ? s : w(s, 7001, code);

fn ape_reset(s:ints, blen:int) -> ints =
  let s1 = zero_range(s, 7000, 32) in
  w(s1, 7000, blen);

fn __l_desc_bounds(s:ints, blen:int, dsz:int, hsz:int, stsz:int, hdsz:int) -> ints =
  (dsz < 52) ? set_err(s, 5) :
  (hsz < 24) ? set_err(s, 6) :
  (stsz < 0) ? set_err(s, 7) :
  (hdsz < 0) ? set_err(s, 8) :
  (dsz > blen) ? set_err(s, 9) :
  (hsz > blen - dsz) ? set_err(s, 10) :
  (stsz > blen - dsz - hsz) ? set_err(s, 11) :
  (hdsz > blen - dsz - hsz - stsz) ? set_err(s, 12) :
  __l_desc_save(s, dsz, hsz, stsz, hdsz);

fn __l_desc_save(s:ints, dsz:int, hsz:int, stsz:int, hdsz:int) -> ints =
  let s1 = w(s, 7004, dsz) in
  let s2 = w(s1, 7005, hsz) in
  let s3 = w(s2, 7006, stsz) in
  w(s3, 7007, hdsz);

fn __l_desc_fields(s:ints, blen:int) -> ints =
  let ver = u16le(s, 4) in
  let pad = u16le(s, 6) in
  let dsz = i32le_nonneg(s, 8) in
  let hsz = i32le_nonneg(s, 12) in
  let stsz = i32le_nonneg(s, 16) in
  let hdsz = i32le_nonneg(s, 20) in
  (ver < 3980 || ver > 4999) ? set_err(s, 3) :
  (pad != 0) ? set_err(s, 4) :
  let s1 = w(s, 7002, ver) in
  let s2 = w(s1, 7003, pad) in
  __l_desc_bounds(s2, blen, dsz, hsz, stsz, hdsz);

fn ape_parse_desc(s:ints) -> ints =
  let blen = r(s, 7000) in
  let mg = is_mac_magic(s, 0) in
  (blen < 76) ? set_err(s, 1) :
  (mg == 0) ? set_err(s, 2) :
  __l_desc_fields(s, blen);

fn __l_hdr_save(s:ints, comp:int, bpf:int, tf:int, bps:int, ch:int, sr:int) -> ints =
  let s1 = w(s, 7010, comp) in
  let s2 = w(s1, 7011, bpf) in
  let s3 = w(s2, 7012, tf) in
  let s4 = w(s3, 7013, bps) in
  let s5 = w(s4, 7014, ch) in
  w(s5, 7015, sr);

fn __l_hdr_check_audio(s:ints, comp:int, bpf:int, tf:int, bps:int, ch:int, sr:int) -> ints =
  (is_bps_ok(bps) == 0) ? set_err(s, 24) :
  (is_ch_ok(ch) == 0) ? set_err(s, 25) :
  (is_sr_ok(sr) == 0) ? set_err(s, 26) :
  __l_hdr_save(s, comp, bpf, tf, bps, ch, sr);

fn __l_hdr_fields(s:ints, off:int) -> ints =
  let comp = u16le(s, off) in
  let bpf = i32le_nonneg(s, off + 4) in
  let ffb = i32le_nonneg(s, off + 8) in
  let tf = i32le_nonneg(s, off + 12) in
  let bps = u16le(s, off + 16) in
  let ch = u16le(s, off + 18) in
  let sr = i32le_nonneg(s, off + 20) in
  (is_comp_ok(comp) == 0) ? set_err(s, 20) :
  (bpf <= 0) ? set_err(s, 21) :
  (tf < 1) ? set_err(s, 22) :
  (ffb < 0) ? set_err(s, 23) :
  __l_hdr_check_audio(s, comp, bpf, tf, bps, ch, sr);

fn ape_parse_hdr(s:ints) -> ints =
  let e = r(s, 7001) in
  let off = r(s, 7004) in
  (e != 0) ? s : __l_hdr_fields(s, off);

fn ape_verify(s:ints, blen:int) -> ints =
  let s0 = ape_reset(s, blen) in
  let s1 = ape_parse_desc(s0) in
  ape_parse_hdr(s1);

// Valid v3.98 APE (76 bytes: 52-byte descriptor + 24-byte header)
fn build_valid_ape(s:ints) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = wr4(s0, 0, 77, 65, 67, 32) in
  let s2 = wr_u16le(s1, 4, 3980) in
  let s3 = wr_u16le(s2, 6, 0) in
  let s4 = wr_u32le(s3, 8, 52) in
  let s5 = wr_u32le(s4, 12, 24) in
  let s6 = wr_u32le(s5, 16, 0) in
  let s7 = wr_u32le(s6, 20, 0) in
  let s8 = wr_u16le(s7, 52, 2000) in
  let s9 = wr_u16le(s8, 54, 0) in
  let s10 = wr_u32le(s9, 56, 73728) in
  let s11 = wr_u32le(s10, 60, 1024) in
  let s12 = wr_u32le(s11, 64, 10) in
  let s13 = wr_u16le(s12, 68, 16) in
  let s14 = wr_u16le(s13, 70, 2) in
  wr_u32le(s14, 72, 44100);

fn build_ape_dsz56(s:ints) -> ints =
  let s1 = wr_u32le(build_valid_ape(s), 8, 56) in
  let s2 = wr_u16le(s1, 56, 2000) in
  let s3 = wr_u16le(s2, 58, 0) in
  let s4 = wr_u32le(s3, 60, 73728) in
  let s5 = wr_u32le(s4, 64, 1024) in
  let s6 = wr_u32le(s5, 68, 1) in
  let s7 = wr_u16le(s6, 72, 16) in
  let s8 = wr_u16le(s7, 74, 2) in
  wr_u32le(s8, 76, 48000);

fn rec_err(s:ints, idx:int, expect_code:int) -> ints =
  let e = r(s, 7001) in
  w(s, 2000 + idx, (e == expect_code) ? 1 : 0);

fn rec_ok_full(s:ints, idx:int, ver:int, comp:int, bps:int, ch:int, sr:int) -> ints =
  let ok = (r(s, 7001) == 0 && r(s, 7002) == ver && r(s, 7010) == comp && r(s, 7013) == bps && r(s, 7014) == ch && r(s, 7015) == sr) ? 1 : 0 in
  w(s, 2000 + idx, ok);

fn run_tests_a(s:ints) -> ints =
  let s0 = rec_ok_full(ape_verify(build_valid_ape(s), 76), 0, 3980, 2000, 16, 2, 44100) in
  let s1 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s0), 4, 3990), 76), 1, 3990, 2000, 16, 2, 44100) in
  let s2 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s1), 4, 4999), 76), 2, 4999, 2000, 16, 2, 44100) in
  let s3 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s2), 52, 1000), 76), 3, 3980, 1000, 16, 2, 44100) in
  let s4 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s3), 52, 3000), 76), 4, 3980, 3000, 16, 2, 44100) in
  let s5 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s4), 52, 4000), 76), 5, 3980, 4000, 16, 2, 44100) in
  let s6 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s5), 52, 5000), 76), 6, 3980, 5000, 16, 2, 44100) in
  let s7 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s6), 68, 8), 76), 7, 3980, 2000, 8, 2, 44100) in
  let s8 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s7), 68, 24), 76), 8, 3980, 2000, 24, 2, 44100) in
  let s9 = rec_ok_full(ape_verify(wr_u16le(build_valid_ape(s8), 70, 1), 76), 9, 3980, 2000, 16, 1, 44100) in
  let s10 = rec_ok_full(ape_verify(wr_u32le(build_valid_ape(s9), 72, 8000), 76), 10, 3980, 2000, 16, 2, 8000) in
  let s11 = rec_ok_full(ape_verify(wr_u32le(build_valid_ape(s10), 72, 192000), 76), 11, 3980, 2000, 16, 2, 192000) in
  let s12 = rec_err(ape_verify(wr_u32le(wr_u32le(build_valid_ape(s11), 16, 16), 20, 8), 100), 12, 0) in
  rec_ok_full(ape_verify(build_ape_dsz56(s12), 80), 13, 3980, 2000, 16, 2, 48000);

fn run_tests_b(s:ints) -> ints =
  let s14 = rec_err(ape_verify(build_valid_ape(s), 0), 14, 1) in
  let s15 = rec_err(ape_verify(build_valid_ape(s14), 75), 15, 1) in
  let s16 = rec_err(ape_verify(w(build_valid_ape(s15), 0, 88), 76), 16, 2) in
  let s17 = rec_err(ape_verify(w(build_valid_ape(s16), 3, 0), 76), 17, 2) in
  let s18 = rec_err(ape_verify(wr_u16le(build_valid_ape(s17), 4, 3979), 76), 18, 3) in
  let s19 = rec_err(ape_verify(wr_u16le(build_valid_ape(s18), 4, 3970), 76), 19, 3) in
  let s20 = rec_err(ape_verify(wr_u16le(build_valid_ape(s19), 4, 5000), 76), 20, 3) in
  let s21 = rec_err(ape_verify(wr_u16le(build_valid_ape(s20), 6, 1), 76), 21, 4) in
  let s22 = rec_err(ape_verify(wr_u16le(build_valid_ape(s21), 6, 256), 76), 22, 4) in
  let s23 = rec_err(ape_verify(wr_u32le(build_valid_ape(s22), 8, 51), 76), 23, 5) in
  let s24 = rec_err(ape_verify(wr_u32le(build_valid_ape(s23), 8, 0), 76), 24, 5) in
  let s25 = rec_err(ape_verify(wr_u32le(build_valid_ape(s24), 12, 23), 76), 25, 6) in
  let s26 = rec_err(ape_verify(wr_u32le(build_valid_ape(s25), 12, 0), 76), 26, 6) in
  rec_err(ape_verify(w(build_valid_ape(s26), 19, 128), 76), 27, 7);

fn run_tests_c(s:ints) -> ints =
  let s28 = rec_err(ape_verify(w(build_valid_ape(s), 23, 128), 76), 28, 8) in
  let s29 = rec_err(ape_verify(wr_u32le(build_valid_ape(s28), 8, 80), 76), 29, 9) in
  let s30 = rec_err(ape_verify(wr_u32le(build_valid_ape(s29), 12, 28), 76), 30, 10) in
  let s31 = rec_err(ape_verify(wr_u32le(build_valid_ape(s30), 16, 4), 76), 31, 11) in
  let s32 = rec_err(ape_verify(wr_u32le(wr_u32le(build_valid_ape(s31), 16, 4), 20, 4), 80), 32, 12) in
  let s33 = rec_err(ape_verify(wr_u16le(build_valid_ape(s32), 52, 0), 76), 33, 20) in
  let s34 = rec_err(ape_verify(wr_u16le(build_valid_ape(s33), 52, 2500), 76), 34, 20) in
  let s35 = rec_err(ape_verify(wr_u16le(build_valid_ape(s34), 52, 6000), 76), 35, 20) in
  let s36 = rec_err(ape_verify(wr_u32le(build_valid_ape(s35), 56, 0), 76), 36, 21) in
  let s37 = rec_err(ape_verify(wr_u32le(build_valid_ape(s36), 64, 0), 76), 37, 22) in
  let s38 = rec_err(ape_verify(w(build_valid_ape(s37), 63, 128), 76), 38, 23) in
  let s39 = rec_err(ape_verify(wr_u16le(build_valid_ape(s38), 68, 32), 76), 39, 24) in
  let s40 = rec_err(ape_verify(wr_u16le(build_valid_ape(s39), 70, 3), 76), 40, 25) in
  rec_err(ape_verify(wr_u32le(build_valid_ape(s40), 72, 7999), 76), 41, 26);

fn sum_step(s:ints, i:int, unused:int) -> ints =
  let a = r(s, 7031) in
  let b = r(s, 2000 + i) in
  w(s, 7031, a + b);

fn main(s:ints) -> ints =
  let s1 = zero_range(s, 2000, 64) in
  let s2 = run_tests_a(s1) in
  let s3 = run_tests_b(s2) in
  let s4 = run_tests_c(s3) in
  let s5 = w(s4, 7031, 0) in
  let s6 = iterate(sum_step, 42, s5, 0) in
  let pc = r(s6, 7031) in
  let s7 = w(s6, 0, 1296122656) in
  let s8 = w(s7, 1, pc) in
  let s9 = w(s8, 2, 42) in
  w(s9, 3, (pc == 42) ? 1 : 0);
