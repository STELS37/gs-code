// Pure-GS zero-libc Video Game Music (.vgm) 64-byte header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/vgm-chiptune-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1449626912)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_le16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;
fn put_le32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, off, lo & 255), off + 1, (lo / 256) & 255), off + 2, hi & 255), off + 3, (hi / 256) & 255);
fn put_le32(s:ints, off:int, v:int) -> ints = put_le32_hl(s, off, 0, v);

fn put4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

// ---------------------------------------------------------------------------
// Header field validators
// ---------------------------------------------------------------------------
fn check_magic(s:ints) -> int =
  (rb(s, 0) == 86 && rb(s, 1) == 103 && rb(s, 2) == 109 && rb(s, 3) == 32) ? 1 : 0;

fn is_bcd16(v:int) -> int =
  let n0 = v & 15 in
  let n1 = (v / 16) & 15 in
  let n2 = (v / 256) & 15 in
  let n3 = (v / 4096) & 15 in
  (n0 <= 9 && n1 <= 9 && n2 <= 9 && n3 <= 9) ? 1 : 0;

fn __l_check_data_off(s:ints) -> ints =
  let blen = r(s, 1000) in
  let ver = r(s, 1004) in
  let dhi = get_le16(s, 54) in
  let dlo = get_le16(s, 52) in
  (ver < 336) ? s :
  ((dhi != 0) ? w(s, 1002, 10) :
  ((dlo == 0) ? s :
  ((52 + dlo < 64 || 52 + dlo > blen) ? w(s, 1002, 10) :
  w(s, 1008, 52 + dlo))));

fn __l_check_samples_rate(s:ints) -> ints =
  let tshi = get_le16(s, 26) in
  let lshi = get_le16(s, 34) in
  let rhi = get_le16(s, 38) in
  let rlo = get_le16(s, 36) in
  (tshi >= 32768) ? w(s, 1002, 7) :
  ((lshi >= 32768) ? w(s, 1002, 8) :
  ((rhi != 0 || rlo > 120) ? w(s, 1002, 9) :
  __l_check_data_off(w(s, 1007, rlo))));

fn __l_check_offsets(s:ints) -> ints =
  let blen = r(s, 1000) in
  let ghi = get_le16(s, 22) in
  let glo = get_le16(s, 20) in
  let lhi = get_le16(s, 30) in
  let llo = get_le16(s, 28) in
  ((ghi != 0) || (glo != 0 && 20 + glo > blen)) ? w(s, 1002, 5) :
  (((lhi != 0) || (llo != 0 && 28 + llo > blen)) ? w(s, 1002, 6) :
  __l_check_samples_rate(w(w(s, 1005, glo), 1006, llo)));

fn __l_check_ver(s:ints) -> ints =
  let vhi = get_le16(s, 10) in
  let vlo = get_le16(s, 8) in
  (vhi != 0 || is_bcd16(vlo) == 0 || vlo < 256 || vlo > 369) ? w(s, 1002, 4) :
  __l_check_offsets(w(s, 1004, vlo));

fn __l_check_eof(s:ints) -> ints =
  let blen = r(s, 1000) in
  let ehi = get_le16(s, 6) in
  let elo = get_le16(s, 4) in
  (ehi != 0 || 4 + elo != blen) ? w(s, 1002, 3) :
  __l_check_ver(w(s, 1003, elo));

fn parse_vgm(s:ints, buf_len:int) -> ints =
  let s1 = w(clear_state(s), 1000, buf_len) in
  (buf_len < 64) ? w(s1, 1002, 1) :
  ((check_magic(s1) == 0) ? w(s1, 1002, 2) :
  __l_check_eof(s1));

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
// Valid VGM v1.50 (0x0150 = 336): buf_len = 128, eof_offset = 124
fn fix_vgm_ok(s:ints) -> ints =
  let s1 = put4(init_region(s), 0, 86, 103, 109, 32) in // "Vgm "
  let s2 = put_le32(put_le32(s1, 4, 124), 8, 336) in    // eof=124, ver=0x0150
  let s3 = put_le32(put_le32(s2, 20, 80), 24, 44100) in // gd3_off=80 (abs 100), total_samples=44100
  let s4 = put_le32(put_le32(s3, 28, 36), 32, 22050) in // loop_off=36 (abs 64), loop_samples=22050
  let s5 = put_le32(s4, 36, 60) in                      // rate=60
  put_le32(s5, 52, 12);                                 // data_off=12 (abs 64)

