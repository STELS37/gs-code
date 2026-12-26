// GS-CODE-PURE-GS-CPIO-ODC-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc strict parser & security verifier
// for POSIX.1-1988 portable ASCII cpio ("070707" ODC 76-byte header stream).

fn g(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn rd_b(s:ints, off:int) -> int = g(s, 16 + off) & 255;

fn is_oct(c:int) -> int = (c >= 48 && c <= 55) ? 1 : 0;

fn check_magic(s:ints, pos:int) -> int =
  (rd_b(s, pos + 0) == 48 && rd_b(s, pos + 1) == 55 && rd_b(s, pos + 2) == 48 &&
   rd_b(s, pos + 3) == 55 && rd_b(s, pos + 4) == 48 && rd_b(s, pos + 5) == 55) ? 1 : 0;

fn oct6_ok(s:ints, off:int) -> int =
  (is_oct(rd_b(s, off + 0)) == 1 && is_oct(rd_b(s, off + 1)) == 1 &&
   is_oct(rd_b(s, off + 2)) == 1 && is_oct(rd_b(s, off + 3)) == 1 &&
   is_oct(rd_b(s, off + 4)) == 1 && is_oct(rd_b(s, off + 5)) == 1) ? 1 : 0;

fn oct11_ok(s:ints, off:int) -> int =
  (oct6_ok(s, off) == 1 &&
   is_oct(rd_b(s, off + 6)) == 1 && is_oct(rd_b(s, off + 7)) == 1 &&
   is_oct(rd_b(s, off + 8)) == 1 && is_oct(rd_b(s, off + 9)) == 1 &&
   is_oct(rd_b(s, off + 10)) == 1) ? 1 : 0;

fn all_hdr_oct_ok(s:ints, pos:int) -> int =
  (oct6_ok(s, pos + 6) == 1 && oct6_ok(s, pos + 12) == 1 &&
   oct6_ok(s, pos + 18) == 1 && oct6_ok(s, pos + 24) == 1 &&
   oct6_ok(s, pos + 30) == 1 && oct6_ok(s, pos + 36) == 1 &&
   oct6_ok(s, pos + 42) == 1 && oct11_ok(s, pos + 48) == 1 &&
   oct6_ok(s, pos + 59) == 1 && oct11_ok(s, pos + 65) == 1) ? 1 : 0;

fn parse_oct6(s:ints, off:int) -> int =
  ((rd_b(s, off + 0) - 48) * 32768) +
  ((rd_b(s, off + 1) - 48) * 4096) +
  ((rd_b(s, off + 2) - 48) * 512) +
  ((rd_b(s, off + 3) - 48) * 64) +
  ((rd_b(s, off + 4) - 48) * 8) +
  (rd_b(s, off + 5) - 48);

// Overflow-safe check for 11-digit octal <= 1048576 (04000000):
// digits 0..3 must be '0', then digits 4..10 parsed in i32 (max 2097151).
fn fsize_hi_nz(s:ints, off:int) -> int =
  (rd_b(s, off + 0) != 48 || rd_b(s, off + 1) != 48 ||
   rd_b(s, off + 2) != 48 || rd_b(s, off + 3) != 48) ? 1 : 0;

fn parse_oct7(s:ints, off:int) -> int =
  ((rd_b(s, off + 0) - 48) * 262144) +
  ((rd_b(s, off + 1) - 48) * 32768) +
  ((rd_b(s, off + 2) - 48) * 4096) +
  ((rd_b(s, off + 3) - 48) * 512) +
  ((rd_b(s, off + 4) - 48) * 64) +
  ((rd_b(s, off + 5) - 48) * 8) +
  (rd_b(s, off + 6) - 48);

fn is_trailer_name(s:ints, base:int, nlen:int) -> int =
  (nlen == 11 &&
   rd_b(s, base + 0) == 84 && rd_b(s, base + 1) == 82 &&
   rd_b(s, base + 2) == 65 && rd_b(s, base + 3) == 73 &&
   rd_b(s, base + 4) == 76 && rd_b(s, base + 5) == 69 &&
   rd_b(s, base + 6) == 82 && rd_b(s, base + 7) == 33 &&
   rd_b(s, base + 8) == 33 && rd_b(s, base + 9) == 33 &&
   rd_b(s, base + 10) == 0) ? 1 : 0;

fn bad_name_byte(s:ints, base:int, idx:int, body_len:int) -> int =
  idx >= body_len ? 0 :
  let c = rd_b(s, base + idx) in
  (c < 32 || c >= 127 || c == 92) ? 1 :
  (c == 46 && idx + 1 < body_len && rd_b(s, base + idx + 1) == 46) ? 1 : 0;

fn name_chunk8_bad(s:ints, base:int, st:int, body_len:int) -> int =
  (bad_name_byte(s, base, st + 0, body_len) != 0 ||
   bad_name_byte(s, base, st + 1, body_len) != 0 ||
   bad_name_byte(s, base, st + 2, body_len) != 0 ||
   bad_name_byte(s, base, st + 3, body_len) != 0 ||
   bad_name_byte(s, base, st + 4, body_len) != 0 ||
   bad_name_byte(s, base, st + 5, body_len) != 0 ||
   bad_name_byte(s, base, st + 6, body_len) != 0 ||
   bad_name_byte(s, base, st + 7, body_len) != 0) ? 1 : 0;

fn name_path_ok_p1(s:ints, base:int, body_len:int) -> int =
  (name_chunk8_bad(s, base, 0, body_len) != 0 ||
   name_chunk8_bad(s, base, 8, body_len) != 0 ||
   name_chunk8_bad(s, base, 16, body_len) != 0 ||
   name_chunk8_bad(s, base, 24, body_len) != 0 ||
   name_chunk8_bad(s, base, 32, body_len) != 0 ||
   name_chunk8_bad(s, base, 40, body_len) != 0 ||
   name_chunk8_bad(s, base, 48, body_len) != 0 ||
   name_chunk8_bad(s, base, 56, body_len) != 0) ? 0 : 1;

fn name_path_ok_p2(s:ints, base:int, body_len:int) -> int =
  (name_chunk8_bad(s, base, 64, body_len) != 0 ||
   name_chunk8_bad(s, base, 72, body_len) != 0 ||
   name_chunk8_bad(s, base, 80, body_len) != 0 ||
   name_chunk8_bad(s, base, 88, body_len) != 0 ||
   name_chunk8_bad(s, base, 96, body_len) != 0 ||
   name_chunk8_bad(s, base, 104, body_len) != 0 ||
   name_chunk8_bad(s, base, 112, body_len) != 0 ||
   name_chunk8_bad(s, base, 120, body_len) != 0) ? 0 : 1;

fn name_path_ok(s:ints, base:int, nlen:int) -> int =
  rd_b(s, base) == 47 ? 0 :
  name_path_ok_p1(s, base, nlen - 1) == 0 ? 0 :
  name_path_ok_p2(s, base, nlen - 1);

fn set_err(s:ints, e:int) -> ints = ints_set(s, 2100, e);

fn step_body(s:ints, pos:int, buf_len:int) -> ints =
  let nsize = parse_oct6(s, pos + 59) in
  let hi_bad = fsize_hi_nz(s, pos + 65) in
  let fsize = parse_oct7(s, pos + 69) in
  let nbase = pos + 76 in
  let ec = g(s, 2103) in
  (hi_bad != 0 || fsize > 1048576) ? set_err(s, 4) :
  (nsize < 2 || nsize > 128) ? set_err(s, 5) :
  (nbase + nsize > buf_len) ? set_err(s, 6) :
  rd_b(s, nbase + nsize - 1) != 0 ? set_err(s, 6) :
  is_trailer_name(s, nbase, nsize) == 1 ?
    (fsize != 0 ? set_err(s, 9) : ints_set(ints_set(s, 2101, nbase + nsize), 2102, 1)) :
  ec >= 16 ? set_err(s, 8) :
  name_path_ok(s, nbase, nsize) == 0 ? set_err(s, 7) :
  (fsize > buf_len - (nbase + nsize)) ? set_err(s, 6) :
  ints_set(ints_set(s, 2101, nbase + nsize + fsize), 2103, ec + 1);

fn __cpio_step(s:ints, i:int, buf_len:int) -> ints =
  (g(s, 2100) != 0 || g(s, 2102) != 0) ? s :
  let pos = g(s, 2101) in
  (pos + 76 > buf_len) ? set_err(s, 1) :
  check_magic(s, pos) == 0 ? set_err(s, 2) :
  all_hdr_oct_ok(s, pos) == 0 ? set_err(s, 3) :
  step_body(s, pos, buf_len);

fn __l_finish(s:ints, err:int, cnt:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1129335119),
          1, err == 0 ? 1 : 0),
        2, err),
      3, cnt),
    4, 0);

