// kodak_cineon_cin_hdr_pure_gs_gate.gs
// Kodak Cineon (.CIN) 0x802A5FD7 BE / 0xD75F2A80 LE film image header &
// per-channel geometry validator in pure GS zero-libc ELF64.
//
// Memory map (s:ints, --geo 16384,0,0 --region-result):
//   0..511      : raw .CIN header buffer slice (covers offsets 0..419)
//   1024        : parse error code (0=OK, 1..12=error)
//   1025        : endianness flag (1=BE, 2=LE, 0=invalid)
//   1026        : validated channel count
//   4096..4139  : per-test pass flag (1=PASS, 0=FAIL) for tid 0..43
//   4200..4243  : per-test actual value
//   16000..16006: (all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x43494E)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn rd16(s:ints, off:int, be:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  be == 1 ? (b0 * 256 + b1) : (b1 * 256 + b0);

// Avoid bit-31 signed shifts: validate msb separately in rd32_ok.
fn rd32_lo(s:ints, off:int, be:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  let hi = be == 1 ? b0 : b3 in
  let m1 = be == 1 ? b1 : b2 in
  let m2 = be == 1 ? b2 : b1 in
  let lo = be == 1 ? b3 : b0 in
  (hi * 16777216) + (m1 * 65536) + (m2 * 256) + lo;

fn wr32(s:ints, off:int, v:int, be:int) -> ints =
  let b0 = (v / 16777216) % 256 in
  let b1 = (v / 65536) % 256 in
  let b2 = (v / 256) % 256 in
  let b3 = v % 256 in
  let a0 = be == 1 ? b0 : b3 in
  let a1 = be == 1 ? b1 : b2 in
  let a2 = be == 1 ? b2 : b1 in
  let a3 = be == 1 ? b3 : b0 in
  let s0 = w(s, off, a0) in
  let s1 = w(s0, off + 1, a1) in
  let s2 = w(s1, off + 2, a2) in
  w(s2, off + 3, a3);

fn clear_buf_step(s:ints, i:int) -> ints = w(s, i, 0);

fn is_valid_bpp(bpp:int) -> int =
  (bpp == 8 || bpp == 10 || bpp == 12 || bpp == 16) ? 1 : 0;

fn is_ver_tail_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn check_magic(s:ints) -> int =
  let b0 = r(s, 0) in
  let b1 = r(s, 1) in
  let b2 = r(s, 2) in
  let b3 = r(s, 3) in
  (b0 == 128 && b1 == 42 && b2 == 95 && b3 == 215) ? 1 :
  (b0 == 215 && b1 == 95 && b2 == 42 && b3 == 128) ? 2 : 0;

fn check_version(s:ints) -> int =
  let v0 = r(s, 24) in
  let v1 = r(s, 25) in
  let v2 = r(s, 26) in
  let v3 = r(s, 27) in
  let pfx = (v0 == 86 && v1 == 52 && v2 == 46 && v3 == 53) ? 1 : 0 in
  let t4 = is_ver_tail_ok(r(s, 28)) in
  let t5 = is_ver_tail_ok(r(s, 29)) in
  let t6 = is_ver_tail_ok(r(s, 30)) in
  let t7 = is_ver_tail_ok(r(s, 31)) in
  (pfx == 1 && t4 == 1 && t5 == 1 && t6 == 1 && t7 == 1) ? 1 : 0;

fn chk_ch(s:ints, i:int, nch:int, be:int) -> ints =
  let err = r(s, 1024) in
  let base = 196 + i * 28 in
  let bpp = r(s, base + 2) in
  let cw = rd32_lo(s, base + 4, be) in
  let ch = rd32_lo(s, base + 8, be) in
  let active = (err == 0 && i < nch) ? 1 : 0 in
  let bad_bpp = (active == 1 && is_valid_bpp(bpp) == 0) ? 10 : 0 in
  let bad_w = (active == 1 && bad_bpp == 0 && (cw < 1 || cw > 16384)) ? 11 : 0 in
  let bad_h = (active == 1 && bad_bpp == 0 && bad_w == 0 && (ch < 1 || ch > 16384)) ? 12 : 0 in
  let nerr = bad_bpp != 0 ? bad_bpp : bad_w != 0 ? bad_w : bad_h != 0 ? bad_h : err in
  w(s, 1024, nerr);

fn check_all_ch(s:ints, nch:int, be:int) -> ints =
  let s0 = chk_ch(s, 0, nch, be) in
  let s1 = chk_ch(s0, 1, nch, be) in
  let s2 = chk_ch(s1, 2, nch, be) in
  let s3 = chk_ch(s2, 3, nch, be) in
  let s4 = chk_ch(s3, 4, nch, be) in
  let s5 = chk_ch(s4, 5, nch, be) in
  let s6 = chk_ch(s5, 6, nch, be) in
  chk_ch(s6, 7, nch, be);

fn check_hdr_fields(s:ints, be:int) -> int =
  let img_off = rd32_lo(s, 4, be) in
  let gen_sz = rd32_lo(s, 8, be) in
  let ind_sz = rd32_lo(s, 12, be) in
  let usr_sz = rd32_lo(s, 16, be) in
  let tot_sz = rd32_lo(s, 20, be) in
  let orient = r(s, 192) in
  let nch = r(s, 193) in
  let ver_ok = check_version(s) in
  tot_sz < 2048 ? 6 :
  usr_sz < 0 ? 6 :
  (img_off < 2048 || img_off > tot_sz || img_off < (2048 + usr_sz)) ? 3 :
  gen_sz != 1024 ? 4 :
  ind_sz != 1024 ? 5 :
  ver_ok == 0 ? 7 :
  orient > 7 ? 8 :
  (nch < 1 || nch > 8) ? 9 : 0;

fn parse_cin(s:ints, buf_len:int) -> ints =
  let m = check_magic(s) in
  let be = m == 1 ? 1 : 0 in
  let herr = buf_len < 2048 ? 1 :
             m == 0 ? 2 : check_hdr_fields(s, be) in
  let nch = r(s, 193) in
  let s1 = w(s, 1024, herr) in
  let s2 = w(s1, 1025, m) in
  let s3 = w(s2, 1026, nch) in
  check_all_ch(s3, nch, be);

fn init_ch(s:ints, i:int, be:int, bpp:int, cw:int, ch:int) -> ints =
  let base = 196 + i * 28 in
  let s0 = w(s, base + 2, bpp) in
  let s1 = wr32(s0, base + 4, cw, be) in
  wr32(s1, base + 8, ch, be);

fn init_ch_all(s:ints, be:int, bpp:int, cw:int, ch:int) -> ints =
  let s0 = init_ch(s, 0, be, bpp, cw, ch) in
  let s1 = init_ch(s0, 1, be, bpp, cw, ch) in
  let s2 = init_ch(s1, 2, be, bpp, cw, ch) in
  let s3 = init_ch(s2, 3, be, bpp, cw, ch) in
  let s4 = init_ch(s3, 4, be, bpp, cw, ch) in
  let s5 = init_ch(s4, 5, be, bpp, cw, ch) in
  let s6 = init_ch(s5, 6, be, bpp, cw, ch) in
  init_ch(s6, 7, be, bpp, cw, ch);

fn set_t6(s:ints, be:int) -> ints =
  let s0 = wr32(s, 16, 512, be) in
  wr32(s0, 4, 2560, be);

fn set_t9(s:ints) -> ints =
  let s0 = w(s, 28, 32) in
  let s1 = w(s0, 29, 32) in
  let s2 = w(s1, 30, 32) in
  w(s2, 31, 32);

fn set_t15(s:ints) -> ints =
  let s0 = w(s, 0, 0) in
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 0) in
  w(s2, 3, 0);

