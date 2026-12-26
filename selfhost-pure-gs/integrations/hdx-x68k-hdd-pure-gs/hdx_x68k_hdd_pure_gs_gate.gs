// Pure-GS zero-libc Sharp X68000 SASI/SCSI .hdx / Human68k ("X68SCSI1")
// HDD header block & 15-entry partition table validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..3       : output header [magic=0x58363848 ("X68H"), pass_count, total_tests, det_sum]
//   512..521   : parser state
//     515: err, 516: sector_size, 517: total_sectors, 518: active_parts,
//     519: total_part_sectors, 520: bad_sig, 521: bad_name
//   600..629   : active partition [start, end) ranges (up to 15)
//   1024..1279 : 256-byte HDD header/partition block buffer
//   4000..4063 : self-test result slots (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_signature, 3=bad_sector_size,
//   4=bad_total_sectors, 5=nonzero_reserved, 6=bad_part_name,
//   7=part_count_overflow, 8=zero_part_count, 9=part_oob, 10=part_overlap

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16be(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 8) & 255) in
  wr_u8(s1, off + 1, v & 255);
fn wr_u24be(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, (v >> 16) & 255) in
  let s2 = wr_u8(s1, off + 1, (v >> 8) & 255) in
  wr_u8(s2, off + 2, v & 255);
fn wr_u32be(s:ints, off:int, hi:int, lo:int) -> ints =
  let s1 = wr_u16be(s, off, hi) in
  wr_u16be(s1, off + 2, lo);

fn rd_u16be(s:ints, off:int) -> int =
  (b(s, off) * 256) + b(s, off + 1);
fn rd_u24be(s:ints, off:int) -> int =
  (b(s, off) * 65536) + (b(s, off + 1) * 256) + b(s, off + 2);

fn sig_byte(i:int) -> int =
  // "X68SCSI1" (8 bytes)
  (i == 0) ? 88 : (i == 1) ? 54 : (i == 2) ? 56 : (i == 3) ? 83 :
  (i == 4) ? 67 : (i == 5) ? 83 : (i == 6) ? 73 : 49;

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(zero_buf_step, 256, s, 0);

fn wr_sig_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, sig_byte(i));

fn check_sig_step(s:ints, i:int, dummy:int) -> ints =
  let ok = (b(s, i) == sig_byte(i)) ? 1 : 0 in
  (ok == 1) ? s : w(s, 520, 1);

fn init_state(s:ints) -> ints =
  let s1 = w(s, 515, 0) in
  let s2 = w(s1, 516, 0) in
  let s3 = w(s2, 517, 0) in
  let s4 = w(s3, 518, 0) in
  let s5 = w(s4, 519, 0) in
  let s6 = w(s5, 520, 0) in
  w(s6, 521, 0);

fn name_char_ok(c:int) -> int =
  (c == 0 || (c >= 32 && c <= 126)) ? 1 : 0;

fn check_name8(s:ints, off:int) -> int =
  let ok0 = name_char_ok(b(s, off)) in
  let ok1 = name_char_ok(b(s, off + 1)) in
  let ok2 = name_char_ok(b(s, off + 2)) in
  let ok3 = name_char_ok(b(s, off + 3)) in
  let ok4 = name_char_ok(b(s, off + 4)) in
  let ok5 = name_char_ok(b(s, off + 5)) in
  let ok6 = name_char_ok(b(s, off + 6)) in
  let ok7 = name_char_ok(b(s, off + 7)) in
  (ok0 == 1 && ok1 == 1 && ok2 == 1 && ok3 == 1 &&
   ok4 == 1 && ok5 == 1 && ok6 == 1 && ok7 == 1) ? 1 : 0;

fn ov_one(s:ints, k:int, n:int, start:int, end:int) -> int =
  (k >= n) ? 0 :
  let ps = r(s, 600 + (k * 2)) in
  let pe = r(s, 601 + (k * 2)) in
  (end <= ps || start >= pe) ? 0 : 1;

fn has_overlap(s:ints, n:int, start:int, end:int) -> int =
  let a = ov_one(s, 0, n, start, end) + ov_one(s, 1, n, start, end) +
          ov_one(s, 2, n, start, end) + ov_one(s, 3, n, start, end) +
          ov_one(s, 4, n, start, end) in
  let c = ov_one(s, 5, n, start, end) + ov_one(s, 6, n, start, end) +
          ov_one(s, 7, n, start, end) + ov_one(s, 8, n, start, end) +
          ov_one(s, 9, n, start, end) in
  let d = ov_one(s, 10, n, start, end) + ov_one(s, 11, n, start, end) +
          ov_one(s, 12, n, start, end) + ov_one(s, 13, n, start, end) +
          ov_one(s, 14, n, start, end) in
  (a + c + d > 0) ? 1 : 0;

fn __commit_part(s:ints, n:int, start:int, cnt:int) -> ints =
  let s1 = w(s, 600 + (n * 2), start) in
  let s2 = w(s1, 601 + (n * 2), start + cnt) in
  let s3 = w(s2, 518, n + 1) in
  add_at(s3, 519, cnt);

