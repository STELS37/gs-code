// Pure-GS zero-libc JSR-184 Mobile 3D Graphics (.m3g) header & section framing validator.
// Subsystem: selfhost-pure-gs/integrations/m3g-j2me-hdr-pure-gs/
// Strict linear s:ints, zero recursion, flat iterate, no bit-31 shifts, no `record` keyword.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=827478858)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) for checks 1..44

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

// 12-byte JSR-184 signature: AB 4A 53 52 31 38 34 BB 0D 0A 1A 0A
fn check_sig_a(s:ints) -> int =
  (rb(s, 0) == 171 && rb(s, 1) == 74 && rb(s, 2) == 83 && rb(s, 3) == 82 && rb(s, 4) == 49 && rb(s, 5) == 56) ? 1 : 0;
fn check_sig_b(s:ints) -> int =
  (rb(s, 6) == 52 && rb(s, 7) == 187 && rb(s, 8) == 13 && rb(s, 9) == 10 && rb(s, 10) == 26 && rb(s, 11) == 10) ? 1 : 0;
fn check_sig(s:ints) -> int = (check_sig_a(s) == 1 && check_sig_b(s) == 1) ? 1 : 0;

fn __l_sec_advance(s:ints, pos:int, comp:int, tlen:int, ulen:int) -> ints =
  let npos = pos + tlen in
  let blen = r(s, 1000) in
  let sc = r(s, 1004) + 1 in
  let tp = r(s, 1009) + (tlen - 13) in
  let done = (npos == blen) ? 1 : 0 in
  w(w(w(w(w(w(w(s,
    1003, npos),
    1004, sc),
    1005, done),
    1006, comp),
    1007, tlen),
    1008, ulen),
    1009, tp);

fn __l_sec_check(s:ints, pos:int, blen:int) -> ints =
  let comp = rb(s, pos) in
  let tlo = get_le16(s, pos + 1) in
  let thi = get_le16(s, pos + 3) in
  let ulo = get_le16(s, pos + 5) in
  let uhi = get_le16(s, pos + 7) in
  let tlen = tlo + thi * 65536 in
  let ulen = ulo + uhi * 65536 in
  (comp > 1) ? w(w(s, 1002, 4), 1005, 1) :
  ((thi >= 32768 || (thi == 0 && tlo < 13)) ? w(w(s, 1002, 5), 1005, 1) :
  ((uhi >= 32768) ? w(w(s, 1002, 6), 1005, 1) :
  ((comp == 0 && (uhi != thi || ulen != tlen - 13)) ? w(w(s, 1002, 6), 1005, 1) :
  ((thi != 0 || pos + tlen > blen) ? w(w(s, 1002, 7), 1005, 1) :
  __l_sec_advance(s, pos, comp, tlen, ulen)))));

fn walk_step(s:ints, i:int, unused:int) -> ints =
  let done = r(s, 1005) in
  let err = r(s, 1002) in
  let pos = r(s, 1003) in
  let blen = r(s, 1000) in
  (done == 1 || err != 0) ? s :
  ((pos + 9 > blen) ? w(w(s, 1002, 3), 1005, 1) :
  __l_sec_check(s, pos, blen));

fn __l_finish_walk(s:ints) -> ints =
  let err = r(s, 1002) in
  let pos = r(s, 1003) in
  let blen = r(s, 1000) in
  (err != 0) ? s :
  ((pos != blen) ? w(s, 1002, 8) : s);

fn __l_start_walk(s:ints) -> ints =
  __l_finish_walk(iterate(walk_step, 16, w(w(w(s, 1003, 12), 1004, 0), 1005, 0), 0));

fn __l_check_sig(s:ints, blen:int) -> ints =
  let ok = check_sig(s) in
  (ok == 0) ? w(w(s, 1001, 0), 1002, 2) :
  ((blen == 12) ? w(w(s, 1001, 1), 1002, 1) :
  __l_start_walk(w(s, 1001, 1)));

fn __l_parse_len(s:ints, blen:int) -> ints =
  (blen < 12) ? w(s, 1002, 1) : __l_check_sig(s, blen);