fn set_t16(s:ints) -> ints =
  let s0 = w(s, 0, 83) in
  let s1 = w(s0, 1, 68) in
  let s2 = w(s1, 2, 80) in
  w(s2, 3, 88);

fn set_t30(s:ints) -> ints =
  let s0 = w(s, 25, 50) in
  w(s0, 27, 48);

fn build_base(s:ints, be:int, nch:int, bpp:int, cw:int, ch:int) -> ints =
  let m0 = be == 1 ? 128 : 215 in
  let m1 = be == 1 ? 42 : 95 in
  let m2 = be == 1 ? 95 : 42 in
  let m3 = be == 1 ? 215 : 128 in
  let s1a = w(s, 0, m0) in
  let s1b = w(s1a, 1, m1) in
  let s1c = w(s1b, 2, m2) in
  let s1 = w(s1c, 3, m3) in
  let s2 = wr32(s1, 4, 2048, be) in
  let s3 = wr32(s2, 8, 1024, be) in
  let s4 = wr32(s3, 12, 1024, be) in
  let s5 = wr32(s4, 16, 0, be) in
  let s6 = wr32(s5, 20, 4096, be) in
  let s7a = w(s6, 24, 86) in
  let s7b = w(s7a, 25, 52) in
  let s7c = w(s7b, 26, 46) in
  let s7 = w(s7c, 27, 53) in
  let s7d = w(s7, 28, 0) in
  let s7e = w(s7d, 29, 0) in
  let s7f = w(s7e, 30, 0) in
  let s7g = w(s7f, 31, 0) in
  let s8a = w(s7g, 192, 0) in
  let s8 = w(s8a, 193, nch) in
  init_ch_all(s8, be, bpp, cw, ch);

fn mut_hdr_a(s:ints, tid:int, be:int) -> ints =
  tid == 6 ? set_t6(s, be) :
  tid == 7 ? w(s, 192, 7) :
  tid == 9 ? set_t9(s) :
  tid == 13 ? w(s, 0, 129) :
  tid == 14 ? w(s, 3, 216) :
  tid == 15 ? set_t15(s) :
  tid == 16 ? set_t16(s) :
  tid == 17 ? wr32(s, 4, 2047, be) :
  tid == 18 ? wr32(s, 4, 0, be) :
  tid == 19 ? wr32(s, 4, 5000, be) :
  tid == 20 ? wr32(s, 16, 128, be) :
  tid == 21 ? wr32(s, 8, 1023, be) : s;

