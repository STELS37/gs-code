// Pure-GS zero-libc MS-DOS MZ/ZM 28-byte executable header & relocation table validator
// Header layout (0x00..0x1B):
//   0x00..0x01: magic "MZ" (0x4D 0x5A) or "ZM" (0x5A 0x4D)
//   0x02..0x03: LE16 bytes_last_page (0..511)
//   0x04..0x05: LE16 pages_512 (>= 1)
//   0x06..0x07: LE16 reloc_count (0..256)
//   0x08..0x09: LE16 header_paragraphs (>= 2)
//   0x0A..0x0B: LE16 min_extra
//   0x0C..0x0D: LE16 max_extra (>= min_extra)
//   0x0E..0x0F: LE16 init_ss
//   0x10..0x11: LE16 init_sp
//   0x12..0x13: LE16 checksum
//   0x14..0x15: LE16 init_ip
//   0x16..0x17: LE16 init_cs
//   0x18..0x19: LE16 reloc_table_off
//   0x1A..0x1B: LE16 overlay_num
// Memory map (geo 8192):
//   0..3       : [magic=0x4D5A3136 ("MZ16"), pass_count, total_tests=44, det_sum]
//   512..524   : parser state
//   1024..1535 : input buffer (up to 512 bytes)
//   4000..4043 : self-test results (1=PASS, 0=FAIL)
//   7031       : deterministic checksum accumulator
// Error codes:
//   0=ok, 1=trunc_hdr, 2=bad_magic, 3=bad_last_page, 4=bad_pages,
//   5=image_oob, 6=bad_reloc_count, 7=bad_hdr_para, 8=min_gt_max,
//   9=bad_reloc_table, 10=reloc_entry_oob

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn add_at(s:ints, i:int, d:int) -> ints =
  let cur = r(s, i) in
  w(s, i, cur + d);

fn b(s:ints, off:int) -> int = r(s, 1024 + off);
fn le16(s:ints, off:int) -> int = b(s, off) + (b(s, off + 1) * 256);

fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 1024 + off, v & 255);
fn wr_u16le(s:ints, off:int, v:int) -> ints =
  let s1 = wr_u8(s, off, v & 255) in
  wr_u8(s1, off + 1, (v >> 8) & 255);

fn wr_reloc(s:ints, base:int, idx:int, off:int, seg:int) -> ints =
  let p = base + (idx * 4) in
  let s1 = wr_u16le(s, p, off) in
  wr_u16le(s1, p + 2, seg);

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn wr_base_mz(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s, 0) in
  let s2 = wr_u8(s1, 0, 77) in        // 'M'
  let s3 = wr_u8(s2, 1, 90) in        // 'Z'
  let s4 = wr_u16le(s3, 2, 128) in    // bytes_last_page
  let s5 = wr_u16le(s4, 4, 1) in      // pages_512
  let s6 = wr_u16le(s5, 6, 0) in      // reloc_count
  let s7 = wr_u16le(s6, 8, 2) in      // header_paragraphs (32 B)
  let s8 = wr_u16le(s7, 10, 0) in     // min_extra
  let s9 = wr_u16le(s8, 12, 16) in    // max_extra
  wr_u16le(s9, 24, 28);               // reloc_table_off

fn check_reloc_step(s:ints, i:int, n:int) -> ints =
  (i >= n) ? s :
  let bad = r(s, 522) in
  (bad != 0) ? s :
  let base = r(s, 523) in
  let code_sz = r(s, 524) in
  let p = base + (i * 4) in
  let roff = le16(s, p) in
  let rseg = le16(s, p + 2) in
  let addr = (rseg * 16) + roff in
  (addr >= code_sz) ? w(s, 522, 1) : s;