fn walk_part_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 515) in
  (err != 0) ? s :
  let off = 16 + (i * 16) in
  (b(s, off) == 0) ? s :
  (check_name8(s, off) == 0) ? w(s, 515, 6) :
  let c0 = b(s, off + 12) in
  (c0 >= 128) ? w(s, 515, 7) :
  let cnt = (c0 * 16777216) + (b(s, off + 13) * 65536) + (b(s, off + 14) * 256) + b(s, off + 15) in
  (cnt == 0) ? w(s, 515, 8) :
  let start = rd_u24be(s, off + 9) in
  let tot = r(s, 517) in
  (start >= tot || cnt > tot - start) ? w(s, 515, 9) :
  let n = r(s, 518) in
  (has_overlap(s, n, start, start + cnt) == 1) ? w(s, 515, 10) :
  __commit_part(s, n, start, cnt);

fn __parse_after_sig(s:ints) -> ints =
  let ssz = rd_u16be(s, 8) in
  (ssz != 256 && ssz != 512 && ssz != 1024) ? w(s, 515, 3) :
  let t0 = b(s, 10) in
  (t0 >= 128) ? w(s, 515, 4) :
  let tot = (t0 * 16777216) + (b(s, 11) * 65536) + (b(s, 12) * 256) + b(s, 13) in
  (tot == 0) ? w(s, 515, 4) :
  (b(s, 14) != 0 || b(s, 15) != 0) ? w(s, 515, 5) :
  let s1 = w(s, 516, ssz) in
  let s2 = w(s1, 517, tot) in
  iterate(walk_part_step, 15, s2, 0);

fn parse_hdx(s:ints, buf_len:int) -> ints =
  let s0 = init_state(s) in
  (buf_len < 256) ? w(s0, 515, 1) :
  let s1 = iterate(check_sig_step, 8, s0, 0) in
  (r(s1, 520) != 0) ? w(s1, 515, 2) :
  __parse_after_sig(s1);

fn wr_hdr(s:ints, ssz:int, tot_hi:int, tot_lo:int) -> ints =
  let s0 = clear_buf(s) in
  let s1 = iterate(wr_sig_step, 8, s0, 0) in
  let s2 = wr_u16be(s1, 8, ssz) in
  wr_u32be(s2, 10, tot_hi, tot_lo);

fn wr_part(s:ints, idx:int, c0:int, start:int, cnt_hi:int, cnt_lo:int) -> ints =
  let off = 16 + (idx * 16) in
  let s1 = wr_u8(s, off, c0) in
  let s2 = wr_u8(s1, off + 1, 54) in
  let s3 = wr_u8(s2, off + 2, 56) in
  let s4 = wr_u8(s3, off + 3, 75) in
  let s5 = wr_u24be(s4, off + 9, start) in
  wr_u32be(s5, off + 12, cnt_hi, cnt_lo);

fn wr_15_step(s:ints, i:int, dummy:int) -> ints =
  wr_part(s, i, 80, i * 100, 0, 100);

fn record_test(s:ints, tid:int, ok:int) -> ints =
  let s1 = w(s, 4000 + tid, ok) in
  let s2 = (ok == 1) ? add_at(s1, 1, 1) : s1 in
  add_at(s2, 7031, (ok == 1) ? (tid + 1) : 0);

fn check_err(s:ints, tid:int, exp:int) -> ints =
  let ok = (r(s, 515) == exp) ? 1 : 0 in
  record_test(s, tid, ok);

// T01..T03: valid sector sizes 256, 512, 1024 with empty partition table
fn t01(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 256, 0, 1000), 256), 0, 0);
fn t02(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 512, 0, 2000), 256), 1, 0);
fn t03(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 1024, 0, 4000), 256), 2, 0);

// T04: valid single partition
fn t04(s:ints) -> ints =
  let s1 = wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 10, 0, 100) in
  let s2 = parse_hdx(s1, 256) in
  let ok = (r(s2, 515) == 0 && r(s2, 518) == 1 && r(s2, 519) == 100) ? 1 : 0 in
  record_test(s2, 3, ok);

// T05: valid 2 contiguous non-overlapping partitions
fn t05(s:ints) -> ints =
  let s1 = wr_hdr(s, 512, 0, 1000) in
  let s2 = wr_part(s1, 0, 88, 0, 0, 500) in
  let s3 = wr_part(s2, 1, 89, 500, 0, 500) in
  let s4 = parse_hdx(s3, 256) in
  let ok = (r(s4, 515) == 0 && r(s4, 518) == 2 && r(s4, 519) == 1000) ? 1 : 0 in
  record_test(s4, 4, ok);

// T06: valid 2 out-of-order non-overlapping partitions
fn t06(s:ints) -> ints =
  let s1 = wr_hdr(s, 512, 0, 1000) in
  let s2 = wr_part(s1, 0, 88, 500, 0, 200) in
  let s3 = wr_part(s2, 1, 89, 100, 0, 400) in
  check_err(parse_hdx(s3, 256), 5, 0);

