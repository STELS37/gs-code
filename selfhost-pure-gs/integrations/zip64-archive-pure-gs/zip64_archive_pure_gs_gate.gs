// Standalone Pure-GS Zero-Libc ZIP / ZIP64 Archive Parser & Security Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/zip64-archive-pure-gs/zip64_archive_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Metadata & error code
//     1024 = err_code (0=OK, 1=EMPTY, 2=BAD_SIG, 3=TRUNCATED, 4=BAD_EXTRA_0001,
//                      5=LFH_CDH_MISMATCH, 6=ZIP_SLIP, 7=SYMLINK_MODE,
//                      8=OVERLAP_ENTRY, 9=ZIP_BOMB, 10=CRC_MISMATCH)
//     1025..1030 = lfh_method, lfh_crc, lfh_csize, lfh_usize, lfh_nlen, lfh_elen
//     1031..1036 = cdh_method, cdh_crc, cdh_csize, cdh_usize, cdh_ext_attr, cdh_lh_off
//     1037..1039 = eocd_entries, eocd_cd_size, eocd_cd_off
//     1040..1044 = zip64_present, zip64_loc_off, extra_0001_len, crc_calc, entry_count
//   s[3072..3135] : Entry range table (2 words per entry: start, end; max 8 entries)
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, fmt_ok, sec_ok, abi_ver, magic)
//     magic = 1514755126 (0x5A495036 "ZIP6"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn u16_le(s:ints, p:int) -> int =
  b(s, p) | (b(s, p + 1) << 8);

fn i32_le(s:ints, p:int) -> int =
  b(s, p) | (b(s, p + 1) << 8) | (b(s, p + 2) << 16) | (b(s, p + 3) << 24);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(zero_range(s, 0, 128), 1024, 56), 3072, 32);

// ---------------------------------------------------------------------------
// 1. ZIP / ZIP64 header signature & truncation parsers
// ---------------------------------------------------------------------------
fn sig4_eq(s:ints, p:int, a:int, b1:int, c:int, d:int) -> int =
  (b(s, p) == a && b(s, p + 1) == b1 && b(s, p + 2) == c && b(s, p + 3) == d) ? 1 : 0;

// Local File Header: PK\x03\x04 (min 30 bytes)
fn parse_lfh_fields(s:ints, p:int) -> ints =
  w(w(w(w(w(w(s, 1025, u16_le(s, p + 8)),
                1026, i32_le(s, p + 14)),
              1027, i32_le(s, p + 18)),
            1028, i32_le(s, p + 22)),
          1029, u16_le(s, p + 26)),
        1030, u16_le(s, p + 28));

fn parse_lfh(s:ints, p:int, n:int) -> ints =
  n < 30 ? set_err(s, 3) :
  sig4_eq(s, p, 80, 75, 3, 4) == 0 ? set_err(s, 2) :
  parse_lfh_fields(s, p);

// Central Directory Header: PK\x01\x02 (min 46 bytes)
fn parse_cdh_fields(s:ints, p:int) -> ints =
  w(w(w(w(w(w(s, 1031, u16_le(s, p + 10)),
                1032, i32_le(s, p + 16)),
              1033, i32_le(s, p + 20)),
            1034, i32_le(s, p + 24)),
          1035, i32_le(s, p + 38)),
        1036, i32_le(s, p + 42));

fn parse_cdh(s:ints, p:int, n:int) -> ints =
  n < 46 ? set_err(s, 3) :
  sig4_eq(s, p, 80, 75, 1, 2) == 0 ? set_err(s, 2) :
  parse_cdh_fields(s, p);

// EOCD: PK\x05\x06 (min 22 bytes)
fn parse_eocd_fields(s:ints, p:int) -> ints =
  w(w(w(s, 1037, u16_le(s, p + 10)),
          1038, i32_le(s, p + 12)),
        1039, i32_le(s, p + 16));