fn validate_mz(s:ints, buf_len:int) -> ints =
  let b0 = b(s, 0) in
  let b1 = b(s, 1) in
  let magic_ok = ((b0 == 77 && b1 == 90) || (b0 == 90 && b1 == 77)) ? 1 : 0 in
  let last_pg = le16(s, 2) in
  let pages = le16(s, 4) in
  let reloc_cnt = le16(s, 6) in
  let hdr_para = le16(s, 8) in
  let min_ex = le16(s, 10) in
  let max_ex = le16(s, 12) in
  let reloc_off = le16(s, 24) in
  let trim = (last_pg == 0) ? 0 : (512 - last_pg) in
  let img_sz = (pages * 512) - trim in
  let hdr_bytes = hdr_para * 16 in
  let reloc_end = reloc_off + (reloc_cnt * 4) in
  let base_err =
    (buf_len < 28) ? 1 :
    (magic_ok == 0) ? 2 :
    (last_pg >= 512) ? 3 :
    (pages == 0) ? 4 :
    (img_sz < 0 || img_sz > buf_len) ? 5 :
    (reloc_cnt > 256) ? 6 :
    (hdr_para < 2 || hdr_bytes > img_sz) ? 7 :
    (min_ex > max_ex) ? 8 :
    (reloc_cnt > 0 && (reloc_off < 28 || reloc_end > hdr_bytes)) ? 9 : 0 in
  let code_sz = img_sz - hdr_bytes in
  let s1 = w(s, 522, 0) in
  let s2 = w(s1, 523, reloc_off) in
  let s3 = w(s2, 524, code_sz) in
  let n_walk = (base_err == 0) ? reloc_cnt : 0 in
  let s4 = iterate(check_reloc_step, 256, s3, n_walk) in
  let reloc_bad = r(s4, 522) in
  let err = (base_err != 0) ? base_err : (reloc_bad != 0) ? 10 : 0 in
  let ok = (err == 0) ? 1 : 0 in
  let s5 = w(s4, 512, ok) in
  let s6 = w(s5, 513, err) in
  let s7 = w(s6, 514, img_sz) in
  let s8 = w(s7, 515, hdr_bytes) in
  let s9 = w(s8, 516, reloc_cnt) in
  let s10 = w(s9, 517, reloc_off) in
  let s11 = w(s10, 518, pages) in
  let s12 = w(s11, 519, last_pg) in
  let s13 = w(s12, 520, min_ex) in
  w(s13, 521, max_ex);

fn check_err(s:ints, tid:int, expect_err:int) -> ints =
  let got_err = r(s, 513) in
  let got_ok = r(s, 512) in
  let expect_ok = (expect_err == 0) ? 1 : 0 in
  let pass = (got_ok == expect_ok && got_err == expect_err) ? 1 : 0 in
  let s1 = w(s, 4000 + tid, pass) in
  let s2 = add_at(s1, 1, pass) in
  add_at(s2, 7031, pass * (tid + 1));

// T01..T12: valid MZ/ZM headers & relocations (err=0)
fn t01(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 64), 64), 0, 0);
fn t02(s:ints) -> ints = check_err(validate_mz(wr_u8(wr_u8(wr_u16le(wr_base_mz(s), 2, 64), 0, 90), 1, 77), 64), 1, 0);
fn t03(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 0), 512), 2, 0);
fn t04(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 511), 511), 3, 0);
fn t05(s:ints) -> ints = check_err(validate_mz(wr_reloc(wr_u16le(wr_base_mz(s), 6, 1), 28, 0, 0, 0), 128), 4, 0);
fn t06(s:ints) -> ints =
  let s1 = wr_u16le(wr_u16le(wr_base_mz(s), 8, 4), 6, 2) in
  let s2 = wr_reloc(wr_reloc(s1, 28, 0, 16, 0), 28, 1, 0, 2) in
  check_err(validate_mz(s2, 128), 5, 0);
fn t07(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 24, 0), 128), 6, 0);
fn t08(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 10, 0), 12, 0), 128), 7, 0);
fn t09(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 10, 65535), 12, 65535), 128), 8, 0);
fn t10(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 2, 64), 8, 4), 64), 9, 0);
fn t11(s:ints) -> ints = check_err(validate_mz(wr_reloc(wr_u16le(wr_base_mz(s), 6, 1), 28, 0, 95, 0), 128), 10, 0);
fn t12(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 64), 256), 11, 0);

// T13..T16: truncated header (err=1)
fn t13(s:ints) -> ints = check_err(validate_mz(wr_base_mz(s), 0), 12, 1);
fn t14(s:ints) -> ints = check_err(validate_mz(wr_base_mz(s), 1), 13, 1);
fn t15(s:ints) -> ints = check_err(validate_mz(wr_base_mz(s), 2), 14, 1);
fn t16(s:ints) -> ints = check_err(validate_mz(wr_base_mz(s), 27), 15, 1);