fn mut_hdr_b(s:ints, tid:int, be:int) -> ints =
  tid == 22 ? wr32(s, 8, 512, be) :
  tid == 23 ? wr32(s, 8, 0, be) :
  tid == 24 ? wr32(s, 12, 1025, be) :
  tid == 25 ? wr32(s, 12, 0, be) :
  tid == 26 ? wr32(s, 20, 1024, be) :
  tid == 27 ? wr32(s, 20, 0, be) :
  tid == 28 ? w(s, 24, 88) :
  tid == 29 ? w(s, 27, 52) :
  tid == 30 ? set_t30(s) :
  tid == 31 ? w(s, 28, 1) :
  tid == 32 ? w(s, 192, 8) :
  tid == 33 ? w(s, 192, 255) :
  tid == 34 ? w(s, 193, 0) :
  tid == 35 ? w(s, 193, 9) : s;

fn mut_chan(s:ints, tid:int, be:int) -> ints =
  tid == 36 ? w(s, 198, 7) :
  tid == 37 ? w(s, 198, 14) :
  tid == 38 ? w(s, 254, 32) :
  tid == 39 ? wr32(s, 200, 0, be) :
  tid == 40 ? wr32(s, 200, 16385, be) :
  tid == 41 ? wr32(s, 204, 0, be) :
  tid == 42 ? wr32(s, 232, 16385, be) : s;

fn case_be(tid:int) -> int =
  (tid == 1 || tid == 4 || tid == 38) ? 0 : 1;

fn case_nch(tid:int) -> int =
  tid == 1 ? 3 :
  tid == 2 ? 4 :
  tid == 3 ? 8 :
  tid == 4 ? 2 :
  tid == 38 ? 3 :
  tid == 42 ? 2 : 1;

fn case_bpp(tid:int) -> int =
  tid == 2 ? 8 :
  tid == 3 ? 12 :
  tid == 4 ? 16 : 10;

fn case_w(tid:int) -> int =
  tid == 2 ? 1920 :
  tid == 3 ? 4096 :
  tid == 4 ? 1 :
  tid == 5 ? 16384 : 2048;

fn case_h(tid:int) -> int =
  tid == 2 ? 1080 :
  tid == 3 ? 2160 :
  tid == 4 ? 1 :
  tid == 5 ? 16384 : 1556;

fn case_len(tid:int) -> int =
  tid == 10 ? 2047 :
  tid == 11 ? 0 :
  tid == 12 ? 1024 : 2048;

fn case_exp(tid:int) -> int =
  tid <= 9 ? 0 :
  tid <= 12 ? 1 :
  tid <= 16 ? 2 :
  tid <= 20 ? 3 :
  tid <= 23 ? 4 :
  tid <= 25 ? 5 :
  tid <= 27 ? 6 :
  tid <= 31 ? 7 :
  tid <= 33 ? 8 :
  tid <= 35 ? 9 :
  tid <= 38 ? 10 :
  tid <= 40 ? 11 :
  tid <= 42 ? 12 : 1;

fn test_step(s:ints, tid:int) -> ints =
  let be = case_be(tid) in
  let s0 = build_base(s, be, case_nch(tid), case_bpp(tid), case_w(tid), case_h(tid)) in
  let s1 = mut_hdr_a(s0, tid, be) in
  let s2 = mut_hdr_b(s1, tid, be) in
  let s3 = mut_chan(s2, tid, be) in
  let s4 = parse_cin(s3, case_len(tid)) in
  let actual = tid == 43 ? r(s4, 1025) : r(s4, 1024) in
  let exp = case_exp(tid) in
  let ok = actual == exp ? 1 : 0 in
  w(w(s4, 4096 + tid, ok), 4200 + tid, actual);

fn sum_a_step(s:ints, i:int) -> ints =
  let cur = r(s, 16004) in
  let v = r(s, 4096 + i) in
  w(s, 16004, cur + v);

fn sum_b_step(s:ints, i:int) -> ints =
  let cur = r(s, 16005) in
  let v = r(s, 4096 + 22 + i) in
  w(s, 16005, cur + v);

fn first_fail_step(s:ints, i:int) -> ints =
  let cur = r(s, 16003) in
  let ok = r(s, 4096 + i) in
  w(s, 16003, (cur == 0 && ok == 0) ? (i + 1) : cur);

fn main(s:ints) -> ints =
  let s0 = iterate(test_step, 44, s) in
  let s1 = w(w(w(s0, 16003, 0), 16004, 0), 16005, 0) in
  let s2 = iterate(sum_a_step, 22, s1) in
  let s3 = iterate(sum_b_step, 22, s2) in
  let s4 = iterate(first_fail_step, 44, s3) in
  let ga = r(s4, 16004) in
  let gb = r(s4, 16005) in
  let tot = ga + gb in
  let gb_ok = gb == 22 ? 1 : 0 in
  let all_ok = tot == 44 ? 1 : 0 in
  let s5 = w(w(w(s4, 16000, all_ok), 16001, tot), 16002, 44) in
  w(w(w(s5, 16004, ga), 16005, gb_ok), 16006, 4409678); // 0x43494E ("CIN")
