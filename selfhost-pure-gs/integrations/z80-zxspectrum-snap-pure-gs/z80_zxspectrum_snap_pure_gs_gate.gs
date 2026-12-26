// Pure-GS zero-libc ZX Spectrum .z80 snapshot v1/v2/v3 header validator.
// Subsystem: selfhost-pure-gs/integrations/z80-zxspectrum-snap-pure-gs/
// Strict linear s:ints, zero recursion, flat iterate, no bit-31 shifts, no `record` keyword.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1395669082)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) for checks 1..44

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

fn __l_check_page(s:ints, poff:int, blen:int) -> ints =
  let plen = get_le16(s, poff) in
  let pnum = rb(s, poff + 2) in
  let alen = (plen == 65535) ? 16384 : plen in
  (plen == 0 || (plen > 16384 && plen != 65535)) ? w(s, 1002, 8) :
  ((pnum > 11) ? w(s, 1002, 8) :
  ((poff + 3 + alen > blen) ? w(s, 1002, 8) :
  w(w(w(s, 1008, 1), 1009, plen), 1010, pnum)));

fn __l_maybe_page(s:ints, ext_len:int, blen:int) -> ints =
  let poff = 32 + ext_len in
  (poff == blen) ? s :
  ((poff + 3 > blen) ? w(s, 1002, 8) :
  __l_check_page(s, poff, blen));

fn __l_check_ext_body(s:ints, ext_len:int, blen:int) -> ints =
  let ver = (ext_len == 23) ? 2 : 3 in
  let epc = get_le16(s, 32) in
  let hw = rb(s, 34) in
  (hw > 13) ? w(s, 1002, 7) :
  __l_maybe_page(w(w(w(w(s, 1001, ver), 1003, epc), 1006, ext_len), 1007, hw), ext_len, blen);

fn __l_check_ext(s:ints, blen:int) -> ints =
  let ext_len = get_le16(s, 30) in
  let ok_len = (ext_len == 23 || ext_len == 54 || ext_len == 55) ? 1 : 0 in
  (blen < 32) ? w(s, 1002, 1) :
  ((ok_len == 0) ? w(s, 1002, 5) :
  ((blen < 32 + ext_len) ? w(s, 1002, 6) :
  __l_check_ext_body(s, ext_len, blen)));

fn __l_check_v1_core(s:ints, blen:int) -> ints =
  let pc = get_le16(s, 6) in
  let sp = get_le16(s, 8) in
  let iff1 = rb(s, 27) in
  let iff2 = rb(s, 28) in
  let im = rb(s, 29) & 3 in
  (iff1 > 1) ? w(s, 1002, 2) :
  ((iff2 > 1) ? w(s, 1002, 3) :
  ((im > 2) ? w(s, 1002, 4) :
  ((pc != 0) ? w(w(w(w(s, 1001, 1), 1003, pc), 1004, sp), 1005, im) :
  __l_check_ext(w(w(s, 1004, sp), 1005, im), blen))));

fn __l_parse_len(s:ints, blen:int) -> ints =
  (blen < 30) ? w(s, 1002, 1) : __l_check_v1_core(s, blen);

fn parse_z80(s:ints, blen:int) -> ints =
  __l_parse_len(w(w(w(s, 1000, blen), 1002, 0), 1008, 0), blen);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn fix_v1_ok(s:ints) -> ints =
  w(w(w(put_le16(put_le16(init_region(s), 6, 32768), 8, 65488), 27, 1), 28, 1), 29, 1);

fn fix_v2_base(s:ints) -> ints =
  w(put_le16(put_le16(w(w(w(put_le16(init_region(s), 8, 65488), 27, 1), 28, 1), 29, 1), 30, 23), 32, 32768), 34, 0);

fn fix_v3_base(s:ints, elen:int) -> ints =
  w(put_le16(put_le16(w(w(w(put_le16(init_region(s), 8, 65488), 27, 1), 28, 1), 29, 1), 30, elen), 32, 40960), 34, 3);

fn put_page(s:ints, off:int, plen:int, pnum:int) -> ints =
  w(put_le16(s, off, plen), off + 2, pnum);

// ---------------------------------------------------------------------------
// Checks 1..44
// ---------------------------------------------------------------------------
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn rec(s:ints, id:int, ok:int) -> ints = w(s, 7943 + id, ok);