// T17..T20: bad magic (err=2)
fn t17(s:ints) -> ints = check_err(validate_mz(wr_u8(wr_u8(wr_base_mz(s), 0, 80), 1, 69), 128), 16, 2);
fn t18(s:ints) -> ints = check_err(validate_mz(wr_u8(wr_u8(wr_base_mz(s), 0, 78), 1, 69), 128), 17, 2);
fn t19(s:ints) -> ints = check_err(validate_mz(wr_u8(wr_u8(wr_base_mz(s), 0, 88), 1, 88), 128), 18, 2);
fn t20(s:ints) -> ints = check_err(validate_mz(wr_u8(wr_u8(wr_base_mz(s), 0, 0), 1, 0), 128), 19, 2);

// T21..T23: bad bytes_last_page >= 512 (err=3)
fn t21(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 512), 128), 20, 3);
fn t22(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 513), 128), 21, 3);
fn t23(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 65535), 128), 22, 3);

// T24..T25: bad pages_512 == 0 (err=4)
fn t24(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 2, 0), 4, 0), 128), 23, 4);
fn t25(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 2, 64), 4, 0), 128), 24, 4);

// T26..T28: image size OOB > buf_len (err=5)
fn t26(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 64), 63), 25, 5);
fn t27(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 2, 0), 511), 26, 5);
fn t28(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 2, 0), 4, 2), 512), 27, 5);

// T29..T30: reloc_count > 256 (err=6)
fn t29(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 6, 257), 128), 28, 6);
fn t30(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 6, 65535), 128), 29, 6);

// T31..T34: bad header_paragraphs (err=7)
fn t31(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 8, 0), 128), 30, 7);
fn t32(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 8, 1), 128), 31, 7);
fn t33(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 2, 64), 8, 5), 64), 32, 7);
fn t34(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_base_mz(s), 8, 65535), 128), 33, 7);

// T35..T37: min_extra > max_extra (err=8)
fn t35(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 10, 1), 12, 0), 128), 34, 8);
fn t36(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 10, 100), 12, 99), 128), 35, 8);
fn t37(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 10, 65535), 12, 0), 128), 36, 8);

// T38..T40: bad reloc table bounds (err=9)
fn t38(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 6, 1), 24, 27), 128), 37, 9);
fn t39(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 6, 2), 24, 28), 128), 38, 9);
fn t40(s:ints) -> ints = check_err(validate_mz(wr_u16le(wr_u16le(wr_base_mz(s), 6, 1), 24, 65535), 128), 39, 9);

// T41..T44: reloc entry OOB (err=10)
fn t41(s:ints) -> ints = check_err(validate_mz(wr_reloc(wr_u16le(wr_base_mz(s), 6, 1), 28, 0, 96, 0), 128), 40, 10);
fn t42(s:ints) -> ints = check_err(validate_mz(wr_reloc(wr_u16le(wr_base_mz(s), 6, 1), 28, 0, 0, 6), 128), 41, 10);
fn t43(s:ints) -> ints = check_err(validate_mz(wr_reloc(wr_u16le(wr_base_mz(s), 6, 1), 28, 0, 65535, 65535), 128), 42, 10);
fn t44(s:ints) -> ints =
  let s1 = wr_u16le(wr_u16le(wr_base_mz(s), 8, 4), 6, 2) in
  let s2 = wr_reloc(wr_reloc(s1, 28, 0, 0, 0), 28, 1, 100, 0) in
  check_err(validate_mz(s2, 128), 43, 10);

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

fn finalize_hdr(s:ints) -> ints =
  let det = r(s, 7031) in
  let s1 = w(s, 0, 1297756470) in
  let s2 = w(s1, 2, 44) in
  w(s2, 3, det);

fn main(s:ints) -> ints =
  let s0 = w(s, 1, 0) in
  let s1 = w(s0, 7031, 0) in
  let s2 = run_batch1(s1) in
  let s3 = run_batch2(s2) in
  let s4 = run_batch3(s3) in
  let s5 = run_batch4(s4) in
  finalize_hdr(s5);
