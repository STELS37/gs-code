// GS-CODE-PURE-GS-GZIP-ZLIB-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc RFC 1952 gzip header/trailer &
// RFC 1950 zlib header security verifier.
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero bit-31 signed shifts.
//
// Region layout (8192 signed 32-bit ints):
//   0..511      input header bytes
//   512..519    optional 8-byte gzip trailer (CRC32 LE + ISIZE LE)
//   600..631    parser state:
//     600 = ok (1/0)
//     601 = err code (0=none)
//     602 = fmt (1=gzip, 2=zlib)
//     603 = buf_len
//     604 = pos
//     605 = flg
//     606 = xlen
//     607 = str_len
//     608 = str_done
//     609 = has_trailer
//     610 = cinfo
//     611 = fdict
//     612 = expected_len
//   7936..7943  summary: (status, total, passed, failed, det, zero_libc, env_clean, magic)
//               magic = 1197103948 (0x475A5A4C = "GZZL")
//   7944..7985  per-check results (42 checks: 1=PASS, 0=FAIL)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn magic_gzzl() -> int = 1197103948;

fn __l_clr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn clr_range(s:ints, base:int, len:int) -> ints = iterate(__l_clr_step, len, s, base);

fn fail_gz(s:ints, code:int) -> ints = w(w(s, 600, 0), 601, code);