// Minimal VGM v1.00 (0x0100 = 256): buf_len = 64, eof_offset = 60, all optional offsets 0
fn fix_vgm_v100(s:ints) -> ints =
  let s1 = put4(init_region(s), 0, 86, 103, 109, 32) in
  put_le32(put_le32(s1, 4, 60), 8, 256);

// VGM v1.71 (0x0171 = 369): buf_len = 128, eof_offset = 124, data_off=0x0C (abs 64)
fn fix_vgm_v171(s:ints) -> ints =
  put_le32(fix_vgm_ok(s), 8, 369);

// ---------------------------------------------------------------------------
// Checks 1..42 -> s[7944..7985]
// ---------------------------------------------------------------------------
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;

fn __l_c1_8(s:ints) -> ints =
  rec(rec(rec(rec(rec(rec(rec(rec(s,
    1, eq(r(s, 1002), 0)),
    2, eq(r(s, 1003), 124)),
    3, eq(r(s, 1004), 336)),
    4, eq(r(s, 1005), 80)),
    5, eq(r(s, 1006), 36)),
    6, eq(r(s, 1007), 60)),
    7, eq(r(s, 1008), 64)),
    8, eq(r(s, 1000), 128));
fn run_c1_8(s:ints) -> ints = __l_c1_8(parse_vgm(fix_vgm_ok(s), 128));

fn __l_c9(s:ints) -> ints = rec(s, 9, (r(s, 1002) == 0 && r(s, 1004) == 256) ? 1 : 0);
fn run_c9(s:ints) -> ints = __l_c9(parse_vgm(fix_vgm_v100(s), 64));

fn __l_c10(s:ints) -> ints = rec(s, 10, (r(s, 1002) == 0 && r(s, 1004) == 369) ? 1 : 0);
fn run_c10(s:ints) -> ints = __l_c10(parse_vgm(fix_vgm_v171(s), 128));

fn __l_c11(s:ints) -> ints = rec(s, 11, eq(r(s, 1002), 0));
fn run_c11(s:ints) -> ints = __l_c11(parse_vgm(put_le32(fix_vgm_ok(s), 52, 0), 128)); // data_off=0 ok

fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 1002), 0));
fn run_c12(s:ints) -> ints = __l_c12(parse_vgm(put_le32(fix_vgm_ok(s), 20, 0), 128)); // gd3_off=0 ok

fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 1002), 0));
fn run_c13(s:ints) -> ints = __l_c13(parse_vgm(put_le32(fix_vgm_ok(s), 28, 0), 128)); // loop_off=0 ok

fn __l_c14(s:ints) -> ints = rec(s, 14, eq(r(s, 1002), 0));
fn run_c14(s:ints) -> ints = __l_c14(parse_vgm(put_le32(fix_vgm_ok(s), 36, 50), 128)); // PAL 50Hz

// Negative guards 15..42
fn __l_c15(s:ints) -> ints = rec(s, 15, eq(r(s, 1002), 1));
fn run_c15(s:ints) -> ints = __l_c15(parse_vgm(fix_vgm_ok(s), 0));

fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 1));
fn run_c16(s:ints) -> ints = __l_c16(parse_vgm(fix_vgm_ok(s), 63));

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 2));
fn run_c17(s:ints) -> ints = __l_c17(parse_vgm(w(fix_vgm_ok(s), 0, 88), 128)); // "Xgm "

fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 2));
fn run_c18(s:ints) -> ints = __l_c18(parse_vgm(w(fix_vgm_ok(s), 3, 95), 128)); // "Vgm_"

fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 3));
fn run_c19(s:ints) -> ints = __l_c19(parse_vgm(put_le32(fix_vgm_ok(s), 4, 123), 128)); // eof too small

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 3));
fn run_c20(s:ints) -> ints = __l_c20(parse_vgm(put_le32(fix_vgm_ok(s), 4, 125), 128)); // eof too large

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 3));
fn run_c21(s:ints) -> ints = __l_c21(parse_vgm(put_le32_hl(fix_vgm_ok(s), 4, 32768, 124), 128)); // eof bit-31

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 4));
fn run_c22(s:ints) -> ints = __l_c22(parse_vgm(put_le32(fix_vgm_ok(s), 8, 255), 128)); // 0x00FF < 0x0100

fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 4));
fn run_c23(s:ints) -> ints = __l_c23(parse_vgm(put_le32(fix_vgm_ok(s), 8, 370), 128)); // 0x0172 > 0x0171

fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 4));
fn run_c24(s:ints) -> ints = __l_c24(parse_vgm(put_le32(fix_vgm_ok(s), 8, 346), 128)); // 0x015A non-BCD

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 4));
fn run_c25(s:ints) -> ints = __l_c25(parse_vgm(put_le32_hl(fix_vgm_ok(s), 8, 1, 336), 128)); // ver hi!=0

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 5));
fn run_c26(s:ints) -> ints = __l_c26(parse_vgm(put_le32(fix_vgm_ok(s), 20, 109), 128)); // 20+109=129 > 128

fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 5));
fn run_c27(s:ints) -> ints = __l_c27(parse_vgm(put_le32_hl(fix_vgm_ok(s), 20, 32768, 0), 128)); // gd3 bit-31

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 5));
fn run_c28(s:ints) -> ints = __l_c28(parse_vgm(put_le32_hl(fix_vgm_ok(s), 20, 1, 0), 128)); // gd3 hi=1

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 6));
fn run_c29(s:ints) -> ints = __l_c29(parse_vgm(put_le32(fix_vgm_ok(s), 28, 101), 128)); // 28+101=129 > 128

fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 6));
fn run_c30(s:ints) -> ints = __l_c30(parse_vgm(put_le32_hl(fix_vgm_ok(s), 28, 32768, 0), 128)); // loop bit-31

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 6));
fn run_c31(s:ints) -> ints = __l_c31(parse_vgm(put_le32_hl(fix_vgm_ok(s), 28, 1, 0), 128)); // loop hi=1

fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 7));
fn run_c32(s:ints) -> ints = __l_c32(parse_vgm(put_le32_hl(fix_vgm_ok(s), 24, 32768, 0), 128)); // total_samples bit-31

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 8));
fn run_c33(s:ints) -> ints = __l_c33(parse_vgm(put_le32_hl(fix_vgm_ok(s), 32, 32768, 0), 128)); // loop_samples bit-31

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 9));
fn run_c34(s:ints) -> ints = __l_c34(parse_vgm(put_le32(fix_vgm_ok(s), 36, 121), 128)); // rate > 120

fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 9));
fn run_c35(s:ints) -> ints = __l_c35(parse_vgm(put_le32_hl(fix_vgm_ok(s), 36, 1, 60), 128)); // rate hi=1

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 10));
fn run_c36(s:ints) -> ints = __l_c36(parse_vgm(put_le32(fix_vgm_ok(s), 52, 11), 128)); // 52+11=63 < 64

fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 10));
fn run_c37(s:ints) -> ints = __l_c37(parse_vgm(put_le32(fix_vgm_ok(s), 52, 77), 128)); // 52+77=129 > 128

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 10));
fn run_c38(s:ints) -> ints = __l_c38(parse_vgm(put_le32_hl(fix_vgm_ok(s), 52, 32768, 12), 128)); // data_off bit-31

fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 10));
fn run_c39(s:ints) -> ints = __l_c39(parse_vgm(put_le32_hl(fix_vgm_ok(s), 52, 1, 0), 128)); // data_off hi=1

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 2));
fn run_c40(s:ints) -> ints = __l_c40(parse_vgm(w(fix_vgm_ok(s), 1, 71), 128)); // "VGm "

fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 4));
fn run_c41(s:ints) -> ints = __l_c41(parse_vgm(put_le32(fix_vgm_ok(s), 8, 266), 128)); // 0x010A non-BCD

fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 3));
fn run_c42(s:ints) -> ints = __l_c42(parse_vgm(fix_vgm_ok(s), 127)); // truncated 1 byte

// Summary writer
fn sum_checks_step(s:ints, i:int, unused:int) -> ints =
  let ok = r(s, 7944 + i) in
  let cur = r(s, 1028) in
  (ok == 1) ? w(s, 1028, cur + 1) : w(s, 1029, i + 1);

fn __l_emit_summary(s:ints) -> ints =
  let passed = r(s, 1028) in
  let last_fail = r(s, 1029) in
  let overall = (passed == 42) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 42),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 1449626912); // "Vgm "

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 1028, 0), 1029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c19(run_c18(run_c17(run_c16(run_c15(run_c14(run_c13(run_c12(run_c11(run_c10(run_c9(run_c1_8(s))))))))))));
fn run_p2(s:ints) -> ints =
  run_c31(run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(s))))))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(s)))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