fn __cpio_finalize(s:ints, buf_len:int) -> ints =
  let e = g(s, 2100) in
  let dn = g(s, 2102) in
  let pos = g(s, 2101) in
  let cnt = g(s, 2103) in
  let fe =
    e != 0 ? e :
    dn == 0 ? 10 :
    pos != buf_len ? 11 : 0 in
  __l_finish(s, fe, fe == 0 ? cnt : 0);

fn __cpio_init(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 2100, 0),
        2101, 0),
      2102, 0),
    2103, 0);

fn run_validate_args(s:ints, buf_len:int) -> ints =
  buf_len < 76 ? __l_finish(s, 1, 0) :
  __cpio_finalize(iterate(__cpio_step, 17, __cpio_init(s), buf_len), buf_len);

fn run_validate(s:ints) -> ints =
  let bl = g(s, 1) in
  run_validate_args(s, bl);

// --- Selftest helpers ---
fn wb1(s:ints, o:int, c0:int) -> ints = ints_set(s, 16 + o, c0);
fn wb6(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 16 + o, c0),
            16 + o + 1, c1),
          16 + o + 2, c2),
        16 + o + 3, c3),
      16 + o + 4, c4),
    16 + o + 5, c5);

fn __fill_zero_step(s:ints, i:int, pos:int) -> ints = ints_set(s, 16 + pos + i, 48);

