// Pure-GS zero-libc PlayStation 2 .psf2 (PSF2) virtual filesystem archive
// root directory header & 48-byte entry table validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x50534632 ("PSF2"), pass_count, total_tests, det_sum]
//   512..520   : parser state
//     515: err, 516: num_entries, 517: dir_end, 518: buf_len,
//     519: file_count, 520: subdir_count
//   1024..2047 : PSF2 root directory byte buffer (1 byte per int slot)
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=num_entries_overflow, 3=bad_num_entries, 4=dir_trunc,
//   5=empty_name, 6=bad_name_char, 7=path_traversal, 8=offset_overflow,
//   9=offset_oob, 10=size_overflow, 11=block_size_overflow, 12=bad_block_size

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);
fn wr_u32le(s:ints, off:int, lo:int, hi:int) -> ints =
  let s1 = wr_u16le(s, off, lo) in
  wr_u16le(s1, off + 2, hi);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 512, s, 0);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  w(s5, 520, 0);

fn ascii_printable(c:int) -> int =
  (c >= 32 && c <= 126) ? 1 : 0;

// Check name[0..35] via state slots 525 (seen_nul), 526 (prev_dot), 527 (name_err)
fn check_name_byte(s:ints, off:int, idx:int) -> ints =
  let ne = r(s, 527) in
  (ne != 0) ? s :
  let c = b(s, off + idx) in
  let seen = r(s, 525) in
  let pdot = r(s, 526) in
  (seen == 1) ? ((c == 0) ? s : w(s, 527, 6)) :
  (c == 0) ? ((idx == 0) ? w(s, 527, 5) : w(s, 525, 1)) :
  (ascii_printable(c) == 0) ? w(s, 527, 6) :
  (c == 47 || c == 92) ? w(s, 527, 7) :
  (c == 46 && pdot == 1) ? w(s, 527, 7) :
  w(s, 526, (c == 46) ? 1 : 0);

fn __check_name_grp(s:ints, off:int, base:int) -> ints =
  let s1 = check_name_byte(s, off, base) in
  let s2 = check_name_byte(s1, off, base + 1) in
  let s3 = check_name_byte(s2, off, base + 2) in
  let s4 = check_name_byte(s3, off, base + 3) in
  let s5 = check_name_byte(s4, off, base + 4) in
  check_name_byte(s5, off, base + 5);

fn validate_name36(s:ints, off:int) -> ints =
  let s0 = w(w(w(s, 525, 0), 526, 0), 527, 0) in
  let s1 = __check_name_grp(s0, off, 0) in
  let s2 = __check_name_grp(s1, off, 6) in
  let s3 = __check_name_grp(s2, off, 12) in
  let s4 = __check_name_grp(s3, off, 18) in
  let s5 = __check_name_grp(s4, off, 24) in
  __check_name_grp(s5, off, 30);

fn __validate_fields(s:ints, off:int, buf_len:int) -> ints =
  let o3 = b(s, off + 39) in
  (o3 >= 128) ? w(s, 515, 8) :
  let foff = b(s, off + 36) + (b(s, off + 37) * 256) + (b(s, off + 38) * 65536) + (o3 * 16777216) in
  (foff >= buf_len) ? w(s, 515, 9) :
  let u3 = b(s, off + 43) in
  (u3 >= 128) ? w(s, 515, 10) :
  let b3 = b(s, off + 47) in
  (b3 >= 128) ? w(s, 515, 11) :
  let bsz = b(s, off + 44) + (b(s, off + 45) * 256) + (b(s, off + 46) * 65536) + (b3 * 16777216) in
  (bsz == 0) ? add_at(s, 520, 1) :
  ((bsz & (bsz - 1)) != 0) ? w(s, 515, 12) :
  add_at(s, 519, 1);

fn walk_entry_step(s:ints, i:int, buf_len:int) -> ints =
  let err = r(s, 515) in
  (err != 0) ? s :
  let off = 4 + (i * 48) in
  let s1 = validate_name36(s, off) in
  let ne = r(s1, 527) in
  (ne != 0) ? w(s1, 515, ne) :
  __validate_fields(s1, off, buf_len);

