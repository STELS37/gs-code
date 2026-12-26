// Pure-GS zero-libc DeluxePaint Animate (.anm / LPF) 256-byte header parser & security verifier.
// Subsystem: selfhost-pure-gs/integrations/anm-lpf-hdr-pure-gs/
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=541478988)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_le16(s:ints, off:int) -> int = rb(s, off) + rb(s, off + 1) * 256;
fn put_le16(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v / 256) & 255);
fn put_le32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, off, lo & 255), off + 1, (lo / 256) & 255), off + 2, hi & 255), off + 3, (hi / 256) & 255);
fn put_le32(s:ints, off:int, v:int) -> ints = put_le32_hl(s, off, 0, v);

fn put4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

// ---------------------------------------------------------------------------
// Header field validators (DeluxePaint Animate LPF 256-byte LE header)
//   0..3   : id = "LPF " (76, 80, 70, 32)
//   4..5   : maxLps (u16 LE, 1..256)
//   6..7   : nLps (u16 LE, 1..maxLps)
//   8..11  : nRecords (u32 LE, 1..65536, no bit-31)
//   12..13 : maxRecsPerLp (u16 LE)
//   14..15 : lpfTableOffset (u16 LE, >= 256 and + nLps*6 <= buf_len)
//   16..19 : contentType = "ANIM" (65, 78, 73, 77)
//   20..21 : width (u16 LE, 1..4096)
//   22..23 : height (u16 LE, 1..4096)
//   26     : hasLastDelta (u8, 0 or 1)
//   64..67 : nFrames (u32 LE, no bit-31)
//   68..69 : framesPerSecond (u16 LE)
// ---------------------------------------------------------------------------
fn check_magic(s:ints) -> int =
  (rb(s, 0) == 76 && rb(s, 1) == 80 && rb(s, 2) == 70 && rb(s, 3) == 32) ? 1 : 0;

fn check_ctype(s:ints) -> int =
  (rb(s, 16) == 65 && rb(s, 17) == 78 && rb(s, 18) == 73 && rb(s, 19) == 77) ? 1 : 0;

fn __l_check_frames(s:ints) -> ints =
  let nf_hi = get_le16(s, 66) in
  let nf_lo = get_le16(s, 64) in
  let fps = get_le16(s, 68) in
  (nf_hi >= 32768) ? w(s, 1002, 11) :
  w(w(s, 1011, nf_lo), 1012, fps);

fn __l_check_geom(s:ints) -> ints =
  let width = get_le16(s, 20) in
  let height = get_le16(s, 22) in
  let hld = rb(s, 26) in
  (width < 1 || width > 4096) ? w(s, 1002, 8) :
  ((height < 1 || height > 4096) ? w(s, 1002, 9) :
  ((hld > 1) ? w(s, 1002, 10) :
  __l_check_frames(w(w(w(s, 1008, width), 1009, height), 1010, hld))));

fn __l_check_table(s:ints) -> ints =
  let blen = r(s, 1000) in
  let nlps = r(s, 1004) in
  let toff = get_le16(s, 14) in
  let mrpl = get_le16(s, 12) in
  (toff < 256) ? w(s, 1002, 7) :
  ((toff + nlps * 6 > blen) ? w(s, 1002, 7) :
  __l_check_geom(w(w(s, 1006, mrpl), 1007, toff)));

fn __l_check_nrecs(s:ints) -> ints =
  let rhi = get_le16(s, 10) in
  let rlo = get_le16(s, 8) in
  let ok_zero = (rhi == 0 && rlo >= 1) ? 1 : 0 in
  let ok_64k = (rhi == 1 && rlo == 0) ? 1 : 0 in
  let nrec_val = (rhi == 1) ? 65536 : rlo in
  (rhi >= 32768 || (ok_zero == 0 && ok_64k == 0)) ? w(s, 1002, 6) :
  __l_check_table(w(s, 1005, nrec_val));