// 1..5: valid v1
fn __l_c1(s:ints) -> ints = rec(s, 1, eq(r(s, 1002), 0));
fn run_c1(s:ints) -> ints = __l_c1(parse_z80(fix_v1_ok(s), 64));
fn __l_c2(s:ints) -> ints = rec(s, 2, eq(r(s, 1001), 1));
fn run_c2(s:ints) -> ints = __l_c2(parse_z80(fix_v1_ok(s), 64));
fn __l_c3(s:ints) -> ints = rec(s, 3, eq(r(s, 1003), 32768));
fn run_c3(s:ints) -> ints = __l_c3(parse_z80(fix_v1_ok(s), 64));
fn __l_c4(s:ints) -> ints = rec(s, 4, eq(r(s, 1004), 65488));
fn run_c4(s:ints) -> ints = __l_c4(parse_z80(fix_v1_ok(s), 64));
fn __l_c5(s:ints) -> ints = rec(s, 5, eq(r(s, 1005), 1));
fn run_c5(s:ints) -> ints = __l_c5(parse_z80(fix_v1_ok(s), 64));

// 6..8: valid v1 boundaries (blen=30, IM=0/2, IFF=0)
fn __l_c6(s:ints) -> ints = rec(s, 6, eq(r(s, 1002), 0));
fn run_c6(s:ints) -> ints = __l_c6(parse_z80(fix_v1_ok(s), 30));
fn __l_c7(s:ints) -> ints = rec(s, 7, (r(s, 1002) == 0 && r(s, 1005) == 0) ? 1 : 0);
fn run_c7(s:ints) -> ints = __l_c7(parse_z80(w(fix_v1_ok(s), 29, 0), 30));
fn __l_c8(s:ints) -> ints = rec(s, 8, (r(s, 1002) == 0 && r(s, 1005) == 2) ? 1 : 0);
fn run_c8(s:ints) -> ints = __l_c8(parse_z80(w(w(w(fix_v1_ok(s), 27, 0), 28, 0), 29, 2), 30));

// 9..12: valid v2 (ext_len=23, blen=55)
fn __l_c9(s:ints) -> ints = rec(s, 9, eq(r(s, 1002), 0));
fn run_c9(s:ints) -> ints = __l_c9(parse_z80(fix_v2_base(s), 55));
fn __l_c10(s:ints) -> ints = rec(s, 10, (r(s, 1001) == 2 && r(s, 1006) == 23) ? 1 : 0);
fn run_c10(s:ints) -> ints = __l_c10(parse_z80(fix_v2_base(s), 55));
fn __l_c11(s:ints) -> ints = rec(s, 11, eq(r(s, 1003), 32768));
fn run_c11(s:ints) -> ints = __l_c11(parse_z80(fix_v2_base(s), 55));
fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 1007), 0));
fn run_c12(s:ints) -> ints = __l_c12(parse_z80(fix_v2_base(s), 55));

// 13..16: valid v3 (ext_len=54/55, hw_mode=13)
fn __l_c13(s:ints) -> ints = rec(s, 13, (r(s, 1002) == 0 && r(s, 1001) == 3) ? 1 : 0);
fn run_c13(s:ints) -> ints = __l_c13(parse_z80(fix_v3_base(s, 54), 86));
fn __l_c14(s:ints) -> ints = rec(s, 14, (r(s, 1002) == 0 && r(s, 1006) == 54) ? 1 : 0);
fn run_c14(s:ints) -> ints = __l_c14(parse_z80(fix_v3_base(s, 54), 86));
fn __l_c15(s:ints) -> ints = rec(s, 15, (r(s, 1002) == 0 && r(s, 1006) == 55) ? 1 : 0);
fn run_c15(s:ints) -> ints = __l_c15(parse_z80(fix_v3_base(s, 55), 87));
fn __l_c16(s:ints) -> ints = rec(s, 16, (r(s, 1002) == 0 && r(s, 1007) == 13) ? 1 : 0);
fn run_c16(s:ints) -> ints = __l_c16(parse_z80(w(fix_v3_base(s, 54), 34, 13), 86));

// 17..20: valid page header framing
fn __l_c17(s:ints) -> ints = rec(s, 17, (r(s, 1002) == 0 && r(s, 1008) == 1) ? 1 : 0);
fn run_c17(s:ints) -> ints = __l_c17(parse_z80(put_page(fix_v2_base(s), 55, 16, 8), 74));
fn __l_c18(s:ints) -> ints = rec(s, 18, (r(s, 1009) == 16 && r(s, 1010) == 8) ? 1 : 0);
fn run_c18(s:ints) -> ints = __l_c18(parse_z80(put_page(fix_v2_base(s), 55, 16, 8), 74));
fn __l_c19(s:ints) -> ints = rec(s, 19, (r(s, 1002) == 0 && r(s, 1010) == 0) ? 1 : 0);
fn run_c19(s:ints) -> ints = __l_c19(parse_z80(put_page(fix_v3_base(s, 54), 86, 1, 0), 90));
fn __l_c20(s:ints) -> ints = rec(s, 20, (r(s, 1002) == 0 && r(s, 1010) == 11) ? 1 : 0);
fn run_c20(s:ints) -> ints = __l_c20(parse_z80(put_page(fix_v3_base(s, 54), 86, 4, 11), 93));

