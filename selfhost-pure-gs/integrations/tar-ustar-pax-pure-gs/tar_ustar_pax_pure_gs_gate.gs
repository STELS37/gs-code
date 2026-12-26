// Standalone Pure-GS Zero-Libc POSIX.1-1988 ustar / POSIX.1-2001 PAX Tar Security Guard Gate
//
// Standards:
//   - POSIX.1-1988 ustar 512-byte header (magic "ustar\0", version "00", unsigned octal checksum)
//   - POSIX.1-2001 PAX extended header records ("<decimal_len> <key>=<value>\n")
//   - Two zero 512-byte EOF blocks terminator, strict typeflag allowlist, anti-path-traversal,
//     entry count cap (<= 32), file size cap (<= 16 MB).
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate, no reuse of linear bindings).
// Avoids signed i32 shifts with bit 31.
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = ustar_ok (1 = checks 1..21 PASS)
//   s[16005] = sec_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1413567025 = 0x54415231 "TAR1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = BAD_ALIGNMENT
//   2  = TOO_SMALL
//   3  = BAD_MAGIC
//   4  = BAD_VERSION
//   5  = BAD_CHECKSUM
//   6  = BAD_OCTAL_FIELD
//   7  = FILE_SIZE_TOO_LARGE
//   8  = BAD_EOF_TERMINATOR
//   9  = TRAILING_GARBAGE
//   10 = BAD_TYPEFLAG
//   11 = PATH_ABSOLUTE
//   12 = PATH_TRAVERSAL
//   13 = PATH_CTRL_BYTE
//   14 = PAX_BAD_LEN
//   15 = PAX_BAD_FORMAT
//   16 = ENTRY_CAP_EXCEEDED
//
// Layout:
//   s[2]         = last parser error code (0 = OK)
//   s[3]         = extracted file size
//   s[4]         = stored checksum
//   s[5]         = computed checksum
//   s[6]         = extracted typeflag
//   s[7]         = extracted pax record count
//   s[50]        = scratch checksum sum / pos
//   s[51]        = scratch octal acc / err
//   s[52]        = scratch octal done / flag
//   s[53]        = scratch octal err / count
//   s[54]        = scratch path err / eq_seen
//   s[55]        = scratch group sum accumulator
//   s[100..2147] = 2048-byte tar buffer (4 * 512 B blocks)

// ---- Core linear buffer helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_blk_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, 100 + base + i, 0);

fn clear_buf_512(s:ints, base:int) -> ints =
  iterate(clr_blk_step, 512, s, base);

fn clear_buf_2048(s:ints) -> ints =
  iterate(clr_blk_step, 2048, s, 0);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

// ---- Unsigned octal field parser (flat iterate, max 12 bytes) ----
// Accumulates into s[51], done in s[52], err in s[53].

fn oct_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 53, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
  let c = pget(s, off + i) in
  c == 0 ? ints_set(s, 52, 1) :
  (c == 32 ?
    (ints_get(s, 51, 0) > 0 ? ints_set(s, 52, 1) : s) :
  (c >= 48 && c <= 55 ?
    ints_set(s, 51, ints_get(s, 51, 0) * 8 + (c - 48)) :
  ints_set(s, 53, 6))));

fn parse_octal(s:ints, off:int, count:int) -> ints =
  let s_init = ints_set(ints_set(ints_set(s, 51, 0), 52, 0), 53, 0) in
  iterate(oct_step, count, s_init, off);

// ---- Unsigned header checksum (512 bytes, 148..155 treated as 32) ----

fn cksum_step(s:ints, i:int, hdr_off:int) -> ints =
  let v = (i >= 148 && i <= 155) ? 32 : pget(s, hdr_off + i) in
  ints_set(s, 50, ints_get(s, 50, 0) + v);

fn calc_chksum(s:ints, hdr_off:int) -> ints =
  iterate(cksum_step, 512, ints_set(s, 50, 0), hdr_off);

// ---- Zero block checker (512 bytes) ----

fn is_zero_step(s:ints, i:int, off:int) -> ints =
  pget(s, off + i) != 0 ? ints_set(s, 50, 1) : s;

fn check_zero_block(s:ints, off:int) -> ints =
  iterate(is_zero_step, 512, ints_set(s, 50, 0), off);

// ---- Path security checker (100 bytes at hdr_off + 0) ----
// Stores error code in s[54]: 0=OK, 11=absolute, 12=traversal, 13=ctrl byte.