fn parse_eocd(s:ints, p:int, n:int) -> ints =
  n < 22 ? set_err(s, 3) :
  sig4_eq(s, p, 80, 75, 5, 6) == 0 ? set_err(s, 2) :
  parse_eocd_fields(s, p);

// ZIP64 EOCD: PK\x06\x06 (min 56 bytes)
fn parse_zip64_eocd(s:ints, p:int, n:int) -> ints =
  n < 56 ? set_err(s, 3) :
  sig4_eq(s, p, 80, 75, 6, 6) == 0 ? set_err(s, 2) :
  w(s, 1040, 1);

// ZIP64 EOCD Locator: PK\x06\x07 (min 20 bytes)
fn parse_zip64_loc(s:ints, p:int, n:int) -> ints =
  n < 20 ? set_err(s, 3) :
  sig4_eq(s, p, 80, 75, 6, 7) == 0 ? set_err(s, 2) :
  w(w(s, 1040, 1), 1041, i32_le(s, p + 8));

// ZIP64 Extra Field 0x0001 (tag u16 == 1, size u16 >= 8 and 4 + size <= n)
fn parse_extra_0001(s:ints, p:int, n:int) -> ints =
  n < 4 ? set_err(s, 4) :
  u16_le(s, p) != 1 ? set_err(s, 4) :
  let sz = u16_le(s, p + 2) in
  (sz < 8 || 4 + sz > n) ? set_err(s, 4) :
  w(s, 1042, sz);

// LFH <-> CDH consistency guard
fn check_lfh_cdh_match(s:ints) -> ints =
  (r(s, 1025) == r(s, 1031) &&
   r(s, 1026) == r(s, 1032) &&
   r(s, 1027) == r(s, 1033) &&
   r(s, 1028) == r(s, 1034)) ? s : set_err(s, 5);

// ---------------------------------------------------------------------------
// 2. Security Guards: zip-slip, symlink mode, overlapping entries, zip-bomb
// ---------------------------------------------------------------------------
fn zipslip_act(s:ints, i:int, n:int, c:int) -> ints =
  (c == 0 || c == 92) ? set_err(s, 6) :
  (c == 46 && i + 2 < n && b(s, i + 1) == 46 && (b(s, i + 2) == 47 || b(s, i + 2) == 92))
    ? set_err(s, 6) :
  (c == 46 && i + 1 == n - 1 && b(s, i + 1) == 46 && (i == 0 || b(s, i - 1) == 47))
    ? set_err(s, 6) : s;

fn zipslip_step(s:ints, i:int, n:int) -> ints =
  (i >= n || r(s, 1024) != 0) ? s : zipslip_act(s, i, n, b(s, i));

fn validate_entry_path(s:ints, n:int) -> ints =
  n <= 0 ? set_err(s, 6) :
  (b(s, 0) == 47 || b(s, 0) == 92) ? set_err(s, 6) :
  iterate(zipslip_step, 128, s, n);

// POSIX symlink mode check: (ext_attr >> 16) & 0xF000 == 0xA000 (40960)
fn check_not_symlink(s:ints, ext_attr:int) -> ints =
  let mode = (ext_attr >> 16) & 61440 in
  mode == 40960 ? set_err(s, 7) : s;

// Overlapping entry ranges guard: [start, end)
fn overlap_check_step(s:ints, i:int, start_end_pack:int) -> ints =
  let cnt = r(s, 1044) in
  (i >= cnt || r(s, 1024) != 0) ? s :
  let ns = (start_end_pack >> 16) & 65535 in
  let ne = start_end_pack & 65535 in
  let es = r(s, 3072 + i * 2) in
  let ee = r(s, 3072 + i * 2 + 1) in
  (ns < ee && es < ne) ? set_err(s, 8) : s;

fn add_range_store(s:ints, ns:int, ne:int) -> ints =
  let cnt = r(s, 1044) in
  r(s, 1024) != 0 ? s :
  w(w(w(s, 3072 + cnt * 2, ns), 3072 + cnt * 2 + 1, ne), 1044, cnt + 1);