fn parse_m3g(s:ints, blen:int) -> ints =
  __l_parse_len(w(w(w(s, 1000, blen), 1002, 0), 1009, 0), blen);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn write_sig(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s,
    0, 171), 1, 74), 2, 83), 3, 82), 4, 49), 5, 56),
    6, 52), 7, 187), 8, 13), 9, 10), 10, 26), 11, 10);

fn put_sec(s:ints, off:int, comp:int, tlen:int, ulen:int) -> ints =
  put_le32(put_le32(w(s, off, comp), off + 1, tlen), off + 5, ulen);

fn put_sec_step(s:ints, i:int, base:int) -> ints =
  put_sec(s, base + i * 13, 0, 13, 0);

fn fix_base(s:ints) -> ints = write_sig(init_region(s));

// Valid 1-section uncompressed: tlen=17 (4-byte payload + 4-byte checksum), ulen=4, blen=29
fn fix_m3g_ok(s:ints) -> ints = put_sec(fix_base(s), 12, 0, 17, 4);

// ---------------------------------------------------------------------------
// Checks 1..44
// ---------------------------------------------------------------------------
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn rec(s:ints, id:int, ok:int) -> ints = w(s, 7943 + id, ok);

// 1..5: valid 1-section uncompressed
fn __l_c1(s:ints) -> ints = rec(s, 1, eq(r(s, 1002), 0));
fn run_c1(s:ints) -> ints = __l_c1(parse_m3g(fix_m3g_ok(s), 29));
fn __l_c2(s:ints) -> ints = rec(s, 2, eq(r(s, 1001), 1));
fn run_c2(s:ints) -> ints = __l_c2(parse_m3g(fix_m3g_ok(s), 29));
fn __l_c3(s:ints) -> ints = rec(s, 3, (r(s, 1004) == 1 && r(s, 1003) == 29) ? 1 : 0);
fn run_c3(s:ints) -> ints = __l_c3(parse_m3g(fix_m3g_ok(s), 29));
fn __l_c4(s:ints) -> ints = rec(s, 4, (r(s, 1006) == 0 && r(s, 1007) == 17 && r(s, 1008) == 4) ? 1 : 0);
fn run_c4(s:ints) -> ints = __l_c4(parse_m3g(fix_m3g_ok(s), 29));
fn __l_c5(s:ints) -> ints = rec(s, 5, eq(r(s, 1009), 4));
fn run_c5(s:ints) -> ints = __l_c5(parse_m3g(fix_m3g_ok(s), 29));

// 6..8: valid empty payload (tlen=13, ulen=0, blen=25)
fn __l_c6(s:ints) -> ints = rec(s, 6, eq(r(s, 1002), 0));
fn run_c6(s:ints) -> ints = __l_c6(parse_m3g(put_sec(fix_base(s), 12, 0, 13, 0), 25));
fn __l_c7(s:ints) -> ints = rec(s, 7, eq(r(s, 1004), 1));
fn run_c7(s:ints) -> ints = __l_c7(parse_m3g(put_sec(fix_base(s), 12, 0, 13, 0), 25));
fn __l_c8(s:ints) -> ints = rec(s, 8, eq(r(s, 1009), 0));
fn run_c8(s:ints) -> ints = __l_c8(parse_m3g(put_sec(fix_base(s), 12, 0, 13, 0), 25));

// 9..10: valid zlib compressed (comp=1, tlen=17, ulen=100, blen=29)
fn __l_c9(s:ints) -> ints = rec(s, 9, eq(r(s, 1002), 0));
fn run_c9(s:ints) -> ints = __l_c9(parse_m3g(put_sec(fix_base(s), 12, 1, 17, 100), 29));
fn __l_c10(s:ints) -> ints = rec(s, 10, (r(s, 1006) == 1 && r(s, 1008) == 100) ? 1 : 0);
fn run_c10(s:ints) -> ints = __l_c10(parse_m3g(put_sec(fix_base(s), 12, 1, 17, 100), 29));