fn path_step(s:ints, i:int, hdr_off:int) -> ints =
  ints_get(s, 54, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
  let c = pget(s, hdr_off + i) in
  c == 0 ? ints_set(s, 52, 1) :
  ((c < 32 || c == 127) ? ints_set(s, 54, 13) :
  (i == 0 && c == 47 ? ints_set(s, 54, 11) :
  // Check ".." segment: '.' at i, '.' at i+1, prev is start or '/', next is '/' or '\0'
  (c == 46 && i + 1 < 100 && pget(s, hdr_off + i + 1) == 46 ?
    let prev_ok = (i == 0 || pget(s, hdr_off + i - 1) == 47) ? 1 : 0 in
    let nxt = i + 2 < 100 ? pget(s, hdr_off + i + 2) : 0 in
    let nxt_ok = (nxt == 0 || nxt == 47) ? 1 : 0 in
    (prev_ok == 1 && nxt_ok == 1 ? ints_set(s, 54, 12) : s) :
  s))));

fn check_path_safe(s:ints, hdr_off:int) -> ints =
  let s_init = ints_set(ints_set(s, 52, 0), 54, 0) in
  iterate(path_step, 100, s_init, hdr_off);

// ---- Typeflag allowlist ----

fn typeflag_allowed(tf:int, strict:int) -> int =
  tf == 0 || tf == 48 || tf == 53 || tf == 120 ? 1 :
  (strict == 1 ? 0 :
  (tf == 49 || tf == 50 ? 1 : 0));

// ---- Single ustar header verifier (chained single-use linear helpers) ----

fn hdr_after_path(s:ints, hdr_off:int, fsize:int, stored_ck:int, comp_ck:int, tf:int, strict:int) -> ints =
  let perr = ints_get(s, 54, 0) in
  perr != 0 ? set_res(s, perr) :
  (typeflag_allowed(tf, strict) == 0 ? set_res(s, 10) :
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    2, 0),
    3, fsize),
    4, stored_ck),
    5, comp_ck),
    6, tf));

fn hdr_after_size(s:ints, hdr_off:int, stored_ck:int, comp_ck:int, strict:int) -> ints =
  ints_get(s, 53, 0) != 0 ? set_res(s, 6) :
  let fsize = ints_get(s, 51, 0) in
  fsize > 16777216 ? set_res(s, 7) :
  let tf = pget(s, hdr_off + 156) in
  hdr_after_path(check_path_safe(s, hdr_off), hdr_off, fsize, stored_ck, comp_ck, tf, strict);

fn hdr_after_chksum_calc(s:ints, hdr_off:int, stored_ck:int, strict:int) -> ints =
  let comp_ck = ints_get(s, 50, 0) in
  comp_ck != stored_ck ? set_res(s, 5) :
  hdr_after_size(parse_octal(s, hdr_off + 124, 12), hdr_off, stored_ck, comp_ck, strict);

fn hdr_after_stored_ck(s:ints, hdr_off:int, strict:int) -> ints =
  ints_get(s, 53, 0) != 0 ? set_res(s, 6) :
  let stored_ck = ints_get(s, 51, 0) in
  hdr_after_chksum_calc(calc_chksum(s, hdr_off), hdr_off, stored_ck, strict);

fn verify_ustar_header(s:ints, hdr_off:int, strict:int) -> ints =
  // magic "ustar\0" at 257..262
  let magic_ok = (
    pget(s, hdr_off + 257) == 117 &&
    pget(s, hdr_off + 258) == 115 &&
    pget(s, hdr_off + 259) == 116 &&
    pget(s, hdr_off + 260) == 97 &&
    pget(s, hdr_off + 261) == 114 &&
    pget(s, hdr_off + 262) == 0
  ) ? 1 : 0 in
  let ver_ok = (pget(s, hdr_off + 263) == 48 && pget(s, hdr_off + 264) == 48) ? 1 : 0 in
  magic_ok == 0 ? set_res(s, 3) :
  (ver_ok == 0 ? set_res(s, 4) :
  hdr_after_stored_ck(parse_octal(s, hdr_off + 148, 8), hdr_off, strict));

// ---- Archive terminator check (exact 2 zero 512B blocks) ----

fn eof_after_blk2(s:ints) -> ints =
  ints_get(s, 50, 0) != 0 ? set_res(s, 8) : ints_set(s, 2, 0);

fn eof_after_blk1(s:ints, eof_off:int) -> ints =
  ints_get(s, 50, 0) != 0 ? set_res(s, 8) :
  eof_after_blk2(check_zero_block(s, eof_off + 512));