fn add_entry_range(s:ints, ns:int, ne:int) -> ints =
  ne <= ns ? set_err(s, 8) :
  add_range_store(iterate(overlap_check_step, 8, s, (ns << 16) | ne), ns, ne);

// Zip-bomb compression ratio cap (max 100x)
fn check_ratio(s:ints, csize:int, usize:int) -> ints =
  usize < 0 ? set_err(s, 9) :
  csize < 0 ? set_err(s, 9) :
  (csize == 0 && usize > 0) ? set_err(s, 9) :
  (csize > 0 && usize > csize * 100) ? set_err(s, 9) : s;

// ---------------------------------------------------------------------------
// 3. IEEE 802.3 CRC-32 (polynomial 0xEDB88320 = -306674912)
// ---------------------------------------------------------------------------
fn crc_bit_step(c:int) -> int =
  (c & 1) != 0 ? (((c >> 1) & 2147483647) ^ -306674912) : ((c >> 1) & 2147483647);

fn crc_byte_inner(s:ints, i:int, dummy:int) -> ints =
  w(s, 1043, crc_bit_step(r(s, 1043)));

fn crc_byte_step(s:ints, i:int, n:int) -> ints =
  i >= n ? s :
  iterate(crc_byte_inner, 8, w(s, 1043, r(s, 1043) ^ b(s, i)), 0);

fn crc32_finish(s:ints) -> ints = w(s, 1043, r(s, 1043) ^ -1);

fn crc32_buf(s:ints, n:int) -> ints =
  crc32_finish(iterate(crc_byte_step, 64, w(s, 1043, -1), n));

fn crc32_check_eq(s:ints, expected:int) -> ints =
  r(s, 1043) == expected ? s : set_err(s, 10);

fn crc32_verify_clean(s:ints, n:int, expected:int) -> ints =
  crc32_check_eq(crc32_buf(s, n), expected);

// ---------------------------------------------------------------------------
// Strictly single-use check recorders
// ---------------------------------------------------------------------------
fn rec_flag(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok);
fn chk_err(s:ints, idx:int, want:int) -> ints = rec_flag(s, idx, r(s, 1024) == want ? 1 : 0);
fn chk_err_and(s:ints, idx:int, slot:int, want:int) -> ints =
  rec_flag(s, idx, (r(s, 1024) == 0 && r(s, slot) == want) ? 1 : 0);

fn wb1(s:ints, p:int, a:int) -> ints = w(s, p, a);
fn wb4(s:ints, p:int, a:int, b1:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b1), p + 2, c), p + 3, d);
fn wb8(s:ints, p:int, a:int, b1:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, p, a, b1, c, d), p + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Checks 1..10: Signatures & Truncation
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  // 1: valid LFH PK\x03\x04
  let s1 = chk_err(parse_lfh(wb4(reset_state(s), 0, 80, 75, 3, 4), 0, 30), 1, 0) in
  // 2: bad LFH sig
  let s2 = chk_err(parse_lfh(wb4(reset_state(s1), 0, 80, 75, 9, 9), 0, 30), 2, 2) in
  // 3: truncated LFH
  let s3 = chk_err(parse_lfh(wb4(reset_state(s2), 0, 80, 75, 3, 4), 0, 29), 3, 3) in
  // 4: valid CDH PK\x01\x02
  let s4 = chk_err(parse_cdh(wb4(reset_state(s3), 0, 80, 75, 1, 2), 0, 46), 4, 0) in
  // 5: bad CDH sig
  let s5 = chk_err(parse_cdh(wb4(reset_state(s4), 0, 80, 75, 3, 4), 0, 46), 5, 2) in
  // 6: truncated CDH
  let s6 = chk_err(parse_cdh(wb4(reset_state(s5), 0, 80, 75, 1, 2), 0, 45), 6, 3) in
  // 7: valid EOCD PK\x05\x06
  let s7 = chk_err(parse_eocd(wb4(reset_state(s6), 0, 80, 75, 5, 6), 0, 22), 7, 0) in
  // 8: bad EOCD sig
  let s8 = chk_err(parse_eocd(wb4(reset_state(s7), 0, 80, 75, 0, 0), 0, 22), 8, 2) in
  // 9: valid ZIP64 EOCD PK\x06\x06
  let s9 = chk_err_and(parse_zip64_eocd(wb4(reset_state(s8), 0, 80, 75, 6, 6), 0, 56), 9, 1040, 1) in
  // 10: valid ZIP64 Locator PK\x06\x07
  chk_err_and(parse_zip64_loc(wb4(reset_state(s9), 0, 80, 75, 6, 7), 0, 20), 10, 1040, 1);