// 11..13: valid 2-section mixed (17 + 20 = 37, blen = 49)
fn fix_2sec(s:ints) -> ints = put_sec(put_sec(fix_base(s), 12, 0, 17, 4), 29, 1, 20, 64);
fn __l_c11(s:ints) -> ints = rec(s, 11, eq(r(s, 1002), 0));
fn run_c11(s:ints) -> ints = __l_c11(parse_m3g(fix_2sec(s), 49));
fn __l_c12(s:ints) -> ints = rec(s, 12, (r(s, 1004) == 2 && r(s, 1003) == 49) ? 1 : 0);
fn run_c12(s:ints) -> ints = __l_c12(parse_m3g(fix_2sec(s), 49));
fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 1009), 11)); // 4 + 7
fn run_c13(s:ints) -> ints = __l_c13(parse_m3g(fix_2sec(s), 49));

// 14..15: valid 16-section cap (12 + 16*13 = 220)
fn fix_16sec(s:ints) -> ints = iterate(put_sec_step, 16, fix_base(s), 12);
fn __l_c14(s:ints) -> ints = rec(s, 14, eq(r(s, 1002), 0));
fn run_c14(s:ints) -> ints = __l_c14(parse_m3g(fix_16sec(s), 220));
fn __l_c15(s:ints) -> ints = rec(s, 15, (r(s, 1004) == 16 && r(s, 1003) == 220) ? 1 : 0);
fn run_c15(s:ints) -> ints = __l_c15(parse_m3g(fix_16sec(s), 220));

// 16..19: truncation & header-only (err=1)
fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 1));
fn run_c16(s:ints) -> ints = __l_c16(parse_m3g(fix_m3g_ok(s), 0));
fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 1));
fn run_c17(s:ints) -> ints = __l_c17(parse_m3g(fix_m3g_ok(s), 11));
fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 1));
fn run_c18(s:ints) -> ints = __l_c18(parse_m3g(fix_m3g_ok(s), -1));
fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 1));
fn run_c19(s:ints) -> ints = __l_c19(parse_m3g(fix_base(s), 12));

// 20..31: bad signature bytes 0..11 (err=2)
fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 2));
fn run_c20(s:ints) -> ints = __l_c20(parse_m3g(w(fix_m3g_ok(s), 0, 0), 29));
fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 2));
fn run_c21(s:ints) -> ints = __l_c21(parse_m3g(w(fix_m3g_ok(s), 1, 0), 29));
fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 2));
fn run_c22(s:ints) -> ints = __l_c22(parse_m3g(w(fix_m3g_ok(s), 2, 0), 29));
fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 2));
fn run_c23(s:ints) -> ints = __l_c23(parse_m3g(w(fix_m3g_ok(s), 3, 0), 29));
fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 2));
fn run_c24(s:ints) -> ints = __l_c24(parse_m3g(w(fix_m3g_ok(s), 4, 0), 29));
fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 2));
fn run_c25(s:ints) -> ints = __l_c25(parse_m3g(w(fix_m3g_ok(s), 5, 0), 29));
fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 2));
fn run_c26(s:ints) -> ints = __l_c26(parse_m3g(w(fix_m3g_ok(s), 6, 0), 29));
fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 2));
fn run_c27(s:ints) -> ints = __l_c27(parse_m3g(w(fix_m3g_ok(s), 7, 0), 29));
fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 2));
fn run_c28(s:ints) -> ints = __l_c28(parse_m3g(w(fix_m3g_ok(s), 8, 0), 29));
fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 2));
fn run_c29(s:ints) -> ints = __l_c29(parse_m3g(w(fix_m3g_ok(s), 9, 0), 29));
fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 2));
fn run_c30(s:ints) -> ints = __l_c30(parse_m3g(w(fix_m3g_ok(s), 10, 0), 29));
fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 2));
fn run_c31(s:ints) -> ints = __l_c31(parse_m3g(w(fix_m3g_ok(s), 11, 0), 29));