fn parse_psf2(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 4) ? w(s0, 515, 1) :
  let n3 = b(s0, 3) in
  (n3 >= 128) ? w(s0, 515, 2) :
  let ne = b(s0, 0) + (b(s0, 1) * 256) + (b(s0, 2) * 65536) + (n3 * 16777216) in
  (ne < 1 || ne > 256) ? w(s0, 515, 3) :
  let dir_end = 4 + (ne * 48) in
  (buf_len < dir_end) ? w(s0, 515, 4) :
  let s1 = w(w(w(s0, 516, ne), 517, dir_end), 518, buf_len) in
  iterate(walk_entry_step, ne, s1, buf_len);

fn wr_hdr(s:ints, ne_lo:int, ne_hi:int) -> ints =
  wr_u32le(clear_buf(s), 0, ne_lo, ne_hi);

fn wr_entry(s:ints, idx:int, c0:int, foff:int, usz:int, bsz:int) -> ints =
  let off = 4 + (idx * 48) in
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, 46) in
  let s3 = wr_u8(s2, off + 2, 115) in
  let s4 = wr_u32le(s3, off + 36, foff, 0) in
  let s5 = wr_u32le(s4, off + 40, usz, 0) in
  wr_u32le(s5, off + 44, bsz, 0);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01: valid single file entry (bsz=4096)
fn t01(s:ints) -> ints =
  let s1 = wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 1024, 4096) in
  let s2 = parse_psf2(s1, 200) in
  let ok = (r(s2, 515) == 0 && r(s2, 519) == 1 && r(s2, 520) == 0) ? 1 : 0 in
  record_test(s2, 0, ok);

// T02: valid single subdir entry (bsz=0)
fn t02(s:ints) -> ints =
  let s1 = wr_entry(wr_hdr(s, 1, 0), 0, 100, 52, 0, 0) in
  let s2 = parse_psf2(s1, 200) in
  let ok = (r(s2, 515) == 0 && r(s2, 519) == 0 && r(s2, 520) == 1) ? 1 : 0 in
  record_test(s2, 1, ok);

// T03: valid 3 mixed entries (2 files, 1 subdir)
fn t03(s:ints) -> ints =
  let s1 = wr_entry(wr_hdr(s, 3, 0), 0, 97, 148, 512, 1024) in
  let s2 = wr_entry(s1, 1, 98, 200, 0, 0) in
  let s3 = wr_entry(s2, 2, 99, 250, 128, 32768) in
  let s4 = parse_psf2(s3, 300) in
  let ok = (r(s4, 515) == 0 && r(s4, 519) == 2 && r(s4, 520) == 1) ? 1 : 0 in
  record_test(s4, 2, ok);

// T04: valid block_size=1 (power of 2)
fn t04(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 1, 1), 100), 3, 0);

// T05: valid block_size=65536 (wait: fits in u16 hi=1)
fn t05(s:ints) -> ints =
  let s1 = wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0) in
  let s2 = wr_u32le(s1, 4 + 44, 0, 1) in
  check_err(parse_psf2(s2, 100), 4, 0);

// T06: valid offset at exact boundary buf_len - 1
fn t06(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 99, 0, 0), 100), 5, 0);

// T07..T08: truncated header (0, 3)
fn t07(s:ints) -> ints = check_err(parse_psf2(clear_buf(s), 0), 6, 1);
fn t08(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 1, 0), 3), 7, 1);

// T09..T10: num_entries bit-31 overflow
fn t09(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 0, 32768), 100), 8, 2);
fn t10(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 65535, 65535), 100), 9, 2);

// T11..T13: bad num_entries (0, 257, 1000)
fn t11(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 0, 0), 100), 10, 3);
fn t12(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 257, 0), 20000), 11, 3);
fn t13(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 1000, 0), 60000), 12, 3);

// T14..T16: dir truncation (1 entry len 51, 2 entries len 99, 256 entries len 12291)
fn t14(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 1, 0), 51), 13, 4);
fn t15(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 2, 0), 99), 14, 4);
fn t16(s:ints) -> ints = check_err(parse_psf2(wr_hdr(s, 256, 0), 12291), 15, 4);