// Write a valid 76-byte ODC header at pos with "070707" and '0' in all other fields
fn wr_odc_base(s:ints, pos:int) -> ints =
  wb6(iterate(__fill_zero_step, 76, s, pos), pos, 48, 55, 48, 55, 48, 55);

fn wr_oct6(s:ints, off:int, v:int) -> ints =
  wb6(s, off,
    48 + ((v / 32768) & 7),
    48 + ((v / 4096) & 7),
    48 + ((v / 512) & 7),
    48 + ((v / 64) & 7),
    48 + ((v / 8) & 7),
    48 + (v & 7));

fn wr_oct11_small(s:ints, off:int, v:int) -> ints =
  wb6(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 16 + off + 0, 48),
            16 + off + 1, 48),
          16 + off + 2, 48),
        16 + off + 3, 48),
      16 + off + 4, 48),
    off + 5,
    48 + ((v / 32768) & 7),
    48 + ((v / 4096) & 7),
    48 + ((v / 512) & 7),
    48 + ((v / 64) & 7),
    48 + ((v / 8) & 7),
    48 + (v & 7));

// Write TRAILER!!! (76 + 11 = 87 bytes) at pos
fn wr_trailer(s:ints, pos:int) -> ints =
  wb1(
    wb6(
      wb6(
        wr_oct6(wr_odc_base(s, pos), pos + 59, 11),
        pos + 76, 84, 82, 65, 73, 76, 69),
      pos + 82, 82, 33, 33, 33, 0, 0),
    pos + 86, 0);