fn verify_tar_eof(s:ints, buf_len:int, eof_off:int, entry_count:int) -> ints =
  buf_len % 512 != 0 ? set_res(s, 1) :
  (buf_len < 1024 ? set_res(s, 2) :
  (entry_count > 32 ? set_res(s, 16) :
  (eof_off + 1024 > buf_len ? set_res(s, 8) :
  (eof_off + 1024 < buf_len ? set_res(s, 9) :
  eof_after_blk1(check_zero_block(s, eof_off), eof_off)))));

// ---- Single-record PAX extended header verifier ("<len> <key>=<value>\n") ----

fn pax_len_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 53, 0) != 0 ? s :
  (ints_get(s, 52, 0) != 0 ? s :
  let c = pget(s, off + i) in
  c == 32 ?
    (i == 0 ? ints_set(s, 53, 14) : ints_set(s, 52, 1)) :
  (c >= 48 && c <= 57 ?
    (i == 0 && c == 48 ? ints_set(s, 53, 14) :
    ints_set(s, 51, ints_get(s, 51, 0) * 10 + (c - 48))) :
  ints_set(s, 53, 14)));

fn pax_eq_step(s:ints, i:int, start_and_end:int) -> ints =
  let start = start_and_end / 65536 in
  let end_pos = start_and_end % 65536 in
  start + i >= end_pos ? s :
  (pget(s, start + i) == 61 ? ints_set(s, 54, 1) : s);

fn pax_after_eq(s:ints, rec_len:int) -> ints =
  ints_get(s, 54, 0) == 0 ? set_res(s, 15) :
  ints_set(ints_set(s, 2, 0), 7, rec_len);

fn pax_after_len(s:ints, off:int, avail:int) -> ints =
  ints_get(s, 53, 0) != 0 ? set_res(s, 14) :
  (ints_get(s, 52, 0) == 0 ? set_res(s, 15) :
  let rlen = ints_get(s, 51, 0) in
  (rlen < 5 || rlen > avail ? set_res(s, 14) :
  (pget(s, off + rlen - 1) != 10 ? set_res(s, 15) :
  pax_after_eq(iterate(pax_eq_step, 128, ints_set(s, 54, 0), off * 65536 + (off + rlen - 1)), rlen))));

fn verify_pax_record(s:ints, off:int, avail:int) -> ints =
  let s_init = ints_set(ints_set(ints_set(s, 51, 0), 52, 0), 53, 0) in
  pax_after_len(iterate(pax_len_step, 8, s_init, off), off, avail);

// ---- Test Header Builders ----

fn write_octal_6(s:ints, off:int, v:int) -> ints =
  // Write 6 octal digits + NUL + space (8 bytes, for chksum)
  pset(pset(pset(pset(pset(pset(pset(pset(
    s,
    off, 48 + ((v / 32768) % 8)),
    off + 1, 48 + ((v / 4096) % 8)),
    off + 2, 48 + ((v / 512) % 8)),
    off + 3, 48 + ((v / 64) % 8)),
    off + 4, 48 + ((v / 8) % 8)),
    off + 5, 48 + (v % 8)),
    off + 6, 0),
    off + 7, 32);

fn write_size_11(s:ints, off:int, v:int) -> ints =
  // Write 11 octal digits + NUL (12 bytes)
  pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(
    s,
    off, 48 + ((v / 1073741824) % 8)),
    off + 1, 48 + ((v / 134217728) % 8)),
    off + 2, 48 + ((v / 16777216) % 8)),
    off + 3, 48 + ((v / 2097152) % 8)),
    off + 4, 48 + ((v / 262144) % 8)),
    off + 5, 48 + ((v / 32768) % 8)),
    off + 6, 48 + ((v / 4096) % 8)),
    off + 7, 48 + ((v / 512) % 8)),
    off + 8, 48 + ((v / 64) % 8)),
    off + 9, 48 + ((v / 8) % 8)),
    off + 10, 48 + (v % 8)),
    off + 11, 0);

fn stamp_chksum_done(s:ints, hdr_off:int) -> ints =
  let ck = ints_get(s, 50, 0) in
  write_octal_6(s, hdr_off + 148, ck);

fn stamp_chksum(s:ints, hdr_off:int) -> ints =
  stamp_chksum_done(calc_chksum(s, hdr_off), hdr_off);