// T17..T18: empty filename (first byte 0)
fn t17(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 0, 52, 0, 0), 100), 16, 5);
fn t18(s:ints) -> ints =
  let s1 = wr_entry(wr_entry(wr_hdr(s, 2, 0), 0, 97, 100, 0, 0), 1, 0, 100, 0, 0) in
  check_err(parse_psf2(s1, 200), 17, 5);

// T19..T22: bad name characters (ctrl 1, 31, 127, non-zero after NUL)
fn t19(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 1, 52, 0, 0), 100), 18, 6);
fn t20(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 31, 52, 0, 0), 100), 19, 6);
fn t21(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 127, 52, 0, 0), 100), 20, 6);
fn t22(s:ints) -> ints =
  let s1 = wr_u8(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 10, 65) in
  check_err(parse_psf2(s1, 100), 21, 6);

// T23..T26: path traversal ('/', '\', "..", "../")
fn t23(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 47, 52, 0, 0), 100), 22, 7);
fn t24(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 92, 52, 0, 0), 100), 23, 7);
fn t25(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 46, 52, 0, 0), 100), 24, 7);
fn t26(s:ints) -> ints =
  let s1 = wr_u8(wr_u8(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 1, 47), 4 + 2, 98) in
  check_err(parse_psf2(s1, 100), 25, 7);

// T27: valid single dot in filename ("a.s") already covered; test trailing non-NUL at byte 35 valid
fn t27(s:ints) -> ints =
  let s1 = wr_u8(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 3, 98) in
  check_err(parse_psf2(s1, 100), 26, 0);

// T28..T29: offset bit-31 overflow
fn t28(s:ints) -> ints =
  let s1 = wr_u32le(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 36, 0, 32768) in
  check_err(parse_psf2(s1, 100), 27, 8);
fn t29(s:ints) -> ints =
  let s1 = wr_u32le(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 36, 65535, 65535) in
  check_err(parse_psf2(s1, 100), 28, 8);

// T30..T32: offset OOB (== buf_len, > buf_len, entry 1 OOB)
fn t30(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 100, 0, 0), 100), 29, 9);
fn t31(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 500, 0, 0), 100), 30, 9);
fn t32(s:ints) -> ints =
  let s1 = wr_entry(wr_entry(wr_hdr(s, 2, 0), 0, 97, 100, 0, 0), 1, 98, 250, 0, 0) in
  check_err(parse_psf2(s1, 200), 31, 9);

// T33..T34: uncompressed_size bit-31 overflow
fn t33(s:ints) -> ints =
  let s1 = wr_u32le(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 40, 0, 32768) in
  check_err(parse_psf2(s1, 100), 32, 10);
fn t34(s:ints) -> ints =
  let s1 = wr_u32le(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 40, 1, 65535) in
  check_err(parse_psf2(s1, 100), 33, 10);

// T35..T36: block_size bit-31 overflow
fn t35(s:ints) -> ints =
  let s1 = wr_u32le(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 44, 0, 32768) in
  check_err(parse_psf2(s1, 100), 34, 11);
fn t36(s:ints) -> ints =
  let s1 = wr_u32le(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 0), 4 + 44, 0, 65535) in
  check_err(parse_psf2(s1, 100), 35, 11);

// T37..T40: bad block_size (3, 6, 1000, 4097)
fn t37(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 3), 100), 36, 12);
fn t38(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 6), 100), 37, 12);
fn t39(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 1000), 100), 38, 12);
fn t40(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 4097), 100), 39, 12);

// T41..T44: valid power-of-2 block_sizes (16, 256, 512, 8192)
fn t41(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 16), 100), 40, 0);
fn t42(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 256), 100), 41, 0);
fn t43(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 512), 100), 42, 0);
fn t44(s:ints) -> ints = check_err(parse_psf2(wr_entry(wr_hdr(s, 1, 0), 0, 97, 52, 0, 8192), 100), 43, 0);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1347634738) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  __finalize(s5);