// 32..33: truncated section header (err=3)
fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 3));
fn run_c32(s:ints) -> ints = __l_c32(parse_m3g(fix_m3g_ok(s), 13));
fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 3));
fn run_c33(s:ints) -> ints = __l_c33(parse_m3g(fix_m3g_ok(s), 20));

// 34..35: invalid compression_scheme (err=4)
fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 4));
fn run_c34(s:ints) -> ints = __l_c34(parse_m3g(w(fix_m3g_ok(s), 12, 2), 29));
fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 4));
fn run_c35(s:ints) -> ints = __l_c35(parse_m3g(w(fix_m3g_ok(s), 12, 255), 29));

// 36..38: invalid total_section_length (err=5)
fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 5));
fn run_c36(s:ints) -> ints = __l_c36(parse_m3g(put_le32(fix_m3g_ok(s), 13, 0), 29));
fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 5));
fn run_c37(s:ints) -> ints = __l_c37(parse_m3g(put_le32(fix_m3g_ok(s), 13, 12), 29));
fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 5));
fn run_c38(s:ints) -> ints = __l_c38(parse_m3g(put_le32_hl(fix_m3g_ok(s), 13, 32768, 0), 29));

// 39..40: invalid uncompressed_length (err=6)
fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 6));
fn run_c39(s:ints) -> ints = __l_c39(parse_m3g(put_le32_hl(fix_m3g_ok(s), 17, 32768, 0), 29));
fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 6));
fn run_c40(s:ints) -> ints = __l_c40(parse_m3g(put_le32(fix_m3g_ok(s), 17, 5), 29)); // comp=0 mismatch

// 41: section overrun (err=7)
fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 7));
fn run_c41(s:ints) -> ints = __l_c41(parse_m3g(fix_m3g_ok(s), 28));

// 42: trailing garbage (1 byte after valid section -> err=3)
fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 3));
fn run_c42(s:ints) -> ints = __l_c42(parse_m3g(put_sec(fix_base(s), 12, 0, 13, 0), 26));

// 43: 17 sections (exceeds cap 16 -> err=8)
fn __l_c43(s:ints) -> ints = rec(s, 43, eq(r(s, 1002), 8));
fn run_c43(s:ints) -> ints = __l_c43(parse_m3g(put_sec(fix_16sec(s), 220, 0, 13, 0), 233));

// 44: valid 2-section with empty compressed 2nd section
fn __l_c44(s:ints) -> ints = rec(s, 44, (r(s, 1002) == 0 && r(s, 1004) == 2 && r(s, 1006) == 1) ? 1 : 0);
fn run_c44(s:ints) -> ints = __l_c44(parse_m3g(put_sec(put_sec(fix_base(s), 12, 0, 13, 0), 25, 1, 13, 0), 38));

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
  let overall = (passed == 44) ? 1 : 0 in
  w(w(w(w(w(w(w(w(s,
    7936, overall),
    7937, passed),
    7938, 44),
    7939, last_fail),
    7940, overall),
    7941, overall),
    7942, 1),
    7943, 827478858); // "JSR1"

fn write_summary(s:ints) -> ints =
  __l_emit_summary(iterate(sum_checks_step, 44, w(w(s, 1028, 0), 1029, 0), 0));

fn run_p1(s:ints) -> ints =
  run_c15(run_c14(run_c13(run_c12(run_c11(run_c10(run_c9(run_c8(run_c7(run_c6(run_c5(run_c4(run_c3(run_c2(run_c1(s)))))))))))))));
fn run_p2(s:ints) -> ints =
  run_c30(run_c29(run_c28(run_c27(run_c26(run_c25(run_c24(run_c23(run_c22(run_c21(run_c20(run_c19(run_c18(run_c17(run_c16(s)))))))))))))));
fn run_p3(s:ints) -> ints =
  run_c44(run_c43(run_c42(run_c41(run_c40(run_c39(run_c38(run_c37(run_c36(run_c35(run_c34(run_c33(run_c32(run_c31(s))))))))))))));

fn main(s:ints) -> ints =
  write_summary(run_p3(run_p2(run_p1(s))));