// T07: valid all 15 partitions
fn t07(s:ints) -> ints =
  let s1 = iterate(wr_15_step, 15, wr_hdr(s, 512, 0, 1500), 0) in
  let s2 = parse_hdx(s1, 256) in
  let ok = (r(s2, 515) == 0 && r(s2, 518) == 15 && r(s2, 519) == 1500) ? 1 : 0 in
  record_test(s2, 6, ok);

// T08..T09: truncated buffer (0, 255)
fn t08(s:ints) -> ints = check_err(parse_hdx(clear_buf(s), 0), 7, 1);
fn t09(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 512, 0, 1000), 255), 8, 1);

// T10..T18: bad signature bytes 0..7 + lowercase 'x'
fn t10(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 0, 65), 256), 9, 2);
fn t11(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 1, 65), 256), 10, 2);
fn t12(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 2, 65), 256), 11, 2);
fn t13(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 3, 65), 256), 12, 2);
fn t14(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 4, 65), 256), 13, 2);
fn t15(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 5, 65), 256), 14, 2);
fn t16(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 6, 65), 256), 15, 2);
fn t17(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 7, 50), 256), 16, 2);
fn t18(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 0, 120), 256), 17, 2);

// T19..T22: bad sector_size (0, 128, 513, 2048)
fn t19(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 0, 0, 1000), 256), 18, 3);
fn t20(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 128, 0, 1000), 256), 19, 3);
fn t21(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 513, 0, 1000), 256), 20, 3);
fn t22(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 2048, 0, 1000), 256), 21, 3);

// T23..T25: bad total_sectors (0, bit-31 0x80000000, 0xFFFFFFFF)
fn t23(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 512, 0, 0), 256), 22, 4);
fn t24(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 512, 32768, 0), 256), 23, 4);
fn t25(s:ints) -> ints = check_err(parse_hdx(wr_hdr(s, 512, 65535, 65535), 256), 24, 4);

// T26..T27: nonzero reserved bytes (14, 15)
fn t26(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 14, 1), 256), 25, 5);
fn t27(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_hdr(s, 512, 0, 1000), 15, 255), 256), 26, 5);

// T28..T30: bad partition name bytes (ctrl char 7, 127, 200)
fn t28(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 7, 0, 0, 10), 256), 27, 6);
fn t29(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 127, 0, 0, 10), 256), 28, 6);
fn t30(s:ints) -> ints = check_err(parse_hdx(wr_u8(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 0, 0, 10), 20, 200), 256), 29, 6);

// T31..T32: partition count bit-31 overflow
fn t31(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 0, 32768, 0), 256), 30, 7);
fn t32(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 0, 65535, 65535), 256), 31, 7);

// T33..T34: zero partition sector count
fn t33(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 0, 0, 0), 256), 32, 8);
fn t34(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 14, 88, 100, 0, 0), 256), 33, 8);

// T35..T38: partition OOB (start == tot, start > tot, end == tot+1, huge count)
fn t35(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 1000, 0, 1), 256), 34, 9);
fn t36(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 1500, 0, 10), 256), 35, 9);
fn t37(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 900, 0, 101), 256), 36, 9);
fn t38(s:ints) -> ints = check_err(parse_hdx(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 0, 1, 0), 256), 37, 9);

// T39..T42: overlapping partitions (partial, identical, contained, out-of-order)
fn t39(s:ints) -> ints =
  let s1 = wr_part(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 100, 0, 200), 1, 89, 250, 0, 100) in
  check_err(parse_hdx(s1, 256), 38, 10);
fn t40(s:ints) -> ints =
  let s1 = wr_part(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 100, 0, 200), 1, 89, 100, 0, 200) in
  check_err(parse_hdx(s1, 256), 39, 10);
fn t41(s:ints) -> ints =
  let s1 = wr_part(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 100, 0, 400), 1, 89, 200, 0, 50) in
  check_err(parse_hdx(s1, 256), 40, 10);
fn t42(s:ints) -> ints =
  let s1 = wr_part(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 500, 0, 100), 1, 89, 450, 0, 51) in
  check_err(parse_hdx(s1, 256), 41, 10);

// T43..T44: valid gap between partitions & valid sparse slot (slot 0 empty, slot 14 used)
fn t43(s:ints) -> ints =
  let s1 = wr_part(wr_part(wr_hdr(s, 512, 0, 1000), 0, 88, 100, 0, 100), 1, 89, 201, 0, 100) in
  check_err(parse_hdx(s1, 256), 42, 0);
fn t44(s:ints) -> ints =
  let s1 = wr_part(wr_hdr(s, 512, 0, 1000), 14, 88, 999, 0, 1) in
  let s2 = parse_hdx(s1, 256) in
  let ok = (r(s2, 515) == 0 && r(s2, 518) == 1 && r(s2, 519) == 1) ? 1 : 0 in
  record_test(s2, 43, ok);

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
  let s1 = w(s, 0, 1479948360) in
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