fn __l_check_lps(s:ints) -> ints =
  let maxlps = get_le16(s, 4) in
  let nlps = get_le16(s, 6) in
  (maxlps < 1 || maxlps > 256) ? w(s, 1002, 4) :
  ((nlps < 1 || nlps > maxlps) ? w(s, 1002, 5) :
  __l_check_nrecs(w(w(s, 1003, maxlps), 1004, nlps)));

fn __l_check_ctype(s:ints) -> ints =
  let ok = check_ctype(s) in
  (ok == 0) ? w(s, 1002, 3) : __l_check_lps(s);

fn __l_check_magic(s:ints) -> ints =
  let ok = check_magic(s) in
  (ok == 0) ? w(w(s, 1001, 0), 1002, 2) : __l_check_ctype(w(s, 1001, 1));

fn __l_parse_len(s:ints, blen:int) -> ints =
  (blen < 256) ? w(s, 1002, 1) : __l_check_magic(s);

fn parse_lpf(s:ints, blen:int) -> ints =
  __l_parse_len(w(w(s, 1000, blen), 1002, 0), blen);

// ---------------------------------------------------------------------------
// Fixture builder: valid 256-byte LPF header
//   maxLps=16, nLps=4, nRecords=24, maxRecsPerLp=8, lpfTableOffset=256
//   contentType="ANIM", width=320, height=200, hasLastDelta=1
//   nFrames=24, fps=15
//   table end = 256 + 4*6 = 280 <= blen(320)
// ---------------------------------------------------------------------------
fn __l_fix_tail(s:ints) -> ints =
  put_le16(put_le32(w(put_le16(put_le16(put4(s, 16, 65, 78, 73, 77), 20, 320), 22, 200), 26, 1), 64, 24), 68, 15);

fn fix_lpf_ok(s:ints) -> ints =
  __l_fix_tail(put_le16(put_le16(put_le32(put_le16(put_le16(put4(init_region(s), 0, 76, 80, 70, 32), 4, 16), 6, 4), 8, 24), 12, 8), 14, 256));

// ---------------------------------------------------------------------------
// Check recorder helpers
// ---------------------------------------------------------------------------
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn rec(s:ints, id:int, ok:int) -> ints = w(s, 7943 + id, ok);

// Checks 1..5: valid baseline header
fn __l_c1(s:ints) -> ints = rec(s, 1, eq(r(s, 1002), 0));
fn run_c1(s:ints) -> ints = __l_c1(parse_lpf(fix_lpf_ok(s), 320));

fn __l_c2(s:ints) -> ints = rec(s, 2, (r(s, 1003) == 16 && r(s, 1004) == 4 && r(s, 1005) == 24) ? 1 : 0);
fn run_c2(s:ints) -> ints = __l_c2(parse_lpf(fix_lpf_ok(s), 320));

fn __l_c3(s:ints) -> ints = rec(s, 3, (r(s, 1006) == 8 && r(s, 1007) == 256) ? 1 : 0);
fn run_c3(s:ints) -> ints = __l_c3(parse_lpf(fix_lpf_ok(s), 320));

fn __l_c4(s:ints) -> ints = rec(s, 4, (r(s, 1008) == 320 && r(s, 1009) == 200 && r(s, 1010) == 1) ? 1 : 0);
fn run_c4(s:ints) -> ints = __l_c4(parse_lpf(fix_lpf_ok(s), 320));

fn __l_c5(s:ints) -> ints = rec(s, 5, (r(s, 1011) == 24 && r(s, 1012) == 15 && r(s, 1001) == 1) ? 1 : 0);
fn run_c5(s:ints) -> ints = __l_c5(parse_lpf(fix_lpf_ok(s), 320));

// Checks 6..15: valid boundary cases
fn __l_c6(s:ints) -> ints = rec(s, 6, eq(r(s, 1002), 0));
fn run_c6(s:ints) -> ints = __l_c6(parse_lpf(fix_lpf_ok(s), 280)); // exact table end