fn build_ustar_hdr(s:ints, tf:int, fsize:int) -> ints =
  // Name = "a.txt", magic = "ustar\0", version = "00"
  stamp_chksum(
    pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(
      write_size_11(clear_buf_512(s, 0), 124, fsize),
      0, 97), 1, 46), 2, 116), 3, 120), 4, 116),
      156, tf),
      257, 117), 258, 115), 259, 116), 260, 97), 261, 114), 262, 0),
      263, 48), 264, 48),
    0);

fn set_name_abs(s:ints) -> ints =
  stamp_chksum(pset(pset(build_ustar_hdr(s, 48, 0), 0, 47), 1, 97), 0);

fn set_name_dotdot_start(s:ints) -> ints =
  stamp_chksum(pset(pset(pset(build_ustar_hdr(s, 48, 0), 0, 46), 1, 46), 2, 47), 0);

fn set_name_dotdot_mid(s:ints) -> ints =
  stamp_chksum(pset(pset(pset(pset(pset(build_ustar_hdr(s, 48, 0), 0, 97), 1, 47), 2, 46), 3, 46), 4, 47), 0);

fn set_name_ctrl(s:ints) -> ints =
  stamp_chksum(pset(build_ustar_hdr(s, 48, 0), 2, 10), 0);

fn set_name_hidden_ok(s:ints) -> ints =
  // ".env" must be ALLOWED (single dot)
  stamp_chksum(pset(pset(pset(pset(build_ustar_hdr(s, 48, 0), 0, 46), 1, 101), 2, 110), 3, 118), 0);

fn set_name_double_dot_file_ok(s:ints) -> ints =
  // "a..b" must be ALLOWED (not a ".." segment)
  stamp_chksum(pset(pset(pset(pset(build_ustar_hdr(s, 48, 0), 0, 97), 1, 46), 2, 46), 3, 98), 0);

// Build valid PAX record "8 a=b\n" (Wait: "6 a=b\n" len=6: '6',' ','a','=','b','\n')
fn build_pax_6(s:ints) -> ints =
  pset(pset(pset(pset(pset(pset(clear_buf_512(s, 0), 0, 54), 1, 32), 2, 97), 3, 61), 4, 98), 5, 10);

// Build "10 ab=cd\n" -> '1','0',' ','a','b','=','c','d','\n' is 9 bytes; "9 ab=cd\n" is 9 bytes: '9',' ','a','b','=','c','d','\n' = 8!
// "10 abc=d\n" -> '1','0',' ','a','b','c','=','d','\n' = 9; "10 abcd=e\n" = 10 bytes
fn build_pax_10(s:ints) -> ints =
  pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(
    clear_buf_512(s, 0),
    0, 49), 1, 48), 2, 32), 3, 97), 4, 98), 5, 99), 6, 100), 7, 61), 8, 101), 9, 10);

// ---- Test recording helpers (strict single-use s:ints) ----

fn rec_check(s:ints, id:int, expected_err:int) -> ints =
  let ok = ints_get(s, 2, 0) == expected_err ? 1 : 0 in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

fn rec_slot_eq(s:ints, id:int, slot:int, expected:int) -> ints =
  let ok = (ints_get(s, 2, 0) == 0 ? (ints_get(s, slot, 0) == expected ? 1 : 0) : 0) in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

// ---- Checks 1..21: ustar Framing, Magic, Version, Checksum, EOF, Size Bounds ----

fn run_ustar_checks_1(s:ints) -> ints =
  // 1. Valid ustar regular file '0' (48), size=512
  let s1 = rec_check(verify_ustar_header(build_ustar_hdr(s, 48, 512), 0, 1), 1, 0) in
  // 2. Valid ustar regular file '\0' (0), size=0
  let s2 = rec_check(verify_ustar_header(build_ustar_hdr(s1, 0, 0), 0, 1), 2, 0) in
  // 3. Valid ustar directory '5' (53), size=0
  let s3 = rec_check(verify_ustar_header(build_ustar_hdr(s2, 53, 0), 0, 1), 3, 0) in
  // 4. Valid ustar PAX header 'x' (120), size=32
  let s4 = rec_check(verify_ustar_header(build_ustar_hdr(s3, 120, 32), 0, 1), 4, 0) in
  // 5. Extract exact size=12345
  let s5 = rec_slot_eq(verify_ustar_header(build_ustar_hdr(s4, 48, 12345), 0, 1), 5, 3, 12345) in
  // 6. Valid exact 16 MB size (16777216)
  let s6 = rec_slot_eq(verify_ustar_header(build_ustar_hdr(s5, 48, 16777216), 0, 1), 6, 3, 16777216) in
  // 7. Extract typeflag '0' (48)
  rec_slot_eq(verify_ustar_header(build_ustar_hdr(s6, 48, 0), 0, 1), 7, 6, 48);