// ---------------------------------------------------------------------------
// Checks 11..18: Extra Field 0x0001 & LFH <-> CDH Consistency
// ---------------------------------------------------------------------------
fn set_match_pair(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 1025, 8), 1026, 42), 1027, 100), 1028, 200),
              1031, 8), 1032, 42), 1033, 100), 1034, 200);

fn run_c11_c18(s:ints) -> ints =
  // 11: valid 0x0001 extra field size=16
  let s1 = chk_err_and(parse_extra_0001(wb4(reset_state(s), 0, 1, 0, 16, 0), 0, 20), 11, 1042, 16) in
  // 12: valid 0x0001 extra field size=24
  let s2 = chk_err_and(parse_extra_0001(wb4(reset_state(s1), 0, 1, 0, 24, 0), 0, 28), 12, 1042, 24) in
  // 13: reject wrong extra header id 0x0002
  let s3 = chk_err(parse_extra_0001(wb4(reset_state(s2), 0, 2, 0, 16, 0), 0, 20), 13, 4) in
  // 14: reject truncated extra field (size=16 > buf-4)
  let s4 = chk_err(parse_extra_0001(wb4(reset_state(s3), 0, 1, 0, 16, 0), 0, 10), 14, 4) in
  // 15: LFH <-> CDH match
  let s5 = chk_err(check_lfh_cdh_match(set_match_pair(reset_state(s4))), 15, 0) in
  // 16: method mismatch
  let s6 = chk_err(check_lfh_cdh_match(w(set_match_pair(reset_state(s5)), 1031, 0)), 16, 5) in
  // 17: CRC mismatch
  let s7 = chk_err(check_lfh_cdh_match(w(set_match_pair(reset_state(s6)), 1032, 99)), 17, 5) in
  // 18: size mismatch
  chk_err(check_lfh_cdh_match(w(set_match_pair(reset_state(s7)), 1034, 999)), 18, 5);

// ---------------------------------------------------------------------------
// Checks 19..28: Zip-Slip / Path Traversal & Symlink Mode Guard
// ---------------------------------------------------------------------------
fn run_c19_c28(s:ints) -> ints =
  // 19: safe "dir/a.txt" (9)
  let s1 = chk_err(validate_entry_path(wb1(wb8(reset_state(s), 0, 100, 105, 114, 47, 97, 46, 116, 120), 8, 116), 9), 19, 0) in
  // 20: reject empty
  let s2 = chk_err(validate_entry_path(reset_state(s1), 0), 20, 6) in
  // 21: reject "../evil"
  let s3 = chk_err(validate_entry_path(wb8(reset_state(s2), 0, 46, 46, 47, 101, 118, 105, 108, 0), 7), 21, 6) in
  // 22: reject "a/../b"
  let s4 = chk_err(validate_entry_path(wb8(reset_state(s3), 0, 97, 47, 46, 46, 47, 98, 0, 0), 6), 22, 6) in
  // 23: reject ".."
  let s5 = chk_err(validate_entry_path(wb4(reset_state(s4), 0, 46, 46, 0, 0), 2), 23, 6) in
  // 24: reject leading "/"
  let s6 = chk_err(validate_entry_path(wb4(reset_state(s5), 0, 47, 97, 0, 0), 2), 24, 6) in
  // 25: reject backslash "a\\b"
  let s7 = chk_err(validate_entry_path(wb4(reset_state(s6), 0, 97, 92, 98, 0), 3), 25, 6) in
  // 26: reject embedded NUL "a\0b"
  let s8 = chk_err(validate_entry_path(wb4(reset_state(s7), 0, 97, 0, 98, 0), 3), 26, 6) in
  // 27: reject POSIX symlink mode 0o120777 << 16
  let s9 = chk_err(check_not_symlink(reset_state(s8), 41471 << 16), 27, 7) in
  // 28: accept POSIX regular file mode 0o100644 << 16
  chk_err(check_not_symlink(reset_state(s9), 33188 << 16), 28, 0);