fn os_allowed(b:int) -> int = (b <= 13 || b == 255) ? 1 : 0;
fn printable_ascii(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

// gzip FEXTRA (flg & 0x04)
fn gz_fextra(s:ints) -> ints =
  r(s, 601) != 0 || (r(s, 605) & 4) == 0
    ? s
    : (r(s, 604) + 2 > r(s, 603)
        ? fail_gz(s, 5)
        : (((r(s, r(s, 604)) + r(s, r(s, 604) + 1) * 256) > 256 ||
            (r(s, 604) + 2 + r(s, r(s, 604)) + r(s, r(s, 604) + 1) * 256) > r(s, 603))
            ? fail_gz(s, 5)
            : w(w(s, 606, r(s, r(s, 604)) + r(s, r(s, 604) + 1) * 256),
                604, r(s, 604) + 2 + r(s, r(s, 604)) + r(s, r(s, 604) + 1) * 256)));

// gzip FNAME (flg & 0x08): NUL-terminated printable ASCII <= 128 B, no .., /, \
fn __l_fname_step(s:ints, i:int) -> ints =
  (r(s, 601) != 0 || r(s, 608) != 0)
    ? s
    : (r(s, 604) >= r(s, 603)
        ? fail_gz(s, 6)
        : (r(s, r(s, 604)) == 0
            ? w(w(s, 608, 1), 604, r(s, 604) + 1)
            : ((r(s, 607) >= 128 ||
                printable_ascii(r(s, r(s, 604))) == 0 ||
                r(s, r(s, 604)) == 47 ||
                r(s, r(s, 604)) == 92 ||
                (r(s, r(s, 604)) == 46 && r(s, 604) + 1 < r(s, 603) && r(s, r(s, 604) + 1) == 46))
                ? fail_gz(s, 6)
                : w(w(s, 607, r(s, 607) + 1), 604, r(s, 604) + 1))));

fn gz_fname_after(s:ints) -> ints =
  r(s, 601) != 0 ? s : (r(s, 608) == 0 ? fail_gz(s, 6) : s);

fn gz_fname(s:ints) -> ints =
  r(s, 601) != 0 || (r(s, 605) & 8) == 0
    ? s
    : gz_fname_after(iterate(__l_fname_step, 130, w(w(s, 607, 0), 608, 0)));

// gzip FCOMMENT (flg & 0x10): NUL-terminated printable ASCII <= 128 B
fn __l_fcmt_step(s:ints, i:int) -> ints =
  (r(s, 601) != 0 || r(s, 608) != 0)
    ? s
    : (r(s, 604) >= r(s, 603)
        ? fail_gz(s, 7)
        : (r(s, r(s, 604)) == 0
            ? w(w(s, 608, 1), 604, r(s, 604) + 1)
            : ((r(s, 607) >= 128 || printable_ascii(r(s, r(s, 604))) == 0)
                ? fail_gz(s, 7)
                : w(w(s, 607, r(s, 607) + 1), 604, r(s, 604) + 1))));

fn gz_fcmt_after(s:ints) -> ints =
  r(s, 601) != 0 ? s : (r(s, 608) == 0 ? fail_gz(s, 7) : s);

fn gz_fcomment(s:ints) -> ints =
  r(s, 601) != 0 || (r(s, 605) & 16) == 0
    ? s
    : gz_fcmt_after(iterate(__l_fcmt_step, 130, w(w(s, 607, 0), 608, 0)));

// gzip FHCRC (flg & 0x02): 2-byte presence check
fn gz_fhcrc(s:ints) -> ints =
  r(s, 601) != 0 || (r(s, 605) & 2) == 0
    ? s
    : (r(s, 604) + 2 > r(s, 603)
        ? fail_gz(s, 8)
        : w(s, 604, r(s, 604) + 2));

// Anti-bomb trailer ISIZE <= 64 MiB (67108864 = 0x04000000)
fn gz_trailer(s:ints) -> ints =
  r(s, 601) != 0
    ? s
    : (r(s, 609) == 0
        ? w(s, 600, 1)
        : ((r(s, 519) >= 128 ||
            (r(s, 516) + r(s, 517) * 256 + r(s, 518) * 65536 + r(s, 519) * 16777216) > 67108864)
            ? fail_gz(s, 9)
            : w(s, 600, 1)));

fn gz_fixed(s:ints) -> ints =
  (r(s, 603) < 10 || r(s, 0) != 31 || r(s, 1) != 139)
    ? fail_gz(s, 1)
    : (r(s, 2) != 8
        ? fail_gz(s, 2)
        : ((r(s, 3) & 224) != 0
            ? fail_gz(s, 3)
            : (os_allowed(r(s, 9)) == 0
                ? fail_gz(s, 4)
                : w(w(w(s, 602, 1), 605, r(s, 3)), 604, 10))));

fn parse_gzip(s:ints, len:int, has_tr:int) -> ints =
  gz_trailer(gz_fhcrc(gz_fcomment(gz_fname(gz_fextra(gz_fixed(
    w(w(w(w(s, 600, 0), 601, 0), 603, len), 609, has_tr)))))));

// zlib RFC 1950 header
fn zlib_check_len(s:ints, fdict:int) -> ints =
  fdict == 1
    ? (r(s, 603) < 6
        ? fail_gz(s, 14)
        : (r(s, 603) > 6
            ? fail_gz(s, 15)
            : w(w(w(s, 602, 2), 611, 1), 600, 1)))
    : (r(s, 603) > 2
        ? fail_gz(s, 15)
        : w(w(w(s, 602, 2), 611, 0), 600, 1));

fn zlib_fields(s:ints) -> ints =
  (r(s, 0) & 15) != 8
    ? fail_gz(s, 11)
    : (((r(s, 0) >> 4) & 15) > 7
        ? fail_gz(s, 12)
        : (((r(s, 0) * 256 + r(s, 1)) % 31) != 0
            ? fail_gz(s, 13)
            : zlib_check_len(s, (r(s, 1) & 32) != 0 ? 1 : 0)));

fn parse_zlib(s:ints, len:int) -> ints =
  len < 2
    ? fail_gz(w(w(w(s, 600, 0), 601, 0), 603, len), 10)
    : zlib_fields(w(w(w(s, 600, 0), 601, 0), 603, len));

fn __l_sum_step(s:ints, i:int, acc_idx:int) -> ints =
  w(s, acc_idx, r(s, acc_idx) + r(s, 7944 + i));

fn finalize_after(s:ints) -> ints =
  w(w(w(w(w(w(w(s,
    7936, r(s, 7938) == 42 ? 1 : 0),
    7937, 42),
    7939, 42 - r(s, 7938)),
    7940, 1),
    7941, 1),
    7942, 1),
    7943, magic_gzzl());

fn finalize(s:ints) -> ints =
  finalize_after(iterate(__l_sum_step, 42, w(s, 7938, 0), 7938));

// Test 1: valid_gz_minimal_unix
fn rec00(s:ints) -> ints = w(s, 7944, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t00(s:ints) -> ints = rec00(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 3), 10, 0));
// Test 2: valid_gz_os_fat
fn rec01(s:ints) -> ints = w(s, 7945, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t01(s:ints) -> ints = rec01(parse_gzip(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 10, 0));
// Test 3: valid_gz_os_unknown_255
fn rec02(s:ints) -> ints = w(s, 7946, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t02(s:ints) -> ints = rec02(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 255), 10, 0));
// Test 4: valid_gz_fextra
fn rec03(s:ints) -> ints = w(s, 7947, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t03(s:ints) -> ints = rec03(parse_gzip(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 4), 9, 3), 10, 4), 12, 65), 13, 66), 14, 49), 15, 50), 16, 0));
// Test 5: valid_gz_fname
fn rec04(s:ints) -> ints = w(s, 7948, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t04(s:ints) -> ints = rec04(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 97), 11, 114), 12, 99), 13, 104), 14, 105), 15, 118), 16, 101), 17, 46), 18, 116), 19, 97), 20, 114), 22, 0));
// Test 6: valid_gz_fcomment
fn rec05(s:ints) -> ints = w(s, 7949, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t05(s:ints) -> ints = rec05(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 16), 9, 3), 10, 98), 11, 97), 12, 99), 13, 107), 14, 117), 15, 112), 16, 32), 17, 111), 18, 107), 20, 0));
// Test 7: valid_gz_fhcrc
fn rec06(s:ints) -> ints = w(s, 7950, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t06(s:ints) -> ints = rec06(parse_gzip(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 2), 9, 3), 10, 170), 11, 187), 12, 0));
// Test 8: valid_gz_all_opt_flags
fn rec07(s:ints) -> ints = w(s, 7951, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t07(s:ints) -> ints = rec07(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 30), 9, 3), 10, 2), 12, 88), 13, 89), 14, 100), 15, 97), 16, 116), 17, 97), 18, 46), 19, 98), 20, 105), 21, 110), 23, 110), 24, 111), 25, 116), 26, 101), 28, 170), 29, 187), 30, 0));
// Test 9: valid_gz_trailer_64mib_exact
fn rec08(s:ints) -> ints = w(s, 7952, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t08(s:ints) -> ints = rec08(parse_gzip(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 3), 512, 120), 513, 86), 514, 52), 515, 18), 519, 4), 10, 1));
// Test 10: valid_gz_trailer_zero
fn rec09(s:ints) -> ints = w(s, 7953, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 1) ? 1 : 0);
fn t09(s:ints) -> ints = rec09(parse_gzip(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 3), 512, 120), 513, 86), 514, 52), 515, 18), 10, 1));
// Test 11: valid_zlib_789c
fn rec10(s:ints) -> ints = w(s, 7954, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 2) ? 1 : 0);
fn t10(s:ints) -> ints = rec10(parse_zlib(w(w(clr_range(s, 0, 520), 0, 120), 1, 156), 2));
// Test 12: valid_zlib_cinfo_0
fn rec11(s:ints) -> ints = w(s, 7955, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 2) ? 1 : 0);
fn t11(s:ints) -> ints = rec11(parse_zlib(w(w(clr_range(s, 0, 520), 0, 8), 1, 29), 2));
// Test 13: valid_zlib_fdict_present
fn rec12(s:ints) -> ints = w(s, 7956, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 2) ? 1 : 0);
fn t12(s:ints) -> ints = rec12(parse_zlib(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 120), 1, 187), 2, 1), 3, 2), 4, 3), 5, 4), 6));
// Test 14: valid_zlib_78da_max_comp
fn rec13(s:ints) -> ints = w(s, 7957, (r(s, 600) == 1 && r(s, 601) == 0 && r(s, 602) == 2) ? 1 : 0);
fn t13(s:ints) -> ints = rec13(parse_zlib(w(w(clr_range(s, 0, 520), 0, 120), 1, 218), 2));
// Test 15: reject_gz_too_short
fn rec14(s:ints) -> ints = w(s, 7958, (r(s, 600) == 0 && r(s, 601) == 1) ? 1 : 0);
fn t14(s:ints) -> ints = rec14(parse_gzip(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 4, 0));
// Test 16: reject_gz_bad_magic_0
fn rec15(s:ints) -> ints = w(s, 7959, (r(s, 600) == 0 && r(s, 601) == 1) ? 1 : 0);
fn t15(s:ints) -> ints = rec15(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 30), 1, 139), 2, 8), 9, 3), 10, 0));
// Test 17: reject_gz_bad_magic_1
fn rec16(s:ints) -> ints = w(s, 7960, (r(s, 600) == 0 && r(s, 601) == 1) ? 1 : 0);
fn t16(s:ints) -> ints = rec16(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 140), 2, 8), 9, 3), 10, 0));
// Test 18: reject_gz_cm_0
fn rec17(s:ints) -> ints = w(s, 7961, (r(s, 600) == 0 && r(s, 601) == 2) ? 1 : 0);
fn t17(s:ints) -> ints = rec17(parse_gzip(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 9, 3), 10, 0));
// Test 19: reject_gz_cm_9
fn rec18(s:ints) -> ints = w(s, 7962, (r(s, 600) == 0 && r(s, 601) == 2) ? 1 : 0);
fn t18(s:ints) -> ints = rec18(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 9), 9, 3), 10, 0));
// Test 20: reject_gz_flg_res_0x20
fn rec19(s:ints) -> ints = w(s, 7963, (r(s, 600) == 0 && r(s, 601) == 3) ? 1 : 0);
fn t19(s:ints) -> ints = rec19(parse_gzip(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 32), 9, 3), 10, 0));
// Test 21: reject_gz_flg_res_0x80
fn rec20(s:ints) -> ints = w(s, 7964, (r(s, 600) == 0 && r(s, 601) == 3) ? 1 : 0);
fn t20(s:ints) -> ints = rec20(parse_gzip(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 128), 9, 3), 10, 0));
// Test 22: reject_gz_os_14
fn rec21(s:ints) -> ints = w(s, 7965, (r(s, 600) == 0 && r(s, 601) == 4) ? 1 : 0);
fn t21(s:ints) -> ints = rec21(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 14), 10, 0));
// Test 23: reject_gz_os_200
fn rec22(s:ints) -> ints = w(s, 7966, (r(s, 600) == 0 && r(s, 601) == 4) ? 1 : 0);
fn t22(s:ints) -> ints = rec22(parse_gzip(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 200), 10, 0));
// Test 24: reject_gz_fextra_trunc
fn rec23(s:ints) -> ints = w(s, 7967, (r(s, 600) == 0 && r(s, 601) == 5) ? 1 : 0);
fn t23(s:ints) -> ints = rec23(parse_gzip(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 4), 9, 3), 10, 10), 12, 65), 13, 66), 14, 0));
// Test 25: reject_gz_fextra_over_256
fn rec24(s:ints) -> ints = w(s, 7968, (r(s, 600) == 0 && r(s, 601) == 5) ? 1 : 0);
fn t24(s:ints) -> ints = rec24(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 4), 9, 3), 10, 1), 11, 1), 12, 65), 13, 65), 14, 65), 15, 65), 16, 65), 17, 65), 18, 65), 19, 65), 20, 65), 21, 65), 22, 65), 23, 65), 24, 65), 25, 65), 26, 65), 27, 65), 28, 65), 29, 65), 30, 65), 31, 65), 32, 65), 33, 65), 34, 65), 35, 65), 36, 65), 37, 65), 38, 65), 39, 65), 40, 65), 41, 65), 42, 65), 43, 65), 44, 65), 45, 65), 46, 65), 47, 65), 48, 65), 49, 65), 50, 65), 51, 65), 52, 65), 53, 65), 54, 65), 55, 65), 56, 65), 57, 65), 58, 65), 59, 65), 60, 65), 61, 65), 62, 65), 63, 65), 64, 65), 65, 65), 66, 65), 67, 65), 68, 65), 69, 65), 70, 65), 71, 65), 72, 65), 73, 65), 74, 65), 75, 65), 76, 65), 77, 65), 78, 65), 79, 65), 80, 65), 81, 65), 82, 65), 83, 65), 84, 65), 85, 65), 86, 65), 87, 65), 88, 65), 89, 65), 90, 65), 91, 65), 92, 65), 93, 65), 94, 65), 95, 65), 96, 65), 97, 65), 98, 65), 99, 65), 100, 65), 101, 65), 102, 65), 103, 65), 104, 65), 105, 65), 106, 65), 107, 65), 108, 65), 109, 65), 110, 65), 111, 65), 112, 65), 113, 65), 114, 65), 115, 65), 116, 65), 117, 65), 118, 65), 119, 65), 120, 65), 121, 65), 122, 65), 123, 65), 124, 65), 125, 65), 126, 65), 127, 65), 128, 65), 129, 65), 130, 65), 131, 65), 132, 65), 133, 65), 134, 65), 135, 65), 136, 65), 137, 65), 138, 65), 139, 65), 140, 65), 141, 65), 142, 65), 143, 65), 144, 65), 145, 65), 146, 65), 147, 65), 148, 65), 149, 65), 150, 65), 151, 65), 152, 65), 153, 65), 154, 65), 155, 65), 156, 65), 157, 65), 158, 65), 159, 65), 160, 65), 161, 65), 162, 65), 163, 65), 164, 65), 165, 65), 166, 65), 167, 65), 168, 65), 169, 65), 170, 65), 171, 65), 172, 65), 173, 65), 174, 65), 175, 65), 176, 65), 177, 65), 178, 65), 179, 65), 180, 65), 181, 65), 182, 65), 183, 65), 184, 65), 185, 65), 186, 65), 187, 65), 188, 65), 189, 65), 190, 65), 191, 65), 192, 65), 193, 65), 194, 65), 195, 65), 196, 65), 197, 65), 198, 65), 199, 65), 200, 65), 201, 65), 202, 65), 203, 65), 204, 65), 205, 65), 206, 65), 207, 65), 208, 65), 209, 65), 210, 65), 211, 65), 212, 65), 213, 65), 214, 65), 215, 65), 216, 65), 217, 65), 218, 65), 219, 65), 220, 65), 221, 65), 222, 65), 223, 65), 224, 65), 225, 65), 226, 65), 227, 65), 228, 65), 229, 65), 230, 65), 231, 65), 232, 65), 233, 65), 234, 65), 235, 65), 236, 65), 237, 65), 238, 65), 239, 65), 240, 65), 241, 65), 242, 65), 243, 65), 244, 65), 245, 65), 246, 65), 247, 65), 248, 65), 249, 65), 250, 65), 251, 65), 252, 65), 253, 65), 254, 65), 255, 65), 256, 65), 257, 65), 258, 65), 259, 65), 260, 65), 261, 65), 262, 65), 263, 65), 264, 65), 265, 65), 266, 65), 267, 65), 268, 65), 269, 0));
// Test 26: reject_gz_fname_unterm
fn rec25(s:ints) -> ints = w(s, 7969, (r(s, 600) == 0 && r(s, 601) == 6) ? 1 : 0);
fn t25(s:ints) -> ints = rec25(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 110), 11, 111), 12, 95), 13, 110), 14, 117), 15, 108), 16, 0));
// Test 27: reject_gz_fname_over_128
fn rec26(s:ints) -> ints = w(s, 7970, (r(s, 600) == 0 && r(s, 601) == 6) ? 1 : 0);
fn t26(s:ints) -> ints = rec26(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 97), 11, 97), 12, 97), 13, 97), 14, 97), 15, 97), 16, 97), 17, 97), 18, 97), 19, 97), 20, 97), 21, 97), 22, 97), 23, 97), 24, 97), 25, 97), 26, 97), 27, 97), 28, 97), 29, 97), 30, 97), 31, 97), 32, 97), 33, 97), 34, 97), 35, 97), 36, 97), 37, 97), 38, 97), 39, 97), 40, 97), 41, 97), 42, 97), 43, 97), 44, 97), 45, 97), 46, 97), 47, 97), 48, 97), 49, 97), 50, 97), 51, 97), 52, 97), 53, 97), 54, 97), 55, 97), 56, 97), 57, 97), 58, 97), 59, 97), 60, 97), 61, 97), 62, 97), 63, 97), 64, 97), 65, 97), 66, 97), 67, 97), 68, 97), 69, 97), 70, 97), 71, 97), 72, 97), 73, 97), 74, 97), 75, 97), 76, 97), 77, 97), 78, 97), 79, 97), 80, 97), 81, 97), 82, 97), 83, 97), 84, 97), 85, 97), 86, 97), 87, 97), 88, 97), 89, 97), 90, 97), 91, 97), 92, 97), 93, 97), 94, 97), 95, 97), 96, 97), 97, 97), 98, 97), 99, 97), 100, 97), 101, 97), 102, 97), 103, 97), 104, 97), 105, 97), 106, 97), 107, 97), 108, 97), 109, 97), 110, 97), 111, 97), 112, 97), 113, 97), 114, 97), 115, 97), 116, 97), 117, 97), 118, 97), 119, 97), 120, 97), 121, 97), 122, 97), 123, 97), 124, 97), 125, 97), 126, 97), 127, 97), 128, 97), 129, 97), 130, 97), 131, 97), 132, 97), 133, 97), 134, 97), 135, 97), 136, 97), 137, 97), 138, 97), 140, 0));
// Test 28: reject_gz_fname_ctrl
fn rec27(s:ints) -> ints = w(s, 7971, (r(s, 600) == 0 && r(s, 601) == 6) ? 1 : 0);
fn t27(s:ints) -> ints = rec27(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 98), 11, 97), 12, 100), 13, 10), 14, 110), 15, 97), 16, 109), 17, 101), 19, 0));
// Test 29: reject_gz_fname_traversal_dotdot
fn rec28(s:ints) -> ints = w(s, 7972, (r(s, 600) == 0 && r(s, 601) == 6) ? 1 : 0);
fn t28(s:ints) -> ints = rec28(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 46), 11, 46), 12, 47), 13, 101), 14, 116), 15, 99), 17, 0));
// Test 30: reject_gz_fname_slash
fn rec29(s:ints) -> ints = w(s, 7973, (r(s, 600) == 0 && r(s, 601) == 6) ? 1 : 0);
fn t29(s:ints) -> ints = rec29(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 100), 11, 105), 12, 114), 13, 47), 14, 102), 15, 105), 16, 108), 17, 101), 19, 0));
// Test 31: reject_gz_fname_backslash
fn rec30(s:ints) -> ints = w(s, 7974, (r(s, 600) == 0 && r(s, 601) == 6) ? 1 : 0);
fn t30(s:ints) -> ints = rec30(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 8), 9, 3), 10, 100), 11, 105), 12, 114), 13, 92), 14, 102), 15, 105), 16, 108), 17, 101), 19, 0));
// Test 32: reject_gz_fcomment_unterm
fn rec31(s:ints) -> ints = w(s, 7975, (r(s, 600) == 0 && r(s, 601) == 7) ? 1 : 0);
fn t31(s:ints) -> ints = rec31(parse_gzip(w(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 16), 9, 3), 10, 117), 11, 110), 12, 116), 13, 101), 14, 114), 15, 109), 16, 0));
// Test 33: reject_gz_fcomment_ctrl
fn rec32(s:ints) -> ints = w(s, 7976, (r(s, 600) == 0 && r(s, 601) == 7) ? 1 : 0);
fn t32(s:ints) -> ints = rec32(parse_gzip(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 16), 9, 3), 10, 104), 11, 105), 12, 7), 14, 0));
// Test 34: reject_gz_fhcrc_trunc
fn rec33(s:ints) -> ints = w(s, 7977, (r(s, 600) == 0 && r(s, 601) == 8) ? 1 : 0);
fn t33(s:ints) -> ints = rec33(parse_gzip(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 3, 2), 9, 3), 10, 170), 11, 0));
// Test 35: reject_gz_isize_bomb_64m_plus1
fn rec34(s:ints) -> ints = w(s, 7978, (r(s, 600) == 0 && r(s, 601) == 9) ? 1 : 0);
fn t34(s:ints) -> ints = rec34(parse_gzip(w(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 3), 512, 120), 513, 86), 514, 52), 515, 18), 516, 1), 519, 4), 10, 1));
// Test 36: reject_gz_isize_bomb_bit31
fn rec35(s:ints) -> ints = w(s, 7979, (r(s, 600) == 0 && r(s, 601) == 9) ? 1 : 0);
fn t35(s:ints) -> ints = rec35(parse_gzip(w(w(w(w(w(w(w(w(w(clr_range(s, 0, 520), 0, 31), 1, 139), 2, 8), 9, 3), 512, 120), 513, 86), 514, 52), 515, 18), 519, 128), 10, 1));
// Test 37: reject_zlib_too_short
fn rec36(s:ints) -> ints = w(s, 7980, (r(s, 600) == 0 && r(s, 601) == 10) ? 1 : 0);
fn t36(s:ints) -> ints = rec36(parse_zlib(w(clr_range(s, 0, 520), 0, 120), 1));
// Test 38: reject_zlib_cm_9
fn rec37(s:ints) -> ints = w(s, 7981, (r(s, 600) == 0 && r(s, 601) == 11) ? 1 : 0);
fn t37(s:ints) -> ints = rec37(parse_zlib(w(w(clr_range(s, 0, 520), 0, 121), 1, 148), 2));
// Test 39: reject_zlib_cinfo_8
fn rec38(s:ints) -> ints = w(s, 7982, (r(s, 600) == 0 && r(s, 601) == 12) ? 1 : 0);
fn t38(s:ints) -> ints = rec38(parse_zlib(w(w(clr_range(s, 0, 520), 0, 136), 1, 152), 2));
// Test 40: reject_zlib_bad_fcheck
fn rec39(s:ints) -> ints = w(s, 7983, (r(s, 600) == 0 && r(s, 601) == 13) ? 1 : 0);
fn t39(s:ints) -> ints = rec39(parse_zlib(w(w(clr_range(s, 0, 520), 0, 120), 1, 157), 2));
// Test 41: reject_zlib_fdict_missing
fn rec40(s:ints) -> ints = w(s, 7984, (r(s, 600) == 0 && r(s, 601) == 14) ? 1 : 0);
fn t40(s:ints) -> ints = rec40(parse_zlib(w(w(w(w(clr_range(s, 0, 520), 0, 120), 1, 187), 2, 1), 3, 2), 4));
// Test 42: reject_zlib_trailing_garbage
fn rec41(s:ints) -> ints = w(s, 7985, (r(s, 600) == 0 && r(s, 601) == 15) ? 1 : 0);
fn t41(s:ints) -> ints = rec41(parse_zlib(w(w(w(clr_range(s, 0, 520), 0, 120), 1, 156), 2, 255), 3));
fn rb1(s:ints) -> ints = t06(t05(t04(t03(t02(t01(t00(s)))))));
fn rb2(s:ints) -> ints = t13(t12(t11(t10(t09(t08(t07(s)))))));
fn rb3(s:ints) -> ints = t20(t19(t18(t17(t16(t15(t14(s)))))));
fn rb4(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(s)))))));
fn rb5(s:ints) -> ints = t34(t33(t32(t31(t30(t29(t28(s)))))));
fn rb6(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(s)))))));
fn main(s:ints) -> ints = finalize(rb6(rb5(rb4(rb3(rb2(rb1(s)))))));