fn run_ustar_checks_2(s:ints) -> ints =
  // 8. Reject bad magic byte at 257 ('x' instead of 'u') -> err 3
  let s1 = rec_check(verify_ustar_header(pset(build_ustar_hdr(s, 48, 0), 257, 120), 0, 1), 8, 3) in
  // 9. Reject non-NUL magic terminator at 262 (' ') -> err 3
  let s2 = rec_check(verify_ustar_header(pset(build_ustar_hdr(s1, 48, 0), 262, 32), 0, 1), 9, 3) in
  // 10. Reject bad version ("01") -> err 4
  let s3 = rec_check(verify_ustar_header(pset(build_ustar_hdr(s2, 48, 0), 264, 49), 0, 1), 10, 4) in
  // 11. Reject bad checksum (corrupt byte 0 after stamping) -> err 5
  let s4 = rec_check(verify_ustar_header(pset(build_ustar_hdr(s3, 48, 0), 0, 98), 0, 1), 11, 5) in
  // 12. Reject non-octal digit in checksum ('9' = 57) -> err 6
  let s5 = rec_check(verify_ustar_header(pset(build_ustar_hdr(s4, 48, 0), 148, 57), 0, 1), 12, 6) in
  // 13. Reject non-octal digit in size ('8' = 56) -> err 6
  let s6 = rec_check(verify_ustar_header(stamp_chksum(pset(build_ustar_hdr(s5, 48, 0), 124, 56), 0), 0, 1), 13, 6) in
  // 14. Reject file size > 16 MB (16777217) -> err 7
  rec_check(verify_ustar_header(build_ustar_hdr(s6, 48, 16777217), 0, 1), 14, 7);

fn run_ustar_checks_3(s:ints) -> ints =
  // 15. Valid 2 zero EOF blocks terminator (buf_len=1024, eof_off=0)
  let s1 = rec_check(verify_tar_eof(clear_buf_2048(s), 1024, 0, 1), 15, 0) in
  // 16. Valid 1 header + 2 zero EOF blocks (buf_len=1536, eof_off=512)
  let s2 = rec_check(verify_tar_eof(clear_buf_2048(s1), 1536, 512, 1), 16, 0) in
  // 17. Reject misaligned buffer (buf_len=1025) -> err 1
  let s3 = rec_check(verify_tar_eof(clear_buf_2048(s2), 1025, 0, 1), 17, 1) in
  // 18. Reject too-small buffer (buf_len=512) -> err 2
  let s4 = rec_check(verify_tar_eof(clear_buf_2048(s3), 512, 0, 1), 18, 2) in
  // 19. Reject missing 2nd zero EOF block (buf_len=1024, eof_off=512) -> err 8
  let s5 = rec_check(verify_tar_eof(clear_buf_2048(s4), 1024, 512, 1), 19, 8) in
  // 20. Reject nonzero byte in EOF block 1 -> err 8
  let s6 = rec_check(verify_tar_eof(pset(clear_buf_2048(s5), 512, 1), 1536, 512, 1), 20, 8) in
  // 21. Reject trailing garbage after 2 zero EOF blocks -> err 9
  rec_check(verify_tar_eof(clear_buf_2048(s6), 2048, 512, 1), 21, 9);

// ---- Checks 22..42: Typeflags, Path Traversal, PAX Records, Entry Cap ----

fn run_sec_checks_1(s:ints) -> ints =
  // 22. Reject hardlink '1' (49) in strict mode -> err 10
  let s1 = rec_check(verify_ustar_header(build_ustar_hdr(s, 49, 0), 0, 1), 22, 10) in
  // 23. Reject symlink '2' (50) in strict mode -> err 10
  let s2 = rec_check(verify_ustar_header(build_ustar_hdr(s1, 50, 0), 0, 1), 23, 10) in
  // 24. Reject char dev '3' (51) in strict mode -> err 10
  let s3 = rec_check(verify_ustar_header(build_ustar_hdr(s2, 51, 0), 0, 1), 24, 10) in
  // 25. Reject block dev '4' (52) in strict mode -> err 10
  let s4 = rec_check(verify_ustar_header(build_ustar_hdr(s3, 52, 0), 0, 1), 25, 10) in
  // 26. Reject FIFO '6' (54) in strict mode -> err 10
  let s5 = rec_check(verify_ustar_header(build_ustar_hdr(s4, 54, 0), 0, 1), 26, 10) in
  // 27. Reject unknown typeflag 'Z' (90) even in non-strict mode -> err 10
  let s6 = rec_check(verify_ustar_header(build_ustar_hdr(s5, 90, 0), 0, 0), 27, 10) in
  // 28. Allow symlink '2' in non-strict mode (strict=0)
  rec_check(verify_ustar_header(build_ustar_hdr(s6, 50, 0), 0, 0), 28, 0);

