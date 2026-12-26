// Pure-GS zero-libc MAME .chd (Compressed Hunks of Data) v3/v4/v5 header validator.
// Subsystem: selfhost-pure-gs/integrations/chd-mame-hdr-pure-gs/
// Strict linear s:ints, zero recursion, flat iterate, no bit-31 shifts, no `record` keyword.
//
// Region ABI (8192 i32 words / 32768 B LE):
//   s[0..511]     : input byte buffer (1 byte per i32 word, & 255)
//   s[1000..1031] : parser state / scratch
//   s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1145586509)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) for checks 1..44

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, off:int) -> int = r(s, off) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clear_buf(s:ints) -> ints = iterate(zero_step, 512, s, 0);
fn clear_state(s:ints) -> ints = iterate(zero_step, 32, s, 1000);
fn init_region(s:ints) -> ints = clear_state(clear_buf(s));

fn get_be16(s:ints, off:int) -> int = rb(s, off) * 256 + rb(s, off + 1);
fn put_be32_hl(s:ints, off:int, hi:int, lo:int) -> ints =
  w(w(w(w(s, off, (hi / 256) & 255), off + 1, hi & 255), off + 2, (lo / 256) & 255), off + 3, lo & 255);
fn put_be32(s:ints, off:int, v:int) -> ints = put_be32_hl(s, off, 0, v);

fn put4(s:ints, off:int, c0:int, c1:int, c2:int, c3:int) -> ints =
  w(w(w(w(s, off, c0), off + 1, c1), off + 2, c2), off + 3, c3);

// Exact 8-byte ASCII magic: "MComprHD" (77, 67, 111, 109, 112, 114, 72, 68)
fn check_magic(s:ints) -> int =
  let a = (rb(s, 0) == 77 && rb(s, 1) == 67 && rb(s, 2) == 111 && rb(s, 3) == 109) ? 1 : 0 in
  let b = (rb(s, 4) == 112 && rb(s, 5) == 114 && rb(s, 6) == 72 && rb(s, 7) == 68) ? 1 : 0 in
  (a == 1 && b == 1) ? 1 : 0;