fn __l_c7(s:ints) -> ints = rec(s, 7, eq(r(s, 1002), 0));
fn run_c7(s:ints) -> ints = __l_c7(parse_lpf(put_le16(put_le16(fix_lpf_ok(s), 4, 1), 6, 1), 262)); // maxLps=1,nLps=1

fn __l_c8(s:ints) -> ints = rec(s, 8, eq(r(s, 1002), 0));
fn run_c8(s:ints) -> ints = __l_c8(parse_lpf(put_le16(put_le16(fix_lpf_ok(s), 4, 256), 6, 256), 1792)); // max 256 LPs

fn __l_c9(s:ints) -> ints = rec(s, 9, eq(r(s, 1002), 0));
fn run_c9(s:ints) -> ints = __l_c9(parse_lpf(put_le32(fix_lpf_ok(s), 8, 1), 320)); // nRecords=1

fn __l_c10(s:ints) -> ints = rec(s, 10, (r(s, 1002) == 0 && r(s, 1005) == 65536) ? 1 : 0);
fn run_c10(s:ints) -> ints = __l_c10(parse_lpf(put_le32_hl(fix_lpf_ok(s), 8, 1, 0), 320)); // nRecords=65536

fn __l_c11(s:ints) -> ints = rec(s, 11, eq(r(s, 1002), 0));
fn run_c11(s:ints) -> ints = __l_c11(parse_lpf(put_le16(fix_lpf_ok(s), 20, 1), 320)); // width=1

fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 1002), 0));
fn run_c12(s:ints) -> ints = __l_c12(parse_lpf(put_le16(fix_lpf_ok(s), 20, 4096), 320)); // width=4096

fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 1002), 0));
fn run_c13(s:ints) -> ints = __l_c13(parse_lpf(put_le16(fix_lpf_ok(s), 22, 1), 320)); // height=1

fn __l_c14(s:ints) -> ints = rec(s, 14, eq(r(s, 1002), 0));
fn run_c14(s:ints) -> ints = __l_c14(parse_lpf(put_le16(fix_lpf_ok(s), 22, 4096), 320)); // height=4096

fn __l_c15(s:ints) -> ints = rec(s, 15, eq(r(s, 1002), 0));
fn run_c15(s:ints) -> ints = __l_c15(parse_lpf(w(fix_lpf_ok(s), 26, 0), 320)); // hasLastDelta=0

// Checks 16..18: truncation & negative buf_len (err=1)
fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 1));
fn run_c16(s:ints) -> ints = __l_c16(parse_lpf(fix_lpf_ok(s), 0));

fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 1));
fn run_c17(s:ints) -> ints = __l_c17(parse_lpf(fix_lpf_ok(s), 255));

fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 1));
fn run_c18(s:ints) -> ints = __l_c18(parse_lpf(fix_lpf_ok(s), -1));

// Checks 19..22: bad magic bytes (err=2)
fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 2));
fn run_c19(s:ints) -> ints = __l_c19(parse_lpf(w(fix_lpf_ok(s), 0, 108), 320)); // 'l'

fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 2));
fn run_c20(s:ints) -> ints = __l_c20(parse_lpf(w(fix_lpf_ok(s), 1, 88), 320)); // 'X'

fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 2));
fn run_c21(s:ints) -> ints = __l_c21(parse_lpf(w(fix_lpf_ok(s), 2, 0), 320));

fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 2));
fn run_c22(s:ints) -> ints = __l_c22(parse_lpf(w(fix_lpf_ok(s), 3, 95), 320)); // '_'

// Checks 23..26: bad contentType bytes (err=3)
fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 3));
fn run_c23(s:ints) -> ints = __l_c23(parse_lpf(w(fix_lpf_ok(s), 16, 97), 320)); // 'a'

fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 3));
fn run_c24(s:ints) -> ints = __l_c24(parse_lpf(w(fix_lpf_ok(s), 17, 77), 320)); // 'M'

fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 3));
fn run_c25(s:ints) -> ints = __l_c25(parse_lpf(w(fix_lpf_ok(s), 18, 0), 320));

fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 3));
fn run_c26(s:ints) -> ints = __l_c26(parse_lpf(w(fix_lpf_ok(s), 19, 78), 320)); // 'N'

// Checks 27..29: maxLps bounds (err=4)
fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 4));
fn run_c27(s:ints) -> ints = __l_c27(parse_lpf(put_le16(fix_lpf_ok(s), 4, 0), 320));

fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 4));
fn run_c28(s:ints) -> ints = __l_c28(parse_lpf(put_le16(fix_lpf_ok(s), 4, 257), 320));

fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 4));
fn run_c29(s:ints) -> ints = __l_c29(parse_lpf(put_le16(fix_lpf_ok(s), 4, 65535), 320));

// Checks 30..31: nLps bounds (err=5)
fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 5));
fn run_c30(s:ints) -> ints = __l_c30(parse_lpf(put_le16(fix_lpf_ok(s), 6, 0), 320));

fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 5));
fn run_c31(s:ints) -> ints = __l_c31(parse_lpf(put_le16(fix_lpf_ok(s), 6, 17), 500)); // > maxLps(16)

// Checks 32..34: nRecords bounds & bit-31 (err=6)
fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 6));
fn run_c32(s:ints) -> ints = __l_c32(parse_lpf(put_le32(fix_lpf_ok(s), 8, 0), 320));

fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 6));
fn run_c33(s:ints) -> ints = __l_c33(parse_lpf(put_le32_hl(fix_lpf_ok(s), 8, 1, 1), 320)); // 65537

fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 6));
fn run_c34(s:ints) -> ints = __l_c34(parse_lpf(put_le32_hl(fix_lpf_ok(s), 8, 32768, 0), 320)); // bit-31

// Checks 35..36: lpfTableOffset bounds (err=7)
fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 7));
fn run_c35(s:ints) -> ints = __l_c35(parse_lpf(put_le16(fix_lpf_ok(s), 14, 255), 320));

fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 7));
fn run_c36(s:ints) -> ints = __l_c36(parse_lpf(fix_lpf_ok(s), 279)); // table ends at 280

// Checks 37..38: width bounds (err=8)
fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 8));
fn run_c37(s:ints) -> ints = __l_c37(parse_lpf(put_le16(fix_lpf_ok(s), 20, 0), 320));

fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 8));
fn run_c38(s:ints) -> ints = __l_c38(parse_lpf(put_le16(fix_lpf_ok(s), 20, 4097), 320));

// Checks 39..40: height bounds (err=9)
fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 9));
fn run_c39(s:ints) -> ints = __l_c39(parse_lpf(put_le16(fix_lpf_ok(s), 22, 0), 320));

fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 9));
fn run_c40(s:ints) -> ints = __l_c40(parse_lpf(put_le16(fix_lpf_ok(s), 22, 4097), 320));

// Check 41: hasLastDelta > 1 (err=10)
fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 10));
fn run_c41(s:ints) -> ints = __l_c41(parse_lpf(w(fix_lpf_ok(s), 26, 2), 320));

// Check 42: nFrames bit-31 (err=11)
fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 11));
fn run_c42(s:ints) -> ints = __l_c42(parse_lpf(put_le32_hl(fix_lpf_ok(s), 64, 32768, 0), 320));

// ---------------------------------------------------------------------------
// Summary writer
// ---------------------------------------------------------------------------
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
    7943, 541478988); // "LPF "

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 42, w(w(s, 1028, 0), 1029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c14(run_c13(run_c12(run_c11(run_c10(run_c9(run_c8(run_c7(run_c6(run_c5(run_c4(run_c3(run_c2(run_c1(s))))))))))))));
fn run_p2(s:ints) -> ints =
  run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(run_c19(run_c18(run_c17(run_c16(run_c15(s))))))))))))));
fn run_p3(s:ints) -> ints =
  run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(run_c31(run_c30(run_c29(s))))))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