fn run_sec_checks_2(s:ints) -> ints =
  // 29. Reject leading '/' absolute path -> err 11
  let s1 = rec_check(verify_ustar_header(set_name_abs(s), 0, 1), 29, 11) in
  // 30. Reject "../" path traversal at start -> err 12
  let s2 = rec_check(verify_ustar_header(set_name_dotdot_start(s1), 0, 1), 30, 12) in
  // 31. Reject "a/../" path traversal in middle -> err 12
  let s3 = rec_check(verify_ustar_header(set_name_dotdot_mid(s2), 0, 1), 31, 12) in
  // 32. Reject control byte '\n' (10) in path -> err 13
  let s4 = rec_check(verify_ustar_header(set_name_ctrl(s3), 0, 1), 32, 13) in
  // 33. Allow ".env" (single leading dot)
  let s5 = rec_check(verify_ustar_header(set_name_hidden_ok(s4), 0, 1), 33, 0) in
  // 34. Allow "a..b" (double dot inside filename)
  let s6 = rec_check(verify_ustar_header(set_name_double_dot_file_ok(s5), 0, 1), 34, 0) in
  // 35. Reject entry count > 32 (33) -> err 16
  rec_check(verify_tar_eof(clear_buf_2048(s6), 1024, 0, 33), 35, 16);

fn run_sec_checks_3(s:ints) -> ints =
  // 36. Valid PAX record "6 a=b\n" (len=6)
  let s1 = rec_slot_eq(verify_pax_record(build_pax_6(s), 0, 6), 36, 7, 6) in
  // 37. Valid PAX record "10 abcd=e\n" (len=10)
  let s2 = rec_slot_eq(verify_pax_record(build_pax_10(s1), 0, 10), 37, 7, 10) in
  // 38. Reject PAX leading zero "06 a=b\n" -> err 14
  let s3 = rec_check(verify_pax_record(pset(pset(build_pax_6(s2), 0, 48), 1, 54), 0, 7), 38, 14) in
  // 39. Reject PAX length exceeding available bytes (avail=5 < 6) -> err 14
  let s4 = rec_check(verify_pax_record(build_pax_6(s3), 0, 5), 39, 14) in
  // 40. Reject PAX missing trailing newline -> err 15
  let s5 = rec_check(verify_pax_record(pset(build_pax_6(s4), 5, 32), 0, 6), 40, 15) in
  // 41. Reject PAX missing '=' separator -> err 15
  let s6 = rec_check(verify_pax_record(pset(build_pax_6(s5), 3, 58), 0, 6), 41, 15) in
  // 42. Reject PAX missing space after length -> err 14
  rec_check(verify_pax_record(pset(build_pax_6(s6), 1, 97), 0, 6), 42, 14);

// ---- Summary finalizer ----

fn sum_group(s:ints, i:int, base:int) -> ints =
  ints_set(s, 55, ints_get(s, 55, 0) + ints_get(s, base + i, 0));

fn finalize_after_sec(s:ints, ustar_ok:int) -> ints =
  let sec_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let overall = passed == 42 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    16000, overall),
    16002, 42),
    16004, ustar_ok),
    16005, sec_ok),
    16006, 1413567025);

fn finalize_after_ustar(s:ints) -> ints =
  let ustar_ok = ints_get(s, 55, 0) == 21 ? 1 : 0 in
  finalize_after_sec(iterate(sum_group, 21, ints_set(s, 55, 0), 4117), ustar_ok);

fn finalize(s:ints) -> ints =
  finalize_after_ustar(iterate(sum_group, 21, ints_set(s, 55, 0), 4096));

fn main(s:ints) -> ints =
  finalize(
    run_sec_checks_3(
      run_sec_checks_2(
        run_sec_checks_1(
          run_ustar_checks_3(
            run_ustar_checks_2(
              run_ustar_checks_1(
                ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0)
              )
            )
          )
        )
      )
    )
  );