// Write a 1-char file entry "a\0" (nsize=2, fsize=0 => 78 bytes) at pos
fn wr_file_a(s:ints, pos:int, fsize:int) -> ints =
  wb1(
    wb1(
      wr_oct11_small(wr_oct6(wr_odc_base(s, pos), pos + 59, 2), pos + 65, fsize),
      pos + 76, 97),
    pos + 77, 0);

// Write a 2-char file entry "c0 c1 \0" (nsize=3, fsize=0 => 79 bytes) at pos
fn wr_file_2(s:ints, pos:int, c0:int, c1:int) -> ints =
  wb1(
    wb1(
      wb1(wr_oct6(wr_odc_base(s, pos), pos + 59, 3), pos + 76, c0),
      pos + 77, c1),
    pos + 78, 0);

// Write N "a\0" entries + TRAILER!!!
fn __rep_a_step(s:ints, i:int) -> ints = wr_file_a(s, i * 78, 0);

fn rec_chk(s:ints, idx:int, exp_ok:int, exp_err:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let inc = (ok == exp_ok && err == exp_err) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn rec_chk_val(s:ints, idx:int, exp_ok:int, exp_err:int, exp_val:int) -> ints =
  let ok = g(s, 1) in
  let err = g(s, 2) in
  let val = g(s, 3) in
  let inc = (ok == exp_ok && err == exp_err && val == exp_val) ? 1 : 0 in
  let tot = g(s, 1001) + 1 in
  let pas = g(s, 1000) + inc in
  ints_set(ints_set(ints_set(s, 1020 + idx, inc), 1001, tot), 1000, pas);

fn st_b1(s:ints) -> ints =
  // 0: trailer only (87 B) -> OK, cnt=0
  let s0 = rec_chk_val(run_validate_args(wr_trailer(s, 0), 87), 0, 1, 0, 0) in
  // 1: 1 file "a" + trailer (78 + 87 = 165 B) -> OK, cnt=1
  let s1 = rec_chk_val(run_validate_args(wr_trailer(wr_file_a(s0, 0, 0), 78), 165), 1, 1, 0, 1) in
  // 2: 1 file with 5-byte payload + trailer (78 + 5 + 87 = 170 B) -> OK, cnt=1
  let s2 = rec_chk_val(run_validate_args(wr_trailer(wr_file_a(s1, 0, 5), 83), 170), 2, 1, 0, 1) in
  // 3: buf_len=75 -> err 1
  let s3 = rec_chk(run_validate_args(wr_trailer(s2, 0), 75), 3, 0, 1) in
  // 4: buf_len=0 -> err 1
  let s4 = rec_chk(run_validate_args(s3, 0), 4, 0, 1) in
  // 5: buf_len=-1 -> err 1
  rec_chk(run_validate_args(s4, -1), 5, 0, 1);

fn st_b2(s:ints) -> ints =
  // 6: bad magic "070701" (newc) -> err 2
  let s0 = rec_chk(run_validate_args(wb1(wr_trailer(s, 0), 5, 49), 87), 6, 0, 2) in
  // 7: bad magic byte 0 -> err 2
  let s1 = rec_chk(run_validate_args(wb1(wr_trailer(s0, 0), 0, 49), 87), 7, 0, 2) in
  // 8: non-octal digit '8' in c_dev -> err 3
  let s2 = rec_chk(run_validate_args(wb1(wr_trailer(s1, 0), 6, 56), 87), 8, 0, 3) in
  // 9: non-octal digit '9' in c_mode -> err 3
  let s3 = rec_chk(run_validate_args(wb1(wr_trailer(s2, 0), 20, 57), 87), 9, 0, 3) in
  // 10: non-octal 'a' in c_mtime -> err 3
  let s4 = rec_chk(run_validate_args(wb1(wr_trailer(s3, 0), 50, 97), 87), 10, 0, 3) in
  // 11: non-octal ' ' in c_namesize -> err 3
  rec_chk(run_validate_args(wb1(wr_trailer(s4, 0), 59, 32), 87), 11, 0, 3);

fn st_b3(s:ints) -> ints =
  // 12: non-octal '8' in c_filesize -> err 3
  let s0 = rec_chk(run_validate_args(wb1(wr_trailer(s, 0), 75, 56), 87), 12, 0, 3) in
  // 13: c_filesize hi digit != '0' -> err 4
  let s1 = rec_chk(run_validate_args(wb1(wr_trailer(s0, 0), 65, 49), 87), 13, 0, 4) in
  // 14: c_filesize hi digit 3 != '0' -> err 4
  let s2 = rec_chk(run_validate_args(wb1(wr_trailer(s1, 0), 68, 49), 87), 14, 0, 4) in
  // 15: c_filesize == 1048577 (> 1048576, 00004000001) -> err 4
  let s3 = rec_chk(run_validate_args(wb1(wb1(wr_trailer(s2, 0), 69, 52), 75, 49), 87), 15, 0, 4) in
  // 16: c_namesize == 0 -> err 5
  let s4 = rec_chk(run_validate_args(wr_oct6(wr_odc_base(s3, 0), 59, 0), 76), 16, 0, 5) in
  // 17: c_namesize == 1 -> err 5
  rec_chk(run_validate_args(wr_oct6(wr_odc_base(s4, 0), 59, 1), 77), 17, 0, 5);

fn st_b4(s:ints) -> ints =
  // 18: c_namesize == 129 -> err 5
  let s0 = rec_chk(run_validate_args(wr_oct6(wr_odc_base(s, 0), 59, 129), 205), 18, 0, 5) in
  // 19: truncated name -> err 6
  let s1 = rec_chk(run_validate_args(wr_file_a(s0, 0, 0), 77), 19, 0, 6) in
  // 20: missing NUL terminator on name -> err 6
  let s2 = rec_chk(run_validate_args(wb1(wr_file_a(s1, 0, 0), 77, 98), 78), 20, 0, 6) in
  // 21: truncated file data -> err 6
  let s3 = rec_chk(run_validate_args(wr_file_a(s2, 0, 10), 82), 21, 0, 6) in
  // 22: absolute path "/a" -> err 7
  let s4 = rec_chk(run_validate_args(wr_trailer(wr_file_2(s3, 0, 47, 97), 79), 166), 22, 0, 7) in
  // 23: leading '/' single char "/" -> err 7
  rec_chk(run_validate_args(wr_trailer(wr_file_a(wb1(wr_odc_base(s4, 0), 76, 47), 0, 0), 78), 165), 23, 0, 7);

fn st_b5(s:ints) -> ints =
  // 24: path with ".." -> err 7
  let s0 = rec_chk(run_validate_args(wr_trailer(wr_file_2(s, 0, 46, 46), 79), 166), 24, 0, 7) in
  // 25: path with backslash "a\" -> err 7
  let s1 = rec_chk(run_validate_args(wr_trailer(wr_file_2(s0, 0, 97, 92), 79), 166), 25, 0, 7) in
  // 26: path with control char "\n" -> err 7
  let s2 = rec_chk(run_validate_args(wr_trailer(wr_file_2(s1, 0, 97, 10), 79), 166), 26, 0, 7) in
  // 27: path with DEL (127) -> err 7
  let s3 = rec_chk(run_validate_args(wr_trailer(wr_file_2(s2, 0, 97, 127), 79), 166), 27, 0, 7) in
  // 28: valid single dot "." -> OK
  let s4 = rec_chk(run_validate_args(wr_trailer(wr_file_2(s3, 0, 46, 97), 79), 166), 28, 1, 0) in
  // 29: valid subdir "a/b" (nsize=4) -> OK
  rec_chk(run_validate_args(wr_trailer(wb1(wb1(wb1(wb1(wr_oct6(wr_odc_base(s4, 0), 59, 4), 76, 97), 77, 47), 78, 98), 79, 0), 80), 167), 29, 1, 0);

fn st_b6(s:ints) -> ints =
  // 30: TRAILER!!! with non-zero c_filesize=1 -> err 9
  let s0 = rec_chk(run_validate_args(wr_oct11_small(wr_trailer(s, 0), 65, 1), 88), 30, 0, 9) in
  // 31: trailing garbage after TRAILER!!! -> err 11
  let s1 = rec_chk(run_validate_args(wr_trailer(s0, 0), 88), 31, 0, 11) in
  // 32: 16 valid files + trailer (16*78 + 87 = 1335 B) -> OK, cnt=16
  let s2 = rec_chk_val(run_validate_args(wr_trailer(iterate(__rep_a_step, 16, s1), 1248), 1335), 32, 1, 0, 16) in
  // 33: 17 files (> 16 cap) -> err 8
  let s3 = rec_chk(run_validate_args(wr_trailer(iterate(__rep_a_step, 17, s2), 1326), 1413), 33, 0, 8) in
  // 34: 17 entries with no trailer -> err 8
  let s4 = rec_chk(run_validate_args(iterate(__rep_a_step, 17, s3), 1326), 34, 0, 8) in
  // 35: 1 file with missing trailer (exact end of file) -> err 1
  rec_chk(run_validate_args(wr_file_a(s4, 0, 0), 78), 35, 0, 1);

fn st_b7(s:ints) -> ints =
  // 36: c_dev all '7' (777777) octal valid -> OK
  let s0 = rec_chk(run_validate_args(wb6(wr_trailer(s, 0), 6, 55, 55, 55, 55, 55, 55), 87), 36, 1, 0) in
  // 37: bad octal in c_ino -> err 3
  let s1 = rec_chk(run_validate_args(wb1(wr_trailer(s0, 0), 12, 56), 87), 37, 0, 3) in
  // 38: bad octal in c_uid -> err 3
  let s2 = rec_chk(run_validate_args(wb1(wr_trailer(s1, 0), 24, 56), 87), 38, 0, 3) in
  // 39: bad octal in c_gid -> err 3
  let s3 = rec_chk(run_validate_args(wb1(wr_trailer(s2, 0), 30, 56), 87), 39, 0, 3) in
  // 40: bad octal in c_nlink -> err 3
  let s4 = rec_chk(run_validate_args(wb1(wr_trailer(s3, 0), 36, 56), 87), 40, 0, 3) in
  // 41: bad octal in c_rdev -> err 3
  rec_chk(run_validate_args(wb1(wr_trailer(s4, 0), 42, 56), 87), 41, 0, 3);

fn st_b8(s:ints) -> ints =
  // 42: 2 valid files + trailer (156 + 87 = 243 B) -> OK, cnt=2
  let s0 = rec_chk_val(run_validate_args(wr_trailer(wr_file_a(wr_file_a(s, 0, 0), 78, 0), 156), 243), 42, 1, 0, 2) in
  // 43: c_mode=0100644 valid octal -> OK
  rec_chk(run_validate_args(wb6(wr_trailer(s0, 0), 18, 49, 48, 48, 54, 52, 52), 87), 43, 1, 0);

fn __st_finish(s:ints) -> ints =
  let p = g(s, 1000) in
  let t = g(s, 1001) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, 1129335119),
          1, p == t ? 1 : 0),
        2, p == t ? 0 : 99),
      3, t),
    4, p);

fn run_selftest(s:ints) -> ints =
  __st_finish(st_b8(st_b7(st_b6(st_b5(st_b4(st_b3(st_b2(st_b1(ints_set(ints_set(s, 1000, 0), 1001, 0))))))))));

fn main(s:ints) -> ints =
  let op = g(s, 0) in
  op == 99 ? run_selftest(s) :
  op == 1 ? run_validate(s) :
  __l_finish(s, 16, 0);