// 21..24: truncation (err=1)
fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 1));
fn run_c21(s:ints) -> ints = __l_c21(parse_z80(fix_v1_ok(s), 0));
fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 1));
fn run_c22(s:ints) -> ints = __l_c22(parse_z80(fix_v1_ok(s), 29));
fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 1));
fn run_c23(s:ints) -> ints = __l_c23(parse_z80(fix_v1_ok(s), -1));
fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 1));
fn run_c24(s:ints) -> ints = __l_c24(parse_z80(fix_v2_base(s), 31));

// 25..26: invalid IFF1 (err=2)
fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 2));
fn run_c25(s:ints) -> ints = __l_c25(parse_z80(w(fix_v1_ok(s), 27, 2), 30));
fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 2));
fn run_c26(s:ints) -> ints = __l_c26(parse_z80(w(fix_v1_ok(s), 27, 255), 30));

// 27..28: invalid IFF2 (err=3)
fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 3));
fn run_c27(s:ints) -> ints = __l_c27(parse_z80(w(fix_v1_ok(s), 28, 2), 30));
fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 3));
fn run_c28(s:ints) -> ints = __l_c28(parse_z80(w(fix_v1_ok(s), 28, 255), 30));

// 29..30: invalid IM=3 (err=4)
fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 4));
fn run_c29(s:ints) -> ints = __l_c29(parse_z80(w(fix_v1_ok(s), 29, 3), 30));
fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 4));
fn run_c30(s:ints) -> ints = __l_c30(parse_z80(w(fix_v2_base(s), 29, 3), 55));

// 31..34: invalid ext_len (err=5)
fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 5));
fn run_c31(s:ints) -> ints = __l_c31(parse_z80(put_le16(fix_v2_base(s), 30, 0), 80));
fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 5));
fn run_c32(s:ints) -> ints = __l_c32(parse_z80(put_le16(fix_v2_base(s), 30, 22), 80));
fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 5));
fn run_c33(s:ints) -> ints = __l_c33(parse_z80(put_le16(fix_v2_base(s), 30, 24), 80));
fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 5));
fn run_c34(s:ints) -> ints = __l_c34(parse_z80(put_le16(fix_v2_base(s), 30, 56), 120));

// 35..37: truncated ext header (err=6)
fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 6));
fn run_c35(s:ints) -> ints = __l_c35(parse_z80(fix_v2_base(s), 54));
fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 6));
fn run_c36(s:ints) -> ints = __l_c36(parse_z80(fix_v3_base(s, 54), 85));
fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 6));
fn run_c37(s:ints) -> ints = __l_c37(parse_z80(fix_v3_base(s, 55), 86));

// 38..39: invalid hw_mode (err=7)
fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 7));
fn run_c38(s:ints) -> ints = __l_c38(parse_z80(w(fix_v2_base(s), 34, 14), 55));
fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 7));
fn run_c39(s:ints) -> ints = __l_c39(parse_z80(w(fix_v3_base(s, 54), 34, 255), 86));

// 40..44: invalid/truncated page header (err=8)
fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 8));
fn run_c40(s:ints) -> ints = __l_c40(parse_z80(fix_v2_base(s), 57)); // only 2 bytes of page hdr
fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 8));
fn run_c41(s:ints) -> ints = __l_c41(parse_z80(put_page(fix_v2_base(s), 55, 0, 8), 80)); // page_len=0
fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 8));
fn run_c42(s:ints) -> ints = __l_c42(parse_z80(put_page(fix_v2_base(s), 55, 16385, 8), 20000)); // >16384
fn __l_c43(s:ints) -> ints = rec(s, 43, eq(r(s, 1002), 8));
fn run_c43(s:ints) -> ints = __l_c43(parse_z80(put_page(fix_v2_base(s), 55, 16, 12), 80)); // page_num=12
fn __l_c44(s:ints) -> ints = rec(s, 44, eq(r(s, 1002), 8));
fn run_c44(s:ints) -> ints = __l_c44(parse_z80(put_page(fix_v2_base(s), 55, 16, 8), 73)); // overrun by 1 byte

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
    7943, 1395669082); // "Z80S"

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