fn is_ascii(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

fn check_4cc(s:ints, off:int) -> int =
  let c0 = rb(s, off) in
  let c1 = rb(s, off + 1) in
  let c2 = rb(s, off + 2) in
  let c3 = rb(s, off + 3) in
  let all_zero = (c0 == 0 && c1 == 0 && c2 == 0 && c3 == 0) ? 1 : 0 in
  let all_asc = (is_ascii(c0) == 1 && is_ascii(c1) == 1 && is_ascii(c2) == 1 && is_ascii(c3) == 1) ? 1 : 0 in
  (all_zero == 1 || all_asc == 1) ? 1 : 0;

fn check_4cc_all(s:ints) -> int =
  (check_4cc(s, 16) == 1 && check_4cc(s, 20) == 1 && check_4cc(s, 24) == 1 && check_4cc(s, 28) == 1) ? 1 : 0;

fn hb_valid(hi:int, lo:int) -> int =
  (hi >= 32768 || (hi == 0 && lo == 0) || hi > 1024 || (hi == 1024 && lo != 0)) ? 0 : 1;

fn __l_check_v5_units(s:ints, hb:int) -> ints =
  let uhi = get_be16(s, 60) in
  let ulo = get_be16(s, 62) in
  let ub = ulo + uhi * 65536 in
  (uhi >= 32768 || (uhi == 0 && ulo == 0)) ? w(s, 1002, 8) :
  ((hb < ub || (hb - (hb / ub) * ub) != 0) ? w(s, 1002, 8) :
  w(w(s, 1007, hb), 1008, ub));

fn __l_check_v5(s:ints) -> ints =
  let hhi = get_be16(s, 56) in
  let hlo = get_be16(s, 58) in
  let cc_ok = check_4cc_all(s) in
  (cc_ok == 0) ? w(s, 1002, 9) :
  ((hb_valid(hhi, hlo) == 0) ? w(s, 1002, 7) :
  __l_check_v5_units(s, hlo + hhi * 65536));

fn __l_check_v34(s:ints, hboff:int) -> ints =
  let chi = get_be16(s, 20) in
  let clo = get_be16(s, 22) in
  let nhi = get_be16(s, 24) in
  let nlo = get_be16(s, 26) in
  let hhi = get_be16(s, hboff) in
  let hlo = get_be16(s, hboff + 2) in
  (chi != 0 || clo > 3) ? w(s, 1002, 5) :
  ((nhi >= 32768 || (nhi == 0 && nlo == 0)) ? w(s, 1002, 6) :
  ((hb_valid(hhi, hlo) == 0) ? w(s, 1002, 7) :
  w(w(w(s, 1005, clo), 1006, nlo + nhi * 65536), 1007, hlo + hhi * 65536)));

fn __l_check_ver_body(s:ints, ver:int, blen:int) -> ints =
  let lhi = get_be16(s, 8) in
  let llo = get_be16(s, 10) in
  let explen = (ver == 3) ? 120 : ((ver == 4) ? 108 : 124) in
  (lhi != 0 || llo != explen) ? w(s, 1002, 4) :
  ((blen < explen) ? w(s, 1002, 1) :
  ((ver == 5) ? __l_check_v5(w(w(s, 1003, ver), 1004, explen)) :
  __l_check_v34(w(w(s, 1003, ver), 1004, explen), (ver == 3) ? 76 : 44)));

fn __l_check_ver(s:ints, blen:int) -> ints =
  let vhi = get_be16(s, 12) in
  let vlo = get_be16(s, 14) in
  (vhi != 0 || (vlo != 3 && vlo != 4 && vlo != 5)) ? w(s, 1002, 3) :
  __l_check_ver_body(s, vlo, blen);

fn __l_check_magic(s:ints, blen:int) -> ints =
  let ok = check_magic(s) in
  (ok == 0) ? w(w(s, 1001, 0), 1002, 2) :
  __l_check_ver(w(s, 1001, 1), blen);

fn __l_parse_len(s:ints, blen:int) -> ints =
  (blen < 16) ? w(s, 1002, 1) : __l_check_magic(s, blen);

fn parse_chd(s:ints, blen:int) -> ints =
  __l_parse_len(w(w(s, 1000, blen), 1002, 0), blen);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn write_magic(s:ints) -> ints =
  put4(put4(init_region(s), 0, 77, 67, 111, 109), 4, 112, 114, 72, 68);

fn fix_v3_ok(s:ints) -> ints =
  put_be32(put_be32(put_be32(put_be32(put_be32(write_magic(s), 8, 120), 12, 3), 20, 0), 24, 100), 76, 4096);

fn fix_v4_ok(s:ints) -> ints =
  put_be32(put_be32(put_be32(put_be32(put_be32(write_magic(s), 8, 108), 12, 4), 20, 2), 24, 50), 44, 16384);

fn fix_v5_ok(s:ints) -> ints =
  put_be32(put_be32(put4(put_be32(put_be32(write_magic(s), 8, 124), 12, 5), 16, 122, 108, 105, 98), 56, 4096), 60, 512);

// ---------------------------------------------------------------------------
// Checks 1..44
// ---------------------------------------------------------------------------
fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn rec(s:ints, id:int, ok:int) -> ints = w(s, 7943 + id, ok);

// 1..5: valid v3
fn __l_c1(s:ints) -> ints = rec(s, 1, eq(r(s, 1002), 0));
fn run_c1(s:ints) -> ints = __l_c1(parse_chd(fix_v3_ok(s), 120));
fn __l_c2(s:ints) -> ints = rec(s, 2, eq(r(s, 1001), 1));
fn run_c2(s:ints) -> ints = __l_c2(parse_chd(fix_v3_ok(s), 120));
fn __l_c3(s:ints) -> ints = rec(s, 3, (r(s, 1003) == 3 && r(s, 1004) == 120) ? 1 : 0);
fn run_c3(s:ints) -> ints = __l_c3(parse_chd(fix_v3_ok(s), 120));
fn __l_c4(s:ints) -> ints = rec(s, 4, (r(s, 1005) == 0 && r(s, 1006) == 100) ? 1 : 0);
fn run_c4(s:ints) -> ints = __l_c4(parse_chd(fix_v3_ok(s), 120));
fn __l_c5(s:ints) -> ints = rec(s, 5, eq(r(s, 1007), 4096));
fn run_c5(s:ints) -> ints = __l_c5(parse_chd(fix_v3_ok(s), 120));

// 6..8: valid v3 boundaries (comp=3, hunks=1, hunk_bytes=67108864)
fn __l_c6(s:ints) -> ints = rec(s, 6, (r(s, 1002) == 0 && r(s, 1005) == 3) ? 1 : 0);
fn run_c6(s:ints) -> ints = __l_c6(parse_chd(put_be32(fix_v3_ok(s), 20, 3), 120));
fn __l_c7(s:ints) -> ints = rec(s, 7, (r(s, 1002) == 0 && r(s, 1006) == 1) ? 1 : 0);
fn run_c7(s:ints) -> ints = __l_c7(parse_chd(put_be32(fix_v3_ok(s), 24, 1), 120));
fn __l_c8(s:ints) -> ints = rec(s, 8, eq(r(s, 1002), 0));
fn run_c8(s:ints) -> ints = __l_c8(parse_chd(put_be32_hl(fix_v3_ok(s), 76, 1024, 0), 120));

// 9..12: valid v4
fn __l_c9(s:ints) -> ints = rec(s, 9, eq(r(s, 1002), 0));
fn run_c9(s:ints) -> ints = __l_c9(parse_chd(fix_v4_ok(s), 108));
fn __l_c10(s:ints) -> ints = rec(s, 10, (r(s, 1003) == 4 && r(s, 1004) == 108) ? 1 : 0);
fn run_c10(s:ints) -> ints = __l_c10(parse_chd(fix_v4_ok(s), 108));
fn __l_c11(s:ints) -> ints = rec(s, 11, (r(s, 1005) == 2 && r(s, 1006) == 50) ? 1 : 0);
fn run_c11(s:ints) -> ints = __l_c11(parse_chd(fix_v4_ok(s), 108));
fn __l_c12(s:ints) -> ints = rec(s, 12, eq(r(s, 1007), 16384));
fn run_c12(s:ints) -> ints = __l_c12(parse_chd(fix_v4_ok(s), 108));

// 13..17: valid v5
fn __l_c13(s:ints) -> ints = rec(s, 13, eq(r(s, 1002), 0));
fn run_c13(s:ints) -> ints = __l_c13(parse_chd(fix_v5_ok(s), 124));
fn __l_c14(s:ints) -> ints = rec(s, 14, (r(s, 1003) == 5 && r(s, 1004) == 124) ? 1 : 0);
fn run_c14(s:ints) -> ints = __l_c14(parse_chd(fix_v5_ok(s), 124));
fn __l_c15(s:ints) -> ints = rec(s, 15, (r(s, 1007) == 4096 && r(s, 1008) == 512) ? 1 : 0);
fn run_c15(s:ints) -> ints = __l_c15(parse_chd(fix_v5_ok(s), 124));
fn __l_c16(s:ints) -> ints = rec(s, 16, eq(r(s, 1002), 0));
fn run_c16(s:ints) -> ints = __l_c16(parse_chd(put4(put4(put4(fix_v5_ok(s), 20, 108, 122, 109, 97), 24, 104, 117, 102, 102), 28, 102, 108, 97, 99), 124));
fn __l_c17(s:ints) -> ints = rec(s, 17, eq(r(s, 1002), 0));
fn run_c17(s:ints) -> ints = __l_c17(parse_chd(put4(fix_v5_ok(s), 16, 0, 0, 0, 0), 124)); // all-zero compressors

// 18..23: truncation (err=1)
fn __l_c18(s:ints) -> ints = rec(s, 18, eq(r(s, 1002), 1));
fn run_c18(s:ints) -> ints = __l_c18(parse_chd(fix_v3_ok(s), 0));
fn __l_c19(s:ints) -> ints = rec(s, 19, eq(r(s, 1002), 1));
fn run_c19(s:ints) -> ints = __l_c19(parse_chd(fix_v3_ok(s), 15));
fn __l_c20(s:ints) -> ints = rec(s, 20, eq(r(s, 1002), 1));
fn run_c20(s:ints) -> ints = __l_c20(parse_chd(fix_v3_ok(s), -1));
fn __l_c21(s:ints) -> ints = rec(s, 21, eq(r(s, 1002), 1));
fn run_c21(s:ints) -> ints = __l_c21(parse_chd(fix_v3_ok(s), 119));
fn __l_c22(s:ints) -> ints = rec(s, 22, eq(r(s, 1002), 1));
fn run_c22(s:ints) -> ints = __l_c22(parse_chd(fix_v4_ok(s), 107));
fn __l_c23(s:ints) -> ints = rec(s, 23, eq(r(s, 1002), 1));
fn run_c23(s:ints) -> ints = __l_c23(parse_chd(fix_v5_ok(s), 123));

// 24..27: bad magic (err=2)
fn __l_c24(s:ints) -> ints = rec(s, 24, eq(r(s, 1002), 2));
fn run_c24(s:ints) -> ints = __l_c24(parse_chd(w(fix_v3_ok(s), 0, 109), 120));
fn __l_c25(s:ints) -> ints = rec(s, 25, eq(r(s, 1002), 2));
fn run_c25(s:ints) -> ints = __l_c25(parse_chd(w(fix_v3_ok(s), 1, 88), 120));
fn __l_c26(s:ints) -> ints = rec(s, 26, eq(r(s, 1002), 2));
fn run_c26(s:ints) -> ints = __l_c26(parse_chd(w(fix_v4_ok(s), 4, 0), 108));
fn __l_c27(s:ints) -> ints = rec(s, 27, eq(r(s, 1002), 2));
fn run_c27(s:ints) -> ints = __l_c27(parse_chd(w(fix_v5_ok(s), 7, 100), 124));

// 28..30: unsupported version (err=3)
fn __l_c28(s:ints) -> ints = rec(s, 28, eq(r(s, 1002), 3));
fn run_c28(s:ints) -> ints = __l_c28(parse_chd(put_be32(fix_v3_ok(s), 12, 0), 120));
fn __l_c29(s:ints) -> ints = rec(s, 29, eq(r(s, 1002), 3));
fn run_c29(s:ints) -> ints = __l_c29(parse_chd(put_be32(fix_v3_ok(s), 12, 2), 120));
fn __l_c30(s:ints) -> ints = rec(s, 30, eq(r(s, 1002), 3));
fn run_c30(s:ints) -> ints = __l_c30(parse_chd(put_be32(fix_v5_ok(s), 12, 6), 124));

// 31..33: length mismatch (err=4)
fn __l_c31(s:ints) -> ints = rec(s, 31, eq(r(s, 1002), 4));
fn run_c31(s:ints) -> ints = __l_c31(parse_chd(put_be32(fix_v3_ok(s), 8, 108), 120));
fn __l_c32(s:ints) -> ints = rec(s, 32, eq(r(s, 1002), 4));
fn run_c32(s:ints) -> ints = __l_c32(parse_chd(put_be32(fix_v4_ok(s), 8, 120), 120));
fn __l_c33(s:ints) -> ints = rec(s, 33, eq(r(s, 1002), 4));
fn run_c33(s:ints) -> ints = __l_c33(parse_chd(put_be32(fix_v5_ok(s), 8, 120), 124));

// 34..35: invalid compression (err=5)
fn __l_c34(s:ints) -> ints = rec(s, 34, eq(r(s, 1002), 5));
fn run_c34(s:ints) -> ints = __l_c34(parse_chd(put_be32(fix_v3_ok(s), 20, 4), 120));
fn __l_c35(s:ints) -> ints = rec(s, 35, eq(r(s, 1002), 5));
fn run_c35(s:ints) -> ints = __l_c35(parse_chd(put_be32(fix_v4_ok(s), 20, 255), 108));

// 36..37: invalid total_hunks (err=6)
fn __l_c36(s:ints) -> ints = rec(s, 36, eq(r(s, 1002), 6));
fn run_c36(s:ints) -> ints = __l_c36(parse_chd(put_be32(fix_v3_ok(s), 24, 0), 120));
fn __l_c37(s:ints) -> ints = rec(s, 37, eq(r(s, 1002), 6));
fn run_c37(s:ints) -> ints = __l_c37(parse_chd(put_be32_hl(fix_v4_ok(s), 24, 32768, 0), 108));

// 38..40: invalid hunk_bytes (err=7)
fn __l_c38(s:ints) -> ints = rec(s, 38, eq(r(s, 1002), 7));
fn run_c38(s:ints) -> ints = __l_c38(parse_chd(put_be32(fix_v3_ok(s), 76, 0), 120));
fn __l_c39(s:ints) -> ints = rec(s, 39, eq(r(s, 1002), 7));
fn run_c39(s:ints) -> ints = __l_c39(parse_chd(put_be32_hl(fix_v4_ok(s), 44, 1024, 1), 108)); // 67108865
fn __l_c40(s:ints) -> ints = rec(s, 40, eq(r(s, 1002), 7));
fn run_c40(s:ints) -> ints = __l_c40(parse_chd(put_be32_hl(fix_v5_ok(s), 56, 32768, 0), 124)); // bit-31

// 41..42: invalid unit_bytes (err=8)
fn __l_c41(s:ints) -> ints = rec(s, 41, eq(r(s, 1002), 8));
fn run_c41(s:ints) -> ints = __l_c41(parse_chd(put_be32(fix_v5_ok(s), 60, 0), 124));
fn __l_c42(s:ints) -> ints = rec(s, 42, eq(r(s, 1002), 8));
fn run_c42(s:ints) -> ints = __l_c42(parse_chd(put_be32(fix_v5_ok(s), 60, 500), 124)); // 4096 % 500 != 0

// 43..44: invalid v5 compressor 4CC (err=9)
fn __l_c43(s:ints) -> ints = rec(s, 43, eq(r(s, 1002), 9));
fn run_c43(s:ints) -> ints = __l_c43(parse_chd(w(fix_v5_ok(s), 16, 255), 124));
fn __l_c44(s:ints) -> ints = rec(s, 44, eq(r(s, 1002), 9));
fn run_c44(s:ints) -> ints = __l_c44(parse_chd(put4(fix_v5_ok(s), 16, 122, 0, 105, 98), 124)); // partial zero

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
    7943, 1145586509); // "MCHD"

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