// ---------------------------------------------------------------------------
// Checks 29..36: Overlapping Ranges & Zip-Bomb Compression Ratio Cap
// ---------------------------------------------------------------------------
fn run_c29_c36(s:ints) -> ints =
  // 29: disjoint [0,100) & [100,200)
  let s1 = chk_err_and(add_entry_range(add_entry_range(reset_state(s), 0, 100), 100, 200), 29, 1044, 2) in
  // 30: overlap [0,100) & [50,150)
  let s2 = chk_err(add_entry_range(add_entry_range(reset_state(s1), 0, 100), 50, 150), 30, 8) in
  // 31: contained [0,200) & [50,80)
  let s3 = chk_err(add_entry_range(add_entry_range(reset_state(s2), 0, 200), 50, 80), 31, 8) in
  // 32: 3 disjoint ranges
  let s4 = chk_err_and(add_entry_range(add_entry_range(add_entry_range(reset_state(s3), 0, 10), 10, 20), 25, 40), 32, 1044, 3) in
  // 33: stored 100/100
  let s5 = chk_err(check_ratio(reset_state(s4), 100, 100), 33, 0) in
  // 34: 50x ratio 100/5000 (allowed)
  let s6 = chk_err(check_ratio(reset_state(s5), 100, 5000), 34, 0) in
  // 35: 200x ratio 10/2000 (zip-bomb rejected)
  let s7 = chk_err(check_ratio(reset_state(s6), 10, 2000), 35, 9) in
  // 36: csize=0, usize=100 (zip-bomb rejected)
  chk_err(check_ratio(reset_state(s7), 0, 100), 36, 9);

// ---------------------------------------------------------------------------
// Checks 37..40: IEEE 802.3 CRC-32 ("123456789" -> 0xCBF43926 = -873187034)
// ---------------------------------------------------------------------------
fn fx_123456789(s:ints) -> ints =
  wb1(wb8(s, 0, 49, 50, 51, 52, 53, 54, 55, 56), 8, 57);

fn run_c37_c40(s:ints) -> ints =
  // 37: CRC-32("") == 0
  let s1 = chk_err_and(crc32_buf(reset_state(s), 0), 37, 1043, 0) in
  // 38: CRC-32("123456789") == -873187034 (0xCBF43926)
  let s2 = chk_err_and(crc32_buf(fx_123456789(reset_state(s1)), 9), 38, 1043, -873187034) in
  // 39: verify matching CRC-32
  let s3 = chk_err(crc32_verify_clean(fx_123456789(reset_state(s2)), 9, -873187034), 39, 0) in
  // 40: reject mismatched CRC-32
  chk_err(crc32_verify_clean(fx_123456789(reset_state(s3)), 9, 12345), 40, 10);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7983]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1514755126);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c37_c40(run_c29_c36(run_c19_c28(run_c11_c18(run_c1_c10(zero_range(s, 7936, 48)))))), 0));
